import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import {
  captureAction,
  createBusiness,
  newAddress,
  newPerson,
  newVisitor,
  replay,
  setMembership,
  signUpAndEnter,
  test,
} from "./helpers";

type Action = Awaited<ReturnType<typeof captureAction>>;

const inDays = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const form = (page: Page) =>
  page.getByRole("form", { name: "Solicitar una limpieza" });
const send = (page: Page) =>
  page.getByRole("button", { name: "Enviar solicitud" });
const inbox = (page: Page) =>
  page.getByRole("list", { name: "Solicitudes pendientes" });
const dot = (page: Page) => page.getByRole("img", { name: /^Pendientes:/ });
const received = (page: Page) =>
  page.getByRole("heading", { name: "Solicitud recibida" });

/** Crea un negocio con la página publicada y devuelve su dirección. */
async function publishBusiness(page: Page, business: string) {
  await signUpAndEnter(page, newPerson("Titular"));
  await createBusiness(page, business);
  const slug = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.goto(`/panel/${slug}/ajustes`);
  await page.getByRole("button", { name: "Publicar la página" }).click();
  await expect(
    page.getByRole("button", { name: "Retirar la publicación" }),
  ).toBeVisible();
  return slug;
}

async function fillRequest(page: Page, slug: string, name: string) {
  await page.goto(`/reservar/${slug}`);
  await page.getByLabel("Tu nombre").fill(name);
  await page.getByLabel("Teléfono").fill("+34 600 111 222");
  await page.getByLabel("Tipo de limpieza").selectOption("DEEP");
  await page.getByLabel("Zona o código postal").fill("28013");
  await page.getByLabel("Fecha preferida").fill(inDays(7));
  await page.getByLabel("Hora preferida").fill("09:30");
}

/** Cambia un dato de una petición copiada por otro de la misma longitud. */
function change(action: Action, from: string, to: string): Action {
  const text = action.data.toString("utf8");
  expect(text).toContain(from);
  return { ...action, data: Buffer.from(text.replaceAll(from, to)) };
}

const submissionId = (page: Page) =>
  page.locator('input[name="submissionId"]').inputValue();

test("un cliente sin cuenta envía una solicitud y solo la ve el propietario", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Norte");
  const member = newPerson("Empleada");
  const memberPage = await newVisitor(browser);
  await signUpAndEnter(memberPage, member);
  await setMembership(slug, member, "MEMBER");
  const outsider = await newVisitor(browser);
  const otherSlug = await publishBusiness(outsider, "Limpiezas Sur");
  await page.goto(`/panel/${slug}`);
  await expect(dot(page)).toHaveCount(0);

  const client = await newVisitor(browser);
  await fillRequest(client, slug, "Clienta Pérez");
  await client.getByLabel("Detalles").fill("Tengo dos gatos.\nLlamar antes.");
  await send(client).click();
  await expect(received(client)).toBeVisible();
  await expect(client.getByRole("status")).toContainText("pendiente");
  await expect(client.getByRole("status")).toContainText(
    "todavía no es una cita confirmada",
  );
  await expect(form(client)).toHaveCount(0);

  // El punto aparece al moverse por el panel, sin recargar la página.
  await page.getByRole("link", { name: "Equipo", exact: true }).click();
  await expect(dot(page)).toBeVisible();
  await page.getByRole("link", { name: "Inicio" }).click();
  await page
    .getByRole("link", { name: "Tienes 1 solicitud pendiente" })
    .click();
  await expect(inbox(page).getByRole("listitem")).toHaveCount(1);
  for (const text of [
    "Clienta Pérez",
    "+34 600 111 222",
    "Limpieza profunda",
    "28013",
    "a las 09:30",
    "Tengo dos gatos.",
    "Pendiente",
  ]) {
    await expect(inbox(page)).toContainText(text);
  }

  // Ni el equipo, ni otro negocio, ni quien no ha entrado.
  const path = `/panel/${slug}/solicitudes`;
  for (const visitor of [memberPage, outsider]) {
    const response = await visitor.request.get(path);
    expect(response.status()).toBe(404);
    expect(await response.text()).not.toContain("Clienta Pérez");
  }
  expect(
    (await client.request.get(path, { maxRedirects: 0 })).headers().location,
  ).toBe("/entrar");
  await memberPage.goto(`/panel/${slug}`);
  await expect(
    memberPage.getByRole("heading", { name: "Limpiezas Norte" }),
  ).toBeVisible();
  await expect(dot(memberPage)).toHaveCount(0);
  await expect(memberPage.getByText("Tienes 1 solicitud")).toHaveCount(0);
  await expect(
    memberPage.getByRole("link", { name: "Solicitudes" }),
  ).toHaveCount(0);
  await outsider.goto(`/panel/${otherSlug}/solicitudes`);
  await expect(
    outsider.getByText("No tienes solicitudes pendientes"),
  ).toBeVisible();
  await expect(dot(outsider)).toHaveCount(0);
  for (const visitor of [memberPage, outsider, client]) {
    await visitor.context().close();
  }
});

