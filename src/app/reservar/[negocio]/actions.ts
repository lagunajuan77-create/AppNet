"use server";

import { headers } from "next/headers";
import { isDate, isTime } from "@/modules/bookings/local-date";
import { cleaningTypes, REQUEST_LIMITS } from "@/modules/bookings/options";
import { submitRequest, type SubmitResult } from "@/modules/bookings/requests";
import { isOption } from "@/modules/brand/options";
import { isPhone } from "@/modules/brand/phone";
import { isEmail } from "@/modules/messaging/email";

export type RequestValues = {
  name: string;
  phone: string;
  email: string;
  cleaningType: string;
  area: string;
  date: string;
  time: string;
  details: string;
};

export type RequestState = {
  /** Cambia en cada envío para volver a pintar los campos con sus valores. */
  attempt: number;
  values: RequestValues;
  error?: string;
  sent?: boolean;
};

const errors: Record<Exclude<SubmitResult, "sent">, string> = {
  unavailable: "Este negocio no acepta solicitudes online en este momento.",
  "invalid-date": "Elige una fecha y una hora futuras, como mucho a un año.",
  "too-many": "Se han enviado demasiadas solicitudes. Inténtalo más tarde.",
  "already-sent":
    "Ya habíamos recibido esta solicitud con otros datos. Recarga la página para enviar una nueva.",
};

const ID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function readText(formData: FormData, name: string) {
  const value = formData.get(name);
  if (typeof value !== "string") return "";
  // Quita caracteres de control que la base de datos no admite.
  return value.replaceAll(/[^\P{Cc}\n]/gu, "").trim();
}

function findError({
  name,
  phone,
  email,
  cleaningType,
  area,
  date,
  time,
  details,
}: RequestValues) {
  if (!name || name.length > REQUEST_LIMITS.name) return "Escribe tu nombre.";
  if (phone.length > REQUEST_LIMITS.phone || !isPhone(phone)) {
    return "Escribe un teléfono válido, por ejemplo +34 600 123 456.";
  }
  if (email && !isEmail(email)) {
    return "Escribe un correo válido o deja ese campo vacío.";
  }
  if (!isOption(cleaningTypes, cleaningType)) {
    return "Elige el tipo de limpieza.";
  }
  if (!area || area.length > REQUEST_LIMITS.area) {
    return "Escribe tu zona o código postal.";
  }
  if (!isDate(date) || !isTime(time)) return "Elige una fecha y una hora.";
  if (details.length > REQUEST_LIMITS.details) {
    return `Los detalles no pueden superar los ${REQUEST_LIMITS.details} caracteres.`;
  }
  return null;
}

/** La usa cualquiera, sin cuenta: todo se comprueba aquí. */
export async function submitRequestAction(
  previous: RequestState,
  formData: FormData,
): Promise<RequestState> {
  const values = {
    name: readText(formData, "name"),
    phone: readText(formData, "phone"),
    email: readText(formData, "email"),
    cleaningType: readText(formData, "cleaningType"),
    area: readText(formData, "area"),
    date: readText(formData, "date"),
    time: readText(formData, "time"),
    details: readText(formData, "details"),
  };
  const attempt = previous.attempt + 1;
  const { cleaningType } = values;
  const submissionId = readText(formData, "submissionId");
  const error = findError(values);
  if (error) return { attempt, values, error };
  if (
    !ID_PATTERN.test(submissionId) ||
    !isOption(cleaningTypes, cleaningType)
  ) {
    return {
      attempt,
      values,
      error: "Recarga la página e inténtalo de nuevo.",
    };
  }

  // La última dirección es la que añade el proxy; las anteriores las puede
  // inventar quien envía. Se ajustará al alojamiento en la etapa 6.
  const address =
    (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  const result = await submitRequest(readText(formData, "slug"), address, {
    ...values,
    cleaningType,
    email: values.email || null,
    details: values.details || null,
    submissionId,
  });
  return result === "sent"
    ? { attempt, values, sent: true }
    : { attempt, values, error: errors[result] };
}
