import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { BusinessLogo } from "@/components/business-logo";
import { countPendingRequests } from "@/modules/bookings/requests";
import { readableTextColor } from "@/modules/brand/colors";
import { getOwnBusiness } from "@/modules/identity/businesses";
import { SignOutButton } from "../../sign-out-button";
import { AutoRefresh } from "./auto-refresh";
import { BusinessNav } from "./business-nav";
import styles from "./layout.module.css";

/** Marco con la marca del negocio. Cada página comprueba también el acceso. */
export default async function BusinessLayout({
  children,
  params,
}: LayoutProps<"/panel/[negocio]">) {
  const business = await getOwnBusiness((await params).negocio);
  if (!business) notFound();
  const { slug, name, role, primaryColor, accentColor } = business;
  const isOwner = role === "OWNER";
  const pending = isOwner ? await countPendingRequests(slug) : 0;

  const colors = {
    "--brand": primaryColor,
    "--on-brand": readableTextColor(primaryColor),
    "--accent": accentColor,
    "--on-accent": readableTextColor(accentColor),
  } as CSSProperties;

  return (
    <div className={styles.shell} style={colors}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <BusinessLogo business={business} size={44} />
          <strong>{name}</strong>
        </div>
        <BusinessNav slug={slug} isOwner={isOwner} pending={pending} />
        {isOwner && <AutoRefresh />}
        <div className={styles.signOut}>
          <SignOutButton />
        </div>
      </aside>
      {children}
    </div>
  );
}
