import Link from "next/link";
import { Icon, type IconName } from "@/components/icon";
import {
  getDatabaseStatus,
  type DatabaseStatus,
} from "@/server/database/status";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

const databaseMessages: Record<DatabaseStatus, string> = {
  connected: "Conectada",
  "not-configured": "Sin configurar: falta DATABASE_URL en el archivo .env",
  unavailable: "Configurada, pero no responde",
};

const features: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "sparkle",
    title: "Con tu marca",
    text: "Tu nombre, tu logo y tus colores en todo tu espacio.",
  },
  {
    icon: "team",
    title: "Por tu cuenta o en equipo",
    text: "Empieza sin ayuda de nadie y cambia cuando tu negocio crezca.",
  },
  {
    icon: "check",
    title: "Solo tuyo",
    text: "Los datos de cada negocio están separados de los demás.",
  },
];

export default async function HomePage() {
  const database = await getDatabaseStatus();

  return (
    <main className={styles.main}>
      <section className={styles.hero}>
        <p className={styles.brand}>
          <Icon name="sparkle" /> AppNet
        </p>
        <h1>Tu negocio de limpieza, en orden.</h1>
        <p className={styles.lead}>
          Un espacio sencillo para organizar tu trabajo desde el móvil o el
          ordenador.
        </p>
        <div className={styles.actions}>
          <Link href="/crear-cuenta" className={styles.primary}>
            Crear cuenta <Icon name="arrow" size={18} />
          </Link>
          <Link href="/entrar" className={styles.secondary}>
            Entrar
          </Link>
        </div>
      </section>
      <section className={styles.features}>
        {features.map(({ icon, title, text }) => (
          <article key={title}>
            <Icon name={icon} size={26} />
            <h2>{title}</h2>
            <p>{text}</p>
          </article>
        ))}
      </section>
      <p className={styles.status}>
        Base de datos: {databaseMessages[database]}
      </p>
    </main>
  );
}
