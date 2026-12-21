import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

type AuthError = { code?: string; status: number };

const messages: Record<string, string> = {
  INVALID_EMAIL: "Escribe un correo válido.",
  INVALID_EMAIL_OR_PASSWORD: "El correo o la contraseña no son correctos.",
  INVALID_TOKEN: "El enlace no es válido o ha caducado. Pide uno nuevo.",
  PASSWORD_TOO_SHORT: "La contraseña debe tener al menos 8 caracteres.",
  PASSWORD_TOO_LONG: "La contraseña es demasiado larga.",
  EMAIL_NOT_VERIFIED:
    "Falta confirmar tu correo. Te hemos enviado un enlace nuevo.",
};

export function authErrorMessage({ code, status }: AuthError) {
  if (status === 429) {
    return "Demasiados intentos. Espera unos segundos y vuelve a probar.";
  }
  return (
    (code && messages[code]) || "Algo ha fallado. Inténtalo de nuevo en un momento."
  );
}
