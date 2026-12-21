import type { Metadata } from "next";
import Link from "next/link";
import styles from "@/components/form.module.css";
import { RequestResetForm } from "./request-reset-form";

export const metadata: Metadata = { title: "Recuperar contraseña · AppNet" };

export default function RequestResetPage() {
  return (
    <main className={styles.page}>
      <h1>Recuperar contraseña</h1>
      <RequestResetForm />
      <p>
        <Link href="/entrar">Volver a entrar</Link>
      </p>
    </main>
  );
}
