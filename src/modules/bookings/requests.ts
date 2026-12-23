import "server-only";
import { cache } from "react";
import { Prisma } from "@/generated/prisma/client";
import { requireOwnedBusiness } from "@/modules/identity/businesses";
import { getPrisma } from "@/server/database/client";
import { consumeLimit } from "@/server/security/rate-limit";
import { localNow, requestDateRange } from "./local-date";
import type { CleaningType } from "./options";
import { firstVisit, seriesDates, type Rule } from "./recurrence";

const HOUR = 60 * 60;
const CLIENT_LIMIT = { max: 5, seconds: HOUR };
const BUSINESS_LIMIT = { max: 30, seconds: HOUR };
const INBOX_SIZE = 100;

export type NewRequest = {
  /** Se crea con el formulario: identifica un envío aunque se repita. */
  submissionId: string;
  name: string;
  phone: string;
  email: string | null;
  cleaningType: CleaningType;
  area: string;
  date: string;
  time: string;
  /** `null` si es puntual. */
  repeat: (Rule & { until: string }) | null;
  details: string | null;
};

export type SubmitResult =
  | "sent"
  | "unavailable"
  | "invalid-date"
  | "invalid-end"
  | "too-many"
  | "already-sent";

/** Guarda una solicitud pendiente. No crea clientes, citas ni pagos. */
export async function submitRequest(
  slug: string,
  clientAddress: string,
  { date, time, repeat, ...request }: NewRequest,
): Promise<SubmitResult> {
  const prisma = getPrisma();
  const business = await prisma.business.findFirst({
    where: { slug, isPublished: true },
    select: { id: true, timeZone: true },
  });
  if (!business) return "unavailable";
  const { id: businessId, timeZone } = business;

  const data = {
    ...request,
    businessId,
    preferredDate: new Date(`${date}T00:00:00Z`),
    preferredTime: time,
    frequency: repeat?.frequency ?? null,
    repeatDays: repeat?.days ?? [],
    repeatUntil: repeat && new Date(`${repeat.until}T00:00:00Z`),
  };
  const repeated = await findRepeated(data);
  if (repeated) return repeated;

  // Si es recurrente, la fecha es desde cuándo: cuenta la primera visita.
  const first = repeat ? firstVisit(repeat, date) : date;
  if (
    !first ||
    `${first}T${time}` <= localNow(timeZone) ||
    date > requestDateRange(timeZone).max
  ) {
    return "invalid-date";
  }
  if (repeat && !seriesDates(repeat, date, repeat.until).length) {
    return "invalid-end";
  }
  if (
    !(await consumeLimit(
      "solicitud-cliente",
      `${businessId}:${clientAddress}`,
      CLIENT_LIMIT,
    )) ||
    !(await consumeLimit("solicitud-negocio", businessId, BUSINESS_LIMIT))
  ) {
    return "too-many";
  }

  try {
    await prisma.bookingRequest.create({ data });
  } catch (error) {
    // Un doble clic puede llegar a la vez que el primer envío.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return (await findRepeated(data)) ?? "already-sent";
    }
    throw error;
  }
  return "sent";
}

/** Repetir lo mismo cuenta como enviado; cambiarlo exige un envío nuevo. */
async function findRepeated(
  data: Prisma.BookingRequestUncheckedCreateInput & { repeatDays: number[] },
): Promise<SubmitResult | null> {
  const { submissionId } = data;
  const prisma = getPrisma();
  const exists = await prisma.bookingRequest.count({ where: { submissionId } });
  if (!exists) return null;
  const same = await prisma.bookingRequest.count({
    where: {
      ...(data as Prisma.BookingRequestWhereInput),
      repeatDays: { equals: data.repeatDays },
    },
  });
  return same ? "sent" : "already-sent";
}

/** Solicitudes pendientes, las más recientes primero. Solo el propietario. */
export async function listPendingRequests(slug: string) {
  const { id: businessId } = await requireOwnedBusiness(slug);
  const prisma = getPrisma();
  const where = { businessId, status: "PENDING" } as const;
  const [{ timeZone }, total, requests] = await Promise.all([
    prisma.business.findUniqueOrThrow({
      where: { id: businessId },
      select: { timeZone: true },
    }),
    prisma.bookingRequest.count({ where }),
    prisma.bookingRequest.findMany({
      where,
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        cleaningType: true,
        area: true,
        preferredDate: true,
        preferredTime: true,
        frequency: true,
        repeatDays: true,
        repeatUntil: true,
        details: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: INBOX_SIZE,
    }),
  ]);
  return { timeZone, total, requests };
}

/** Para el punto rojo. Solo el propietario. */
export const countPendingRequests = cache(async (slug: string) => {
  const { id: businessId } = await requireOwnedBusiness(slug);
  return getPrisma().bookingRequest.count({
    where: { businessId, status: "PENDING" },
  });
});
