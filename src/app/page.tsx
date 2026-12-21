import Link from "next/link";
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

export default async function HomePage() {
  const database = await getDatabaseStatus();

  return (
    <main className={styles.main}>
      <h1>AppNet</h1>
      <p>Gestión para negocios de limpieza. Base técnica en preparación.</p>
      <p>
        <Link href="/crear-cuenta">Crear cuenta</Link> ·{" "}
        <Link href="/entrar">Entrar</Link>
      </p>
      <dl className={styles.status}>
        <dt>Aplicación</dt>
        <dd>En marcha</dd>
        <dt>Base de datos</dt>
        <dd>{databaseMessages[database]}</dd>
      </dl>
    </main>
  );
}
