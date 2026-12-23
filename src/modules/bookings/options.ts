export const cleaningTypes = {
  HOME: "Limpieza de hogar",
  OFFICE: "Limpieza de oficina",
  DEEP: "Limpieza profunda",
};

export type CleaningType = keyof typeof cleaningTypes;

export const frequencies = {
  DAILY: "Diaria",
  WEEKLY: "Semanal",
  BIWEEKLY: "Quincenal",
  MONTHLY: "Mensual",
};

export type Frequency = keyof typeof frequencies;

export const requestModes = {
  ONCE: "Puntual",
  REPEAT: "Recurrente",
};

export const weekdays = {
  1: "Lunes",
  2: "Martes",
  3: "Miércoles",
  4: "Jueves",
  5: "Viernes",
  6: "Sábado",
  7: "Domingo",
};

export const monthDays = Object.fromEntries(
  Array.from({ length: 31 }, (_, index) => [index + 1, String(index + 1)]),
);

export const paymentMethods = {
  CASH: "Efectivo",
  CARD: "Tarjeta",
};

export type PaymentMethod = keyof typeof paymentMethods;

export const paymentStates = {
  PENDING: "Pendiente",
  PAID: "Cobrado",
  CANCELLED: "Cancelado",
};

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

const FIRST_TIME = 8 * 60;
const LAST_TIME = 20 * 60;

/** Horas que puede pedir un cliente: de 08:00 a 20:00, cada media hora. */
export const requestTimes = Object.fromEntries(
  Array.from({ length: (LAST_TIME - FIRST_TIME) / 30 + 1 }, (_, index) => {
    const minutes = FIRST_TIME + index * 30;
    const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
    const time = `${hour}:${String(minutes % 60).padStart(2, "0")}`;
    return [time, time];
  }),
);

export const REQUEST_LIMITS = { name: 80, phone: 30, details: 1000 };
