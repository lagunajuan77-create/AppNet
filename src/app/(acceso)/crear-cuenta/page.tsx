import type { Metadata } from "next";
import Link from "next/link";
import styles from "@/components/form.module.css";
import { readInvitationToken } from "@/modules/team/invitation-token";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Crear cuenta · AppNet" };

export default async function SignUpPage({
  searchParams,
}: PageProps<"/crear-cuenta">) {
  const invitation = readInvitationToken((await searchParams).invitacion);

  return (
    <main className={styles.page}>
      <h1>Crear cuenta</h1>
      <SignUpForm invitation={invitation} />
      <p>
        ¿Ya tienes cuenta?{" "}
        <Link
          href={invitation ? `/entrar?invitacion=${invitation}` : "/entrar"}
        >
          Entrar
        </Link>
      </p>
    </main>
  );
}
