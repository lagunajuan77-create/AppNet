/** Convierte «45», «45,5» o «45.50» en céntimos; `null` si no es un precio. */
export function parsePrice(value: string) {
  const match = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(value);
  if (!match) return null;
  const cents =
    Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

export function formatMoney(cents: number, currency: string) {
  return new Intl.NumberFormat("es", { style: "currency", currency }).format(
    cents / 100,
  );
}
