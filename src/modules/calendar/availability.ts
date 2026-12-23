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
 * Busca, para cada momento, una visita activa que se solape. En modo individual
 * cuentan todas las del negocio; en modo equipo, solo las de esa persona.
 * Requiere `lockBusiness`.
 */
export async function findConflicts(
  tx: Prisma.TransactionClient,
  visit: {
    businessId: string;
    workMode: WorkMode;
    assigneeId: string | null;
    /** Cuándo empieza cada visita, en orden. */
    starts: Date[];
    durationMinutes: number;
    /** La propia visita, si ya existe. */
    exceptId?: string;
  },
) {
  const { businessId, workMode, assigneeId, starts, exceptId } = visit;
  if (!starts.length || (workMode === "TEAM" && !assigneeId)) return [];
  const duration = visit.durationMinutes * MINUTE;

  const near = await tx.appointment.findMany({
    where: {
      businessId,
      status: "ACTIVE",
      ...(workMode === "TEAM" && { assigneeId }),
      ...(exceptId && { id: { not: exceptId } }),
      // Ninguna visita dura un día entero: las anteriores ya han terminado.
      startsAt: {
        gt: new Date(starts[0].getTime() - DAY),
        lt: new Date(starts.at(-1)!.getTime() + duration),
      },
    },
    select: {
      startsAt: true,
      durationMinutes: true,
      customer: { select: { name: true } },
    },
    orderBy: { startsAt: "asc" },
  });
  const others = near.map(({ startsAt, durationMinutes, customer }) => ({
    customerName: customer.name,
    startsAt,
    endsAt: new Date(startsAt.getTime() + durationMinutes * MINUTE),
  }));
  return starts.flatMap((start) => {
    const end = new Date(start.getTime() + duration);
    const conflict = others.find(
      (other) => other.startsAt < end && other.endsAt > start,
    );
    return conflict ? [conflict] : [];
  });
}
