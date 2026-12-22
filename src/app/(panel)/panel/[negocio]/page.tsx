import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon, type IconName } from "@/components/icon";
import {
  currencies,
  isOption,
  timeZones,
  workModes,
} from "@/modules/brand/options";
import { countPendingRequests } from "@/modules/bookings/requests";
import { getOwnBusiness } from "@/modules/identity/businesses";
import { requireUser } from "@/modules/identity/session";
import styles from "./business.module.css";

export const metadata: Metadata = { title: "Negocio · AppNet" };

const roleNames = { OWNER: "Propietario", MEMBER: "Miembro" };

const upcoming: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "calendar",
    title: "Agenda",
    text: "Verás tus visitas por semana y por mes.",
  },
  {
    icon: "box",
    title: "Inventario",
    text: "Controlarás tus productos y tus compras.",
  },
];

export default async function BusinessPage({
  params,
}: PageProps<"/panel/[negocio]">) {
  const user = await requireUser();
  const business = await getOwnBusiness((await params).negocio);
  if (!business) notFound();

  const { currency, timeZone, phone } = business;
  const pending =
    business.role === "OWNER" ? await countPendingRequests(business.slug) : 0;
  const steps = [
    { label: "Crear tu negocio", done: true },
    { label: "Subir tu logo", done: Boolean(business.logoKey) },
    { label: "Añadir un teléfono", done: Boolean(phone) },
  ];
  const doneSteps = steps.filter((step) => step.done).length;
  const details: { icon: IconName; label: string; value: string }[] = [
    {
      icon: "team",
      label: "Forma de trabajo",
      value: workModes[business.workMode],
    },
    { icon: "phone", label: "Teléfono", value: phone ?? "Sin indicar" },
    {
      icon: "money",
      label: "Moneda",
      value: isOption(currencies, currency) ? currencies[currency] : currency,
    },
    {
      icon: "clock",
      label: "Zona horaria",
      value: isOption(timeZones, timeZone) ? timeZones[timeZone] : timeZone,
    },
  ];

  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <p>Hola, {user.name}</p>
        <h1>{business.name}</h1>
        <span className={styles.badge}>{roleNames[business.role]}</span>
      </section>

      {pending > 0 && (
        <Link
          href={`/panel/${business.slug}/solicitudes`}
          className={styles.alert}
        >
          <Icon name="inbox" size={24} />
          {pending === 1
            ? "Tienes 1 solicitud pendiente"
            : `Tienes ${pending} solicitudes pendientes`}
          <Icon name="arrow" />
        </Link>
      )}

      <dl className={styles.details}>
        {details.map(({ icon, label, value }) => (
          <div key={label} className={styles.card}>
            <span className={styles.icon}>
              <Icon name={icon} />
            </span>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {business.role === "OWNER" && (
        <section className={styles.card}>
          <div className={styles.cardHead}>
            <h2>
              {doneSteps === steps.length
                ? "Tu negocio está listo"
                : "Prepara tu negocio"}
            </h2>
            <span>
              {doneSteps} de {steps.length}
            </span>
          </div>
          <ul className={styles.steps}>
            {steps.map(({ label, done }) => (
              <li key={label} data-done={done}>
                <span className={styles.tick}>
                  {done && <Icon name="check" size={16} />}
                </span>
                {label}
                <span className={styles.state}>
                  {done ? "Hecho" : "Pendiente"}
                </span>
              </li>
            ))}
          </ul>
          <Link
            href={`/panel/${business.slug}/ajustes`}
            className={styles.action}
          >
            {doneSteps === steps.length ? "Editar mi negocio" : "Completar"}
            <Icon name="arrow" size={18} />
          </Link>
        </section>
      )}

      <section className={styles.upcoming}>
        <h2>Próximamente</h2>
        <div>
          {upcoming.map(({ icon, title, text }) => (
            <article key={title}>
              <Icon name={icon} size={24} />
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
