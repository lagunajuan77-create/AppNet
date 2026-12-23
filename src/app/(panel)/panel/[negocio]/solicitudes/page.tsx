import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { listResolved } from "@/modules/bookings/approvals";
import { formatVisit } from "@/modules/bookings/messages";
import { listPendingRequests } from "@/modules/bookings/requests";
import styles from "../business.module.css";
import inbox from "./inbox.module.css";
import { RequestData } from "./request-data";

export const metadata: Metadata = { title: "Solicitudes · AppNet" };

export default async function RequestsPage({
  params,
}: PageProps<"/panel/[negocio]/solicitudes">) {
  const slug = (await params).negocio;
  const [{ timeZone, total, requests }, { unassigned, resolved }] =
    await Promise.all([listPendingRequests(slug), listResolved(slug)]);
  const link = (id: string | null) => `/panel/${slug}/solicitudes/${id}`;
  const received = new Intl.DateTimeFormat("es", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  });

  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Solicitudes</h1>
      {requests.length === 0 ? (
        <section className={`${styles.card} ${inbox.empty}`}>
          <Icon name="inbox" size={36} />
          <h2>No tienes solicitudes pendientes</h2>
          <p>Aparecerán aquí cuando un cliente rellene tu página pública.</p>
        </section>
      ) : (
        <>
          <p className={inbox.help}>
            Todavía no son citas: apruébalas o recházalas.
            {total > requests.length &&
              ` Se muestran las ${requests.length} más recientes de ${total}.`}
          </p>
          <ul className={inbox.list} aria-label="Solicitudes pendientes">
            {requests.map((request) => (
              <li key={request.id} className={styles.card}>
                <div className={inbox.head}>
                  <h2>{request.name}</h2>
                  <strong>Pendiente</strong>
                </div>
                <RequestData request={request} />
                <p className={inbox.help}>
                  Recibida el {received.format(request.createdAt)}
                </p>
                <Link
                  href={link(request.id)}
                  className={`${styles.action} ${inbox.review}`}
                  aria-label={`Revisar la solicitud de ${request.name}`}
                >
                  Revisar <Icon name="arrow" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {unassigned.length > 0 && (
        <section className={styles.card}>
          <h2>Visitas sin asignar</h2>
          <ul className={inbox.links} aria-label="Visitas sin asignar">
            {unassigned.map(({ requestId, startsAt, customer }) => (
              <li key={requestId}>
                <Link href={link(requestId)}>{customer.name}</Link>
                <span>{formatVisit(startsAt, timeZone)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {resolved.length > 0 && (
        <section className={styles.card}>
          <h2>Últimas resueltas</h2>
          <ul className={inbox.links} aria-label="Últimas resueltas">
            {resolved.map(({ id, name, status }) => (
              <li key={id}>
                <Link href={link(id)}>{name}</Link>
                <span>{status === "ACCEPTED" ? "Aprobada" : "Rechazada"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
