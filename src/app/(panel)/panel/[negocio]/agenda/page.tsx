import type { Metadata } from "next";
import Link from "next/link";
import { cleaningTypes, weekdays } from "@/modules/bookings/options";
import {
  formatDay,
  formatExactTime,
  formatTimeRange,
} from "@/modules/bookings/messages";
import { isOption } from "@/modules/brand/options";
import { getAgenda } from "@/modules/calendar/agenda";
import { views, weekdayIndex, type View } from "@/modules/calendar/periods";
import business from "../business.module.css";
import styles from "./agenda.module.css";

export const metadata: Metadata = { title: "Agenda · AppNet" };

type Agenda = Awaited<ReturnType<typeof getAgenda>>;
type Visit = Agenda["days"][number]["visits"][number];

/** En el mes, las demás visitas de un día se ven en su semana. */
const MAX_IN_MONTH = 3;

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

function periodTitle(view: View, days: Agenda["days"]) {
  const first = asDate(days[0].date);
  if (view === "mes") {
    return new Intl.DateTimeFormat("es", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(first);
  }
  return new Intl.DateTimeFormat("es", {
    dateStyle: "long",
    timeZone: "UTC",
  }).formatRange(first, asDate(days.at(-1)!.date));
}

const countText = (count: number) =>
  count === 1 ? "1 visita" : `${count} visitas`;

const hasUnassigned = (visits: Visit[]) =>
  visits.some(({ assigneeId }) => !assigneeId);

export default async function AgendaPage({
  params,
  searchParams,
}: PageProps<"/panel/[negocio]/agenda">) {
  const slug = (await params).negocio;
  const { vista, fecha } = await searchParams;
  const view =
    typeof vista === "string" && isOption(views, vista) ? vista : "semana";
  const agenda = await getAgenda(slug, view, fecha);
  const { days, isOwner, timeZone, today } = agenda;
  const base = `/panel/${slug}/agenda`;
  const link = (to: View, date: string) => `${base}?vista=${to}&fecha=${date}`;
  const visitLink = (id: string) => `${base}/${id}?vista=${view}`;
  const total = days.reduce((sum, { visits }) => sum + visits.length, 0);

  return (
    <main className={business.main}>
      <h1 className={business.title}>{isOwner ? "Agenda" : "Mi agenda"}</h1>
      <div className={styles.bar}>
        <nav className={styles.links} aria-label="Vista">
          {(Object.keys(views) as View[]).map((option) => (
            <Link
              key={option}
              href={link(option, agenda.date)}
              prefetch={false}
              aria-current={option === view ? "page" : undefined}
            >
              {views[option]}
            </Link>
          ))}
        </nav>
        <nav className={styles.links} aria-label="Cambiar de fecha">
          <Link href={link(view, agenda.previous)} prefetch={false}>
            Anterior
          </Link>
          <Link href={`${base}?vista=${view}`} prefetch={false}>
            Hoy
          </Link>
          <Link href={link(view, agenda.next)} prefetch={false}>
            Siguiente
          </Link>
        </nav>
      </div>
      <div>
        <h2 className={styles.period}>{periodTitle(view, days)}</h2>
        <p className={styles.muted}>
          {total ? countText(total) : "No hay visitas en estas fechas."}
        </p>
      </div>

      {view === "semana" ? (
        <ol className={styles.week} aria-label="Días de la semana">
          {days.map(({ date, visits }) => (
            <li
              key={date}
              id={`dia-${date}`}
              aria-current={date === today ? "date" : undefined}
            >
              <h3>{formatDay(asDate(date))}</h3>
              {visits.length === 0 && (
                <p className={styles.muted}>Sin visitas</p>
              )}
              {visits.map((visit) => (
                <Link
                  key={visit.id}
                  href={visitLink(visit.id)}
                  prefetch={false}
                  className={styles.visit}
                  data-unassigned={!visit.assigneeId}
                >
                  <span>
                    {formatTimeRange(
                      visit.startsAt,
                      visit.durationMinutes,
                      timeZone,
                    )}
                  </span>
                  <strong>{visit.customer.name}</strong>
                  <span>{cleaningTypes[visit.cleaningType]}</span>
                  {isOwner && (
                    <span className={styles.person}>
                      {visit.assignee?.name ?? "Sin asignar"}
                    </span>
                  )}
                  {visit.seriesId && <span>Visita de una serie</span>}
                </Link>
              ))}
            </li>
          ))}
        </ol>
      ) : (
        <div>
          <div className={styles.weekdays} aria-hidden>
            {Object.values(weekdays).map((name) => (
              <span key={name}>{name.slice(0, 3)}</span>
            ))}
          </div>
          <ol className={styles.month} aria-label="Días del mes">
            {days.map(({ date, visits }, index) => (
              <li
                key={date}
                aria-current={date === today ? "date" : undefined}
                style={
                  index === 0
                    ? { gridColumnStart: weekdayIndex(date) + 1 }
                    : undefined
                }
              >
                <Link
                  href={`${link("semana", date)}#dia-${date}`}
                  prefetch={false}
                  className={styles.day}
                  aria-label={`${formatDay(asDate(date))}: ${countText(visits.length)}${hasUnassigned(visits) ? ", con visitas sin asignar" : ""}`}
                >
                  {Number(date.slice(8))}
                  {visits.length > 0 && (
                    <span
                      className={styles.count}
                      data-unassigned={hasUnassigned(visits)}
                    >
                      {visits.length}
                      {hasUnassigned(visits) && "!"}
                    </span>
                  )}
                </Link>
                {visits.slice(0, MAX_IN_MONTH).map((visit) => (
                  <Link
                    key={visit.id}
                    href={visitLink(visit.id)}
                    prefetch={false}
                    className={styles.chip}
                    data-unassigned={!visit.assigneeId}
                  >
                    {formatExactTime(visit.startsAt, timeZone)}{" "}
                    {visit.customer.name}
                    {!visit.assigneeId && " · Sin asignar"}
                    {visit.seriesId && " · Serie"}
                  </Link>
                ))}
                {visits.length > MAX_IN_MONTH && (
                  <Link
                    href={`${link("semana", date)}#dia-${date}`}
                    prefetch={false}
                    className={styles.more}
                  >
                    Ver {visits.length - MAX_IN_MONTH} más
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </main>
  );
}
