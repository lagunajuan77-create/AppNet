"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icon";
import styles from "./layout.module.css";

export function BusinessNav({
  slug,
  canEdit,
}: {
  slug: string;
  canEdit: boolean;
}) {
  const pathname = usePathname();
  const home = `/panel/${slug}`;
  const settings = `${home}/ajustes`;
  const current = (path: string) => (pathname === path ? "page" : undefined);

  return (
    <nav className={styles.nav} aria-label="Negocio">
      <Link href={home} aria-current={current(home)}>
        <Icon name="home" /> Inicio
      </Link>
      {canEdit && (
        <Link href={settings} aria-current={current(settings)}>
          <Icon name="settings" /> Marca y ajustes
        </Link>
      )}
      <Link href="/panel">
        <Icon name="team" /> Mis negocios
      </Link>
    </nav>
  );
}
