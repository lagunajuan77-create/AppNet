import type { Metadata } from "next";
import Link from "next/link";
import { FormError } from "@/components/form";
import styles from "@/components/form.module.css";
import { readInvitationToken } from "@/modules/team/invitation-token";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Entrar · AppNet" };

export default async function SignInPage({
  searchParams,
}: PageProps<"/entrar">) {
  const { error, verificado, restablecida, invitacion } = await searchParams;
  const invitation = readInvitationToken(invitacion);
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
      <SignInForm invitation={invitation} />
      <p>
        <Link href="/recuperar">He olvidado mi contraseña</Link>
      </p>
      <p>
        ¿No tienes cuenta?{" "}
        <Link
          href={
            invitation
              ? `/crear-cuenta?invitacion=${invitation}`
              : "/crear-cuenta"
          }
        >
          Crear cuenta
        </Link>
      </p>
    </main>
  );
}
