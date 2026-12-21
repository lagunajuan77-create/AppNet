import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "@/components/form.module.css";
import { getOwnBusiness } from "@/modules/identity/businesses";
import { SignOutButton } from "../../sign-out-button";

export const metadata: Metadata = { title: "Negocio · AppNet" };

const roleNames = { OWNER: "Propietario", MEMBER: "Miembro" };

export default async function BusinessPage({
  params,
}: PageProps<"/panel/[negocio]">) {
  const business = await getOwnBusiness((await params).negocio);
  if (!business) notFound();

  return (
    <main className={styles.page}>
      <h1>{business.name}</h1>
      <dl>
        <dt>Tu papel</dt>
        <dd>{roleNames[business.role]}</dd>
        <dt>Moneda</dt>
        <dd>{business.currency}</dd>
        <dt>Zona horaria</dt>
        <dd>{business.timeZone}</dd>
      </dl>
      <p>
        <Link href="/panel">Mis negocios</Link>
      </p>
      <SignOutButton />
    </main>
  );
}
