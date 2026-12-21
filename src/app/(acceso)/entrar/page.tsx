import type { Metadata } from "next";
import Link from "next/link";
import { FormError } from "@/components/form";
import styles from "@/components/form.module.css";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Entrar · AppNet" };

export default async function SignInPage({
  searchParams,
}: PageProps<"/entrar">) {
  const { error, verificado, restablecida } = await searchParams;
  const notice = verificado
    ? "Correo confirmado. Ya puedes entrar."
    : restablecida
      ? "Contraseña cambiada. Entra con la nueva."
      : null;

  return (
    <main className={styles.page}>
      <h1>Entrar</h1>
      {error ? (
        <FormError message="El enlace no es válido o ha caducado. Entra con tu correo y contraseña para recibir uno nuevo." />
      ) : (
        notice && (
          <p role="status" className={styles.notice}>
            {notice}
          </p>
        )
      )}
      <SignInForm />
      <p>
        <Link href="/recuperar">He olvidado mi contraseña</Link>
      </p>
      <p>
        ¿No tienes cuenta? <Link href="/crear-cuenta">Crear cuenta</Link>
      </p>
    </main>
  );
}