test("un borrador o una página retirada no aceptan solicitudes", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Este");
  const client = await newVisitor(browser);
  await fillRequest(client, slug, "Llega Tarde");
  await page.getByRole("button", { name: "Retirar la publicación" }).click();
  await expect(
    page.getByRole("button", { name: "Publicar la página" }),
  ).toBeVisible();

  await send(client).click();
  await expect(client.getByRole("main").getByRole("alert")).toContainText(
    "no acepta solicitudes",
  );
  await expect(client.getByLabel("Tu nombre")).toHaveValue("Llega Tarde");

  // Tampoco el propietario desde su vista previa.
  await page.goto(`/reservar/${slug}`);
  await expect(send(page)).toBeDisabled();
  await page.goto(`/panel/${slug}/solicitudes`);
  await expect(
    page.getByText("No tienes solicitudes pendientes"),
  ).toBeVisible();
  await client.context().close();
});

test("el servidor rechaza datos no válidos sin perder lo escrito", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Oeste");
  const client = await newVisitor(browser);
  const alert = client.getByRole("main").getByRole("alert");
  // Sin las ayudas del navegador, decide el servidor.
  const submit = async () => {
    await form(client).evaluate((element) => {
      (element as HTMLFormElement).noValidate = true;
    });
    const answer = client.waitForResponse(
      (response) => response.request().method() === "POST",
    );
    await send(client).click();
    await (await answer).finished();
    // Espera a que se vuelva a pintar el formulario con la respuesta.
    await expect(send(client)).toBeEnabled();
  };

  await fillRequest(client, slug, "Marta");
  await client.getByLabel("Teléfono").fill("no es un teléfono");
  await client.getByLabel("Detalles").fill("Mi nota");
  await submit();
  await expect(alert).toContainText("teléfono válido");
  await expect(client.getByLabel("Tu nombre")).toHaveValue("Marta");
  await expect(client.getByLabel("Tipo de limpieza")).toHaveValue("DEEP");
  await expect(client.getByLabel("Fecha preferida")).toHaveValue(inDays(7));
  await expect(client.getByLabel("Detalles")).toHaveValue("Mi nota");

  await client.getByLabel("Teléfono").fill("600111222");
  await client.getByLabel("Tu nombre").fill("   ");
  await submit();
  await expect(alert).toContainText("Escribe tu nombre");
  await client.getByLabel("Tu nombre").fill("Marta");
  await client.getByLabel("Tipo de limpieza").selectOption("");
  await submit();
  await expect(alert).toContainText("tipo de limpieza");
  await client.getByLabel("Tipo de limpieza").selectOption("HOME");
  await client.getByLabel("Zona o código postal").fill("");
  await submit();
  await expect(alert).toContainText("zona o código postal");
  await client.getByLabel("Zona o código postal").fill("Centro");
  for (const days of [-2, 400]) {
    await client.getByLabel("Fecha preferida").fill(inDays(days));
    await submit();
    await expect(alert).toContainText("fecha y una hora futuras");
  }

  // Valores que el formulario no deja escribir.
  await client.getByLabel("Fecha preferida").fill(inDays(7));
  const valid = await captureAction(client, send(client));
  for (const forged of [
    change(valid, inDays(7), `${new Date().getFullYear() + 1}-02-30`),
    change(valid, "09:30", "29:30"),
    change(valid, "HOME", "ROOF"),
  ]) {
    expect(await (await replay(client, forged)).text()).toContain('"error"');
  }
  await page.goto(`/panel/${slug}/solicitudes`);
  await expect(
    page.getByText("No tienes solicitudes pendientes"),
  ).toBeVisible();

  // Control: la misma petición, sin cambios, sí se guarda.
  expect(await (await replay(client, valid)).text()).toContain('"sent":true');
  await page.reload();
  await expect(inbox(page).getByRole("listitem")).toHaveCount(1);
  await client.context().close();
});

