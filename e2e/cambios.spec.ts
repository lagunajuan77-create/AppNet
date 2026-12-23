import { expect, type Browser, type Page } from "@playwright/test";
import { toInstant } from "../src/modules/bookings/local-date";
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
  approval,
  approve,
  capture,
  change,
  changeForm,
  fillApproval,
  fillRequest,
  inDays,
  markPaid,
  openRequest,
  publishBusiness,
  readBookings,
  readVisits,
  received,
  saveChange,
  send,
  sendRequest,
  setStart,
  useTeam,
} from "./booking-helpers";

const at = (date: string, time: string) =>
  toInstant(`${date}T${time}`, "Europe/Madrid")!.toISOString();
const saved = (page: Page) => page.getByText("Cambios guardados.");
const message = (page: Page) => page.getByLabel("Texto para el cliente");
const who = (page: Page) => page.getByLabel("Quién la hace");
const confirmCancel = (page: Page) =>
  page.getByRole("button", { name: "Sí, cancelar la visita" });
const openCancel = (page: Page) =>
  page.getByText("Cancelar la visita", { exact: true }).click();

type Options = { time?: string; person?: string; weeks?: number };

let phones = 0;

/** Deja aprobada una visita para dentro de siete días, o una semanal. */
async function addVisit(
  page: Page,
  browser: Browser,
  slug: string,
  name: string,
  { time = "09:30", person, weeks }: Options = {},
) {
  phones += 1;
  const phone = `+34 ${600000800 + phones}`;
  if (weeks) {
    const client = await newVisitor(browser);
    await fillRequest(client, slug, name);
    await client.getByLabel("Teléfono").fill(phone);
    await client.getByRole("radio", { name: "Recurrente" }).check();
    await client.getByLabel("¿Cada cuánto?").selectOption("WEEKLY");
    await client
      .locator('[name="days-WEEKLY"]')
      .selectOption(String(new Date(inDays(7)).getUTCDay() || 7));
    await client.getByLabel("Repetir hasta").fill(inDays(7 * weeks));
    await send(client).click();
    await expect(received(client)).toBeVisible();
    await client.context().close();
  } else {
    await sendRequest(browser, slug, name, phone);
  }
  await openRequest(page, slug, name);
  await approval(page).getByLabel("Hora").fill(time);
  await fillApproval(page);
  if (person) await who(page).selectOption({ label: person });
  await approve(page).click();
  await expect(
    page.getByRole("heading", { name: /^Visitas? aprobadas?/ }),
  ).toBeVisible();
}

async function openVisit(page: Page, slug: string, id: string) {
  await page.goto(`/panel/${slug}/agenda/${id}`);
  await expect(page.getByRole("heading", { name: /^Visita a/ })).toBeVisible();
}

async function fill(page: Page, date: string, time: string) {
  await changeForm(page).getByLabel("Fecha").fill(date);
  await changeForm(page).getByLabel("Hora").fill(time);
}

/** Guarda sin las ayudas del navegador y espera el error del servidor. */
async function saveAndFail(page: Page, text: string) {
  await changeForm(page).evaluate((form) => {
    (form as HTMLFormElement).noValidate = true;
  });
  const answer = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  await saveChange(page).click();
  await (await answer).finished();
  await expect(saveChange(page)).toBeEnabled();
  await expect(alert(page)).toContainText(text);
}

