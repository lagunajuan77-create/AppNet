export const LOGO_MAX_BYTES = 2 * 1024 * 1024;

export const currencies = {
  EUR: "Euro (€)",
  USD: "Dólar ($)",
  MXN: "Peso mexicano ($)",
};

export const timeZones = {
  "Europe/Madrid": "España (península y Baleares)",
  "Atlantic/Canary": "España (Canarias)",
  "Europe/Lisbon": "Portugal (Lisboa)",
};

export const countries = {
  ES: "España",
  PT: "Portugal",
};

export type Country = keyof typeof countries;

export const workModes = {
  SOLO: "Trabajo por mi cuenta",
  TEAM: "Tengo un equipo",
};

export type WorkMode = keyof typeof workModes;

export function isOption<T extends object>(
  options: T,
  value: string,
): value is Extract<keyof T, string> {
  return Object.hasOwn(options, value);
}
