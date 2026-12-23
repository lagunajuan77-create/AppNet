import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { BusinessLogo } from "@/components/business-logo";
import { Icon } from "@/components/icon";
import { readableTextColor } from "@/modules/brand/colors";
import { phoneLink } from "@/modules/brand/phone";
import { getPublicPage } from "@/modules/brand/public-page";
import styles from "./page.module.css";
import { RequestForm } from "./request-form";

export async function generateMetadata({
  params,
}: PageProps<"/reservar/[negocio]">): Promise<Metadata> {
  const page = await getPublicPage((await params).negocio);
  if (!page) notFound();
  return {
    title: page.name,
    description: `Página de ${page.name}`,
    robots: page.isPublished ? undefined : { index: false },
  };
}

export default async function PublicBusinessPage({
  params,
}: PageProps<"/reservar/[negocio]">) {
  const page = await getPublicPage((await params).negocio);
  if (!page) notFound();
  const { slug, name, primaryColor, accentColor, phone, isPublished } = page;

  const colors = {
    "--brand": primaryColor,
    "--on-brand": readableTextColor(primaryColor),
    "--accent": accentColor,
    "--on-accent": readableTextColor(accentColor),
  } as CSSProperties;

  return (
    <div className={styles.page} style={colors}>
      {!isPublished && (
        <p className={styles.preview} role="note">
          <strong>Vista previa.</strong> Solo tú puedes ver esta página. El
          formulario se activará al publicarla.{" "}
          <Link href={`/panel/${slug}/ajustes`}>Volver a los ajustes</Link>
        </p>
      )}
      <main className={styles.main}>
        <div className={styles.hero}>
          <BusinessLogo business={page} size={112} />
          <h1>{name}</h1>
          {phone && (
            <a href={phoneLink(phone)} className={styles.phone}>
              <Icon name="phone" /> {phone}
            </a>
          )}
        </div>
        <section className={styles.card}>
          <h2>Solicita una limpieza</h2>
          <RequestForm
            slug={slug}
            businessName={name}
            submissionId={randomUUID()}
            country={page.country}
            dates={page.dates}
            disabled={!isPublished}
          />
        </section>
      </main>
    </div>
  );
}
