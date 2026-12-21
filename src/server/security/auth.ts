import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { after } from "next/server";
import { getPrisma } from "@/server/database/client";
import { sendEmail } from "@/server/integrations/email";

function createAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  const baseURL = process.env.BETTER_AUTH_URL;
  if (!secret || !baseURL) {
    throw new Error("Faltan BETTER_AUTH_SECRET o BETTER_AUTH_URL en .env");
  }

  return betterAuth({
    appName: "AppNet",
    secret,
    baseURL,
    database: prismaAdapter(getPrisma(), {
      provider: "postgresql",
      transaction: true,
    }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) =>
        sendEmail({
          kind: "recuperacion",
          to: user.email,
          subject: "Cambia tu contraseña de AppNet",
          text: "Usa este enlace para elegir una contraseña nueva. Caduca en una hora.",
          link: { label: "Elegir contraseña nueva", url },
        }),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      sendVerificationEmail: ({ user, url }) =>
        sendEmail({
          kind: "verificacion",
          to: user.email,
          subject: "Confirma tu correo de AppNet",
          text: "Usa este enlace para confirmar tu correo. Caduca en una hora.",
          link: { label: "Confirmar mi correo", url },
        }),
    },
    advanced: {
      database: { generateId: "uuid" },
      // Responde sin esperar al correo: así el tiempo no revela si existe la cuenta.
      backgroundTasks: { handler: (task) => after(() => task) },
    },
    telemetry: { enabled: false },
    plugins: [nextCookies()],
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

/** Se crea al primer uso para poder compilar sin `.env`. */
export function getAuth() {
  return (auth ??= createAuth());
}
