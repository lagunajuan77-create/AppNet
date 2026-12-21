import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { renderEmail } from "./template";
import type { Email } from "./types";

/** No envía nada: guarda cada correo como una página en `correos-prueba/`. */
export async function sendLocalEmail(email: Email) {
  const folder = path.join(process.cwd(), "correos-prueba");
  const date = new Date().toISOString().replaceAll(/[:.]/g, "-");
  const file = `${date}-${email.kind}-${randomUUID().slice(0, 8)}.html`;
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, file), renderEmail(email), "utf8");
  console.info(`Correo de prueba guardado: correos-prueba/${file}`);
}
