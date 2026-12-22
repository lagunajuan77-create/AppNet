"use client";

import { useState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import styles from "@/components/form.module.css";
import { authClient } from "@/modules/identity/auth-client";
import { useAuthForm } from "@/modules/identity/use-auth-form";

export function SignUpForm({ invitation }: { invitation: string | null }) {
  const [sent, setSent] = useState(false);
  const { pending, error, onSubmit } = useAuthForm(
    (value) =>
      authClient.signUp.email({
        name: value("name").trim(),
        email: value("email"),
        password: value("password"),
        callbackURL: invitation
          ? `/entrar?verificado=1&invitacion=${invitation}`
          : "/entrar?verificado=1",
      }),
    () => setSent(true),
  );

  if (sent) {
    return (
      <p role="status" className={styles.notice}>
        Revisa tu correo y abre el enlace para confirmar la cuenta. Si ya tenías
        una cuenta con ese correo, entra o recupera la contraseña.
      </p>
    );
  }

  return (
    <form method="post" className={styles.form} onSubmit={onSubmit}>
      <Field label="Tu nombre" name="name" autoComplete="name" maxLength={80} pattern=".*\S.*" title="Escribe tu nombre" />
      <Field label="Correo" name="email" type="email" autoComplete="email" />
      <Field
        label="Contraseña (mínimo 8 caracteres)"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        maxLength={128}
      />
      <FormError message={error} />
      <SubmitButton pending={pending}>Crear cuenta</SubmitButton>
    </form>
  );
}
