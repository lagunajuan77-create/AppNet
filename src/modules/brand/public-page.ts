import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { requestDateRange } from "@/modules/bookings/local-date";
import {
  getOwnBusiness,
  requireOwnedBusiness,
} from "@/modules/identity/businesses";
import { getCurrentUser } from "@/modules/identity/session";
import { getPrisma } from "@/server/database/client";

/**
 * Lo único que puede ver un cliente. Devuelve `null` si no existe o si es un
 * borrador, salvo para su propietario, que lo ve como vista previa.
 */
export const getPublicPage = cache(async (slug: string) => {
  // Se consulta en cada visita: al retirarla deja de verse en el momento.
  await connection();
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const business = await getPrisma().business.findUnique({
    where: { slug },
    select: {
      slug: true,
      name: true,
      primaryColor: true,
      accentColor: true,
      logoKey: true,
      phone: true,
      showPhone: true,
      isPublished: true,
      timeZone: true,
      country: true,
    },
  });
  if (!business) return null;
  if (!business.isPublished) {
    const own = (await getCurrentUser()) && (await getOwnBusiness(slug));
    if (own?.role !== "OWNER") return null;
  }

  const { showPhone, phone, timeZone, ...visible } = business;
  return {
    ...visible,
    phone: showPhone ? phone : null,
    dates: requestDateRange(timeZone),
  };
});

export async function updatePublicPage(
  slug: string,
  data: { isPublished: boolean } | { showPhone: boolean },
) {
  const { id } = await requireOwnedBusiness(slug);
  await getPrisma().business.update({ where: { id }, data });
}
