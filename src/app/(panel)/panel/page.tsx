import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import styles from "@/components/form.module.css";
import { listOwnBusinesses } from "@/modules/identity/businesses";
import { requireUser } from "@/modules/identity/session";
import { SignOutButton } from "../sign-out-button";

export const metadata: Metadata = { title: "Mis negocios · AppNet" };

export default async function PanelPage() {
  const user = await requireUser();
  const businesses = await listOwnBusinesses();
  if (businesses.length === 0) redirect("/crear-negocio");

  return (
    <main className={styles.page}>
      <h1>Mis negocios</h1>
      <p>Hola, {user.name}.</p>
      <ul>
        {businesses.map(({ name, slug }) => (
          <li key={slug}>
            <Link href={`/panel/${slug}`}>{name}</Link>
          </li>
        ))}
      </ul>
      <SignOutButton />
    </main>
  );
}
