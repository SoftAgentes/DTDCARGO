// Ejecutado por recepcion_studio.py con Chromium local y sesiones de laboratorio.
import { chromium, expect } from "@playwright/test";

const base = new URL(process.env.E2E_COMPRAS_LAB_URL);
const api = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
for (const url of [base, api]) {
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !url.port) {
    throw new Error("El laboratorio requiere orígenes HTTP de loopback");
  }
}
const fixture = JSON.parse(process.env.E2E_COMPRAS_LAB_AUTH);
const button = "Recibir y generar cuenta por pagar";
const path = "/studio/ordenes-compra";
const browser = await chromium.launch({ executablePath: chromium.executablePath(), headless: true });

async function withSession(subject, run) {
  const { jwt, id } = fixture[subject];
  const context = await browser.newContext({ serviceWorkers: "block", locale: "es-VE" });
  await context.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return origin === base.origin || origin === api.origin ? route.continue() : route.abort();
  });
  const user = { id, aud: "authenticated", email: `${subject}@fixture.invalid`, app_metadata: {}, user_metadata: {} };
  const session = {
    access_token: jwt, refresh_token: "recarga-ficticia-sin-servicio", token_type: "bearer", user,
    expires_at: JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8")).exp,
  };
  await context.addCookies([{
    url: base.origin, name: process.env.NEXT_PUBLIC_SUPABASE_AUTH_COOKIE,
    value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
  }]);
  try {
    const page = await context.newPage();
    const browserErrors = [];
    page.on("pageerror", (error) => browserErrors.push(error.name));
    page.on("response", (response) => {
      const { pathname } = new URL(response.url());
      if (pathname.startsWith("/_next/static/") && response.status() >= 400) {
        browserErrors.push(`${response.status()} ${pathname}`);
      }
    });
    page.setDefaultTimeout(20_000);
    const response = await page.goto(new URL(path, base).href, { waitUntil: "load", timeout: 120_000 });
    expect(response?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe(path);
    try {
      await run(page);
    } catch (error) {
      if (browserErrors.length) console.error("CHROMIUM_ERRORES", browserErrors.slice(0, 10));
      throw error;
    }
  } finally {
    await context.close();
  }
}

async function drawerFor(page, order) {
  const drawer = page.getByRole("dialog");
  await openDrawer(page.getByRole("button", { name: new RegExp(`\\b${order}\\b`) }), drawer);
  return drawer;
}

async function openDrawer(trigger, drawer) {
  // Repetir solo la apertura local mientras Next dev termina de hidratar.
  await expect(async () => {
    if (!(await drawer.isVisible())) await trigger.click({ timeout: 2000 });
    await expect(drawer).toBeVisible({ timeout: 800 });
  }).toPass({ timeout: 20_000 });
}

async function submit(drawer, { checkDueDate = false } = {}) {
  await drawer.getByRole("button", { name: button }).click();
  const form = drawer.getByRole("button", { name: button });
  await expect(form).toBeDisabled();
  const supplier = drawer.getByLabel("Proveedor financiero");
  await expect(supplier.getByRole("option", { name: /PRV-0001.*Proveedor sintético/ })).toHaveCount(1);
  await expect(supplier.getByRole("option", { name: /PRV-0003/ })).toHaveCount(0);
  await supplier.selectOption({ label: "PRV-0002 · Proveedor sintético" });
  if (checkDueDate) {
    const due = drawer.getByRole("textbox", { name: "Vencimiento de la cuenta por pagar (opcional)" });
    await due.fill("31022026");
    await due.blur();
    await expect(due).toHaveAttribute("aria-invalid", "true");
    await expect(form).toBeDisabled();
    await due.fill("15122026");
    await expect(due).toHaveValue("15/12/2026");
    await expect(form).toBeEnabled();
    await due.clear();
    await expect(form).toBeEnabled();
  }
  await form.click();
}

async function originalProfile() {
  await withSession("contabilidad", async (page) => {
    const normal = await drawerFor(page, "CA9023");
    await expect(normal.getByText("Proveedor logístico ficticio", { exact: true })).toBeVisible();
    await submit(normal);
    await expect(page.getByText(/Cuenta por pagar CXP-\d{4}-\d+ vinculada a CA9023/)).toBeVisible();
    const uncertain = await drawerFor(page, "CA9024");
    await submit(uncertain);
    await expect(uncertain.getByRole("alert")).toContainText("Recepción sin confirmar");
    await expect(uncertain.getByLabel("Proveedor financiero")).toBeDisabled();
    await uncertain.getByRole("button", { name: "Reintentar recepción" }).click();
    await expect(page.getByText(/CA9024 ya tiene la cuenta por pagar CXP-\d{4}-\d+ vinculada/)).toBeVisible();
    const legacy = await drawerFor(page, "CA9001");
    await submit(legacy);
    await expect(legacy.getByRole("alert")).toContainText("Revisión de legado");
    await expect(legacy.getByRole("button", { name: button })).toBeDisabled();
  });
  await withSession("comercial", async (page) => {
    const drawer = await drawerFor(page, "CA9007");
    await expect(drawer.getByRole("button", { name: button })).toHaveCount(0);
  });
  await withSession("http-otro-tenant", async (page) => {
    await expect(page.getByText("CA9023", { exact: true })).toHaveCount(0);
    await expect(page.getByText("CA9024", { exact: true })).toHaveCount(0);
  });
  console.log("CHROMIUM_STUDIO_3_IDENTIDADES_OK");
}

