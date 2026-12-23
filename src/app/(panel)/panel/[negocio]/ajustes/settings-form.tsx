"use client";

import { useActionState } from "react";
import { Field, FormError, SelectField, SubmitButton } from "@/components/form";
import styles from "@/components/form.module.css";
import {
  countries,
  currencies,
  timeZones,
  workModes,
} from "@/modules/brand/options";
import { updateSettingsAction, type SettingsValues } from "./actions";

type Props = { slug: string; values: SettingsValues };

export function SettingsForm({ slug, values }: Props) {
  // El negocio va en un campo: usar `bind` aquí bloquea el servidor si se
  // envía antes de cargar el JavaScript.
  const [state, action, pending] = useActionState(updateSettingsAction, {
    attempt: 0,
    values,
  });

  return (
    <form
      key={state.attempt}
      action={action}
      className={styles.form}
      aria-label="Ajustes"
    >
      <input type="hidden" name="slug" value={slug} />
      <SelectField
        label="¿Cómo trabajas?"
        name="workMode"
        options={workModes}
        defaultValue={state.values.workMode}
      />
      <Field
        label="Teléfono (opcional)"
        name="phone"
        type="tel"
        autoComplete="tel"
        maxLength={30}
        required={false}
        defaultValue={state.values.phone}
      />
      <SelectField
        label="Moneda"
        name="currency"
        options={currencies}
        defaultValue={state.values.currency}
      />
      <SelectField
        label="País"
        name="country"
        options={countries}
        defaultValue={state.values.country}
      />
      <SelectField
        label="Zona horaria"
        name="timeZone"
        options={timeZones}
        defaultValue={state.values.timeZone}
      />
      <FormError message={state.error} />
      {state.saved && (
        <p role="status" className={styles.notice}>
          Ajustes guardados.
        </p>
      )}
      <SubmitButton pending={pending}>Guardar ajustes</SubmitButton>
    </form>
  );
}
