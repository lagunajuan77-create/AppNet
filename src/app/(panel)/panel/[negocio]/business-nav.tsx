"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icon";
import styles from "./layout.module.css";

export function BusinessNav({
  slug,
  isOwner,
  pending,
}: {
  slug: string;
  isOwner: boolean;
  pending: number;
}) {
  const pathname = usePathname();
  const home = `/panel/${slug}`;
  const agenda = `${home}/agenda`;
  const requests = `${home}/solicitudes`;
  const team = `${home}/equipo`;
  const settings = `${home}/ajustes`;
  const current = (path: string) => (pathname === path ? "page" : undefined);

  return (
    <nav className={styles.nav} aria-label="Negocio">
      <Link href={home} aria-current={current(home)}>
        <Icon name="home" /> Inicio
      </Link>
      <Link
        href={agenda}
        aria-current={pathname.startsWith(agenda) ? "page" : undefined}
      >
        <Icon name="calendar" /> Agenda
      </Link>
      {isOwner && (
        <>
          <Link
            href={requests}
            aria-current={pathname.startsWith(requests) ? "page" : undefined}
          >
            <span className={styles.dotted}>
              <Icon name="inbox" />
              {pending > 0 && (
                <span
                  role="img"
                  aria-label={`Pendientes: ${pending}`}
                  className={styles.dot}
                />
              )}
            </span>{" "}
            Solicitudes
          </Link>
          <Link href={team} aria-current={current(team)}>
            <Icon name="team" /> Equipo
          </Link>
          <Link href={settings} aria-current={current(settings)}>
            <Icon name="settings" /> Marca y ajustes
          </Link>
        </>
      )}
      <Link href="/panel">
        <Icon name="sparkle" /> Mis negocios
      </Link>
    </nav>
  );
}
