"use client";

import { useState, type FormEvent } from "react";
import { authErrorMessage } from "./auth-client";

type Result = { error: { code?: string; status: number } | null };

/** Envío común de los formularios de cuenta: espera, errores y resultado. */
export function useAuthForm(
  send: (value: (name: string) => string) => Promise<Result>,
  onSuccess: () => void,
) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      const result = await send((name) => String(data.get(name) ?? ""));
      if (result.error) setError(authErrorMessage(result.error));
      else onSuccess();
    } catch {
      setError(authErrorMessage({ status: 0 }));
    } finally {
      setPending(false);
    }
  }

  return { pending, error, onSubmit };
}
