import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRequest } from "@/modules/bookings/approvals";
import { requestDateRange } from "@/modules/bookings/local-date";
import {
  acceptanceText,
  formatPreferred,
  formatVisit,
  rejectionText,
} from "@/modules/bookings/messages";
import { formatDuration, paymentMethods } from "@/modules/bookings/options";
import { formatMoney } from "@/modules/finance/money";
import styles from "../../business.module.css";
import team from "../../equipo/team.module.css";
import inbox from "../inbox.module.css";
import { RequestData } from "../request-data";
import { rejectAction } from "./actions";
import { ApprovalForm } from "./approval-form";
import { AssignForm } from "./assign-form";
import { ClientMessage } from "./client-message";

export const metadata: Metadata = { title: "Solicitud · AppNet" };

const states = {
  PENDING: "Pendiente",
  ACCEPTED: "Aprobada",
  REJECTED: "Rechazada",
};

export default async function RequestPage({
  params,
}: PageProps<"/panel/[negocio]/solicitudes/[solicitud]">) {
  const { negocio: slug, solicitud: id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { business, request, appointment, customer, members, phoneKey } =
    await getRequest(slug, id);
  const { timeZone, currency } = business;
  const people =
    business.workMode === "TEAM"
      ? Object.fromEntries(members.map(({ id, name }) => [id, name]))
      : null;
  const payment = appointment?.payment;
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
            <h2>Lo que pidió</h2>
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

        {request.status === "PENDING" && (
          <section className={styles.card}>
            <h2>Aprobar</h2>
            <ApprovalForm
              slug={slug}
              id={id}
              preferred={{
                date: request.preferredDate.toISOString().slice(0, 10),
                time: request.preferredTime,
              }}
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
              <h2>Visita aprobada</h2>
              <dl className={inbox.data}>
                <div>
                  <dt>Fecha</dt>
                  <dd>{formatVisit(appointment.startsAt, timeZone)}</dd>
                </div>
                <div>
                  <dt>Duración</dt>
                  <dd>{formatDuration(appointment.durationMinutes)}</dd>
                </div>
                <div>
                  <dt>Precio</dt>
                  <dd>{formatMoney(payment.amountCents, payment.currency)}</dd>
                </div>
                <div>
                  <dt>Pago pendiente</dt>
                  <dd>{paymentMethods[payment.method]}</dd>
                </div>
                <div>
                  <dt>Cliente</dt>
                  <dd>{appointment.customer.name}</dd>
                </div>
                {!people && (
                  <div>
                    <dt>Quién la hace</dt>
                    <dd>{appointment.assignee?.name ?? "Sin asignar"}</dd>
                  </div>
                )}
              </dl>
              {people && (
                <AssignForm
                  slug={slug}
                  id={appointment.id}
                  assignee={appointment.assigneeId ?? ""}
                  people={people}
                />
              )}
            </section>
            <section className={styles.card}>
              <h2>Avisa a tu cliente</h2>
              <ClientMessage
                {...contact}
                text={acceptanceText({
                  ...common,
                  ...payment,
                  visit: formatVisit(appointment.startsAt, timeZone),
                  durationMinutes: appointment.durationMinutes,
                })}
              />
            </section>
          </>
        )}

        {request.status === "REJECTED" && (
          <section className={styles.card}>
            <h2>Avisa a tu cliente</h2>
            <ClientMessage
              {...contact}
              text={rejectionText({
                ...common,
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
