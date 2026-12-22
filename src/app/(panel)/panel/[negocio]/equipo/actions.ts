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

function readText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function inviteAction(
  previous: InviteState,
  formData: FormData,
): Promise<InviteState> {
  await requireUser();
  const email = readText(formData, "email").toLowerCase();
  const attempt = previous.attempt + 1;
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return { attempt, email, error: "Escribe un correo válido." };
  }

  const result = await inviteMember(readText(formData, "slug"), email);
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
