"use server";

import { revalidatePath } from "next/cache";
import { approveRequest, rejectRequest } from "@/modules/bookings/approvals";
import {
  findAddressError,
  postalCodeError,
  readAddress,
  type Address,
} from "@/modules/bookings/address";
import { isDate, isTime } from "@/modules/bookings/local-date";
import {
  describeConflicts,
  describeResult,
  RELOAD,
} from "@/modules/bookings/errors";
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

export type AddressState = {
  attempt: number;
  values: Address;
  error?: string;
  saved?: boolean;
  /** Ya estaba aprobada: se prepara el aviso para el cliente. */
  notify?: boolean;
};

const ID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function readText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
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
    error: describeResult(result),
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
