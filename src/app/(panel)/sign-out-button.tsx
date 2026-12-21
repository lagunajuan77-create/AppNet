"use client";

import { FormError, SubmitButton } from "@/components/form";
import { authClient } from "@/modules/identity/auth-client";
import { useAuthForm } from "@/modules/identity/use-auth-form";

export function SignOutButton() {
  const { pending, error, onSubmit } = useAuthForm(
    () => authClient.signOut(),
    // Carga completa para no conservar en memoria páginas privadas.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    () => window.location.assign("/entrar"),
  );

  return (
    <form method="post" onSubmit={onSubmit}>
      <FormError message={error} />
      <SubmitButton pending={pending}>Salir</SubmitButton>
    </form>
  );
}