test("en modo individual, mover respeta el horario y prepara el mensaje", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Mudables");
  await addVisit(page, browser, slug, "Ana Mueve");
  await addVisit(page, browser, slug, "Bea Fija", { time: "16:00" });
  const before = await readVisits(slug);
  await page.getByRole("link", { name: "Cambiar o cancelar" }).click();
  await expect(changeForm(page)).toBeVisible();
  await openVisit(page, slug, before[0].id);
  await expect(who(page)).toHaveCount(0);

  // Nada de esto se guarda, y no se pierde lo escrito.
  await fill(page, inDays(7), "15:00");
  await saveAndFail(page, "visita de Bea Fija");
  await expect(changeForm(page).getByLabel("Hora")).toHaveValue("15:00");
  for (const days of [-1, 400]) {
    await fill(page, inDays(days), "10:00");
    await saveAndFail(page, "fecha y una hora futuras");
  }
  expect(await readVisits(slug)).toEqual(before);

  // Puede empezar justo cuando termina otra, y solo cambia el momento.
  await fill(page, inDays(7), "18:00");
  await saveChange(page).click();
  await expect(saved(page)).toBeVisible();
  await expect(message(page)).toHaveValue(
    /Antes: .+ 09:30\nAhora: .+ 18:00\nSi no te viene bien/,
  );
  await expect(
    page.getByRole("link", { name: "Enviar por WhatsApp" }),
  ).toBeVisible();
  const moved = { ...before[0], startsAt: at(inDays(7), "18:00") };
  expect(await readVisits(slug)).toEqual([before[1], moved]);

  // Guardar lo mismo no prepara otro mensaje.
  await saveChange(page).click();
  await expect(message(page)).toHaveCount(0);
  await expect(saved(page)).toBeVisible();
  expect(await readVisits(slug)).toEqual([before[1], moved]);
});

test("en modo equipo, reasignar o mover una visita no toca el resto de la serie", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Cambiantes");
  await useTeam(page, slug);
  const member = newPerson("Berta");
  const memberPage = await newVisitor(browser);
  await signUpAndEnter(memberPage, member);
  await setMembership(slug, member, "MEMBER");
  await addVisit(page, browser, slug, "Serie Viva", {
    weeks: 3,
    person: "Titular",
  });
  await addVisit(page, browser, slug, "Suelta", { person: "Berta" });
  const { series } = await readBookings(slug);
  const read = async () => {
    const all = await readVisits(slug);
    return all.filter(({ customer }) => customer.name === "Serie Viva");
  };
  const before = await read();
  expect(before).toHaveLength(3);

  // Desde la solicitud se abre cada visita de la serie.
  await page.goto(`/panel/${slug}/solicitudes`);
  await page.getByRole("link", { name: "Serie Viva" }).click();
  const list = page.getByRole("list", { name: "Visitas de la serie" });
  await list.getByRole("link").nth(1).click();
  await expect(page).toHaveURL(new RegExp(before[1].id));
  await expect(page.getByText("Solo cambia esta visita.")).toBeVisible();

  // Dejarla sin asignar o cambiar de persona no necesita avisar al cliente.
  for (const person of ["Sin asignar", "Berta"]) {
    await who(page).selectOption({ label: person });
    await saveChange(page).click();
    await expect(page.getByRole("main").locator("dl")).toContainText(
      `Quién la hace${person}`,
    );
    await expect(saved(page)).toBeVisible();
    await expect(message(page)).toHaveCount(0);
  }
  const reassigned = { ...before[1], assignee: { name: "Berta" } };
  expect(await read()).toEqual([before[0], reassigned, before[2]]);

  // Berta ya trabaja a esa hora ese día; el propietario, también.
  await fill(page, inDays(7), "10:00");
  await saveAndFail(page, "visita de Suelta");
  await who(page).selectOption({ label: "Titular" });
  await saveAndFail(page, "visita de Serie Viva");
  expect(await read()).toEqual([before[0], reassigned, before[2]]);
  // Cambiar hora y persona a la vez sí lo resuelve.
  await fill(page, inDays(7), "12:00");
  await saveChange(page).click();
  await expect(message(page)).toHaveValue(
    /Ahora: .+ 12:00\nSolo cambia esta visita; las demás siguen igual\./,
  );
  const moved = { ...before[1], startsAt: at(inDays(7), "12:00") };
  expect(await read()).toEqual([before[0], moved, before[2]]);
  expect((await readBookings(slug)).series).toEqual(series);
  await expect(page.getByText("Visita de una serie")).toBeVisible();

  // La serie no repite una hora, la haga quien la haga.
  await fill(page, inDays(7), "09:30");
  for (const person of ["Sin asignar", "Berta", "Titular"]) {
    await who(page).selectOption({ label: person });
    await saveAndFail(page, "Esta serie ya tiene otra visita a esa hora");
    expect(await read()).toEqual([before[0], moved, before[2]]);
  }
  // Tampoco en dos pasos: primero sin asignar y después a esa hora.
  await fill(page, inDays(7), "12:00");
  await who(page).selectOption({ label: "Sin asignar" });
  await saveChange(page).click();
  await expect(saved(page)).toBeVisible();
  await fill(page, inDays(7), "09:30");
  await saveAndFail(page, "Esta serie ya tiene otra visita a esa hora");

  // Quien ya no está en el equipo no la recibe, ni cambia nada más.
  const last = await read();
  await fill(page, inDays(9), "11:00");
  await who(page).selectOption({ label: "Berta" });
  await setMembership(slug, member, "NONE");
  await saveAndFail(page, "ya no está en tu equipo");
  expect(await read()).toEqual(last);
  await memberPage.context().close();
});

