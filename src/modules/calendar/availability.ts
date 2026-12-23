import "server-only";
import type { Prisma, WorkMode } from "@/generated/prisma/client";

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/**
 * Hace esperar a cualquier otra operación sobre la agenda de este negocio,
 * para que dos a la vez no ocupen el mismo hueco.
 */
export async function lockBusiness(
  tx: Prisma.TransactionClient,
  businessId: string,
) {
  await tx.$queryRaw`SELECT "id" FROM "Business" WHERE "id" = ${businessId}::uuid FOR UPDATE`;
}

/**
 * Busca una visita que se solape. En modo individual cuentan todas las del
 * negocio; en modo equipo, solo las de esa persona. Requiere `lockBusiness`.
 */
export async function findConflict(
  tx: Prisma.TransactionClient,
  visit: {
    businessId: string;
    workMode: WorkMode;
    assigneeId: string | null;
    startsAt: Date;
    durationMinutes: number;
    /** La propia visita, si ya existe. */
    exceptId?: string;
  },
) {
  const { businessId, workMode, assigneeId, startsAt, exceptId } = visit;
  if (workMode === "TEAM" && !assigneeId) return null;
  const start = startsAt.getTime();
  const end = start + visit.durationMinutes * MINUTE;

  const near = await tx.appointment.findMany({
    where: {
      businessId,
      ...(workMode === "TEAM" && { assigneeId }),
      ...(exceptId && { id: { not: exceptId } }),
      // Ninguna visita dura un día entero: las anteriores ya han terminado.
      startsAt: { gt: new Date(start - DAY), lt: new Date(end) },
    },
    select: {
      startsAt: true,
      durationMinutes: true,
      customer: { select: { name: true } },
    },
    orderBy: { startsAt: "asc" },
  });
  const conflict = near.find(
    (other) =>
      other.startsAt.getTime() + other.durationMinutes * MINUTE > start,
  );
  return (
    conflict && {
      customerName: conflict.customer.name,
      startsAt: conflict.startsAt,
      endsAt: new Date(
        conflict.startsAt.getTime() + conflict.durationMinutes * MINUTE,
      ),
    }
  );
}
