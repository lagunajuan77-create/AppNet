"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/modules/identity/session";
import {
  inviteMember,
  revokeInvitation,
  type InviteResult,
} from "@/modules/team/invitations";
import { removeMember } from "@/modules/team/members";

export type InviteState = {
  /** Cambia en cada envío para volver a pintar el campo con su valor. */
  attempt: number;
  email: string;
  error?: string;
  sentTo?: string;
};

const errors: Record<Exclude<InviteResult, "sent">, string> = {
  solo: "Para invitar, elige «Tengo un equipo» en Marca y ajustes.",
  "already-member": "Esa persona ya está en tu equipo.",
  "too-many": "Tienes demasiadas invitaciones pendientes. Revoca alguna antes.",
  "email-failed": "No se ha podido enviar el correo. Inténtalo de nuevo.",
};

const EMAIL_PATTERN = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const ID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export async function inviteAction(
  slug: string,
  previous: InviteState,
  formData: FormData,
): Promise<InviteState> {
  await requireUser();
  const value = formData.get("email");
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  const attempt = previous.attempt + 1;
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return { attempt, email, error: "Escribe un correo válido." };
  }

  const result = await inviteMember(slug, email);
  revalidatePath("/panel", "layout");
  return result === "sent"
    ? { attempt, email: "", sentTo: email }
    : { attempt, email, error: errors[result] };
}

export async function revokeInvitationAction(slug: string, id: string) {
  await requireUser();
  if (ID_PATTERN.test(id)) await revokeInvitation(slug, id);
  revalidatePath("/panel", "layout");
}

export async function removeMemberAction(slug: string, id: string) {
  await requireUser();
  if (ID_PATTERN.test(id)) await removeMember(slug, id);
  revalidatePath("/panel", "layout");
}