test("cancelar conserva la visita, libera su hora y cancela solo el pago pendiente", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Canceladas");
  await useTeam(page, slug);
  const member = newPerson("Berta");
  const memberPage = await newVisitor(browser);
  await signUpAndEnter(memberPage, member);
  await setMembership(slug, member, "MEMBER");
  await addVisit(page, browser, slug, "Serie Rota", {
    weeks: 3,
    person: "Berta",
  });
  const [first, second, third] = await readVisits(slug);
  const path = `/panel/${slug}/agenda/${first.id}`;
  expect((await memberPage.request.get(path)).status()).toBe(200);

  // Pide confirmación, explica las consecuencias y no ofrece deshacer.
  await openVisit(page, slug, first.id);
  await expect(confirmCancel(page)).toBeHidden();
  await openCancel(page);
  await expect(page.getByText("No se puede deshacer.")).toContainText(
    "nueva solicitud",
  );
  await confirmCancel(page).click();
  await expect(page.getByText("Cancelada", { exact: true })).toBeVisible();
  await expect(changeForm(page)).toHaveCount(0);
  await expect(page.getByText("Cancelar la visita")).toHaveCount(0);
  await expect(page.getByRole("main")).toContainText("Cancelado · Efectivo");
  await expect(message(page)).toHaveValue(
    /Hemos cancelado una visita[^]+ 09:30\nSolo cambia esta visita/,
  );

  // Un pago cobrado sigue cobrado.
  await markPaid(second.id);
  await openVisit(page, slug, second.id);
  await openCancel(page);
  await expect(page.getByText("No se puede deshacer.")).not.toContainText(
    "pago pendiente",
  );
  await confirmCancel(page).click();
  await expect(page.getByRole("main")).toContainText("Cobrado · Efectivo");
  const visits = await readVisits(slug);
  expect(visits).toEqual([
    {
      ...first,
      status: "CANCELLED",
      cancelledAt: expect.any(String),
      payment: { ...first.payment, status: "CANCELLED" },
    },
    {
      ...second,
      status: "CANCELLED",
      cancelledAt: expect.any(String),
      payment: { ...second.payment, status: "PAID" },
    },
    third,
  ]);
  const age = Date.now() - Date.parse(visits[0].cancelledAt!);
  expect(Math.abs(age)).toBeLessThan(5 * 60 * 1000);

  // Solo el propietario puede incluirlas en la agenda.
  const agenda = `/panel/${slug}/agenda?fecha=${inDays(7)}`;
  const day = (visitor: Page) => visitor.locator(`#dia-${inDays(7)}`);
  await page.goto(agenda);
  await expect(day(page).getByRole("link")).toHaveCount(0);
  await page.getByRole("link", { name: "Incluir las canceladas" }).click();
  await expect(day(page).getByRole("link")).toContainText("Cancelada");
  await page.getByRole("link", { name: "Mes", exact: true }).click();
  await expect(
    page.getByRole("link", { name: /Serie Rota · Cancelada/ }).first(),
  ).toBeVisible();
  await page.getByRole("link", { name: "Ocultar las canceladas" }).click();
  await expect(page.getByText(/· Cancelada/)).toHaveCount(0);
  await memberPage.goto(`${agenda}&canceladas=1`);
  await expect(day(memberPage)).toContainText("Sin visitas");
  await expect(memberPage.getByText("Serie Rota")).toHaveCount(0);
  await expect(memberPage.getByText(/canceladas/)).toHaveCount(0);
  const hidden = await memberPage.request.get(`${path}?canceladas=1`);
  expect(hidden.status()).toBe(404);
  expect(await hidden.text()).not.toContain("Serie Rota");
  await memberPage.context().close();

  // Cancelada, su hora queda libre: sí la ocupa otra visita de su serie.
  await openVisit(page, slug, third.id);
  await fill(page, inDays(7), "09:30");
  await saveChange(page).click();
  await expect(saved(page)).toBeVisible();
  await addVisit(page, browser, slug, "Aprovecha", { person: "Titular" });

  // La solicitud cuenta solo las que siguen en pie.
  await page.goto(`/panel/${slug}/solicitudes`);
  await page.getByRole("link", { name: "Serie Rota" }).click();
  await expect(page.getByText("Canceladas: 2")).toBeVisible();
  await expect(message(page)).toHaveValue(/\(visitas: 1\)/);
});

