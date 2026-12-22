import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { CSSProperties } from "react";
import { BusinessLogo } from "@/components/business-logo";
import { Icon } from "@/components/icon";
import { readableTextColor } from "@/modules/brand/colors";
import { listOwnBusinesses } from "@/modules/identity/businesses";
import { requireUser } from "@/modules/identity/session";
import { SignOutButton } from "../sign-out-button";
import styles from "./panel.module.css";

export const metadata: Metadata = { title: "Mis negocios · AppNet" };

export default async function PanelPage() {
  const user = await requireUser();
  const businesses = await listOwnBusinesses();
  if (businesses.length === 0) redirect("/crear-negocio");

  return (
    <main className={styles.main}>
      <div className={styles.head}>
        <div>
          <p>Hola, {user.name}</p>
          <h1>Mis negocios</h1>
        </div>
        <SignOutButton />
      </div>
      <ul className={styles.list}>
        {businesses.map((business) => (
          <li key={business.slug}>
            <Link
              href={`/panel/${business.slug}`}
              className={styles.business}
              style={
                {
                  "--brand": business.primaryColor,
                  "--accent": business.accentColor,
                  "--on-accent": readableTextColor(business.accentColor),
                } as CSSProperties
              }
            >
              <BusinessLogo business={business} size={52} />
              {business.name}
              <Icon name="arrow" />
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
