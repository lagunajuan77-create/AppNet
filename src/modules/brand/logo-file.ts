const types = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

export type LogoExtension = keyof typeof types;

/** Mira el contenido real; el nombre y el tipo que envía el navegador no bastan. */
export function detectLogoType(content: Uint8Array): LogoExtension | null {
  const startsWith = (bytes: number[], offset = 0) =>
    bytes.every((byte, index) => content[offset + index] === byte);

  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return "png";
  if (startsWith([0xff, 0xd8, 0xff])) return "jpg";
  // «RIFF» … «WEBP»
  if (
    startsWith([0x52, 0x49, 0x46, 0x46]) &&
    startsWith([0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "webp";
  }
  return null;
}

export function logoContentType(key: string) {
  return types[key.split(".").at(-1) as LogoExtension];
}
