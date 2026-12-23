"use server";

import { revalidatePath } from "next/cache";
import {
  approveRequest,
  assignAppointment,
  rejectRequest,
  type ApprovalResult,
} from "@/modules/bookings/approvals";
import { isDate, isTime } from "@/modules/bookings/local-date";
import { formatTime, formatVisit } from "@/modules/bookings/messages";
import { durations, paymentMethods } from "@/modules/bookings/options";
import { isOption } from "@/modules/brand/options";
import { parsePrice } from "@/modules/finance/money";
import { requireUser } from "@/modules/identity/session";

export type ApprovalValues = {
  date: string;
  time: string;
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
};

export type AssignState = {
  attempt: number;
  assignee: string;
  error?: string;
  saved?: boolean;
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
    case "invalid-date":
      return "Elige una fecha y una hora futuras, como mucho a un año.";
    case "invalid-person":
      return "Esa persona ya no está en tu equipo. Elige otra.";
    case "conflict": {
      const { conflict, timeZone } = result;
      const start = formatVisit(conflict.startsAt, timeZone);
      const end = formatTime(conflict.endsAt, timeZone);
      return `Se solapa con la visita de ${conflict.customerName}: ${start} hasta las ${end}. Cambia los datos y vuelve a intentarlo.`;
    }
  }
}

export async function approveAction(
  previous: ApprovalState,
  formData: FormData,
): Promise<ApprovalState> {
  await requireUser();
  const id = readText(formData, "id");
  const values = {
    date: readText(formData, "date"),
    time: readText(formData, "time"),
    duration: readText(formData, "duration"),
    price: readText(formData, "price"),
    method: readText(formData, "method"),
    assignee: readText(formData, "assignee"),
  };
  const { date, time, duration, method, assignee } = values;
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
    durationMinutes: Number(duration),
    amountCents,
    method,
    assigneeId: assignee || null,
  });
  revalidatePath("/panel", "layout");
  return { attempt, values, error: describe(result) };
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
