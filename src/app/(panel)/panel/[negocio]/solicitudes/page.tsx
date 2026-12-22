import type { Metadata } from "next";
import { Icon } from "@/components/icon";
import { cleaningTypes } from "@/modules/bookings/options";
import { listPendingRequests } from "@/modules/bookings/requests";
import { phoneLink } from "@/modules/brand/phone";
import styles from "../business.module.css";
import inbox from "./inbox.module.css";

export const metadata: Metadata = { title: "Solicitudes · AppNet" };

export default async function RequestsPage({
  params,
}: PageProps<"/panel/[negocio]/solicitudes">) {
  const slug = (await params).negocio;
  const { timeZone, total, requests } = await listPendingRequests(slug);
  // La fecha pedida se guarda sin zona horaria; la de llegada, con ella.
  const preferred = new Intl.DateTimeFormat("es", {
    dateStyle: "full",
    timeZone: "UTC",
  });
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
            Todavía no son citas. Pronto podrás aprobarlas o rechazarlas desde
            aquí.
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
                <dl className={inbox.data}>
                  <div>
                    <dt>Limpieza</dt>
                    <dd>{cleaningTypes[request.cleaningType]}</dd>
                  </div>
                  <div>
                    <dt>Prefiere</dt>
                    <dd>
                      {preferred.format(request.preferredDate)}, a las{" "}
                      {request.preferredTime}
                    </dd>
                  </div>
                  <div>
                    <dt>Zona</dt>
                    <dd>{request.area}</dd>
                  </div>
                  <div>
                    <dt>Teléfono</dt>
                    <dd>
                      <a href={phoneLink(request.phone)}>{request.phone}</a>
                    </dd>
                  </div>
                  {request.details && (
                    <div className={inbox.details}>
                      <dt>Detalles</dt>
                      <dd>{request.details}</dd>
                    </div>
                  )}
                </dl>
                <p className={inbox.help}>
                  Recibida el {received.format(request.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
