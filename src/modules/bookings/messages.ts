import { formatMoney } from "@/modules/finance/money";
import { toLocal } from "./local-date";
import {
  cleaningTypes,
  formatDuration,
  weekdays,
  type CleaningType,
  type PaymentMethod,
} from "./options";
import type { Rule } from "./recurrence";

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

const HOUR = 60 * 60 * 1000;

/** La hora y, si ese día se repite al atrasar el reloj, cuál de las dos es. */
export function formatExactTime(date: Date, timeZone: string) {
  const time = formatTime(date, timeZone);
  const local = toLocal(date, timeZone);
  const isRepeated = (difference: number) =>
    toLocal(new Date(date.getTime() + difference), timeZone) === local;
  if (isRepeated(HOUR)) return `${time} (antes del cambio de hora)`;
  if (isRepeated(-HOUR)) return `${time} (después del cambio de hora)`;
  return time;
}

/** «09:30 – 11:30»; avisa si termina al día siguiente. */
export function formatTimeRange(
  startsAt: Date,
  durationMinutes: number,
  timeZone: string,
) {
  const end = new Date(startsAt.getTime() + durationMinutes * 60 * 1000);
  const day = (date: Date) => toLocal(date, timeZone).slice(0, 10);
  const nextDay = day(end) > day(startsAt) ? " (día siguiente)" : "";
  return `${formatExactTime(startsAt, timeZone)} – ${formatExactTime(end, timeZone)}${nextDay}`;
}

/** «martes, 29 de diciembre de 2026», de un día guardado sin zona horaria. */
export function formatDay(date: Date) {
  return new Intl.DateTimeFormat("es", {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(date);
}

/** Día y hora que pidió el cliente; se guardan sin zona horaria. */
export function formatPreferred(date: Date, time: string) {
  return `${formatDay(date)}, a las ${time}`;
}

/** «los lunes y sábados», «cada semana, el lunes» o «cada mes, el día 31». */
export function formatRule({ frequency, days }: Rule) {
  const names = days.map((day) =>
    weekdays[day as keyof typeof weekdays]?.toLowerCase(),
  );
  switch (frequency) {
    case "DAILY":
      if (days.length === 7) return "todos los días";
      return `los ${new Intl.ListFormat("es").format(
        names.map((name) => (name.endsWith("s") ? name : `${name}s`)),
      )}`;
    case "WEEKLY":
      return `cada semana, el ${names[0]}`;
    case "BIWEEKLY":
      return `cada dos semanas, el ${names[0]}`;
    case "MONTHLY":
      return `cada mes, el día ${days[0]}`;
  }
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
  address,
  series,
}: Common & {
  /** La visita o, en una serie, la primera. */
  visit: string;
  durationMinutes: number;
  amountCents: number;
  currency: string;
  method: PaymentMethod;
  /** `null` en las aprobadas antes de pedir la dirección. */
  address: string | null;
  series: { rule: Rule; count: number; last: string } | null;
}) {
  return [
    `Hola, ${clientName}. Tu ${service(cleaningType)} con ${businessName} está confirmada:`,
    ...(series
      ? [
          `Se repite: ${formatRule(series.rule)} (visitas: ${series.count})`,
          `Primera visita: ${visit}`,
          `Última visita: ${series.last}`,
        ]
      : [`Fecha: ${visit}`]),
    ...(address ? [`Dirección: ${address}`] : []),
    `Duración: ${formatDuration(durationMinutes)}`,
    `${series ? "Precio por visita" : "Precio"}: ${formatMoney(amountCents, currency)}, ${paidWith[method]}`,
    "¡Gracias!",
  ].join("\n");
}

export function addressText({
  clientName,
  businessName,
  cleaningType,
  address,
  visit,
  rule,
}: Common & { address: string; visit: string; rule: Rule | null }) {
  return [
    `Hola, ${clientName}. Hemos actualizado la dirección de tu ${service(cleaningType)} con ${businessName}:`,
    `Dirección: ${address}`,
    rule
      ? `Vale para todas las visitas de la serie: ${formatRule(rule)}.`
      : `Fecha: ${visit}`,
    "Si no es correcta, avísanos.",
  ].join("\n");
}

type VisitMessage = Common & {
  startsAt: Date;
  timeZone: string;
  isSeries: boolean;
};

/** En una serie, para que nadie piense que cambian todas. */
const onlyThisVisit = (isSeries: boolean) =>
  isSeries ? ["Solo cambia esta visita; las demás siguen igual."] : [];

export function movedText({
  clientName,
  businessName,
  cleaningType,
  from,
  startsAt,
  timeZone,
  isSeries,
}: VisitMessage & { from: Date }) {
  return [
    `Hola, ${clientName}. Hemos cambiado una visita de tu ${service(cleaningType)} con ${businessName}:`,
    `Antes: ${formatVisit(from, timeZone)}`,
    `Ahora: ${formatVisit(startsAt, timeZone)}`,
    ...onlyThisVisit(isSeries),
    "Si no te viene bien, avísanos.",
  ].join("\n");
}

export function cancellationText({
  clientName,
  businessName,
  cleaningType,
  startsAt,
  timeZone,
  isSeries,
}: VisitMessage) {
  return [
    `Hola, ${clientName}. Hemos cancelado una visita de tu ${service(cleaningType)} con ${businessName}:`,
    `Fecha: ${formatVisit(startsAt, timeZone)}`,
    ...onlyThisVisit(isSeries),
    "Si tienes cualquier duda, escríbenos.",
  ].join("\n");
}

export function rejectionText({
  clientName,
  businessName,
  cleaningType,
  preferred,
  rule,
}: Common & { preferred: string; rule: Rule | null }) {
  return [
    `Hola, ${clientName}. Gracias por escribir a ${businessName}.`,
    rule
      ? `Sentimos no poder hacer la ${service(cleaningType)} que pediste (${formatRule(rule)}) desde el ${preferred}.`
      : `Sentimos no poder hacer la ${service(cleaningType)} que pediste para el ${preferred}.`,
  ].join("\n");
}
