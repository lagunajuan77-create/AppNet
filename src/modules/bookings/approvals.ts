import "server-only";
import { notFound } from "next/navigation";
import { findConflict, lockBusiness } from "@/modules/calendar/availability";
import { getPhoneKey, linkCustomer } from "@/modules/clients/customers";
import { requireOwnedBusiness } from "@/modules/identity/businesses";
import { requireUser } from "@/modules/identity/session";
import { getPrisma } from "@/server/database/client";
import { requestDateRange, toInstant } from "./local-date";
import type { PaymentMethod } from "./options";

type Conflict = NonNullable<Awaited<ReturnType<typeof findConflict>>>;

export type ApprovalResult =
  | { type: "done" }
  | { type: "already-resolved" }
  | { type: "invalid-date" }
  | { type: "invalid-person" }
  | { type: "conflict"; conflict: Conflict; timeZone: string };

export type Approval = {
  date: string;
  time: string;
  durationMinutes: number;
  amountCents: number;
  method: PaymentMethod;
  /** Solo se usa en modo equipo; `null` la deja sin asignar. */
  assigneeId: string | null;
};

/** Una solicitud del negocio con todo lo que hace falta para resolverla. */
export async function getRequest(slug: string, id: string) {
  const { id: businessId } = await requireOwnedBusiness(slug);
  const prisma = getPrisma();
  const [business, request, members] = await Promise.all([
    prisma.business.findUniqueOrThrow({
      where: { id: businessId },
      select: { name: true, workMode: true, timeZone: true, currency: true },
    }),
    prisma.bookingRequest.findFirst({
      where: { id, businessId },
      select: {
        id: true,
        status: true,
        name: true,
        phone: true,
        email: true,
        cleaningType: true,
        area: true,
        preferredDate: true,
        preferredTime: true,
        details: true,
        createdAt: true,
        resolvedAt: true,
        appointments: {
          select: {
            id: true,
            startsAt: true,
            durationMinutes: true,
            assigneeId: true,
            assignee: { select: { name: true } },
            customer: { select: { name: true } },
            payment: {
              select: { amountCents: true, currency: true, method: true },
            },
          },
        },
      },
    }),
    prisma.membership.findMany({
      where: { businessId },
      select: { userId: true, user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  if (!request) notFound();

  const phoneKey = getPhoneKey(request.phone, business.timeZone);
  const customer = await prisma.customer.findUnique({
    where: { businessId_phoneKey: { businessId, phoneKey } },
    select: { name: true },
  });
  const { appointments, ...data } = request;
  return {
    business,
    request: data,
    appointment: appointments[0] ?? null,
    customer,
    phoneKey,
    members: members.map(({ userId, user }) => ({
      id: userId,
      name: user.name,
    })),
  };
}

/** Crea la cita, su pago pendiente y la ficha del cliente; o nada. */
export async function approveRequest(
  slug: string,
  id: string,
  { date, time, durationMinutes, amountCents, method, ...rest }: Approval,
): Promise<ApprovalResult> {
  const user = await requireUser();
  const { id: businessId } = await requireOwnedBusiness(slug);

  return getPrisma().$transaction(async (tx) => {
    await lockBusiness(tx, businessId);
    const request = await tx.bookingRequest.findFirst({
      where: { id, businessId },
    });
    if (!request) notFound();
    if (request.status !== "PENDING") return { type: "already-resolved" };

    const { workMode, timeZone, currency } =
      await tx.business.findUniqueOrThrow({ where: { id: businessId } });
    const startsAt = toInstant(`${date}T${time}`, timeZone);
    if (
      !startsAt ||
      startsAt <= new Date() ||
      date > requestDateRange(timeZone).max
    ) {
      return { type: "invalid-date" };
    }

    // Quien trabaja por su cuenta hace todas sus visitas.
    const assigneeId = workMode === "TEAM" ? rest.assigneeId : user.id;
    if (
      assigneeId &&
      !(await tx.membership.count({
        where: { businessId, userId: assigneeId },
      }))
    ) {
      return { type: "invalid-person" };
    }
    const visit = { businessId, assigneeId, startsAt, durationMinutes };
    const conflict = await findConflict(tx, { ...visit, workMode });
    if (conflict) return { type: "conflict", conflict, timeZone };

    const { name, phone, cleaningType } = request;
    const customer = await linkCustomer(tx, {
      businessId,
      name,
      phone,
      phoneKey: getPhoneKey(phone, timeZone),
    });
    const appointment = await tx.appointment.create({
      data: { ...visit, requestId: id, customerId: customer.id, cleaningType },
      select: { id: true },
    });
    await tx.payment.create({
      data: {
        businessId,
        appointmentId: appointment.id,
        amountCents,
        currency,
        method,
      },
    });
    await tx.bookingRequest.update({
      where: { id },
      data: {
        status: "ACCEPTED",
        resolvedAt: new Date(),
        resolvedById: user.id,
      },
    });
    return { type: "done" };
  });
}

/** No crea nada. Si ya estaba resuelta, no la cambia. */
export async function rejectRequest(slug: string, id: string) {
  const user = await requireUser();
  const { id: businessId } = await requireOwnedBusiness(slug);
  await getPrisma().$transaction(async (tx) => {
    await lockBusiness(tx, businessId);
    await tx.bookingRequest.updateMany({
      where: { id, businessId, status: "PENDING" },
      data: {
        status: "REJECTED",
        resolvedAt: new Date(),
        resolvedById: user.id,
      },
    });
  });
}

/** Cambia quién hace una visita ya aprobada. Solo en modo equipo. */
export async function assignAppointment(
  slug: string,
  id: string,
  assigneeId: string | null,
): Promise<ApprovalResult> {
  const { id: businessId } = await requireOwnedBusiness(slug);
  return getPrisma().$transaction(async (tx) => {
    await lockBusiness(tx, businessId);
    const appointment = await tx.appointment.findFirst({
      where: { id, businessId },
      select: {
        startsAt: true,
        durationMinutes: true,
        business: { select: { workMode: true, timeZone: true } },
      },
    });
    if (!appointment) notFound();
    const { business, ...visit } = appointment;
    if (
      business.workMode !== "TEAM" ||
      (assigneeId &&
        !(await tx.membership.count({
          where: { businessId, userId: assigneeId },
        })))
    ) {
      return { type: "invalid-person" };
    }
    const conflict = await findConflict(tx, {
      ...visit,
      businessId,
      assigneeId,
      workMode: business.workMode,
      exceptId: id,
    });
    if (conflict) {
      return { type: "conflict", conflict, timeZone: business.timeZone };
    }
    await tx.appointment.update({ where: { id }, data: { assigneeId } });
    return { type: "done" };
  });
}

const RESOLVED_SIZE = 20;

/** Próximas visitas sin asignar y últimas solicitudes resueltas. */
export async function listResolved(slug: string) {
  const { id: businessId } = await requireOwnedBusiness(slug);
  const prisma = getPrisma();
  const [unassigned, resolved] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        businessId,
        assigneeId: null,
        requestId: { not: null },
        startsAt: { gt: new Date() },
        business: { workMode: "TEAM" },
      },
      select: {
        requestId: true,
        startsAt: true,
        customer: { select: { name: true } },
      },
      orderBy: { startsAt: "asc" },
    }),
    prisma.bookingRequest.findMany({
      where: { businessId, status: { not: "PENDING" } },
      select: { id: true, name: true, status: true },
      orderBy: { resolvedAt: "desc" },
      take: RESOLVED_SIZE,
    }),
  ]);
  return { unassigned, resolved };
}
