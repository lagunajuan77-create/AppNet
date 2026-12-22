"use client";

import { Field, FormError, SubmitButton } from "@/components/form";
import styles from "@/components/form.module.css";
import { authClient } from "@/modules/identity/auth-client";
import { useAuthForm } from "@/modules/identity/use-auth-form";

export function SignInForm({ invitation }: { invitation: string | null }) {
  const { pending, error, onSubmit } = useAuthForm(
    (value) =>
      authClient.signIn.email({
        email: value("email"),
        password: value("password"),
        callbackURL: invitation
          ? `/entrar?verificado=1&invitacion=${invitation}`
          : "/entrar?verificado=1",
      }),
    // Carga completa para no reutilizar páginas de otra sesión.
    () =>
      window.location.assign(
        invitation ? `/invitacion/${invitation}` : "/panel",
      ),
  );

  return (
    <form method="post" className={styles.form} onSubmit={onSubmit}>
      <Field label="Correo" name="email" type="email" autoComplete="email" />
      <Field
        label="Contraseña"
        name="password"
        type="password"
        autoComplete="current-password"
      />
      <FormError message={error} />
      <SubmitButton pending={pending}>Entrar</SubmitButton>
    </form>
  );
}
