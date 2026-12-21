"use client";

import { Field, FormError, SubmitButton } from "@/components/form";
import styles from "@/components/form.module.css";
import { authClient } from "@/modules/identity/auth-client";
import { useAuthForm } from "@/modules/identity/use-auth-form";

export function ResetForm({ token }: { token: string }) {
  const { pending, error, onSubmit } = useAuthForm(
    (value) =>
      authClient.resetPassword({ newPassword: value("password"), token }),
    () => window.location.replace("/entrar?restablecida=1"),
  );

  return (
    <form method="post" className={styles.form} onSubmit={onSubmit}>
      <Field
        label="Contraseña nueva (mínimo 8 caracteres)"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        maxLength={128}
      />
      <FormError message={error} />
      <SubmitButton pending={pending}>Cambiar contraseña</SubmitButton>
    </form>
  );
}
