"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/server/security/auth";

export type SignOutState = { error?: string };

/** Va en el servidor para que funcione aunque la página no haya terminado de cargar. */
export async function signOutAction(): Promise<SignOutState> {
  try {
    await getAuth().api.signOut({ headers: await headers() });
  } catch (error) {
    console.error("No se pudo cerrar la sesión", error);
    return { error: "No se ha podido cerrar la sesión. Inténtalo de nuevo." };
  }
  redirect("/entrar");
}
