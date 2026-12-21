import type { Metadata } from "next";
import Link from "next/link";
import { FormError } from "@/components/form";
import styles from "@/components/form.module.css";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = {
  title: "Elegir contraseña · AppNet",
  // La dirección contiene un enlace secreto: no se comparte con otras páginas.
  referrer: "no-referrer",
};

export default async function ResetPage({
  searchParams,
}: PageProps<"/restablecer">) {
  const { token } = await searchParams;

  return (
    <main className={styles.page}>
      <h1>Elegir contraseña nueva</h1>
      {typeof token === "string" && token ? (
        <ResetForm token={token} />
      ) : (
        <FormError message="El enlace no es válido o ha caducado." />
      )}
      <p>
        <Link href="/recuperar">Pedir otro enlace</Link>
      </p>
    </main>
  );
}
