import "server-only";
import { notFound } from "next/navigation";
import {
  requestDateRange,
  toInstant,
  toLocal,
} from "@/modules/bookings/local-date";
import { requireOwnedBusiness } from "@/modules/identity/businesses";
import { getPrisma } from "@/server/database/client";
import { findConflicts, lockBusiness } from "./availability";

type Conflict = Awaited<ReturnType<typeof findConflicts>>[number];

export type ChangeResult =
  | { type: "done"; moved: { from: Date; to: Date } | null }
  | { type: "cancelled" }
  | { type: "past" }
  | { type: "invalid-date" }
  | { type: "missing-hour"; date: string }
  | { type: "invalid-person" }
  | { type: "same-series" }
  | { type: "conflict"; conflicts: Conflict[]; timeZone: string };

/**
 * Cambia cuándo se hace una sola visita y quién la hace, o nada. No toca la
 * duración, el pago, la serie ni las demás visitas.
 */
export async function changeVisit(
  slug: string,
  id: string,
  {
    date,
    time,
    ...rest
  }: {
    date: string;
    time: string;
    /** Solo se usa en modo equipo; `null` la deja sin asignar. */
    assigneeId: string | null;
  },
): Promise<ChangeResult> {
  const { id: businessId } = await requireOwnedBusiness(slug);
  return getPrisma().$transaction(async (tx): Promise<ChangeResult> => {
    await lockBusiness(tx, businessId);
    const visit = await tx.appointment.findFirst({
      where: { id, businessId },
      select: {
        status: true,
        startsAt: true,
        durationMinutes: true,
        assigneeId: true,
        seriesId: true,
        business: { select: { workMode: true, timeZone: true } },
      },
    });
    if (!visit) notFound();
    const { startsAt, durationMinutes, seriesId } = visit;
    const { workMode, timeZone } = visit.business;
    const now = new Date();
    if (visit.status === "CANCELLED") return { type: "cancelled" };
    if (startsAt <= now) return { type: "past" };

    // Si no cambia, conserva el momento exacto: esa hora podría repetirse.
    const local = `${date}T${time}`;
    const isMoved = local !== toLocal(startsAt, timeZone);
    const start = isMoved ? toInstant(local, timeZone) : startsAt;
    if (!start) return { type: "missing-hour", date };
    if (isMoved && (start <= now || date > requestDateRange(timeZone).max)) {
      return { type: "invalid-date" };
    }

    const isTeam = workMode === "TEAM";
    const assigneeId = isTeam ? rest.assigneeId : visit.assigneeId;
    if (
      isTeam &&
      assigneeId &&
      !(await tx.membership.count({
        where: { businessId, userId: assigneeId },
      }))
    ) {
      return { type: "invalid-person" };
    }
    // Aunque las hagan personas distintas: sería la misma cita dos veces.
    if (
      isMoved &&
      seriesId &&
      (await tx.appointment.count({
        where: { seriesId, startsAt: start, status: "ACTIVE", id: { not: id } },
      }))
    ) {
      return { type: "same-series" };
    }
    const conflicts = await findConflicts(tx, {
      businessId,
      workMode,
      assigneeId,
      starts: [start],
      durationMinutes,
      exceptId: id,
    });
    if (conflicts.length) return { type: "conflict", conflicts, timeZone };

    await tx.appointment.update({
      where: { id },
      data: { startsAt: start, assigneeId },
    });
    return {
      type: "done",
      moved: isMoved ? { from: startsAt, to: start } : null,
    };
  });
}

/**
 * Cancela una sola visita y su pago, si seguía pendiente. No se deshace. También
 * sirve para una visita pasada que al final no se hizo.
 */
export async function cancelVisit(slug: string, id: string) {
  const { id: businessId } = await requireOwnedBusiness(slug);
  await getPrisma().$transaction(async (tx) => {
    await lockBusiness(tx, businessId);
    const { count } = await tx.appointment.updateMany({
      where: { id, businessId, status: "ACTIVE" },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });
    if (!count) return;
    await tx.payment.updateMany({
      where: { appointmentId: id, status: "PENDING" },
      data: { status: "CANCELLED" },
    });
  });
}
