import { expect, type Page } from "@playwright/test";
import { formatAddress, isPostalCode } from "../src/modules/bookings/address";
import {
  newPerson,
  newVisitor,
  replay,
  setMembership,
  signUpAndEnter,
  test,
} from "./helpers";
import {
  alert,
  approve,
  approveAndFail,
  capture,
  change,
  fillApproval,
  fillRequest,
  forgetAddresses,
  inDays,
  nothing,
  openRequest,
  publishBusiness,
  readBookings,
  received,
  send,
  sendRequest,
  useTeam,
} from "./booking-helpers";

const FULL = "Calle Mayor 1, 2.º B, 28013 Madrid";
const form = (page: Page) => page.getByRole("form", { name: "Dirección" });
const save = (page: Page) =>
  form(page).getByRole("button", { name: "Guardar dirección" });
const saved = (page: Page) => page.getByText("Dirección guardada.");
const notice = (page: Page) => page.getByLabel("Aviso del cambio de dirección");
const acceptance = (page: Page) => page.getByLabel("Texto para el cliente");

async function fillAddress(page: Page, street: string) {
  await form(page).getByLabel("Calle y número").fill(street);
  await form(page).getByLabel("Piso y puerta").fill("");
  await form(page).getByLabel("Código postal").fill("28014");
  await form(page).getByLabel("Municipio").fill("Madrid");
}

async function openVisit(page: Page, slug: string, date: string) {
  await page.goto(`/panel/${slug}/agenda?fecha=${date}`);
  await page.locator(`#dia-${date}`).getByRole("link").first().click();
  await expect(page.getByRole("heading", { name: /^Visita a/ })).toBeVisible();
}

test("el formato del código postal depende del país", () => {
  for (const [value, spain, portugal] of [
    ["28013", true, false],
    ["01001", true, false],
    ["1100-148", false, true],
    ["1100148", false, false],
    ["2801", false, false],
    ["280133", false, false],
    ["28013\n", false, false],
    ["٢٨٠١٣", false, false],
    ["", false, false],
  ] as const) {
    expect(isPostalCode(value, "ES"), value).toBe(spain);
    expect(isPostalCode(value, "PT"), value).toBe(portugal);
  }
  const address = { street: "Rua A 1", postalCode: "1100-148", city: "Lisboa" };
  expect(formatAddress({ ...address, unit: null })).toBe(
    "Rua A 1, 1100-148 Lisboa",
  );
  for (const missing of ["street", "postalCode", "city"]) {
    expect(
      formatAddress({ ...address, unit: "1", [missing]: null }),
    ).toBeNull();
  }
});

test("el formulario valida el código postal con el país del negocio", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Fronteira");
  const client = await newVisitor(browser);
  await fillRequest(client, slug, "Inés Costa");
  await expect(
    client.getByText("La dirección se usa para organizar la limpieza."),
  ).toBeVisible();
  const spanish = await capture(client, send(client));

  // El negocio pasa a Portugal con la página del cliente ya abierta.
  await page.goto(`/panel/${slug}/ajustes`);
  await page.getByLabel("País").selectOption("PT");
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByText("Ajustes guardados.")).toBeVisible();
  expect(await (await replay(client, spanish)).text()).toContain("1100-148");

  await fillRequest(client, slug, "Inés Costa");
  // El navegador ya avisa del formato.
  await send(client).click();
  await expect(received(client)).toHaveCount(0);
  await client.getByLabel("Código postal").fill("1100-148");
  await client.getByLabel("Municipio").fill("Lisboa");
  await client.getByLabel("Piso y puerta").fill("");
  await send(client).click();
  await expect(received(client)).toBeVisible();
  await page.goto(`/panel/${slug}/solicitudes`);
  await expect(page.getByText("Calle Mayor 1, 1100-148 Lisboa")).toHaveCount(1);
  await client.context().close();
});

test("sin dirección no se aprueba; el propietario la añade y la corrige", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Portal");
  await sendRequest(browser, slug, "Lola Antigua");
  await forgetAddresses(slug);

  // Una solicitud antigua conserva su zona.
  await openRequest(page, slug, "Lola Antigua");
  const main = page.getByRole("main");
  await expect(main).toContainText("Sin dirección");
  await expect(main).toContainText("Centro");
  await fillApproval(page);
  await approveAndFail(page, "Falta la dirección");
  expect(await readBookings(slug)).toEqual(nothing);

  // Los datos no válidos no se guardan y no se pierde lo escrito.
  await fillAddress(page, "Calle Luna 3");
  await form(page).getByLabel("Código postal").fill("1100-1");
  await form(page).evaluate((element) => {
    (element as HTMLFormElement).noValidate = true;
  });
  await save(page).click();
  await expect(form(page).getByRole("alert")).toContainText("28013");
  await expect(form(page).getByLabel("Calle y número")).toHaveValue(
    "Calle Luna 3",
  );
  await form(page).getByLabel("Código postal").fill("28014");
  await save(page).click();
  await expect(saved(page)).toBeVisible();
  await expect(main).toContainText("Calle Luna 3, 28014 Madrid");
  await expect(main).not.toContainText("Centro");
  // Todavía no se ha confirmado nada: no hay de qué avisar.
  await expect(notice(page)).toHaveCount(0);

  await approve(page).click();
  await expect(
    page.getByRole("heading", { name: "Visita aprobada" }),
  ).toBeVisible();
  await expect(acceptance(page)).toHaveValue(
    /Dirección: Calle Luna 3, 28014 Madrid\n/,
  );

  // Guardar lo mismo no prepara un aviso; cambiarla, sí.
  await page.reload();
  await page.getByText("Corregir la dirección").click();
  await save(page).click();
  await expect(saved(page)).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
  await fillAddress(page, "Calle Luna 5");
  await save(page).click();
  await expect(notice(page)).toHaveValue(
    /Dirección: Calle Luna 5, 28014 Madrid\nFecha: .+09:30\n/,
  );
  await expect(acceptance(page)).toHaveValue(/Calle Luna 5/);
  // La corregida no se presenta como si la hubiera escrito el cliente.
  await expect(
    page.getByRole("heading", { name: "Datos de la solicitud" }),
  ).toBeVisible();
  await expect(main).toContainText("Dirección actualCalle Luna 5");
  await openVisit(page, slug, inDays(7));
  await expect(main).toContainText("Calle Luna 5, 28014 Madrid");
  await expect(main).not.toContainText("Calle Luna 3");
});

