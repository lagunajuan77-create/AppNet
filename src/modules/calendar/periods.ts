import { addDays, isDate, localNow } from "@/modules/bookings/local-date";
import { addMonths } from "@/modules/bookings/recurrence";

export const views = { semana: "Semana", mes: "Mes" };

export type View = keyof typeof views;

/** Los días que se ven a la vez y las fechas para ir atrás y adelante. */
export type Period = { days: string[]; previous: string; next: string };

const daysFrom = (first: string, count: number) =>
  Array.from({ length: count }, (_, index) => addDays(first, index));

/** Lunes = 0. */
export function weekdayIndex(date: string) {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** La semana, de lunes a domingo, o el mes entero de esa fecha. */
export function getPeriod(view: View, date: string): Period {
  if (view === "semana") {
    const monday = addDays(date, -weekdayIndex(date));
    return {
      days: daysFrom(monday, 7),
      previous: addDays(monday, -7),
      next: addDays(monday, 7),
    };
  }
  const first = `${date.slice(0, 7)}-01`;
  const next = addMonths(first, 1);
  const count = Number(addDays(next, -1).slice(8));
  return { days: daysFrom(first, count), previous: addMonths(first, -1), next };
}

/** La fecha de la dirección o, si falta o no es razonable, hoy. */
export function readDate(value: unknown, timeZone: string) {
  return typeof value === "string" &&
    isDate(value) &&
    value >= "2000-01-01" &&
    value <= "2099-12-31"
    ? value
    : localNow(timeZone).slice(0, 10);
}
