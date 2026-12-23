import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatAddress } from "@/modules/bookings/address";
import { getRequest } from "@/modules/bookings/approvals";
import { requestDateRange } from "@/modules/bookings/local-date";
import {
  acceptanceText,
  addressText,
  formatPreferred,
  formatRule,
  formatVisit,
  rejectionText,
} from "@/modules/bookings/messages";
import { formatDuration, paymentMethods } from "@/modules/bookings/options";
import { formatMoney } from "@/modules/finance/money";
import styles from "../../business.module.css";
import { ClientMessage } from "../../client-message";
import team from "../../equipo/team.module.css";
import inbox from "../inbox.module.css";
import { RequestData } from "../request-data";
import { rejectAction } from "./actions";
import { AddressForm } from "./address-form";
import { ApprovalForm } from "./approval-form";

export const metadata: Metadata = { title: "Solicitud · AppNet" };

const states = {
  PENDING: "Pendiente",
  ACCEPTED: "Aprobada",
  REJECTED: "Rechazada",
};

const paymentLabels = {
  PENDING: "Pago pendiente",
  PAID: "Pago cobrado",
  CANCELLED: "Pago cancelado",
};

export default async function RequestPage({
  params,
}: PageProps<"/panel/[negocio]/solicitudes/[solicitud]">) {
  const { negocio: slug, solicitud: id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { business, request, appointments, customer, members, phoneKey } =
    await getRequest(slug, id);
  const { timeZone, currency } = business;
  const people =
    business.workMode === "TEAM"
      ? Object.fromEntries(members.map(({ id, name }) => [id, name]))
      : null;
  const active = appointments.filter(({ status }) => status === "ACTIVE");
  const cancelled = appointments.length - active.length;
  const appointment = active.at(0) ?? appointments.at(0);
  const visitLink = (id: string) => `/panel/${slug}/agenda/${id}`;
  const payment = appointment?.payment;
  const { frequency, series } = request;
  const address = formatAddress(request);
  const unassigned = active.filter(({ assignee }) => !assignee).length;
  const contact = {
    phoneKey,
    email: request.email,
    subject: `Tu solicitud a ${business.name}`,
  };
  const common = {
    clientName: request.name,
    businessName: business.name,
    cleaningType: request.cleaningType,
  };

  return (
    <main className={styles.main}>
      <Link href={`/panel/${slug}/solicitudes`}>Volver a las solicitudes</Link>
      <h1 className={styles.title}>Solicitud de {request.name}</h1>
      <div className={styles.forms}>
        <section className={styles.card}>
          <div className={inbox.head}>
            <h2>Datos de la solicitud</h2>
            <strong data-status={request.status}>
              {states[request.status]}
            </strong>
          </div>
          <RequestData request={request} />
          {request.status === "PENDING" && customer && (
            <p className={inbox.help}>
              Ese teléfono ya es de un cliente tuyo, {customer.name}. Al aprobar
              se usará su ficha.
            </p>
          )}
        </section>

        {request.status !== "REJECTED" && (
          <section className={styles.card}>
            <h2>Dirección de la limpieza</h2>
            <p>{address ?? "Sin dirección"}</p>
            {!address && request.status === "PENDING" && (
              <p className={inbox.help}>Hace falta para poder aprobar.</p>
            )}
            {series && (
              <p className={inbox.help}>
                Vale para todas las visitas de la serie.
              </p>
            )}
            <AddressForm
              slug={slug}
              id={id}
              address={{
                street: request.street ?? "",
                unit: request.unit ?? "",
                postalCode: request.postalCode ?? "",
                city: request.city ?? "",
              }}
              country={business.country}
              isMissing={!address}
              message={
                address &&
                active.length > 0 &&
                appointment && (
                  <ClientMessage
                    {...contact}
                    label="Aviso del cambio de dirección"
                    text={addressText({
                      ...common,
                      address,
                      visit: formatVisit(appointment.startsAt, timeZone),
                      rule: series,
                    })}
                  />
                )
              }
            />
          </section>
        )}

        {request.status === "PENDING" && (
          <section className={styles.card}>
            <h2>Aprobar</h2>
            <ApprovalForm
              slug={slug}
              id={id}
              preferred={{
                date: request.preferredDate.toISOString().slice(0, 10),
                time: request.preferredTime,
                days: request.repeatDays,
                until: request.repeatUntil?.toISOString().slice(0, 10) ?? "",
              }}
              frequency={frequency}
              dates={requestDateRange(timeZone)}
              currency={currency}
              people={people}
            />
            <details className={`${team.remove} ${inbox.reject}`}>
              <summary>Rechazar</summary>
              <form action={rejectAction.bind(null, slug, id)}>
                <p>No se creará ninguna cita. No se puede deshacer.</p>
                <button type="submit">Sí, rechazar</button>
              </form>
            </details>
          </section>
        )}

        {appointment && payment && (
          <>
            <section className={styles.card}>
              <h2>
                {series
                  ? `Visitas aprobadas: ${appointments.length}`
                  : cancelled
                    ? "Visita cancelada"
                    : "Visita aprobada"}
              </h2>
              <dl className={inbox.data}>
                {series ? (
                  <div>
                    <dt>Se repite</dt>
                    <dd className={inbox.sentence}>{formatRule(series)}</dd>
                  </div>
                ) : (
                  <div>
                    <dt>Fecha</dt>
                    <dd>{formatVisit(appointment.startsAt, timeZone)}</dd>
                  </div>
                )}
                <div>
                  <dt>Duración</dt>
                  <dd>{formatDuration(appointment.durationMinutes)}</dd>
                </div>
                <div>
                  <dt>{series ? "Precio por visita" : "Precio"}</dt>
                  <dd>{formatMoney(payment.amountCents, payment.currency)}</dd>
                </div>
                <div>
                  <dt>{paymentLabels[payment.status]}</dt>
                  <dd>{paymentMethods[payment.method]}</dd>
                </div>
                <div>
                  <dt>Cliente</dt>
                  <dd>{appointment.customer.name}</dd>
                </div>
                {!series && (
                  <div>
                    <dt>Quién la hace</dt>
                    <dd>{appointment.assignee?.name ?? "Sin asignar"}</dd>
                  </div>
                )}
              </dl>
              {series && (
                <>
                  {cancelled > 0 && (
                    <p className={inbox.help}>Canceladas: {cancelled}</p>
                  )}
                  {unassigned > 0 && (
                    <p className={inbox.help}>
                      Visitas sin asignar: {unassigned}
                    </p>
                  )}
                  <ol
                    className={inbox.dates}
                    aria-label="Visitas de la serie"
                    tabIndex={0}
                  >
                    {appointments.map(({ id, startsAt, assignee, status }) => (
                      <li key={id}>
                        <Link href={visitLink(id)} prefetch={false}>
                          {formatVisit(startsAt, timeZone)}
                        </Link>{" "}
                        ·{" "}
                        {status === "CANCELLED"
                          ? "Cancelada"
                          : (assignee?.name ?? "Sin asignar")}
                      </li>
                    ))}
                  </ol>
                </>
              )}
              {series ? (
                <p className={inbox.help}>
                  Abre una visita para moverla, cambiar quién la hace o
                  cancelarla.
                </p>
              ) : (
                <Link href={visitLink(appointment.id)} prefetch={false}>
                  {cancelled ? "Ver la visita" : "Cambiar o cancelar la visita"}
                </Link>
              )}
            </section>
            {active.length > 0 && (
              <section className={styles.card}>
                <h2>Avisa a tu cliente</h2>
                <ClientMessage
                  {...contact}
                  text={acceptanceText({
                    ...common,
                    ...payment,
                    address,
                    visit: formatVisit(appointment.startsAt, timeZone),
                    durationMinutes: appointment.durationMinutes,
                    series: series && {
                      rule: series,
                      count: active.length,
                      last: formatVisit(active.at(-1)!.startsAt, timeZone),
                    },
                  })}
                />
              </section>
            )}
          </>
        )}

        {request.status === "REJECTED" && (
          <section className={styles.card}>
            <h2>Avisa a tu cliente</h2>
            <ClientMessage
              {...contact}
              text={rejectionText({
                ...common,
                rule: frequency && { frequency, days: request.repeatDays },
                preferred: formatPreferred(
                  request.preferredDate,
                  request.preferredTime,
                ),
              })}
            />
          </section>
        )}
      </div>
    </main>
  );
}
