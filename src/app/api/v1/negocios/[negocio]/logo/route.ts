import { logoContentType } from "@/modules/brand/logo-file";
import { getOwnBusiness } from "@/modules/identity/businesses";
import { getCurrentUser } from "@/modules/identity/session";
import { getStorage } from "@/server/integrations/storage";

/** Los logos solo salen por aquí, después de comprobar el acceso. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/v1/negocios/[negocio]/logo">,
) {
  const { negocio } = await params;
  const business = (await getCurrentUser()) && (await getOwnBusiness(negocio));
  const content =
    business?.logoKey && (await getStorage().read(business.logoKey));
  if (!business?.logoKey || !content) {
    return new Response(null, { status: 404 });
  }

  return new Response(content, {
    headers: {
      "Content-Type": logoContentType(business.logoKey),
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
