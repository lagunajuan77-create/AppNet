import { execFile } from "node:child_process";
import { readdir } from "node:fs/promises";
import { promisify } from "node:util";
import { expect, type Page } from "@playwright/test";
import {
  createBusiness,
  newAddress,
  newPerson,
  signUpAndEnter,
  test,
  type Person,
} from "./helpers";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const logo = { name: "logo.png", mimeType: "image/png", buffer: png };

const brandForm = (page: Page) => page.getByRole("form", { name: "Marca" });
const settingsForm = (page: Page) =>
  page.getByRole("form", { name: "Ajustes" });
const logoUrl = (slug: string) => `/api/v1/negocios/${slug}/logo`;

async function setMembership(slug: string, person: Person, role: string) {
  const { stdout } = await promisify(execFile)(process.execPath, [
    "e2e/set-membership.ts",
    slug,
    person.email,
    role,
  ]);
  return stdout.trim();
}

/** Crea cuenta y negocio, abre sus ajustes y devuelve la dirección del negocio. */
async function openSettings(page: Page, person: Person, business: string) {
  await signUpAndEnter(page, person);
  await createBusiness(page, business);
  const slug = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.getByRole("link", { name: "Marca y ajustes" }).click();
  await expect(brandForm(page)).toBeVisible();
  return slug;
}

async function saveBrand(page: Page) {
  await brandForm(page).getByRole("button", { name: "Guardar marca" }).click();
}

test("guardar la marca y cambiar o quitar el logo", async ({ page }) => {
  const person = newPerson("Fina");
  const slug = await openSettings(page, person, "Limpiezas Fina");
  const businessId = await setMembership(slug, person, "OWNER");
  const storedLogos = () =>
    readdir(`test-results/archivos/logos/${businessId}`).catch(() => []);

  await brandForm(page).getByLabel("Nombre").fill("Limpiezas Océano");
  await brandForm(page).getByLabel("Color principal").fill("#25445f");
  await brandForm(page).getByLabel("Color de acento").fill("#b9dded");
  await brandForm(page).getByLabel("Logo (PNG").setInputFiles(logo);
  await saveBrand(page);
  await expect(brandForm(page).getByRole("status")).toHaveText(
    "Marca guardada.",
  );

  await page.reload();
  await expect(brandForm(page).getByLabel("Nombre")).toHaveValue(
    "Limpiezas Océano",
  );
  await expect(brandForm(page).getByLabel("Color principal")).toHaveValue(
    "#25445f",
  );
  await expect(page.locator("aside")).toHaveCSS(
    "background-color",
    "rgb(37, 68, 95)",
  );
  const image = page.getByRole("img", { name: "Logo de Limpiezas Océano" });
  await expect(image).toHaveJSProperty("naturalWidth", 1);
  const response = await page.request.get(logoUrl(slug));
  expect(response.headers()["content-type"]).toBe("image/png");
  expect(await response.body()).toEqual(png);
  const [firstLogo] = await storedLogos();

  // Cambiar el logo borra el archivo anterior.
  await brandForm(page).getByLabel("Logo (PNG").setInputFiles(logo);
  await saveBrand(page);
  await expect(brandForm(page).getByRole("status")).toBeVisible();
  await expect.poll(storedLogos).toHaveLength(1);
  expect(await storedLogos()).not.toContain(firstLogo);

  // Guardar sin tocar el logo lo conserva.
  await page.reload();
  await saveBrand(page);
  await expect(brandForm(page).getByRole("status")).toBeVisible();
  expect(await storedLogos()).toHaveLength(1);

  await brandForm(page).getByLabel("Quitar el logo actual").check();
  await saveBrand(page);
  await expect(image).toHaveCount(0);
  await expect.poll(storedLogos).toHaveLength(0);
  expect((await page.request.get(logoUrl(slug))).status()).toBe(404);
});

