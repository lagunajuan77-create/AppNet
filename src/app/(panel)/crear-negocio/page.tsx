import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WelcomeShell } from "@/components/welcome-shell";
import styles from "@/components/form.module.css";
import {
  BUSINESS_NAME_MAX_LENGTH,
  listOwnBusinesses,
} from "@/modules/identity/businesses";
import { SignOutButton } from "../sign-out-button";
import { CreateBusinessForm } from "./create-business-form";

export const metadata: Metadata = { title: "Crear negocio · AppNet" };

export default async function CreateBusinessPage() {
  if ((await listOwnBusinesses()).length > 0) redirect("/panel");

  return (
    <WelcomeShell>
      <main className={styles.page}>
        <h1>Crea tu negocio</h1>
        <p>Empezará con euros (EUR) y la hora de Madrid.</p>
        <CreateBusinessForm maxLength={BUSINESS_NAME_MAX_LENGTH} />
        <SignOutButton />
      </main>
    </WelcomeShell>
  );
}
