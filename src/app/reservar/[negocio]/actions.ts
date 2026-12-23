"use server";

import { headers } from "next/headers";
import {
  findAddressError,
  postalCodeError,
  readAddress,
  type Address,
} from "@/modules/bookings/address";
import { isDate } from "@/modules/bookings/local-date";
import {
  cleaningTypes,
  frequencies,
  REQUEST_LIMITS,
  requestModes,
  requestTimes,
} from "@/modules/bookings/options";
import { isRule, readDays } from "@/modules/bookings/recurrence";
import { submitRequest, type SubmitResult } from "@/modules/bookings/requests";
import { isOption } from "@/modules/brand/options";
import { isPhone } from "@/modules/brand/phone";
import { isEmail } from "@/modules/messaging/email";

export type RequestValues = {
  name: string;
  phone: string;
  email: string;
  cleaningType: string;
  address: Address;
  date: string;
  time: string;
  mode: string;
  frequency: string;
  days: number[];
  until: string;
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
  "invalid-end":
    "La fecha final debe estar entre la primera limpieza y 12 meses después.",
  "invalid-postal-code-ES": postalCodeError("ES"),
  "invalid-postal-code-PT": postalCodeError("PT"),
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
  address,
  date,
  time,
  mode,
  frequency,
  days,
  until,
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
  const addressError = findAddressError(address);
  if (addressError) return addressError;
  if (!isDate(date)) return "Elige una fecha.";
  if (!isOption(requestTimes, time)) {
    return "Elige una hora entre las 08:00 y las 20:00.";
  }
  if (!isOption(requestModes, mode)) return "Elige si es puntual o recurrente.";
  if (mode === "REPEAT") {
    if (!isOption(frequencies, frequency))
      return "Elige cada cuánto se repite.";
    if (!isRule({ frequency, days })) return "Elige qué días se repite.";
    if (!isDate(until)) return "Elige hasta qué fecha se repite.";
  }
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
  const frequency = readText(formData, "frequency");
  const values = {
    name: readText(formData, "name"),
    phone: readText(formData, "phone"),
    email: readText(formData, "email"),
    cleaningType: readText(formData, "cleaningType"),
    address: readAddress(formData),
    date: readText(formData, "date"),
    time: readText(formData, "time"),
    mode: readText(formData, "mode"),
    frequency,
    days: isOption(frequencies, frequency) ? readDays(formData, frequency) : [],
    until: readText(formData, "until"),
    details: readText(formData, "details"),
  };
  const attempt = previous.attempt + 1;
  const { cleaningType, mode, days, until } = values;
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
  const clientAddress =
    (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  const result = await submitRequest(
    readText(formData, "slug"),
    clientAddress,
    {
      name: values.name,
      phone: values.phone,
      address: values.address,
      date: values.date,
      time: values.time,
      cleaningType,
      repeat:
        mode === "REPEAT" && isOption(frequencies, frequency)
          ? { frequency, days, until }
          : null,
      email: values.email || null,
      details: values.details || null,
      submissionId,
    },
  );
  return result === "sent"
    ? { attempt, values, sent: true }
    : { attempt, values, error: errors[result] };
}
