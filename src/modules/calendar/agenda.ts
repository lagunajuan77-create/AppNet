import "server-only";
import { notFound } from "next/navigation";
import { addressSelect } from "@/modules/bookings/address";
import { addDays, toLocal } from "@/modules/bookings/local-date";
import { requireMembership } from "@/modules/identity/businesses";
import { getPrisma } from "@/server/database/client";
import { getPeriod, readDate, type View } from "./periods";

type Membership = Awaited<ReturnType<typeof requireMembership>>;

/** El propietario ve todas las visitas; el resto, solo las suyas. */
function visibleTo({ businessId, userId, role }: Membership) {
  return { businessId, ...(role !== "OWNER" && { assigneeId: userId }) };
}

/** Las visitas de una semana o de un mes, agrupadas por día del negocio. */
export async function getAgenda(slug: string, view: View, value: unknown) {
  const membership = await requireMembership(slug);
  const { timeZone } = membership.business;
  const date = readDate(value, timeZone);
  const period = getPeriod(view, date);

  // Con un día de margen: cada visita va al día que marca su hora local.
  const visits = await getPrisma().appointment.findMany({
    where: {
      ...visibleTo(membership),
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
  const prisma = getPrisma();
  const visit = await prisma.appointment.findFirst({
    where: { id, ...visibleTo(membership) },
    select: {
      startsAt: true,
      durationMinutes: true,
      cleaningType: true,
      requestId: true,
      assignee: { select: { name: true } },
      customer: { select: { name: true, phone: true } },
      request: { select: { area: true, details: true, ...addressSelect } },
      series: { select: { frequency: true, days: true } },
    },
  });
  if (!visit) notFound();
  // Los pagos ni siquiera se consultan para quien no es propietario.
  const payment = isOwner
    ? await prisma.payment.findUnique({
        where: { appointmentId: id },
        select: {
          amountCents: true,
          currency: true,
          method: true,
          status: true,
        },
      })
    : null;
  return { ...visit, isOwner, payment, timeZone: membership.business.timeZone };
}
