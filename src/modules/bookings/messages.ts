import { formatMoney } from "@/modules/finance/money";
import {
  cleaningTypes,
  formatDuration,
  type CleaningType,
  type PaymentMethod,
} from "./options";

const paidWith: Record<PaymentMethod, string> = {
  CASH: "en efectivo",
  CARD: "con tarjeta",
};

/** «martes, 29 de diciembre de 2026, a las 10:00», en la hora del negocio. */
export function formatVisit(startsAt: Date, timeZone: string) {
  const day = new Intl.DateTimeFormat("es", { dateStyle: "full", timeZone });
  return `${day.format(startsAt)}, a las ${formatTime(startsAt, timeZone)}`;
}

export function formatTime(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("es", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).format(date);
}

/** Día y hora que pidió el cliente; se guardan sin zona horaria. */
export function formatPreferred(date: Date, time: string) {
  const day = new Intl.DateTimeFormat("es", {
    dateStyle: "full",
    timeZone: "UTC",
  });
  return `${day.format(date)}, a las ${time}`;
}

type Common = {
  clientName: string;
  businessName: string;
  cleaningType: CleaningType;
};

const service = (type: CleaningType) => cleaningTypes[type].toLowerCase();

export function acceptanceText({
  clientName,
  businessName,
  cleaningType,
  visit,
  durationMinutes,
  amountCents,
  currency,
  method,
}: Common & {
  visit: string;
  durationMinutes: number;
  amountCents: number;
  currency: string;
  method: PaymentMethod;
}) {
  return [
    `Hola, ${clientName}. Tu ${service(cleaningType)} con ${businessName} está confirmada:`,
    `Fecha: ${visit}`,
    `Duración: ${formatDuration(durationMinutes)}`,
    `Precio: ${formatMoney(amountCents, currency)}, ${paidWith[method]}`,
    "¡Gracias!",
  ].join("\n");
}

export function rejectionText({
  clientName,
  businessName,
  cleaningType,
  preferred,
}: Common & { preferred: string }) {
  return [
    `Hola, ${clientName}. Gracias por escribir a ${businessName}.`,
    `Sentimos no poder hacer la ${service(cleaningType)} que pediste para el ${preferred}.`,
  ].join("\n");
}
