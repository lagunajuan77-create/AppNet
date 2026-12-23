import type { Country } from "@/modules/brand/options";

export type Address = {
  street: string;
  /** Piso y puerta: puede ir vacío. */
  unit: string;
  postalCode: string;
  city: string;
};

/** Como se guarda: vacía en las solicitudes anteriores a la etapa 3A2. */
export type StoredAddress = { [Key in keyof Address]: string | null };

export const addressSelect = {
  street: true,
  unit: true,
  postalCode: true,
  city: true,
} as const;

export const ADDRESS_LIMITS = { street: 120, unit: 60, city: 80 };

/** Solo el formato: no se comprueba que el código exista. */
export const postalCodes: Record<
  Country,
  { pattern: string; example: string }
> = {
  ES: { pattern: "[0-9]{5}", example: "28013" },
  PT: { pattern: "[0-9]{4}-[0-9]{3}", example: "1100-148" },
};

export function isPostalCode(value: string, country: Country) {
  return new RegExp(`^${postalCodes[country].pattern}$`).test(value);
}

export const postalCodeError = (country: Country) =>
  `Escribe un código postal válido, por ejemplo ${postalCodes[country].example}.`;

export function readAddress(formData: FormData): Address {
  const read = (name: string) => {
    const value = formData.get(name);
    if (typeof value !== "string") return "";
    // Una sola línea y sin caracteres que la base de datos no admite.
    return value
      .replaceAll(/\s+/g, " ")
      .replaceAll(/\p{Cc}/gu, "")
      .trim();
  };
  return {
    street: read("street"),
    unit: read("unit"),
    postalCode: read("postalCode"),
    city: read("city"),
  };
}

/** Lo que falta o sobra. El formato del código postal depende del país. */
export function findAddressError({ street, unit, postalCode, city }: Address) {
  if (!street || street.length > ADDRESS_LIMITS.street) {
    return "Escribe la calle y el número.";
  }
  if (unit.length > ADDRESS_LIMITS.unit) {
    return `El piso y la puerta no pueden superar los ${ADDRESS_LIMITS.unit} caracteres.`;
  }
  if (!postalCode) return "Escribe el código postal.";
  if (!city || city.length > ADDRESS_LIMITS.city)
    return "Escribe el municipio.";
  return null;
}

/** «Calle Mayor 1, 2.º B, 28013 Madrid», o `null` si no está completa. */
export function formatAddress({
  street,
  unit,
  postalCode,
  city,
}: StoredAddress) {
  if (!street || !postalCode || !city) return null;
  return [street, unit, `${postalCode} ${city}`].filter(Boolean).join(", ");
}
