"use server";

import { redirect } from "next/navigation";
import {
  BUSINESS_NAME_MAX_LENGTH,
  createFirstBusiness,
} from "@/modules/identity/businesses";
import { requireUser } from "@/modules/identity/session";

export type CreateBusinessState = { error?: string; name?: string };

export async function createBusinessAction(
  _previous: CreateBusinessState,
  formData: FormData,
): Promise<CreateBusinessState> {
  await requireUser();
  const value = formData.get("name");
  const name = typeof value === "string" ? value.trim() : "";
  if (!name) return { error: "Escribe el nombre del negocio." };
  if (name.length > BUSINESS_NAME_MAX_LENGTH) {
    return {
      error: `El nombre no puede superar los ${BUSINESS_NAME_MAX_LENGTH} caracteres.`,
      name,
    };
  }

  await createFirstBusiness(name);
  redirect("/panel");
}
