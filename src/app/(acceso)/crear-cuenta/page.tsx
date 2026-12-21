import type { Metadata } from "next";
import Link from "next/link";
import styles from "@/components/form.module.css";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Crear cuenta · AppNet" };

export default function SignUpPage() {
  return (
    <main className={styles.page}>
      <h1>Crear cuenta</h1>
      <SignUpForm />
      <p>
        ¿Ya tienes cuenta? <Link href="/entrar">Entrar</Link>
      </p>
    </main>
  );
}
