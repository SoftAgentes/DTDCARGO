// Ejecutado por recepcion_studio.py con Chromium local y sesiones de laboratorio.
import { chromium, expect } from "@playwright/test";

const base = new URL(process.env.DTD_STUDIO_LAB_URL);
const api = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
for (const url of [base, api]) {
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !url.port) {
    throw new Error("El laboratorio requiere orígenes HTTP de loopback");
  }
}
const fixture = JSON.parse(process.env.DTD_STUDIO_LAB_AUTH);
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
    page.setDefaultTimeout(20_000);
    const response = await page.goto(new URL(path, base).href, { waitUntil: "domcontentloaded", timeout: 120_000 });
    expect(response?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe(path);
    await run(page);
  } finally {
    await context.close();
  }
}

async function drawerFor(page, order) {
  await page.getByText(order, { exact: true }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  return drawer;
}

async function submit(drawer) {
  await drawer.getByRole("button", { name: button }).click();
  const form = drawer.getByRole("button", { name: button });
  await expect(form).toBeDisabled();
  const supplier = drawer.getByLabel("Proveedor financiero");
  await expect(supplier.getByRole("option", { name: /PRV-0001.*Proveedor sintético/ })).toHaveCount(1);
  await expect(supplier.getByRole("option", { name: /PRV-0003/ })).toHaveCount(0);
  await supplier.selectOption({ label: "PRV-0002 · Proveedor sintético" });
  await form.click();
}

try {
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
} finally {
  await browser.close();
}
