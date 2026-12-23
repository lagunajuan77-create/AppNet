import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatAddress } from "@/modules/bookings/address";
import { requestDateRange, toLocal } from "@/modules/bookings/local-date";
import {
  cancellationText,
  formatDay,
  formatRule,
  formatTimeRange,
  formatVisit,
} from "@/modules/bookings/messages";
import {
  cleaningTypes,
  formatDuration,
  paymentMethods,
  paymentStates,
} from "@/modules/bookings/options";
import { phoneLink } from "@/modules/brand/phone";
import { getVisit } from "@/modules/calendar/agenda";
import { formatMoney } from "@/modules/finance/money";
import styles from "../../business.module.css";
import { ClientMessage } from "../../client-message";
import team from "../../equipo/team.module.css";
import inbox from "../../solicitudes/inbox.module.css";
import { cancelAction } from "./actions";
import { ChangeForm } from "./change-form";

export const metadata: Metadata = { title: "Visita · AppNet" };

/** El propietario puede cambiarla; el resto solo la consulta. */
export default async function VisitPage({
  params,
  searchParams,
}: PageProps<"/panel/[negocio]/agenda/[visita]">) {
  const { negocio: slug, visita: id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) notFound();
  const visit = await getVisit(slug, id);
  const { startsAt, durationMinutes, timeZone, management } = visit;
  const { customer, request, series } = visit;
  const address = request && formatAddress(request);
  const day = toLocal(startsAt, timeZone).slice(0, 10);
  const { vista, canceladas } = await searchParams;
  const view = vista === "mes" ? "mes" : "semana";
  const extra = canceladas === "1" ? "&canceladas=1" : "";
  const payment = management?.payment;
  const isCancelled = visit.status === "CANCELLED";
  const contact = management && {
    phoneKey: management.phoneKey,
    email: management.email,
    subject: `Tu visita con ${management.businessName}`,
  };
  const message = management && {
    clientName: customer.name,
    businessName: management.businessName,
    cleaningType: visit.cleaningType,
    startsAt,
    timeZone,
    isSeries: Boolean(series),
  };

  return (
    <main className={styles.main}>
      <Link href={`/panel/${slug}/agenda?vista=${view}&fecha=${day}${extra}`}>
        Volver a la agenda
      </Link>
      <h1 className={styles.title}>Visita a {customer.name}</h1>
      <div className={styles.forms}>
        <section className={styles.card}>
          <div className={inbox.head}>
            <h2>Datos de la visita</h2>
            {isCancelled && <strong data-status="REJECTED">Cancelada</strong>}
          </div>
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
            {visit.cancelledAt && (
              <div>
                <dt>Cancelada el</dt>
                <dd>{formatVisit(visit.cancelledAt, timeZone)}</dd>
              </div>
            )}
            {management && (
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
          {management && visit.requestId && (
            <Link href={`/panel/${slug}/solicitudes/${visit.requestId}`}>
              Ver la solicitud
            </Link>
          )}
        </section>

        {management && contact && message && !isCancelled && (
          <section className={styles.card}>
            <h2>Cambiar la visita</h2>
            {visit.hasStarted ? (
              <p className={inbox.help}>
                Ya ha empezado: no se puede mover ni reasignar. Si no se hizo,
                puedes cancelarla.
              </p>
            ) : (
              <>
                {series && (
                  <p className={`${inbox.help} ${team.help}`}>
                    Solo cambia esta visita. Las demás de la serie siguen igual.
                  </p>
                )}
                <ChangeForm
                  slug={slug}
                  id={id}
                  values={{
                    date: day,
                    time: toLocal(startsAt, timeZone).slice(11),
                    assignee: management.assigneeId ?? "",
                  }}
                  dates={requestDateRange(timeZone)}
                  people={management.people}
                  contact={contact}
                  visit={message}
                />
              </>
            )}
            <details className={`${team.remove} ${inbox.reject}`}>
              <summary>Cancelar la visita</summary>
              <form action={cancelAction.bind(null, slug, id)}>
                <p>
                  No se puede deshacer. Para recuperar la cita hará falta una
                  nueva solicitud y volver a aprobarla.
                  {payment?.status === "PENDING" &&
                    " Su pago pendiente también se cancelará."}
                  {series && " Las demás visitas de la serie siguen igual."}
                </p>
                <button type="submit">Sí, cancelar la visita</button>
              </form>
            </details>
          </section>
        )}

        {contact && message && isCancelled && (
          <section className={styles.card}>
            <h2>Avisa a tu cliente</h2>
            <ClientMessage {...contact} text={cancellationText(message)} />
          </section>
        )}
      </div>
    </main>
  );
}