test("en una serie, la dirección vale para todas las visitas, también sin JavaScript", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Repetidas");
  const client = await newVisitor(browser);
  await fillRequest(client, slug, "Serie Mudanza");
  await client.getByRole("radio", { name: "Recurrente" }).check();
  await client.getByLabel("¿Cada cuánto?").selectOption("WEEKLY");
  await client
    .locator('[name="days-WEEKLY"]')
    .selectOption(String(new Date(inDays(7)).getUTCDay() || 7));
  await client.getByLabel("Repetir hasta").fill(inDays(21));
  await send(client).click();
  await expect(received(client)).toBeVisible();
  await client.context().close();

  // También en una recurrente, aunque se envíe una petición preparada antes.
  await openRequest(page, slug, "Serie Mudanza");
  await fillApproval(page);
  const action = await capture(page, approve(page));
  await forgetAddresses(slug);
  expect(await (await replay(page, action)).text()).toContain(
    "Falta la dirección",
  );
  expect(await readBookings(slug)).toEqual(nothing);

  const context = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
  });
  const early = await context.newPage();
  await early.goto(page.url());
  await fillAddress(early, "Calle Río 8");
  await save(early).click();
  await expect(saved(early)).toBeVisible();
  await fillApproval(early);
  await approve(early).click();
  await expect(
    early.getByRole("heading", { name: "Visitas aprobadas: 3" }),
  ).toBeVisible();

  // Los datos antiguos ya aprobados se conservan y se pueden completar.
  await forgetAddresses(slug);
  await openVisit(page, slug, inDays(14));
  await expect(page.getByRole("main")).toContainText("Sin dirección");
  await expect(page.getByRole("main")).toContainText("Centro");
  await early.reload();
  await expect(acceptance(early)).not.toHaveValue(/Dirección/);
  await fillAddress(early, "Calle Mar 9");
  await save(early).click();
  await expect(notice(early)).toHaveValue(
    /Calle Mar 9, 28014 Madrid\nVale para todas las visitas de la serie: cada semana/,
  );
  await context.close();
  for (const days of [7, 14, 21]) {
    await openVisit(page, slug, inDays(days));
    await expect(page.getByRole("main")).toContainText("Calle Mar 9");
  }
});

test("solo el propietario cambia la dirección, y no la de una rechazada", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Cerradura");
  await useTeam(page, slug);
  const member = newPerson("Berta");
  const memberPage = await newVisitor(browser);
  await signUpAndEnter(memberPage, member);
  await setMembership(slug, member, "MEMBER");
  const outsider = await newVisitor(browser);
  // El mismo nombre da una dirección web igual de larga.
  const otherSlug = await publishBusiness(outsider, "Limpiezas Cerradura");
  const anonymous = await newVisitor(browser);
  await sendRequest(browser, slug, "Pepa Llaves");
  await openRequest(page, slug, "Pepa Llaves");
  await page.getByText("Corregir la dirección").click();
  await fillAddress(page, "Calle Trampa 6");
  const action = await capture(page, save(page));
  // Ni con el negocio propio y la solicitud de otro.
  const crossed = await replay(outsider, change(action, slug, otherSlug));
  expect(await crossed.text()).not.toContain('"saved":true');
  for (const visitor of [memberPage, outsider, anonymous]) {
    expect(await (await replay(visitor, action)).text()).not.toContain(
      '"saved":true',
    );
    await visitor.context().close();
  }
  await page.reload();
  await expect(page.getByRole("main")).toContainText(FULL);

  // Una petición modificada tampoco guarda una dirección incompleta.
  const broken = change(action, "28014", "2801X");
  expect(await (await replay(page, broken)).text()).toContain("28013");
  await page.reload();
  await expect(page.getByRole("main")).toContainText(FULL);

  // Control: la misma petición, del propietario, sí se guarda.
  expect(await (await replay(page, action)).text()).toContain('"saved":true');
  await page.reload();
  await expect(page.getByRole("main")).toContainText("Calle Trampa 6");
  await page.getByText("Rechazar", { exact: true }).click();
  await page.getByRole("button", { name: "Sí, rechazar" }).click();
  await expect(page.getByText("Rechazada", { exact: true })).toBeVisible();
  await expect(form(page)).toHaveCount(0);
  const late = change(action, "Trampa", "Tardia");
  expect(await (await replay(page, late)).text()).toContain("está rechazada");
  await page.reload();
  await expect(page.getByRole("main")).not.toContainText("Tardia");
  await expect(alert(page)).toHaveCount(0);
});
