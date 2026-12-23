import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEditableBusiness } from "@/modules/brand/settings";
import { BUSINESS_NAME_MAX_LENGTH } from "@/modules/identity/businesses";
import styles from "../business.module.css";
import { BrandForm } from "./brand-form";
import { PublicPageCard } from "./public-page-card";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Marca y ajustes · AppNet" };

export default async function BusinessSettingsPage({
  params,
}: PageProps<"/panel/[negocio]/ajustes">) {
  const business = await getEditableBusiness((await params).negocio);
  if (!business) notFound();
  const { slug, name, primaryColor, accentColor } = business;

  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Marca y ajustes</h1>
      <div className={styles.forms}>
        <section className={styles.card}>
          <h2>Tu marca</h2>
          <BrandForm
            slug={slug}
            values={{ name, primaryColor, accentColor }}
            hasLogo={Boolean(business.logoKey)}
            nameMaxLength={BUSINESS_NAME_MAX_LENGTH}
          />
        </section>
        <section className={styles.card}>
          <h2>Tu forma de trabajar</h2>
          <SettingsForm
            slug={slug}
            values={{
              workMode: business.workMode,
              phone: business.phone ?? "",
              currency: business.currency,
              timeZone: business.timeZone,
              country: business.country,
            }}
          />
        </section>
        <PublicPageCard business={business} />
      </div>
    </main>
  );
}
