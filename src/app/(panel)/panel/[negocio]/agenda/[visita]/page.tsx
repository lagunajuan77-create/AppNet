import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatAddress } from "@/modules/bookings/address";
import { toLocal } from "@/modules/bookings/local-date";
import {
  formatDay,
  formatRule,
  formatTimeRange,
} from "@/modules/bookings/messages";
import {
  cleaningTypes,
  formatDuration,
  paymentMethods,
} from "@/modules/bookings/options";
import { phoneLink } from "@/modules/brand/phone";
import { getVisit } from "@/modules/calendar/agenda";
import { formatMoney } from "@/modules/finance/money";
import styles from "../../business.module.css";
import inbox from "../../solicitudes/inbox.module.css";

export const metadata: Metadata = { title: "Visita · AppNet" };

const paymentStates = { PENDING: "Pendiente", PAID: "Cobrado" };

/** Solo consulta: los cambios llegan en la etapa 3B. */
export default async function VisitPage({
  params,
  searchParams,
}: PageProps<"/panel/[negocio]/agenda/[visita]">) {
  const { negocio: slug, visita: id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) notFound();
  const visit = await getVisit(slug, id);
  const { startsAt, durationMinutes, timeZone, isOwner, payment } = visit;
  const { customer, request, series } = visit;
  const address = request && formatAddress(request);
  const day = toLocal(startsAt, timeZone).slice(0, 10);
  const view = (await searchParams).vista === "mes" ? "mes" : "semana";

  return (
    <main className={styles.main}>
      <Link href={`/panel/${slug}/agenda?vista=${view}&fecha=${day}`}>
        Volver a la agenda
      </Link>
      <h1 className={styles.title}>Visita a {customer.name}</h1>
      <section className={styles.card}>
        <dl className={inbox.data}>
          <div>
            <dt>Fecha</dt>
            <dd className={inbox.sentence}>
              {formatDay(new Date(`${day}T00:00:00Z`))}
            </dd>
          </div>
          <div>
            <dt>Hora</dt>
            <dd>{formatTimeRange(startsAt, durationMinutes, timeZone)}</dd>
          </div>
          <div>
            <dt>Duración</dt>
            <dd>{formatDuration(durationMinutes)}</dd>
          </div>
          <div>
            <dt>Limpieza</dt>
            <dd>{cleaningTypes[visit.cleaningType]}</dd>
          </div>
          <div>
            <dt>Teléfono</dt>
            <dd>
              <a href={phoneLink(customer.phone)}>{customer.phone}</a>
            </dd>
          </div>
          <div>
            <dt>Dirección</dt>
            <dd>{address ?? "Sin dirección"}</dd>
          </div>
          {request && !address && (
            <div>
              <dt>Zona</dt>
              <dd>{request.area}</dd>
            </div>
          )}
          {series && (
            <div>
              <dt>Visita de una serie</dt>
              <dd className={inbox.sentence}>{formatRule(series)}</dd>
            </div>
          )}
          {isOwner && (
            <div>
              <dt>Quién la hace</dt>
              <dd>{visit.assignee?.name ?? "Sin asignar"}</dd>
            </div>
          )}
          {payment && (
            <>
              <div>
                <dt>Precio</dt>
                <dd>{formatMoney(payment.amountCents, payment.currency)}</dd>
              </div>
              <div>
                <dt>Pago</dt>
                <dd>
                  {paymentStates[payment.status]} ·{" "}
                  {paymentMethods[payment.method]}
                </dd>
              </div>
            </>
          )}
          {request?.details && (
            <div className={inbox.details}>
              <dt>Notas</dt>
              <dd>{request.details}</dd>
            </div>
          )}
        </dl>
        {isOwner && visit.requestId && (
          <Link href={`/panel/${slug}/solicitudes/${visit.requestId}`}>
            Ver la solicitud
          </Link>
        )}
      </section>
    </main>
  );
}
