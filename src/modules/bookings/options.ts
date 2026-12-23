export const cleaningTypes = {
  HOME: "Limpieza de hogar",
  OFFICE: "Limpieza de oficina",
  DEEP: "Limpieza profunda",
};

export type CleaningType = keyof typeof cleaningTypes;

export const paymentMethods = {
  CASH: "Efectivo",
  CARD: "Tarjeta",
};

export type PaymentMethod = keyof typeof paymentMethods;

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} h`, rest && `${rest} min`]
    .filter(Boolean)
    .join(" ");
}

const MAX_DURATION = 12 * 60;

/** De media hora a doce horas, de media en media hora. */
export const durations = Object.fromEntries(
  Array.from({ length: MAX_DURATION / 30 }, (_, index) => {
    const minutes = (index + 1) * 30;
    return [String(minutes), formatDuration(minutes)];
  }),
);

export const REQUEST_LIMITS = { name: 80, phone: 30, area: 80, details: 1000 };
