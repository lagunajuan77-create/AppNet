import "server-only";
import { notFound } from "next/navigation";
import { addressSelect } from "@/modules/bookings/address";
import { addDays, toLocal } from "@/modules/bookings/local-date";
import { requireMembership } from "@/modules/identity/businesses";
import { getPrisma } from "@/server/database/client";
import { getPeriod, readDate, type View } from "./periods";

type Membership = Awaited<ReturnType<typeof requireMembership>>;

/**
 * El propietario ve todas las visitas y, si lo pide, las canceladas. El resto,
 * solo las suyas que siguen en pie.
 */
function visibleTo(
  { businessId, userId, role }: Membership,
  withCancelled: boolean,
) {
  if (role !== "OWNER") {
    return { businessId, assigneeId: userId, status: "ACTIVE" } as const;
  }
  return withCancelled
    ? { businessId }
    : ({ businessId, status: "ACTIVE" } as const);
}

/** Las visitas de una semana o de un mes, agrupadas por día del negocio. */
export async function getAgenda(
  slug: string,
  view: View,
  value: unknown,
  withCancelled: boolean,
) {
  const membership = await requireMembership(slug);
  const { timeZone } = membership.business;
  const date = readDate(value, timeZone);
  const period = getPeriod(view, date);

  // Con un día de margen: cada visita va al día que marca su hora local.
  const visits = await getPrisma().appointment.findMany({
    where: {
      ...visibleTo(membership, withCancelled),
      startsAt: {
        gte: new Date(`${addDays(period.days[0], -1)}T00:00:00Z`),
        lt: new Date(`${addDays(period.days.at(-1)!, 2)}T00:00:00Z`),
      },
    },
    select: {
      id: true,
      startsAt: true,
      durationMinutes: true,
      cleaningType: true,
      assigneeId: true,
      seriesId: true,
      status: true,
      assignee: { select: { name: true } },
      customer: { select: { name: true } },
    },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
  });
  const byDay = Map.groupBy(visits, ({ startsAt }) =>
    toLocal(startsAt, timeZone).slice(0, 10),
  );
  return {
    isOwner: membership.role === "OWNER",
    timeZone,
    date,
    today: readDate(null, timeZone),
    previous: period.previous,
    next: period.next,
    days: period.days.map((day) => ({
      date: day,
      visits: byDay.get(day) ?? [],
    })),
  };
}

/** Una visita. Si es de otra persona, es como si no existiera. */
export async function getVisit(slug: string, id: string) {
  const membership = await requireMembership(slug);
  const isOwner = membership.role === "OWNER";
  const visit = await getPrisma().appointment.findFirst({
    where: { id, ...visibleTo(membership, true) },
    select: {
      startsAt: true,
      durationMinutes: true,
      cleaningType: true,
      status: true,
      cancelledAt: true,
      requestId: true,
      assignee: { select: { name: true } },
      customer: { select: { name: true, phone: true } },
      request: { select: { area: true, details: true, ...addressSelect } },
      series: { select: { frequency: true, days: true } },
    },
  });
  if (!visit) notFound();
  const { timeZone } = membership.business;
  // Lo demás ni siquiera se consulta para quien no es propietario.
  const management = isOwner ? await getManagement(id) : null;
  const hasStarted = visit.startsAt <= new Date();
  return { ...visit, hasStarted, management, timeZone };
}

/** Lo que hace falta para cambiar una visita. Solo para el propietario. */
async function getManagement(id: string) {
  const { business, customer, request, ...rest } =
    await getPrisma().appointment.findUniqueOrThrow({
      where: { id },
      select: {
        assigneeId: true,
        customer: { select: { phoneKey: true } },
        request: { select: { email: true } },
        payment: {
          select: {
            amountCents: true,
            currency: true,
            method: true,
            status: true,
          },
        },
        business: {
          select: {
            name: true,
            workMode: true,
            memberships: {
              select: { userId: true, user: { select: { name: true } } },
              orderBy: { createdAt: "asc" },
            },
          },
        },
      },
    });
  return {
    ...rest,
    businessName: business.name,
    phoneKey: customer.phoneKey,
    email: request?.email ?? null,
    /** `null` en modo individual: no se elige persona. */
    people:
      business.workMode === "TEAM"
        ? Object.fromEntries(
            business.memberships.map(({ userId, user }) => [userId, user.name]),
          )
        : null,
  };
}
