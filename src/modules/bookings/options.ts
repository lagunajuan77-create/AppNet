export const cleaningTypes = {
  HOME: "Limpieza de hogar",
  OFFICE: "Limpieza de oficina",
  DEEP: "Limpieza profunda",
};

export type CleaningType = keyof typeof cleaningTypes;

export const REQUEST_LIMITS = { name: 80, phone: 30, area: 80, details: 1000 };
