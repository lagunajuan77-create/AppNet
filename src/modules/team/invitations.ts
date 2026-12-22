import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { requireOwnedBusiness } from "@/modules/identity/businesses";
import { requireUser } from "@/modules/identity/session";
import { getPrisma } from "@/server/database/client";
import { sendEmail } from "@/server/integrations/email";
import { readInvitationToken } from "./invitation-token";

const VALID_DAYS = 7;
const MAX_PENDING = 20;

export type InviteResult =
  "sent" | "solo" | "already-member" | "too-many" | "email-failed";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Invita como miembro. Repetir el correo sustituye la invitación anterior. */
export async function inviteMember(
  slug: string,
  email: string,
): Promise<InviteResult> {
  const { id: businessId } = await requireOwnedBusiness(slug);
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + VALID_DAYS * 24 * 60 * 60 * 1000);

  const result = await getPrisma().$transaction(async (tx) => {
    // Bloquea el negocio para que dos envíos a la vez no superen el límite.
    await tx.$queryRaw`SELECT "id" FROM "Business" WHERE "id" = ${businessId}::uuid FOR UPDATE`;
    const { name, workMode } = await tx.business.findUniqueOrThrow({
      where: { id: businessId },
      select: { name: true, workMode: true },
    });
    if (workMode !== "TEAM") return "solo";
    if (
      await tx.membership.findFirst({ where: { businessId, user: { email } } })
    ) {
      return "already-member";
    }

    await tx.invitation.deleteMany({
      where: { businessId, OR: [{ email }, { expiresAt: { lte: now } }] },
    });
    if ((await tx.invitation.count({ where: { businessId } })) >= MAX_PENDING) {
      return "too-many";
    }
    await tx.invitation.create({
      data: { businessId, email, tokenHash, expiresAt },
    });
    return { name };
  });
  if (typeof result === "string") return result;

  const businessName = result.name.replaceAll(/\s+/g, " ");
  try {
    await sendEmail({
      kind: "invitacion",
      to: email,
      subject: `Te han invitado a ${businessName}`,
      text: `Usa este enlace para unirte al equipo de ${businessName} en AppNet. Entra con este mismo correo. Caduca en ${VALID_DAYS} días.`,
      link: {
        label: "Ver la invitación",
        url: new URL(`/invitacion/${token}`, process.env.BETTER_AUTH_URL).href,
      },
    });
  } catch (error) {
    console.error("No se pudo enviar una invitación", error);
    await getPrisma().invitation.deleteMany({ where: { tokenHash } });
    return "email-failed";
  }
  return "sent";
}

/** Invitación vigente, o `null` si no existe, se usó, se revocó o caducó. */
export async function findInvitation(value: string) {
  const token = readInvitationToken(value);
  if (!token) return null;
  return getPrisma().invitation.findFirst({
    where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
    select: { email: true, business: { select: { name: true } } },
  });
}

/** Devuelve la dirección del negocio, o `null` si la invitación no sirve. */
export async function acceptInvitation(value: string) {
  const user = await requireUser();
  const token = readInvitationToken(value);
  if (!token) return null;

  return getPrisma().$transaction(async (tx) => {
    const valid = {
      tokenHash: hashToken(token),
      email: user.email,
      expiresAt: { gt: new Date() },
    };
    const invitation = await tx.invitation.findFirst({
      where: valid,
      select: { businessId: true, business: { select: { slug: true } } },
    });
    const verified = await tx.user.count({
      where: { id: user.id, emailVerified: true },
    });
    if (!invitation || !verified) return null;

    // Solo un intento consigue borrarla: así se usa una única vez, y no sirve
    // si se revoca en ese mismo momento.
    const { count } = await tx.invitation.deleteMany({ where: valid });
    if (count === 0) return null;

    const { businessId, business } = invitation;
    await tx.membership.upsert({
      where: { businessId_userId: { businessId, userId: user.id } },
      update: {},
      create: { businessId, userId: user.id, role: "MEMBER" },
    });
    return business.slug;
  });
}

export async function revokeInvitation(slug: string, id: string) {
  const { id: businessId } = await requireOwnedBusiness(slug);
  await getPrisma().invitation.deleteMany({ where: { id, businessId } });
}
