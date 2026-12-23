export const EMAIL_MAX_LENGTH = 254;

export function isEmail(value: string) {
  return (
    value.length <= EMAIL_MAX_LENGTH &&
    /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(value)
  );
}

/** Abre el programa de correo con el mensaje escrito; se envía desde allí. */
export function emailLink(email: string, subject: string, text: string) {
  const address = encodeURIComponent(email).replace("%40", "@");
  const body = text.replaceAll("\n", "\r\n");
  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
