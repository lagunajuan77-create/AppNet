export function isPhone(value: string) {
  const digits = value.replaceAll(/\D/g, "").length;
  return /^\+?[\d ()-]+$/.test(value) && digits >= 6 && digits <= 15;
}

export function phoneLink(value: string) {
  return `tel:${value.replaceAll(/[^\d+]/g, "")}`;
}
