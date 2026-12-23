"use server";

import { revalidatePath } from "next/cache";
import { detectLogoType } from "@/modules/brand/logo-file";
import {
  countries,
  currencies,
  isOption,
  LOGO_MAX_BYTES,
  timeZones,
  workModes,
} from "@/modules/brand/options";
import { isPhone } from "@/modules/brand/phone";
import { updatePublicPage } from "@/modules/brand/public-page";
import { updateBrand, updateSettings } from "@/modules/brand/settings";
import { BUSINESS_NAME_MAX_LENGTH } from "@/modules/identity/businesses";
import { requireUser } from "@/modules/identity/session";

export type FormState<Values> = {
  /** Cambia en cada envío para volver a pintar los campos con sus valores. */
  attempt: number;
  values: Values;
  error?: string;
  saved?: boolean;
};

export type BrandValues = {
  name: string;
  primaryColor: string;
  accentColor: string;
};

export type SettingsValues = {
  workMode: string;
  phone: string;
  currency: string;
  timeZone: string;
  country: string;
};

function readText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function updateBrandAction(
  previous: FormState<BrandValues>,
  formData: FormData,
): Promise<FormState<BrandValues>> {
  await requireUser();
  const slug = readText(formData, "slug");
  const values = {
    name: readText(formData, "name"),
    primaryColor: readText(formData, "primaryColor").toLowerCase(),
    accentColor: readText(formData, "accentColor").toLowerCase(),
  };
  const attempt = previous.attempt + 1;
  const fail = (error: string) => ({ attempt, values, error });

  if (!values.name) return fail("Escribe el nombre del negocio.");
  if (values.name.length > BUSINESS_NAME_MAX_LENGTH) {
    return fail(
      `El nombre no puede superar los ${BUSINESS_NAME_MAX_LENGTH} caracteres.`,
    );
  }
  if (
    ![values.primaryColor, values.accentColor].every((color) =>
      /^#[0-9a-f]{6}$/.test(color),
    )
  ) {
    return fail("Elige unos colores válidos.");
  }

  const file = formData.get("logo");
  if (file instanceof File && file.size > 0) {
    if (file.size > LOGO_MAX_BYTES) {
      return fail("El logo no puede superar los 2 MB.");
    }
    const content = new Uint8Array(await file.arrayBuffer());
    const extension = detectLogoType(content);
    if (!extension) return fail("El logo debe ser una imagen PNG, JPG o WebP.");
    await updateBrand(slug, values, { type: "replace", content, extension });
  } else {
    const remove = formData.get("removeLogo") === "on";
    await updateBrand(slug, values, { type: remove ? "remove" : "keep" });
  }

  revalidatePath("/panel", "layout");
  return { attempt, values, saved: true };
}

export async function updateSettingsAction(
  previous: FormState<SettingsValues>,
  formData: FormData,
): Promise<FormState<SettingsValues>> {
  await requireUser();
  const slug = readText(formData, "slug");
  const values = {
    workMode: readText(formData, "workMode"),
    phone: readText(formData, "phone"),
    currency: readText(formData, "currency"),
    timeZone: readText(formData, "timeZone"),
    country: readText(formData, "country"),
  };
  const { workMode, phone, currency, timeZone, country } = values;
  const attempt = previous.attempt + 1;
  const fail = (error: string) => ({ attempt, values, error });

  if (!isOption(workModes, workMode)) return fail("Elige cómo trabajas.");
  if (!isOption(currencies, currency)) return fail("Elige una moneda.");
  if (!isOption(countries, country)) return fail("Elige un país.");
  if (!isOption(timeZones, timeZone)) return fail("Elige una zona horaria.");
  if (phone && !isPhone(phone)) {
    return fail("Escribe un teléfono válido, por ejemplo +34 600 123 456.");
  }

  await updateSettings(slug, {
    workMode,
    phone: phone || null,
    currency,
    timeZone,
    country,
  });
  revalidatePath("/panel", "layout");
  return { attempt, values, saved: true };
}

export async function setPublishedAction(slug: string, isPublished: boolean) {
  await requireUser();
  await updatePublicPage(slug, { isPublished: isPublished === true });
  revalidatePath("/panel", "layout");
}

export async function setShowPhoneAction(slug: string, showPhone: boolean) {
  await requireUser();
  await updatePublicPage(slug, { showPhone: showPhone === true });
  revalidatePath("/panel", "layout");
}
