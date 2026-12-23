import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  expect,
  type Browser,
  type Locator,
  type Page,
} from "@playwright/test";
import {
  captureAction,
  createBusiness,
  newPerson,
  newVisitor,
  signUpAndEnter,
} from "./helpers";

type Action = Awaited<ReturnType<typeof captureAction>>;

export const inDays = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

export const send = (page: Page) =>
  page.getByRole("button", { name: "Enviar solicitud" });
export const dot = (page: Page) =>
  page.getByRole("img", { name: /^Pendientes:/ });
export const received = (page: Page) =>
  page.getByRole("heading", { name: "Solicitud recibida" });

/** Crea un negocio con la página publicada y devuelve su dirección. */
export async function publishBusiness(page: Page, business: string) {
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

export async function fillRequest(page: Page, slug: string, name: string) {
  await page.goto(`/reservar/${slug}`);
  await page.getByLabel("Tu nombre").fill(name);
  await page.getByLabel("Teléfono").fill("+34 600 111 222");
  await page.getByLabel("Tipo de limpieza").selectOption("DEEP");
  await page.getByLabel("Calle y número").fill("Calle Mayor 1");
  await page.getByLabel("Piso y puerta").fill("2.º B");
  await page.getByLabel("Código postal").fill("28013");
  await page.getByLabel("Municipio").fill("Madrid");
  await page.getByLabel("Fecha preferida").fill(inDays(7));
  await page.getByLabel("Hora preferida").selectOption("09:30");
}

/** Cambia un dato de una petición copiada por otro de la misma longitud. */
export function change(action: Action, from: string, to: string): Action {
  const text = action.data.toString("utf8");
  expect(text).toContain(from);
  return { ...action, data: Buffer.from(text.replaceAll(from, to)) };
}

type BookingData = {
  customers: { name: string }[];
  series: {
    frequency: string;
    days: number[];
    startsOn: string;
    endsOn: string;
  }[];
  appointments: {
    startsAt: string;
    durationMinutes: number;
    assignee: { name: string } | null;
    customer: { name: string };
  }[];
  payments: { amountCents: number; method: string; status: string }[];
};

async function runBookingData(command: string, value: string) {
  const { stdout } = await promisify(execFile)(process.execPath, [
    "e2e/booking-data.ts",
    command,
    value,
  ]);
  return stdout;
}

/** Lee en la base de pruebas las fichas, las visitas y los pagos. */
export async function readBookings(slug: string): Promise<BookingData> {
  return JSON.parse(await runBookingData("read", slug));
}

type VisitData = {
  id: string;
  startsAt: string;
  durationMinutes: number;
  status: string;
  cancelledAt: string | null;
  seriesId: string | null;
  assignee: { name: string } | null;
  customer: { name: string };
  payment: { amountCents: number; status: string };
};

/** Las visitas, por orden, con su estado y su pago. */
export async function readVisits(slug: string): Promise<VisitData[]> {
  return JSON.parse(await runBookingData("visits", slug));
}

/** Pone una visita en un momento que la app no deja elegir. */
export async function setStart(id: string, startsAt: string) {
  await runBookingData("set-start", `${id}@${startsAt}`);
}

/** Marca como cobrado el pago de una visita: la app aún no lo hace. */
export async function markPaid(id: string) {
  await runBookingData("pay", id);
}

export const changeForm = (page: Page) =>
  page.getByRole("form", { name: "Cambiar la visita" });
export const saveChange = (page: Page) =>
  changeForm(page).getByRole("button", { name: "Guardar cambios" });

/** Deja las solicitudes como las de antes de pedir la dirección. */
export async function forgetAddresses(slug: string) {
  await runBookingData("forget-address", slug);
}

/** Hace fallar los pagos de ese importe mientras dura `run`. */
export async function withBrokenPayment(
  cents: number,
  run: () => Promise<void>,
) {
  await runBookingData("block", String(cents));
  try {
    await run();
  } finally {
    await runBookingData("unblock", String(cents));
  }
}

export const approval = (page: Page) =>
  page.getByRole("form", { name: "Aprobar" });
export const approve = (page: Page) =>
  approval(page).getByRole("button", { name: "Aprobar" });
export const alert = (page: Page) => page.getByRole("main").getByRole("alert");
export const nothing = {
  customers: [],
  series: [],
  appointments: [],
  payments: [],
};

/** Un cliente envía una solicitud para dentro de siete días a las 09:30. */
export async function sendRequest(
  browser: Browser,
  slug: string,
  name: string,
  phone?: string,
) {
  const client = await newVisitor(browser);
  await fillRequest(client, slug, name);
  if (phone) await client.getByLabel("Teléfono").fill(phone);
  await send(client).click();
  await expect(received(client)).toBeVisible();
  await client.context().close();
}

export async function openRequest(page: Page, slug: string, name: string) {
  await page.goto(`/panel/${slug}/solicitudes`);
  await page
    .getByRole("link", { name: `Revisar la solicitud de ${name}` })
    .click();
  await expect(approval(page)).toBeVisible();
}

/** Rellena lo que falta; la fecha y la hora ya vienen de la solicitud. */
export async function fillApproval(page: Page, price = "45,50") {
  await approval(page).getByLabel("Duración").selectOption("120");
  await approval(page).getByLabel("Precio").fill(price);
  await approval(page).getByLabel("Pago").selectOption("CASH");
}

/** Pulsa aprobar y espera a que se pinte la respuesta, no la anterior. */
export async function approveAndFail(page: Page, message: string) {
  const answer = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  await approve(page).click();
  await (await answer).finished();
  await expect(approve(page)).toBeEnabled();
  await expect(alert(page)).toContainText(message);
}

export async function useTeam(page: Page, slug: string) {
  await page.goto(`/panel/${slug}/ajustes`);
  await page.getByLabel("¿Cómo trabajas?").selectOption("TEAM");
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByText("Ajustes guardados.")).toBeVisible();
}

/** Prepara la petición que haría el botón, sin las ayudas del navegador. */
export async function capture(page: Page, button: Locator) {
  await page.locator("form").evaluateAll((forms) => {
    for (const form of forms) (form as HTMLFormElement).noValidate = true;
  });
  return captureAction(page, button);
}
