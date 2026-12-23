"use server";

import { revalidatePath } from "next/cache";
import { describeResult, RELOAD } from "@/modules/bookings/errors";
import { isDate, isTime } from "@/modules/bookings/local-date";
import { cancelVisit, changeVisit } from "@/modules/calendar/changes";
import { requireUser } from "@/modules/identity/session";

export type ChangeState = {
  /** Cambia en cada envío para volver a pintar los campos con sus valores. */
  attempt: number;
  values: { date: string; time: string; assignee: string };
  error?: string;
  saved?: boolean;
  /** Cuándo era, en ISO, si ha cambiado: hay que avisar al cliente. */
  movedFrom?: string;
};

const ID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function readText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function changeAction(
  previous: ChangeState,
  formData: FormData,
): Promise<ChangeState> {
  await requireUser();
  const id = readText(formData, "id");
  const values = {
    date: readText(formData, "date"),
    time: readText(formData, "time"),
    assignee: readText(formData, "assignee"),
  };
  const { date, time, assignee } = values;
  const attempt = previous.attempt + 1;
  if (!isDate(date) || !isTime(time)) {
    return { attempt, values, error: "Elige una fecha y una hora." };
  }
  if (!ID_PATTERN.test(id) || (assignee && !ID_PATTERN.test(assignee))) {
    return { attempt, values, error: RELOAD };
  }
  const result = await changeVisit(readText(formData, "slug"), id, {
    date,
    time,
    assigneeId: assignee || null,
  });
  revalidatePath("/panel", "layout");
  if (result.type !== "done") {
    return { attempt, values, error: describeResult(result) };
  }
  return {
    attempt,
    values,
    saved: true,
    movedFrom: result.moved?.from.toISOString(),
  };
}

export async function cancelAction(slug: string, id: string) {
  await requireUser();
  if (ID_PATTERN.test(id)) await cancelVisit(slug, id);
  revalidatePath("/panel", "layout");
}
