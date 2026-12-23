import "server-only";
import type { Prisma } from "@/generated/prisma/client";

const prefixes: Record<string, string> = { "Europe/Lisbon": "351" };
const DEFAULT_PREFIX = "34";
const LOCAL_LENGTH = 9;

/**
 * Reconoce como iguales «600 111 222» y «+34 600 111 222». Sin prefijo, se
 * supone el del país del negocio.
 */
export function getPhoneKey(phone: string, timeZone: string) {
  const digits = phone.replaceAll(/\D/g, "");
  if (phone.trim().startsWith("+")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  return digits.length === LOCAL_LENGTH
    ? `${prefixes[timeZone] ?? DEFAULT_PREFIX}${digits}`
    : digits;
}

/** Usa la ficha que ya existe en el negocio, sin cambiarla, o crea una. */
export async function linkCustomer(
  tx: Prisma.TransactionClient,
  data: { businessId: string; name: string; phone: string; phoneKey: string },
) {
  const { businessId, phoneKey } = data;
  return tx.customer.upsert({
    where: { businessId_phoneKey: { businessId, phoneKey } },
    update: {},
    create: data,
    select: { id: true },
  });
}
