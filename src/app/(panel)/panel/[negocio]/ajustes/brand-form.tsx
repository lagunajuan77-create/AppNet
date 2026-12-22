"use client";

import { useActionState, useState, type ChangeEvent } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import styles from "@/components/form.module.css";
import { LOGO_MAX_BYTES } from "@/modules/brand/options";
import { updateBrandAction, type BrandValues } from "./actions";

type Props = {
  slug: string;
  values: BrandValues;
  hasLogo: boolean;
  nameMaxLength: number;
};

export function BrandForm({ slug, values, hasLogo, nameMaxLength }: Props) {
  // El negocio va en un campo: usar `bind` aquí bloquea el servidor si se
  // envía antes de cargar el JavaScript.
  const [state, action, pending] = useActionState(updateBrandAction, {
    attempt: 0,
    values,
  });
  const [fileError, setFileError] = useState<string | null>(null);

  function checkFile({ target }: ChangeEvent<HTMLInputElement>) {
    // Avisa antes de enviar; el servidor vuelve a comprobarlo.
    const tooLarge = (target.files?.[0]?.size ?? 0) > LOGO_MAX_BYTES;
    if (tooLarge) target.value = "";
    setFileError(tooLarge ? "El logo no puede superar los 2 MB." : null);
  }

  return (
    <form
      key={state.attempt}
      action={action}
      className={styles.form}
      aria-label="Marca"
    >
      <input type="hidden" name="slug" value={slug} />
      <Field
        label="Nombre del negocio"
        name="name"
        autoComplete="organization"
        maxLength={nameMaxLength}
        defaultValue={state.values.name}
      />
      <div className={styles.row}>
        <Field
          label="Color principal"
          name="primaryColor"
          type="color"
          defaultValue={state.values.primaryColor}
        />
        <Field
          label="Color de acento"
          name="accentColor"
          type="color"
          defaultValue={state.values.accentColor}
        />
      </div>
      <Field
        label="Logo (PNG, JPG o WebP, hasta 2 MB)"
        name="logo"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        required={false}
        onChange={checkFile}
      />
      {hasLogo && (
        <label className={styles.check}>
          <input type="checkbox" name="removeLogo" /> Quitar el logo actual
        </label>
      )}
      <FormError message={fileError ?? state.error} />
      {state.saved && !fileError && (
        <p role="status" className={styles.notice}>
          Marca guardada.
        </p>
      )}
      <SubmitButton pending={pending}>Guardar marca</SubmitButton>
    </form>
  );
}
