"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import styles from "@/components/form.module.css";
import { createBusinessAction } from "./actions";

export function CreateBusinessForm({ maxLength }: { maxLength: number }) {
  const [state, action, pending] = useActionState(createBusinessAction, {});

  return (
    <form action={action} className={styles.form}>
      <Field
        label="Nombre del negocio"
        name="name"
        autoComplete="organization"
        maxLength={maxLength}
        defaultValue={state.name}
      />
      <FormError message={state.error} />
      <SubmitButton pending={pending}>Crear negocio</SubmitButton>
    </form>
  );
}
