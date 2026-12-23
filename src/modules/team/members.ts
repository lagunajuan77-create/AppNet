import "server-only";
import { lockBusiness } from "@/modules/calendar/availability";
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

/**
 * Quita el acceso, no la cuenta, y deja sin asignar sus próximas visitas.
 * Nunca quita a un propietario.
 */
export async function removeMember(slug: string, id: string) {
  const { id: businessId } = await requireOwnedBusiness(slug);
  await getPrisma().$transaction(async (tx) => {
    // Espera a cualquier aprobación en curso, que podría asignarle otra visita.
    await lockBusiness(tx, businessId);
    const membership = await tx.membership.findFirst({
      where: { id, businessId, role: "MEMBER" },
      select: { userId: true },
    });
    if (!membership) return;
    await tx.membership.delete({ where: { id } });
    await tx.appointment.updateMany({
      where: {
        businessId,
        assigneeId: membership.userId,
        status: "ACTIVE",
        startsAt: { gt: new Date() },
      },
      data: { assigneeId: null },
    });
  });
}
