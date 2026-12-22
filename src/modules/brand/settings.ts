import "server-only";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import type { Prisma } from "@/generated/prisma/client";
import { getOwnBusiness } from "@/modules/identity/businesses";
import { requireUser } from "@/modules/identity/session";
import { getPrisma } from "@/server/database/client";
import { getStorage } from "@/server/integrations/storage";
import type { LogoExtension } from "./logo-file";
import type { WorkMode } from "./options";

type Brand = { name: string; primaryColor: string; accentColor: string };

type Settings = {
  workMode: WorkMode;
  phone: string | null;
  currency: string;
  timeZone: string;
};

type LogoChange =
  | { type: "keep" }
  | { type: "remove" }
  | { type: "replace"; content: Uint8Array; extension: LogoExtension };

/** Solo quien es propietario; para el resto es como si no existiera. */
async function requireOwnedBusinessId(slug: string) {
  const user = await requireUser();
  const membership = await getPrisma().membership.findFirst({
    where: { userId: user.id, role: "OWNER", business: { slug } },
    select: { businessId: true },
  });
  if (!membership) notFound();
  return membership.businessId;
}

export async function getEditableBusiness(slug: string) {
  const business = await getOwnBusiness(slug);
  return business?.role === "OWNER" ? business : null;
}

export async function updateSettings(slug: string, settings: Settings) {
  const id = await requireOwnedBusinessId(slug);
  await getPrisma().business.update({ where: { id }, data: settings });
}

export async function updateBrand(
  slug: string,
  brand: Brand,
  logo: LogoChange,
) {
  const id = await requireOwnedBusinessId(slug);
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
