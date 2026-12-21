import "server-only";
import { sendLocalEmail } from "./local";
import { sendResendEmail } from "./resend";
import type { Email } from "./types";

export async function sendEmail(email: Email) {
  // En producción hay que elegir el proveedor de forma explícita.
  const provider =
    process.env.EMAIL_PROVIDER ||
    (process.env.NODE_ENV === "production" ? undefined : "local");

  switch (provider) {
    case "local":
      return sendLocalEmail(email);
    case "resend":
      return sendResendEmail(email);
    default:
      throw new Error("EMAIL_PROVIDER debe ser «local» o «resend»");
  }
}
