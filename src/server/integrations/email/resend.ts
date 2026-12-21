import "server-only";
import { renderEmail } from "./template";
import type { Email } from "./types";

/** Preparado para cuando haya un dominio verificado en Resend. */
export async function sendResendEmail(email: Email) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new Error("Faltan RESEND_API_KEY o EMAIL_FROM para usar Resend");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email.to],
      subject: email.subject,
      html: renderEmail(email),
      text: `${email.text}\n\n${email.link.label}: ${email.link.url}`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Resend rechazó el correo (${response.status})`);
  }
}
