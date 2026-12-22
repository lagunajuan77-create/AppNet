import type { Metadata } from "next";
import Link from "next/link";
import { FormError } from "@/components/form";
import styles from "@/components/form.module.css";
import { getCurrentUser } from "@/modules/identity/session";
import { findInvitation } from "@/modules/team/invitations";
import { SignOutButton } from "../../../(panel)/sign-out-button";
import { acceptInvitationAction } from "./actions";

export const metadata: Metadata = {
  title: "Invitación · AppNet",
  robots: { index: false },
};

export default async function InvitationPage({
  params,
}: PageProps<"/invitacion/[token]">) {
  const { token } = await params;
  const user = await getCurrentUser();
  const invitation = await findInvitation(token);

  if (!invitation) {
    return (
      <main className={styles.page}>
        <h1>Invitación no disponible</h1>
        <FormError message="Esta invitación no es válida, ya se ha usado o ha caducado. Pide una nueva a quien te invitó." />
        <p>
          Si ya la aceptaste, <Link href="/panel">ve a tus negocios</Link>.
        </p>
      </main>
    );
  }

  const { email, business } = invitation;
  return (
    <main className={styles.page}>
      <h1>Te han invitado a {business.name}</h1>
      {!user ? (
        <>
          <p>
            Entra o crea tu cuenta con el mismo correo en el que has recibido
            esta invitación.
          </p>
          <Link
            href={`/crear-cuenta?invitacion=${token}`}
            className={styles.buttonLink}
          >
            Crear cuenta
          </Link>
          <p>
            ¿Ya tienes cuenta?{" "}
            <Link href={`/entrar?invitacion=${token}`}>Entrar</Link>
          </p>
        </>
      ) : user.email === email ? (
        <form
          action={acceptInvitationAction.bind(null, token)}
          className={styles.form}
        >
          <p>
            Podrás ver el negocio, pero no cambiar su marca, sus ajustes ni su
            equipo.
          </p>
          <button type="submit" className={styles.button}>
            Aceptar invitación
          </button>
        </form>
      ) : (
        <>
          <FormError
            message={`Has entrado como ${user.email}, pero esta invitación es para otro correo.`}
          />
          <p>
            Sal y vuelve a abrir el enlace para entrar con el correo correcto.
          </p>
          <SignOutButton />
        </>
      )}
    </main>
  );
}
