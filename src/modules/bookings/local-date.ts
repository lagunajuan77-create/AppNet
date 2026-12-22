/** Fecha y hora actuales del negocio, como `2026-12-22T18:30`. */
export function localNow(timeZone: string) {
  return new Date()
    .toLocaleString("sv-SE", { timeZone })
    .slice(0, 16)
    .replace(" ", "T");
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
