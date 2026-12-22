import { execFile } from "node:child_process";
import { randomInt, randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import {
  expect,
  test as base,
  type Browser,
  type Locator,
  type Page,
} from "@playwright/test";

const MAIL_FOLDER = "correos-prueba";

export type Person = { name: string; email: string; password: string };

export function newPerson(name: string): Person {
  return {
    name,
    email: `${randomUUID()}@example.com`,
    password: randomUUID(),
  };
}

export function newAddress() {
  return `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
}

/** Cada prueba usa otra dirección para no compartir el límite de intentos. */
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    await provide({ "x-forwarded-for": newAddress() });
  },
});

/** Cambia el papel directamente en la base de pruebas. */
export async function setMembership(
  slug: string,
  person: Person,
  role: string,
) {
  const { stdout } = await promisify(execFile)(process.execPath, [
    "e2e/set-membership.ts",
    slug,
    person.email,
    role,
  ]);
  return stdout.trim();
}

export async function findMails(email: string, kind: string) {
  const files = await readdir(MAIL_FOLDER).catch(() => []);
  const mails = await Promise.all(
    files
      .filter((file) => file.includes(`-${kind}-`))
      .sort()
      .map((file) => readFile(path.join(MAIL_FOLDER, file), "utf8")),
  );
  return mails.filter((mail) => mail.includes(email));
}

export async function lastMailLink(email: string, kind: string) {
  await expect
    .poll(async () => (await findMails(email, kind)).length)
    .toBeGreaterThan(0);
  const mail = (await findMails(email, kind)).at(-1)!;
  return mail.match(/href="([^"]+)"/)![1].replaceAll("&amp;", "&");
}

export async function signUp(page: Page, person: Person) {
  await page.goto("/crear-cuenta");
  await page.getByLabel("Tu nombre").fill(person.name);
  await page.getByLabel("Correo").fill(person.email);
  await page.getByLabel("Contraseña").fill(person.password);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("status")).toContainText("Revisa tu correo");
}

export async function signIn(
  page: Page,
  { email, password }: Pick<Person, "email" | "password">,
) {
  await page.goto("/entrar");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

export async function signUpAndEnter(page: Page, person: Person) {
  await signUp(page, person);
  await page.goto(await lastMailLink(person.email, "verificacion"));
  await expect(page.getByRole("status")).toContainText("Correo confirmado");
  await signIn(page, person);
  await expect(page).toHaveURL("/crear-negocio");
}

export async function createBusiness(page: Page, name: string) {
  await page.getByLabel("Nombre del negocio").fill(name);
  await page.getByRole("button", { name: "Crear negocio" }).click();
  await page.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

/** Otra persona, en un navegador sin sesión. */
export async function newVisitor(browser: Browser) {
  const context = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": newAddress() },
  });
  return context.newPage();
}

/** Copia la petición que haría un botón, sin dejar que llegue al servidor. */
export async function captureAction(page: Page, button: Locator) {
  const captured = Promise.withResolvers<{
    url: string;
    headers: Record<string, string>;
    data: Buffer;
  }>();
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.continue();
    const {
      accept,
      "content-type": type,
      "next-action": action,
    } = request.headers();
    captured.resolve({
      url: request.url(),
      headers: {
        accept,
        "content-type": type,
        "next-action": action,
        origin: new URL(request.url()).origin,
      },
      data: request.postDataBuffer()!,
    });
    await route.abort();
  });
  await button.click();
  const action = await captured.promise;
  await page.unroute("**/*");
  expect(action.headers["next-action"]).toBeTruthy();
  return action;
}

export const replay = (
  page: Page,
  { url, ...options }: Awaited<ReturnType<typeof captureAction>>,
) => page.request.post(url, { ...options, maxRedirects: 0 });
