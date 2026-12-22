"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/modules/identity/session";
import { acceptInvitation } from "@/modules/team/invitations";

export async function acceptInvitationAction(token: string) {
  await requireUser();
  const slug = await acceptInvitation(token);
  revalidatePath("/panel", "layout");
  // Si ya no sirve, la misma página explica por qué.
  redirect(
    slug ? `/panel/${slug}` : `/invitacion/${encodeURIComponent(token)}`,
  );
}
