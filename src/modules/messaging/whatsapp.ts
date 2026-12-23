/**
 * Abre WhatsApp con el mensaje escrito; se envía a mano desde allí. Necesita
 * el teléfono con prefijo y solo con cifras. Devuelve `null` si está incompleto.
 */
export function whatsappLink(phoneKey: string, text: string) {
  return /^[1-9]\d{9,14}$/.test(phoneKey)
    ? `https://wa.me/${phoneKey}?text=${encodeURIComponent(text)}`
    : null;
}
