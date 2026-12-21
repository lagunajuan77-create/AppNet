"use client";

import { useState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import styles from "@/components/form.module.css";
import { authClient } from "@/modules/identity/auth-client";
import { useAuthForm } from "@/modules/identity/use-auth-form";

export function RequestResetForm() {
  const [sent, setSent] = useState(false);
  const { pending, error, onSubmit } = useAuthForm(
    (value) =>
      authClient.requestPasswordReset({
        email: value("email"),
        redirectTo: "/restablecer",
      }),
    () => setSent(true),
  );

  if (sent) {
    return (
      <p role="status" className={styles.notice}>
        Si existe una cuenta con ese correo, recibirás un enlace para elegir una
        contraseña nueva.
      </p>
    );
  }

  return (
    <form method="post" className={styles.form} onSubmit={onSubmit}>
      <Field label="Correo" name="email" type="email" autoComplete="email" />
      <FormError message={error} />
      <SubmitButton pending={pending}>Enviar enlace</SubmitButton>
    </form>
  );
}