test("rechaza logos que no son imágenes o pesan demasiado", async ({
  page,
}) => {
  const slug = await openSettings(page, newPerson("Gema"), "Limpiezas Gema");
  const input = brandForm(page).getByLabel("Logo (PNG");
  const alert = brandForm(page).getByRole("alert");

  await input.setInputFiles({
    ...logo,
    buffer: Buffer.from("<script>alert(1)</script>"),
  });
  await saveBrand(page);
  await expect(alert).toContainText("PNG, JPG o WebP");

  const tooLarge = Buffer.concat([png, Buffer.alloc(2 * 1024 * 1024)]);
  await input.setInputFiles({ ...logo, buffer: tooLarge });
  await expect(alert).toContainText("2 MB");
  await expect(input).toHaveValue("");

  // Sin pasar por el aviso del navegador, el servidor también lo rechaza.
  await page.reload();
  await input.evaluate((element, size) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(size)], "logo.png"));
    (element as HTMLInputElement).files = transfer.files;
  }, tooLarge.length);
  await saveBrand(page);
  await expect(alert).toContainText("2 MB");

  expect((await page.request.get(logoUrl(slug))).status()).toBe(404);
});

test("guardar los ajustes sin perder lo escrito", async ({ page }) => {
  await openSettings(page, newPerson("Hugo"), "Limpiezas Hugo");
  const form = settingsForm(page);
  const save = form.getByRole("button", { name: "Guardar ajustes" });

  // Un cambio de marca sin guardar no se pierde al guardar los ajustes.
  await brandForm(page).getByLabel("Nombre").fill("Nombre a medias");

  await form.getByLabel("¿Cómo trabajas?").selectOption("TEAM");
  await form.getByLabel("Moneda").selectOption("USD");
  await form.getByLabel("Zona horaria").selectOption("Atlantic/Canary");
  await form.getByLabel("Teléfono").fill("no es un teléfono");
  await save.click();
  await expect(form.getByRole("alert")).toContainText("teléfono válido");
  await expect(form.getByLabel("Moneda")).toHaveValue("USD");

  await form.getByLabel("Teléfono").fill("+34 600 123 456");
  await save.click();
  await expect(form.getByRole("status")).toHaveText("Ajustes guardados.");
  await expect(brandForm(page).getByLabel("Nombre")).toHaveValue(
    "Nombre a medias",
  );

  await page.reload();
  await expect(form.getByLabel("¿Cómo trabajas?")).toHaveValue("TEAM");
  await expect(form.getByLabel("Teléfono")).toHaveValue("+34 600 123 456");
  await expect(form.getByLabel("Moneda")).toHaveValue("USD");
  await expect(form.getByLabel("Zona horaria")).toHaveValue("Atlantic/Canary");
});

test("solo el propietario cambia la marca y nadie ajeno ve el logo", async ({
  page,
  browser,
}) => {
  const owner = newPerson("Inés");
  const slug = await openSettings(page, owner, "Limpiezas Inés");
  await brandForm(page).getByLabel("Logo (PNG").setInputFiles(logo);
  await saveBrand(page);
  await expect(brandForm(page).getByRole("status")).toBeVisible();

  const other = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": newAddress() },
  });
  const otherPage = await other.newPage();
  const status = async (path: string) =>
    (await otherPage.request.get(path, { maxRedirects: 0 })).status();

  // Sin cuenta y con la cuenta de otra persona.
  expect(await status(logoUrl(slug))).toBe(404);
  const member = newPerson("Julia");
  await signUpAndEnter(otherPage, member);
  expect(await status(logoUrl(slug))).toBe(404);
  expect(await status(`/panel/${slug}/ajustes`)).toBe(404);

  // Como miembro ve el negocio y su logo, pero no puede cambiarlos.
  await setMembership(slug, member, "MEMBER");
  await otherPage.goto(`/panel/${slug}`);
  await expect(otherPage.getByText("Miembro")).toBeVisible();
  await expect(
    otherPage.getByRole("link", { name: "Marca y ajustes" }),
  ).toHaveCount(0);
  expect(await status(logoUrl(slug))).toBe(200);
  expect(await status(`/panel/${slug}/ajustes`)).toBe(404);

  // Un formulario que ya estaba abierto deja de servir al perder el permiso.
  await setMembership(slug, owner, "MEMBER");
  await brandForm(page).getByLabel("Nombre").fill("Cambio no permitido");
  await saveBrand(page);
  await expect(brandForm(page)).toHaveCount(0);
  await page.goto(`/panel/${slug}`);
  await expect(
    page.getByRole("heading", { name: "Limpiezas Inés" }),
  ).toBeVisible();
  await other.close();
});
