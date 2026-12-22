import { expect, type Page } from "@playwright/test";
import {
  captureAction,
  createBusiness,
  newPerson,
  newVisitor,
  replay,
  setMembership,
  signUpAndEnter,
  test,
  type Person,
} from "./helpers";

const PHONE = "+34 600 123 456";
const logo = {
  name: "logo.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  ),
};

const card = (page: Page) =>
  page.getByRole("region", { name: "Tu página pública" });
const button = (page: Page, name: string) =>
  card(page).getByRole("button", { name });

/** Crea un negocio con logo y teléfono, y deja abiertos sus ajustes. */
async function openSettings(page: Page, person: Person, business: string) {
  await signUpAndEnter(page, person);
  await createBusiness(page, business);
  const slug = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.getByRole("link", { name: "Marca y ajustes" }).click();
  await page.getByLabel("Color principal").fill("#25445f");
  await page.getByLabel("Logo (PNG").setInputFiles(logo);
  await page.getByRole("button", { name: "Guardar marca" }).click();
  await expect(page.getByText("Marca guardada.")).toBeVisible();
  await page.getByLabel("Teléfono (opcional)").fill(PHONE);
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByText("Ajustes guardados.")).toBeVisible();
  return {
    slug,
    publicPath: `/reservar/${slug}`,
    logoPath: `/api/v1/negocios/${slug}/logo`,
  };
}

const status = async (page: Page, path: string) =>
  (await page.request.get(path, { maxRedirects: 0 })).status();

test("el borrador solo lo ve su propietario y se puede publicar y retirar", async ({
  page,
  browser,
}) => {
  const owner = newPerson("Nombre Privado");
  const { slug, publicPath, logoPath } = await openSettings(
    page,
    owner,
    "Limpiezas Carla",
  );
  const anonymous = await newVisitor(browser);
  const member = newPerson("Raúl");
  const memberPage = await newVisitor(browser);
  await signUpAndEnter(memberPage, member);
  await setMembership(slug, member, "MEMBER");
  const outsider = await newVisitor(browser);
  await signUpAndEnter(outsider, newPerson("Olmo"));

  // Borrador.
  await expect(card(page)).toContainText("Borrador");
  await card(page).getByRole("link", { name: "Ver la vista previa" }).click();
  await expect(page).toHaveURL(publicPath);
  await expect(page.getByRole("note")).toContainText("Vista previa");
  await expect(
    page.getByRole("heading", { name: "Limpiezas Carla" }),
  ).toBeVisible();
  for (const visitor of [anonymous, memberPage, outsider]) {
    const response = await visitor.request.get(publicPath);
    expect(response.status()).toBe(404);
    expect(await response.text()).not.toContain("Limpiezas Carla");
  }
  // El miembro ve el logo en su panel; quien no es del negocio, no.
  expect(await status(memberPage, logoPath)).toBe(200);
  expect(await status(anonymous, logoPath)).toBe(404);
  expect(await status(outsider, logoPath)).toBe(404);

  // Publicada.
  await page.getByRole("link", { name: "Volver a los ajustes" }).click();
  await button(page, "Publicar la página").click();
  await expect(card(page)).toContainText("Publicada");
  for (const visitor of [anonymous, memberPage, outsider]) {
    expect(await status(visitor, publicPath)).toBe(200);
    expect(await status(visitor, logoPath)).toBe(200);
  }
  await anonymous.goto(publicPath);
  await expect(anonymous.getByRole("note")).toHaveCount(0);
  await expect(
    anonymous.getByRole("img", { name: "Logo de Limpiezas Carla" }),
  ).toHaveJSProperty("naturalWidth", 1);
  await expect(
    anonymous.getByRole("heading", { name: "Limpiezas Carla" }).locator(".."),
  ).toHaveCSS("background-color", "rgb(37, 68, 95)");

  // Avisa de que no hay solicitudes, sin formulario ni datos internos.
  await expect(anonymous.getByRole("main")).toContainText(
    "Las solicitudes online aún no están disponibles.",
  );
  await expect(
    anonymous.locator("form, input, textarea, select, button"),
  ).toHaveCount(0);
  const businessId = await setMembership(slug, member, "MEMBER");
  const html = await (await anonymous.request.get(publicPath)).text();
  for (const secret of [
    owner.email,
    owner.name,
    member.email,
    businessId,
    PHONE,
    "Europe/Madrid",
  ]) {
    expect(html).not.toContain(secret);
  }

  // Retirada.
  await button(page, "Retirar la publicación").click();
  await expect(card(page)).toContainText("Borrador");
  expect(await status(anonymous, publicPath)).toBe(404);
  expect(await status(anonymous, logoPath)).toBe(404);
  for (const visitor of [anonymous, memberPage, outsider]) {
    await visitor.context().close();
  }
});

