import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import {
  getOwnBusiness,
  requireOwnedBusiness,
} from "@/modules/identity/businesses";
import { getPrisma } from "@/server/database/client";
import { getStorage } from "@/server/integrations/storage";
import type { LogoExtension } from "./logo-file";
import type { Country, WorkMode } from "./options";

type Brand = { name: string; primaryColor: string; accentColor: string };

type Settings = {
  workMode: WorkMode;
  phone: string | null;
  currency: string;
  timeZone: string;
  country: Country;
};

type LogoChange =
  | { type: "keep" }
  | { type: "remove" }
  | { type: "replace"; content: Uint8Array; extension: LogoExtension };

export async function getEditableBusiness(slug: string) {
  const business = await getOwnBusiness(slug);
  return business?.role === "OWNER" ? business : null;
}

export async function updateSettings(slug: string, settings: Settings) {
  const { id } = await requireOwnedBusiness(slug);
  await getPrisma().business.update({ where: { id }, data: settings });
}

export async function updateBrand(
  slug: string,
  brand: Brand,
  logo: LogoChange,
) {
  const { id } = await requireOwnedBusiness(slug);
  if (logo.type === "keep") {
    await getPrisma().business.update({ where: { id }, data: brand });
    return;
  }

  const storage = getStorage();
  let logoKey: string | null = null;
  if (logo.type === "replace") {
    logoKey = `logos/${id}/${randomUUID()}.${logo.extension}`;
    await storage.save(logoKey, logo.content);
  }

  let previousKey: string | null;
  try {
    previousKey = await getPrisma().$transaction((tx) =>
      replaceLogoKey(tx, id, { ...brand, logoKey }),
    );
  } catch (error) {
    if (logoKey) await removeQuietly(logoKey);
    throw error;
  }
  // Se borra al final: si algo falla antes, el logo anterior sigue intacto.
  if (previousKey) await removeQuietly(previousKey);
}

async function replaceLogoKey(
  tx: Prisma.TransactionClient,
  id: string,
  data: Brand & { logoKey: string | null },
) {
  // Bloquea el negocio para que dos cambios a la vez no dejen logos sueltos.
  const [previous] = await tx.$queryRaw<{ logoKey: string | null }[]>`
    SELECT "logoKey" FROM "Business" WHERE "id" = ${id}::uuid FOR UPDATE`;
  await tx.business.update({ where: { id }, data });
  return previous.logoKey;
}

async function removeQuietly(key: string) {
  try {
    await getStorage().remove(key);
  } catch {
    console.error("No se pudo borrar un logo que ya no se usa:", key);
  }
}
