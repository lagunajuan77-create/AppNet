"use server";

import { revalidatePath } from "next/cache";
import {
  approveRequest,
  assignAppointment,
  rejectRequest,
  type ApprovalResult,
} from "@/modules/bookings/approvals";
import {
  findAddressError,
  postalCodeError,
  readAddress,
  type Address,
} from "@/modules/bookings/address";
import { isDate, isTime } from "@/modules/bookings/local-date";
import {
  formatDay,
  formatTime,
  formatVisit,
} from "@/modules/bookings/messages";
import {
  durations,
  frequencies,
  paymentMethods,
} from "@/modules/bookings/options";
import { readDays } from "@/modules/bookings/recurrence";
import { updateAddress, type AddressResult } from "@/modules/bookings/requests";
import { isOption } from "@/modules/brand/options";
import { parsePrice } from "@/modules/finance/money";
import { requireUser } from "@/modules/identity/session";

export type ApprovalValues = {
  date: string;
  time: string;
  days: number[];
  until: string;
  duration: string;
  price: string;
  method: string;
  assignee: string;
};

export type ApprovalState = {
  /** Cambia en cada envío para volver a pintar los campos con sus valores. */
  attempt: number;
  values: ApprovalValues;
  error?: string;
  /** Las visitas que chocan, si son varias. */
  conflicts?: string[];
};

export type AssignState = {
  attempt: number;
  assignee: string;
  error?: string;
  saved?: boolean;
};

export type AddressState = {
  attempt: number;
  values: Address;
  error?: string;
  saved?: boolean;
  /** Ya estaba aprobada: se prepara el aviso para el cliente. */
  notify?: boolean;
};

const ID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const RELOAD = "Recarga la página e inténtalo de nuevo.";

function readText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function describe(result: ApprovalResult) {
  switch (result.type) {
    case "done":
      return undefined;
    case "already-resolved":
      return "Esta solicitud ya está resuelta.";
    case "missing-address":
      return "Falta la dirección de la limpieza. Añádela antes de aprobar.";
    case "invalid-date":
      return "Elige una fecha y una hora futuras, como mucho a un año.";
    case "invalid-person":
      return "Esa persona ya no está en tu equipo. Elige otra.";
    case "invalid-days":
      return "Elige qué días se repite.";
    case "invalid-end":
      return "La fecha final debe estar entre la primera visita y 12 meses después.";
    case "dates-changed":
      return "Las fechas han cambiado. Revisa la lista y vuelve a pulsar Aprobar.";
    case "missing-hour": {
      const day = formatDay(new Date(`${result.date}T00:00:00Z`));
      return `Esa hora no existe el ${day}, porque cambia el reloj. Elige otra hora.`;
    }
    case "person-required":
      return "Elige quién hará las visitas para poder comprobar todas las fechas.";
    case "conflict": {
      const conflicts = describeConflicts(result);
      return conflicts.length === 1
        ? `Se solapa con la visita de ${conflicts[0]}. Cambia los datos y vuelve a intentarlo.`
        : `No se ha creado ninguna visita: ${conflicts.length} se solapan con otras. Cambia los datos y vuelve a intentarlo.`;
    }
  }
}

function describeConflicts(result: ApprovalResult) {
  if (result.type !== "conflict") return [];
  const { conflicts, timeZone } = result;
  return conflicts.map(({ customerName, startsAt, endsAt }) => {
    const start = formatVisit(startsAt, timeZone);
    return `${customerName}: ${start} hasta las ${formatTime(endsAt, timeZone)}`;
  });
}

export async function approveAction(
  previous: ApprovalState,
  formData: FormData,
): Promise<ApprovalState> {
  await requireUser();
  const id = readText(formData, "id");
  // La frecuencia que vale es la guardada: aquí solo dice qué campo leer.
  const frequency = readText(formData, "frequency");
  const values = {
    date: readText(formData, "date"),
    time: readText(formData, "time"),
    days: isOption(frequencies, frequency) ? readDays(formData, frequency) : [],
    until: readText(formData, "until"),
    duration: readText(formData, "duration"),
    price: readText(formData, "price"),
    method: readText(formData, "method"),
    assignee: readText(formData, "assignee"),
  };
  const { date, time, days, until, duration, method, assignee } = values;
  const attempt = previous.attempt + 1;
  const fail = (error: string) => ({ attempt, values, error });

  if (!isDate(date) || !isTime(time))
    return fail("Elige una fecha y una hora.");
  if (!isOption(durations, duration)) return fail("Elige la duración.");
  const amountCents = parsePrice(values.price);
  if (!amountCents) return fail("Escribe un precio válido, por ejemplo 45,50.");
  if (!isOption(paymentMethods, method)) return fail("Elige cómo te pagará.");
  if (!ID_PATTERN.test(id) || (assignee && !ID_PATTERN.test(assignee))) {
    return fail(RELOAD);
  }

  const result = await approveRequest(readText(formData, "slug"), id, {
    date,
    time,
    days,
    until,
    reviewed: readText(formData, "reviewed"),
    durationMinutes: Number(duration),
    amountCents,
    method,
    assigneeId: assignee || null,
  });
  revalidatePath("/panel", "layout");
  const conflicts = describeConflicts(result);
  return {
    attempt,
    values,
    error: describe(result),
    conflicts: conflicts.length > 1 ? conflicts : undefined,
  };
}

const addressErrors: Partial<Record<AddressResult, string>> = {
  "invalid-postal-code-ES": postalCodeError("ES"),
  "invalid-postal-code-PT": postalCodeError("PT"),
  rejected: "Esta solicitud está rechazada: ya no se puede cambiar.",
};

export async function updateAddressAction(
  previous: AddressState,
  formData: FormData,
): Promise<AddressState> {
  await requireUser();
  const id = readText(formData, "id");
  const values = readAddress(formData);
  const attempt = previous.attempt + 1;
  const invalid = ID_PATTERN.test(id) ? findAddressError(values) : RELOAD;
  if (invalid) return { attempt, values, error: invalid };
  const result = await updateAddress(readText(formData, "slug"), id, values);
  revalidatePath("/panel", "layout");
  const error = addressErrors[result];
  return {
    attempt,
    values,
    error,
    saved: !error,
    notify: result === "changed-approved",
  };
}

export async function rejectAction(slug: string, id: string) {
  await requireUser();
  if (ID_PATTERN.test(id)) await rejectRequest(slug, id);
  revalidatePath("/panel", "layout");
}

export async function assignAction(
  previous: AssignState,
  formData: FormData,
): Promise<AssignState> {
  await requireUser();
  const id = readText(formData, "id");
  const assignee = readText(formData, "assignee");
  const attempt = previous.attempt + 1;
  if (!ID_PATTERN.test(id) || (assignee && !ID_PATTERN.test(assignee))) {
    return { attempt, assignee, error: RELOAD };
  }
  const result = await assignAppointment(
    readText(formData, "slug"),
    id,
    assignee || null,
  );
  revalidatePath("/panel", "layout");
  return {
    attempt,
    assignee,
    error: describe(result),
    saved: result.type === "done",
  };
}