const phase = process.env.E2E_COMPRAS_LAB_PHASE;
try {
  if (phase === "anterior") {
    await withSession("contabilidad", async (page) => {
      const drawer = await drawerFor(page, "CA9031");
      await drawer.getByRole("button", { name: button }).click();
      await drawer.getByRole("button", { name: button }).click();
      await expect(page.getByText(/Compra CA9031 recibida · cuenta por pagar CXP-\d{4}-\d+ generada/)).toBeVisible({ timeout: 15_000 });
    });
    console.log("CHROMIUM_RECEPCION_ANTERIOR_OK");
  } else if (phase === "nuevo") {
    await withSession("contabilidad", async (page) => {
      const create = page.getByRole("dialog");
      await openDrawer(page.getByRole("button", { name: "Nueva compra" }), create);
      await create.getByRole("button", { name: "Nombre libre" }).click();
      await create.getByPlaceholder("Nombre del proveedor (chino o local)").fill("Proveedor de corte ficticio");
      await create.getByLabel("Descripción del ítem 1").fill("Ítem ficticio de corte");
      await create.getByLabel("Cantidad del ítem 1").fill("1");
      await create.getByLabel("Costo unitario del ítem 1").fill("42");
      await create.getByRole("button", { name: "Crear compra" }).click();
      const notice = page.getByText(/^Compra CA\d+ creada$/);
      await expect(notice).toBeVisible({ timeout: 15_000 });
      const code = (await notice.textContent()).match(/CA\d+/)[0];
      const drawer = await drawerFor(page, code);
      await drawer.getByRole("button", { name: "Confirmar", exact: true }).click();
      await submit(drawer);
      await expect(drawer.getByRole("alert")).toContainText("Recepción sin confirmar");
      await expect(drawer.getByLabel("Proveedor financiero")).toBeDisabled();
      await drawer.getByRole("button", { name: "Reintentar recepción" }).click();
      await expect(page.getByText(/ya tiene la cuenta por pagar CXP-\d{4}-\d+ vinculada/)).toBeVisible();
    });
    console.log("CHROMIUM_ALTA_NORMAL_CONFIRMACION_RECEPCION_Y_REINTENTO_OK");
  } else if (phase === "causacion") {
    await withSession("contabilidad", async (page) => {
      const order = await drawerFor(page, "CA9023");
      await submit(order, { checkDueDate: true });
      const pending = page.getByText(/Cuenta por pagar CXP-\d{4}-\d+ vinculada a CA9023\. Causación pendiente\./);
      await expect(pending).toBeVisible();
      const billCode = (await pending.textContent()).match(/CXP-\d{4}-\d+/)[0];
      await page.getByRole("button", { name: /Facturadas/ }).click();
      const linked = await drawerFor(page, "CA9023");
      await expect(linked.getByText("Causación pendiente")).toBeVisible();
      await expect(linked.getByRole("button", { name: button })).toHaveCount(0);
      await linked.getByRole("button", { name: "Reintentar causación" }).click();
      const posted = page.getByText(/Asiento A-\d{4}-\d+ confirmado/);
      await expect(posted).toBeVisible();
      const entryCode = (await posted.textContent()).match(/A-\d{4}-\d+/)[0];
      await expect(linked.getByText("Asiento de causación", { exact: true })).toBeVisible();
      await expect(linked.getByRole("button", { name: "Reintentar causación" })).toHaveCount(0);

      await page.goto(new URL("/studio/contabilidad?tab=diario", base).href, { timeout: 120_000 });
      const protectedRow = page.locator(`[data-row-id="${entryCode}"]`);
      await expect(protectedRow.getByRole("note")).toContainText("Anúlala desde Tesorería.");
      await expect(protectedRow.getByRole("button", { name: "Anular", exact: true })).toBeDisabled();
      const manualRow = page.locator('[data-row-id="A-2026-0950"]');
      await manualRow.getByRole("button", { name: "Anular", exact: true }).click();
      const manualConfirm = page.getByRole("dialog", { name: "Anular asiento" });
      await manualConfirm.getByLabel(/Motivo/).fill("Motivo ficticio de Diario");
      await manualConfirm.getByRole("button", { name: "Anular asiento" }).click();
      await expect(page.getByText("Asiento A-2026-0950 anulado")).toBeVisible();

      await protectedRow.getByRole("link", { name: "Ir a Tesorería" }).click();
      await expect(page).toHaveURL(/\/studio\/tesoreria(?:\?|$)/);
      await page.getByText(billCode, { exact: true }).click();
      await page.getByRole("button", { name: "Anular CxP", exact: true }).click();
      const treasuryConfirm = page.getByRole("dialog", { name: "Anular cuenta por pagar" });
      await treasuryConfirm.getByLabel(/Motivo/).fill("Motivo ficticio desde Tesorería");
      await treasuryConfirm.getByRole("button", { name: "Confirmar anulación" }).click();
      await expect(page.getByText(`CxP ${billCode} anulada`)).toBeVisible();
    });
  } else {
    await originalProfile();
  }
} finally {
  await browser.close();
}
