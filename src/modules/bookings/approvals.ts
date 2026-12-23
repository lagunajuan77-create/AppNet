import "server-only";
import { notFound } from "next/navigation";
import { findConflicts, lockBusiness } from "@/modules/calendar/availability";
import { getPhoneKey, linkCustomer } from "@/modules/clients/customers";
import { requireOwnedBusiness } from "@/modules/identity/businesses";
import { requireUser } from "@/modules/identity/session";
import { getPrisma } from "@/server/database/client";
import { addressSelect, formatAddress } from "./address";
import { requestDateRange, toInstant } from "./local-date";
import type { PaymentMethod } from "./options";
import { firstVisit, isRule, seriesDates, seriesKey } from "./recurrence";

type Conflict = Awaited<ReturnType<typeof findConflicts>>[number];

export type ApprovalResult =
  | { type: "done" }
  | { type: "already-resolved" }
  | { type: "missing-address" }
  | { type: "invalid-date" }
  | { type: "invalid-days" }
  | { type: "invalid-end" }
  | { type: "dates-changed" }
  | { type: "missing-hour"; date: string }
  | { type: "person-required" }
  | { type: "invalid-person" }
  | { type: "conflict"; conflicts: Conflict[]; timeZone: string };

export type Approval = {
  date: string;
  time: string;
  durationMinutes: number;
  amountCents: number;
  method: PaymentMethod;
  /** Solo se usa en modo equipo; `null` deja sin asignar una puntual. */
  assigneeId: string | null;
  /** Solo se usan si la solicitud es recurrente. */
  days: number[];
  until: string;
  /** Las fechas que ha visto el propietario, según `seriesKey`. */
  reviewed: string;
};

/** Una solicitud del negocio con todo lo que hace falta para resolverla. */
export async function getRequest(slug: string, id: string) {
  const { id: businessId } = await requireOwnedBusiness(slug);
  const prisma = getPrisma();
  const [business, request, members] = await Promise.all([
    prisma.business.findUniqueOrThrow({
      where: { id: businessId },
      select: {
        name: true,
        workMode: true,
        timeZone: true,
        currency: true,
        country: true,
      },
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
        ...addressSelect,
        preferredDate: true,
        preferredTime: true,
        frequency: true,
        repeatDays: true,
        repeatUntil: true,
        series: { select: { frequency: true, days: true } },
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
          orderBy: { startsAt: "asc" },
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
    appointments,
    customer,
    phoneKey,
    members: members.map(({ userId, user }) => ({
      id: userId,
      name: user.name,
    })),
  };
}

/**
 * Crea la cita, o todas las de la serie, con un pago pendiente cada una y la
 * ficha del cliente; o nada.
 */
export async function approveRequest(
  slug: string,
  id: string,
  {
    date,
    time,
    days,
    until,
    reviewed,
    durationMinutes,
    amountCents,
    method,
    ...rest
  }: Approval,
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
    // Sin ella, nadie sabría dónde hacer la visita.
    if (!formatAddress(request)) return { type: "missing-address" };
    const { frequency } = request;

    const { workMode, timeZone, currency } =
      await tx.business.findUniqueOrThrow({ where: { id: businessId } });
    const rule = frequency && { frequency, days };
    if (rule && !isRule(rule)) return { type: "invalid-days" };
    // Si es recurrente, la fecha es desde cuándo: cuenta la primera visita.
    const firstDay = rule ? firstVisit(rule, date) : date;
    const first = toInstant(`${firstDay}T${time}`, timeZone);
    if (
      !first ||
      first <= new Date() ||
      date > requestDateRange(timeZone).max
    ) {
      return { type: "invalid-date" };
    }
    const starts = [first];
    if (rule) {
      const visits = seriesDates(rule, date, until);
      if (!visits.length) return { type: "invalid-end" };
      if (reviewed !== seriesKey(rule, date, until)) {
        return { type: "dates-changed" };
      }
      for (const day of visits.slice(1)) {
        const start = toInstant(`${day}T${time}`, timeZone);
        if (!start) return { type: "missing-hour", date: day };
        starts.push(start);
      }
    }

    // Quien trabaja por su cuenta hace todas sus visitas.
    const assigneeId = workMode === "TEAM" ? rest.assigneeId : user.id;
    // Sin una persona no se podrían comprobar las fechas de la serie.
    if (frequency && !assigneeId) return { type: "person-required" };
    if (
      assigneeId &&
      !(await tx.membership.count({
        where: { businessId, userId: assigneeId },
      }))
    ) {
      return { type: "invalid-person" };
    }
    const visit = { businessId, assigneeId, durationMinutes };
    const conflicts = await findConflicts(tx, { ...visit, starts, workMode });
    if (conflicts.length) return { type: "conflict", conflicts, timeZone };

    const { name, phone, cleaningType } = request;
    const customer = await linkCustomer(tx, {
      businessId,
      name,
      phone,
      phoneKey: getPhoneKey(phone, timeZone),
    });
    const series =
      frequency &&
      (await tx.appointmentSeries.create({
        data: {
          businessId,
          requestId: id,
          frequency,
          days,
          startsOn: new Date(`${firstDay}T00:00:00Z`),
          time,
          endsOn: new Date(`${until}T00:00:00Z`),
        },
        select: { id: true },
      }));
    const appointments = await tx.appointment.createManyAndReturn({
      data: starts.map((startsAt) => ({
        ...visit,
        startsAt,
        requestId: id,
        seriesId: series?.id,
        customerId: customer.id,
        cleaningType,
      })),
      select: { id: true },
    });
    await tx.payment.createMany({
      data: appointments.map((appointment) => ({
        businessId,
        appointmentId: appointment.id,
        amountCents,
        currency,
        method,
      })),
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

/** Cambia quién hace una visita puntual aprobada. Solo en modo equipo. */
export async function assignAppointment(
  slug: string,
  id: string,
  assigneeId: string | null,
): Promise<ApprovalResult> {
  const { id: businessId } = await requireOwnedBusiness(slug);
  return getPrisma().$transaction(async (tx) => {
    await lockBusiness(tx, businessId);
    const appointment = await tx.appointment.findFirst({
      // Las visitas de una serie se cambiarán desde la agenda (etapa 3).
      where: { id, businessId, seriesId: null },
      select: {
        startsAt: true,
        durationMinutes: true,
        business: { select: { workMode: true, timeZone: true } },
      },
    });
    if (!appointment) notFound();
    const { business, startsAt, durationMinutes } = appointment;
    if (
      business.workMode !== "TEAM" ||
      (assigneeId &&
        !(await tx.membership.count({
          where: { businessId, userId: assigneeId },
        })))
    ) {
      return { type: "invalid-person" };
    }
    const conflicts = await findConflicts(tx, {
      starts: [startsAt],
      durationMinutes,
      businessId,
      assigneeId,
      workMode: business.workMode,
      exceptId: id,
    });
    if (conflicts.length) {
      return { type: "conflict", conflicts, timeZone: business.timeZone };
    }
    await tx.appointment.update({ where: { id }, data: { assigneeId } });
    return { type: "done" };
  });
}

const RESOLVED_SIZE = 20;

/** Solicitudes con próximas visitas sin asignar, y últimas solicitudes resueltas. */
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
      // De cada serie, solo la primera que falta.
      distinct: ["requestId"],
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