test("una visita pasada no se mueve ni se reasigna, pero se puede cancelar", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Pasadas");
  await useTeam(page, slug);
  await addVisit(page, browser, slug, "Ayer Mismo");
  const [visit] = await readVisits(slug);
  await openVisit(page, slug, visit.id);
  await fill(page, inDays(8), "11:00");
  await who(page).selectOption({ label: "Titular" });
  const move = await capture(page, saveChange(page));

  await setStart(visit.id, new Date(Date.now() - 60_000).toISOString());
  const past = await readVisits(slug);
  expect(await (await replay(page, move)).text()).toContain("ya ha empezado");
  expect(await readVisits(slug)).toEqual(past);
  await page.reload();
  await expect(changeForm(page)).toHaveCount(0);
  await expect(page.getByText("no se puede mover ni reasignar")).toBeVisible();
  await openCancel(page);
  await confirmCancel(page).click();
  await expect(page.getByText("Cancelada", { exact: true })).toBeVisible();

  // Una cancelada tampoco se cambia, aunque vuelva a estar en el futuro.
  await setStart(visit.id, at(inDays(7), "09:30"));
  const cancelled = await readVisits(slug);
  expect(cancelled[0].status).toBe("CANCELLED");
  expect(await (await replay(page, move)).text()).toContain("está cancelada");
  expect(await readVisits(slug)).toEqual(cancelled);
  await page.goto(`/panel/${slug}/solicitudes`);
  await expect(page.getByText("Visitas sin asignar")).toHaveCount(0);
  await page.getByRole("link", { name: "Ayer Mismo" }).click();
  await expect(
    page.getByRole("heading", { name: "Visita cancelada" }),
  ).toBeVisible();
  await expect(message(page)).toHaveCount(0);
});

