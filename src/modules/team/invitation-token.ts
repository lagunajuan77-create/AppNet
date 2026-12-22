/** Se puede usar en el navegador: solo comprueba la forma, no si es válida. */
export function readInvitationToken(value: unknown) {
  return typeof value === "string" && /^[\w-]{43}$/.test(value) ? value : null;
}
