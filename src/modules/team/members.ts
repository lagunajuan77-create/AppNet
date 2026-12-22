import "server-only";
import { requireOwnedBusiness } from "@/modules/identity/businesses";
import { getPrisma } from "@/server/database/client";

/** Personas e invitaciones vigentes. Solo para el propietario. */
export async function getTeam(slug: string) {
  const { id: businessId } = await requireOwnedBusiness(slug);
  const prisma = getPrisma();
  const [business, members, invitations] = await Promise.all([
    prisma.business.findUniqueOrThrow({
      where: { id: businessId },
      select: { workMode: true, timeZone: true },
    }),
    prisma.membership.findMany({
      where: { businessId },
      select: {
        id: true,
        role: true,
        user: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.invitation.findMany({
      where: { businessId, expiresAt: { gt: new Date() } },
      select: { id: true, email: true, expiresAt: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  return { ...business, members, invitations };
}

/** Quita el acceso, no la cuenta. Nunca quita a un propietario. */
export async function removeMember(slug: string, id: string) {
  const { id: businessId } = await requireOwnedBusiness(slug);
  await getPrisma().membership.deleteMany({
    where: { id, businessId, role: "MEMBER" },
  });
}
