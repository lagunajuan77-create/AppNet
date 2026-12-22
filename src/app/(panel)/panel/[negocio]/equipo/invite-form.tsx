"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import styles from "@/components/form.module.css";
import { inviteAction } from "./actions";

export function InviteForm({ slug }: { slug: string }) {
  // El negocio va en un campo: usar `bind` aquí bloquea el servidor si se
  // envía antes de cargar el JavaScript.
  const [state, action, pending] = useActionState(inviteAction, {
    attempt: 0,
    email: "",
  });

  return (
    <form
      key={state.attempt}
      action={action}
      className={styles.form}
      aria-label="Invitar"
    >
      <input type="hidden" name="slug" value={slug} />
      <Field
        label="Correo de la persona"
        name="email"
        type="email"
        autoComplete="off"
        maxLength={254}
        defaultValue={state.email}
      />
      <FormError message={state.error} />
      {state.sentTo && (
        <p role="status" className={styles.notice}>
          Invitación preparada para {state.sentTo}.
        </p>
      )}
      <SubmitButton pending={pending}>Invitar</SubmitButton>
    </form>
  );
}
