const DAY = 24 * 60 * 60 * 1000;

/** Fecha y hora en el negocio, como `2026-12-22T18:30`. */
export function toLocal(date: Date, timeZone: string) {
  return date
    .toLocaleString("sv-SE", { timeZone })
    .slice(0, 16)
    .replace(" ", "T");
}

export function localNow(timeZone: string) {
  return toLocal(new Date(), timeZone);
}

/**
 * Momento exacto de una fecha y hora del negocio. Devuelve `null` si esa hora
 * no existe porque el reloj se adelanta; si se repite, usa la primera.
 */
export function toInstant(local: string, timeZone: string) {
  const wall = Date.parse(`${local}:00Z`);
  // La diferencia horaria de antes y de después de un posible cambio de hora.
  for (const near of [wall - DAY, wall + DAY]) {
    const offset =
      Date.parse(`${toLocal(new Date(near), timeZone)}:00Z`) - near;
    const instant = new Date(wall - offset);
    if (toLocal(instant, timeZone) === local) return instant;
  }
  return null;
}

export function addDays(date: string, days: number) {
  const time = Date.parse(`${date}T00:00:00Z`) + days * DAY;
  return new Date(time).toISOString().slice(0, 10);
}

/** Primer y último día que se pueden pedir: desde hoy hasta dentro de un año. */
export function requestDateRange(timeZone: string) {
  const today = localNow(timeZone).slice(0, 10);
  const last = new Date(`${today}T00:00:00Z`);
  last.setUTCFullYear(last.getUTCFullYear() + 1);
  return { min: today, max: last.toISOString().slice(0, 10) };
}

/** Rechaza también días que no existen, como el 30 de febrero. */
export function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function isTime(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