test("solo el propietario mueve, reasigna o cancela, y solo en su negocio", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Candado");
  await useTeam(page, slug);
  const member = newPerson("Berta");
  const memberPage = await newVisitor(browser);
  await signUpAndEnter(memberPage, member);
  await setMembership(slug, member, "MEMBER");
  const outsider = await newVisitor(browser);
  // El mismo nombre da una dirección web igual de larga.
  const otherSlug = await publishBusiness(outsider, "Limpiezas Candado");
  const anonymous = await newVisitor(browser);
  await addVisit(page, browser, slug, "Protegida", { person: "Berta" });
  await addVisit(outsider, browser, otherSlug, "Ajena");
  const before = await readVisits(slug);
  const [{ id: otherId }] = await readVisits(otherSlug);

  await openVisit(page, slug, before[0].id);
  await fill(page, inDays(8), "11:00");
  // Sin persona, para que solo pueda pararla la propiedad de la visita.
  await who(page).selectOption({ label: "Sin asignar" });
  const moveOnly = await capture(page, saveChange(page));
  await page.reload();
  await fill(page, inDays(8), "11:00");
  await who(page).selectOption({ label: "Titular" });
  const move = await capture(page, saveChange(page));
  await page.reload();
  await openCancel(page);
  const cancel = await capture(page, confirmCancel(page));
  for (const intruder of [memberPage, outsider, anonymous]) {
    await replay(intruder, move);
    await replay(intruder, cancel);
  }
  // Ni con el negocio propio y la visita de otro.
  await replay(outsider, change(moveOnly, slug, otherSlug));
  await openVisit(outsider, otherSlug, otherId);
  await openCancel(outsider);
  const theirs = await capture(outsider, confirmCancel(outsider));
  await replay(outsider, change(theirs, otherId, before[0].id));
  expect(await readVisits(slug)).toEqual(before);

  // Control: las mismas peticiones sí valen para el propietario.
  await replay(page, move);
  const [moved] = await readVisits(slug);
  expect(moved.startsAt).toBe(at(inDays(8), "11:00"));
  expect(moved.assignee).toEqual({ name: "Titular" });
  await replay(page, cancel);
  expect((await readVisits(slug))[0].status).toBe("CANCELLED");
  for (const visitor of [memberPage, outsider, anonymous]) {
    await visitor.context().close();
  }
});

test("reasignar no cambia la hora si se repite, y no se elige una que no existe", async ({
  page,
  browser,
}) => {
  test.slow();
  /** Último domingo del mes: el próximo que cae dentro de un año. */
  const clockChange = (month: number) => {
    const inYear = (year: number) => {
      const date = new Date(Date.UTC(year, month, 31));
      date.setUTCDate(31 - date.getUTCDay());
      return date.toISOString().slice(0, 10);
    };
    const year = new Date().getUTCFullYear();
    return inYear(year) > inDays(3) ? inYear(year) : inYear(year + 1);
  };
  const slug = await publishBusiness(page, "Limpiezas Reloj");
  await useTeam(page, slug);
  await addVisit(page, browser, slug, "Dos Veces");
  const [{ id }] = await readVisits(slug);
  // Las 02:30 por segunda vez, ya con el horario de invierno.
  const second = `${clockChange(9)}T01:30:00.000Z`;
  await setStart(id, second);
  await openVisit(page, slug, id);
  await expect(page.getByRole("main")).toContainText("después del cambio");
  await who(page).selectOption({ label: "Titular" });
  await saveChange(page).click();
  await expect(saved(page)).toBeVisible();
  await expect(message(page)).toHaveCount(0);
  const [kept] = await readVisits(slug);
  expect(kept.startsAt).toBe(second);
  expect(kept.assignee).toEqual({ name: "Titular" });

  await fill(page, clockChange(2), "02:30");
  await saveAndFail(page, "Esa hora no existe");
  expect(await readVisits(slug)).toEqual([kept]);
});

test("se mueve y se cancela sin JavaScript y a 360 px", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Bolsillo");
  await addVisit(page, browser, slug, "Sin Esperar");
  const [{ id }] = await readVisits(slug);
  const context = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
    viewport: { width: 360, height: 780 },
  });
  const early = await context.newPage();
  const fits = async () => {
    const box = await early.locator("html").boundingBox();
    expect(box!.width).toBeLessThanOrEqual(360);
  };
  await openVisit(early, slug, id);
  await fits();
  await fill(early, inDays(7), "12:00");
  await saveChange(early).click();
  await expect(saved(early)).toBeVisible();
  await expect(message(early)).toHaveValue(/Ahora: .+ 12:00/);
  await openCancel(early);
  await confirmCancel(early).click();
  await expect(early.getByText("Cancelada", { exact: true })).toBeVisible();
  await fits();
  const [visit] = await readVisits(slug);
  expect(visit.startsAt).toBe(at(inDays(7), "12:00"));
  expect(visit.status).toBe("CANCELLED");
  await context.close();

  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(
    `/panel/${slug}/agenda?vista=mes&canceladas=1&fecha=${inDays(7)}`,
  );
  await expect(
    page.getByRole("link", { name: /: 1 cancelada$/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
