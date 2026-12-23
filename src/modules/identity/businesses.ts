import "server-only";
import { randomBytes } from "node:crypto";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getPrisma } from "@/server/database/client";
import { requireUser } from "./session";

export const BUSINESS_NAME_MAX_LENGTH = 80;

function createSlug(name: string) {
  const base = name
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replaceAll(/^-+|-+$/g, "");
  return `${base || "negocio"}-${randomBytes(4).toString("hex")}`;
}

/** Negocios de la persona que ha entrado; nunca los de otras. */
export async function listOwnBusinesses() {
  const user = await requireUser();
  return getPrisma().business.findMany({
    where: { memberships: { some: { userId: user.id } } },
    select: {
      name: true,
      slug: true,
      primaryColor: true,
      accentColor: true,
      logoKey: true,
    },
    orderBy: { createdAt: "asc" },
  });
}

/** Devuelve `null` tanto si no existe como si la persona no pertenece a él. */
export const getOwnBusiness = cache(async (slug: string) => {
  const user = await requireUser();
  const membership = await getPrisma().membership.findFirst({
    where: { userId: user.id, business: { slug } },
    select: {
      role: true,
      business: {
        select: {
          name: true,
          slug: true,
          workMode: true,
          phone: true,
          currency: true,
          timeZone: true,
          country: true,
          primaryColor: true,
          accentColor: true,
          logoKey: true,
          isPublished: true,
          showPhone: true,
        },
      },
    },
  });
  return membership && { ...membership.business, role: membership.role };
});

/** Cualquiera del negocio, con su papel; para el resto es como si no existiera. */
export async function requireMembership(slug: string) {
  const { id: userId } = await requireUser();
  const membership = await getPrisma().membership.findFirst({
    where: { userId, business: { slug } },
    select: {
      businessId: true,
      role: true,
      business: { select: { timeZone: true } },
    },
  });
  if (!membership) notFound();
  return { ...membership, userId };
}

/** Solo quien es propietario; para el resto es como si no existiera. */
export async function requireOwnedBusiness(slug: string) {
  const user = await requireUser();
  const membership = await getPrisma().membership.findFirst({
    where: { userId: user.id, role: "OWNER", business: { slug } },
    select: { businessId: true },
  });
  if (!membership) notFound();
  return { id: membership.businessId };
}

/** Crea el primer negocio. Si la persona ya tiene uno, no crea otro. */
export async function createFirstBusiness(name: string) {
  const user = await requireUser();
  await getPrisma().$transaction(async (tx) => {
    // Bloquea a la persona para que un doble envío no cree dos negocios.
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${user.id}::uuid FOR UPDATE`;
    if (await tx.membership.findFirst({ where: { userId: user.id } })) return;
    await tx.business.create({
      data: {
        name,
        slug: createSlug(name),
        currency: "EUR",
        timeZone: "Europe/Madrid",
        memberships: { create: { userId: user.id, role: "OWNER" } },
      },
    });
  });
}