test("repetir un envío no duplica la solicitud", async ({ page, browser }) => {
  const slug = await publishBusiness(page, "Limpiezas Doble");
  const client = await newVisitor(browser);
  await fillRequest(client, slug, "Doble Clic");
  const action = await captureAction(client, send(client));
  const answers = await Promise.all(
    [1, 2, 3].map(async () => (await replay(client, action)).text()),
  );
  for (const answer of answers) expect(answer).toContain('"sent":true');
  const changed = await replay(client, change(action, "28013", "28014"));
  expect(await changed.text()).toContain("Ya habíamos recibido");

  // También funciona antes de que la página termine de cargar.
  const context = await browser.newContext({
    javaScriptEnabled: false,
    extraHTTPHeaders: { "x-forwarded-for": newAddress() },
  });
  const early = await context.newPage();
  await fillRequest(early, slug, "Sin Esperar");
  await send(early).click();
  await expect(received(early)).toBeVisible();
  await context.close();

  await page.goto(`/panel/${slug}/solicitudes`);
  await expect(inbox(page).getByRole("listitem")).toHaveCount(2);
  await expect(inbox(page).getByText("Doble Clic")).toHaveCount(1);
  await expect(inbox(page)).not.toContainText("28014");
  await client.context().close();
});

test("limita los envíos por cliente y por negocio", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Límite");
  const client = await newVisitor(browser);
  await fillRequest(client, slug, "Insistente");
  const id = await submissionId(client);
  const action = await captureAction(client, send(client));
  const sendAgain = async (address: string) => {
    const next = change(action, id, randomUUID());
    const response = await replay(client, {
      ...next,
      headers: { ...next.headers, "x-forwarded-for": address },
    });
    const text = await response.text();
    if (text.includes('"sent":true')) return "sent";
    expect(text).toContain("demasiadas solicitudes");
    return "too-many";
  };

  // Cinco por hora desde la misma dirección; otra persona sí puede.
  const address = newAddress();
  const results: string[] = [];
  for (let index = 0; index < 6; index += 1) {
    results.push(await sendAgain(address));
  }
  expect(results).toEqual([...Array(5).fill("sent"), "too-many"]);

  // Inventarse direcciones anteriores no evita el límite.
  expect(await sendAgain(`${newAddress()}, ${address}`)).toBe("too-many");

  // Treinta por hora en total, aunque lleguen a la vez.
  const many = await Promise.all(
    Array.from({ length: 27 }, () => sendAgain(newAddress())),
  );
  expect(many.filter((result) => result === "sent")).toHaveLength(25);
  await page.goto(`/panel/${slug}/solicitudes`);
  await expect(inbox(page).getByRole("listitem")).toHaveCount(30);

  // El límite de un negocio no afecta a los demás.
  const other = await newVisitor(browser);
  const otherSlug = await publishBusiness(other, "Limpiezas Aparte");
  await fillRequest(client, otherSlug, "Insistente");
  await send(client).click();
  await expect(received(client)).toBeVisible();
  await client.context().close();
  await other.context().close();
});