test("el teléfono solo aparece si el propietario lo activa", async ({
  page,
  browser,
}) => {
  const { publicPath } = await openSettings(
    page,
    newPerson("Elsa"),
    "Limpiezas Elsa",
  );
  await button(page, "Publicar la página").click();
  await expect(card(page)).toContainText("Publicada");
  await expect(card(page)).toContainText("No aparece en tu página.");

  const client = await newVisitor(browser);
  const phone = client.getByRole("link", { name: PHONE });
  await client.goto(publicPath);
  await expect(phone).toHaveCount(0);

  await button(page, "Mostrar mi teléfono").click();
  await expect(card(page)).toContainText(`Se muestra en tu página: ${PHONE}`);
  await client.reload();
  await expect(phone).toHaveAttribute("href", "tel:+34600123456");

  await button(page, "Ocultar mi teléfono").click();
  await expect(card(page)).toContainText("No aparece en tu página.");
  await client.reload();
  await expect(phone).toHaveCount(0);
  expect(await client.content()).not.toContain(PHONE);
  await client.context().close();
});

test("solo el propietario publica, retira o cambia el teléfono", async ({
  page,
  browser,
}) => {
  const { slug, publicPath } = await openSettings(
    page,
    newPerson("Irene"),
    "Limpiezas Irene",
  );
  const anonymous = await newVisitor(browser);
  const member = newPerson("Pau");
  const memberPage = await newVisitor(browser);
  await signUpAndEnter(memberPage, member);
  await setMembership(slug, member, "MEMBER");
  const outsider = await newVisitor(browser);
  const other = await openSettings(
    outsider,
    newPerson("Gael"),
    "Limpiezas Gael",
  );

  const publish = await captureAction(page, button(page, "Publicar la página"));
  await page.reload();
  const showPhone = await captureAction(
    page,
    button(page, "Mostrar mi teléfono"),
  );
  const intruders = [anonymous, memberPage, outsider];
  for (const visitor of intruders) {
    await replay(visitor, publish);
    await replay(visitor, showPhone);
  }
  await page.reload();
  await expect(card(page)).toContainText("Borrador");
  await expect(card(page)).toContainText("No aparece en tu página.");
  expect(await status(anonymous, publicPath)).toBe(404);

  // Control: las mismas peticiones sí funcionan con el propietario.
  await replay(page, publish);
  await replay(page, showPhone);
  await page.reload();
  await expect(card(page)).toContainText("Publicada");
  await expect(card(page)).toContainText(PHONE);
  // Publicar un negocio no publica los demás.
  expect(await status(anonymous, other.publicPath)).toBe(404);

  const withdraw = await captureAction(
    page,
    button(page, "Retirar la publicación"),
  );
  for (const visitor of intruders) await replay(visitor, withdraw);
  expect(await status(anonymous, publicPath)).toBe(200);
  for (const path of ["/reservar/no-existe", "/reservar/%00"]) {
    expect(await status(anonymous, path)).toBe(404);
  }
  for (const visitor of intruders) await visitor.context().close();
});
