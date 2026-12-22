"use client";

import { useActionState } from "react";
import { FormError, SubmitButton } from "@/components/form";
import { signOutAction } from "./actions";

export function SignOutButton() {
  const [state, action, pending] = useActionState(signOutAction, {});

  return (
    <form action={action}>
      <FormError message={state.error} />
      <SubmitButton pending={pending}>Salir</SubmitButton>
    </form>
  );
}
