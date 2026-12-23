import { isDate } from "./local-date";
import type { Frequency } from "./options";

const DAY = 24 * 60 * 60 * 1000;
const MAX_MONTHS = 12;
/** Con cualquier regla, la primera visita llega antes de dos meses. */
const FIRST_VISIT_DAYS = 62;

/** Cada cuánto se repite y en qué días, según `isRule`. */
export type Rule = { frequency: Frequency; days: number[] };

const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`);
const toDate = (time: number) => new Date(time).toISOString().slice(0, 10);

/** El mismo día de otro mes o, si ese mes no lo tiene, su último día. */
export function addMonths(date: string, months: number) {
  const [year, month, day] = date.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + months, 0));
  last.setUTCDate(Math.min(day, last.getUTCDate()));
  return last.toISOString().slice(0, 10);
}

/** Último día que puede tener una serie: doce meses desde la primera visita. */
export function lastSeriesEnd(first: string) {
  return addMonths(first, MAX_MONTHS);
}

/**
 * La diaria lleva uno o varios días de la semana (1 = lunes); la semanal y la
 * quincenal, uno; la mensual, un día del mes.
 */
export function isRule({ frequency, days }: Rule) {
  const max = frequency === "MONTHLY" ? 31 : 7;
  return (
    days.every((day) => Number.isInteger(day) && day >= 1 && day <= max) &&
    new Set(days).size === days.length &&
    (frequency === "DAILY" ? days.length > 0 : days.length === 1)
  );
}

/** Cada frecuencia tiene su campo: el formulario puede llevar varios. */
export const daysField = (frequency: Frequency) => `days-${frequency}`;

export function readDays(formData: FormData, frequency: Frequency) {
  return formData
    .getAll(daysField(frequency))
    .filter((value) => value !== "")
    .map(Number)
    .sort((a, b) => a - b);
}

function matches({ frequency, days }: Rule, time: number) {
  const date = new Date(time);
  if (frequency !== "MONTHLY") return days.includes(date.getUTCDay() || 7);
  // Los meses cortos usan su último día.
  const last = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  );
  return date.getUTCDate() === Math.min(days[0], last.getUTCDate());
}

/** Primer día elegido desde `from`, incluido. */
export function firstVisit(rule: Rule, from: string) {
  if (!isDate(from) || !isRule(rule)) return null;
  for (let index = 0; index < FIRST_VISIT_DAYS; index += 1) {
    const time = toTime(from) + index * DAY;
    if (matches(rule, time)) return toDate(time);
  }
  return null;
}

/**
 * Todas las visitas entre `from` y `until`, incluidos. Vacío si la fecha final
 * es anterior a la primera visita o la supera en más de doce meses.
 */
export function seriesDates(rule: Rule, from: string, until: string) {
  const first = firstVisit(rule, from);
  if (!first || !isDate(until) || until > lastSeriesEnd(first)) return [];
  const dates: string[] = [];
  const start = toTime(first);
  const step = rule.frequency === "BIWEEKLY" ? 14 * DAY : DAY;
  for (let time = start; time <= toTime(until); time += step) {
    if (matches(rule, time)) dates.push(toDate(time));
  }
  return dates;
}

/** Identifica la lista de fechas que se ha enseñado antes de aprobar. */
export function seriesKey({ days }: Rule, from: string, until: string) {
  return `${from}/${until}/${days.join(",")}`;
}
