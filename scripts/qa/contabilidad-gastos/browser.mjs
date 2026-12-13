// La interfaz real consume PostgREST. Solo se instala la sesión ficticia.
import { readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, expect as playwrightExpect } from "@playwright/test";
import { esperarHidratado } from "../../../e2e/_helpers/hidratacion.ts";

const expect = playwrightExpect.configure({ timeout: 30_000 });

function leerEntrada() {
  let params;
  let base;
  let api;
  try {
    params = JSON.parse(readFileSync(0, "utf8"));
    base = new URL(params.studioUrl);
    api = new URL(params.apiUrl);
  } catch {
    throw new Error("El navegador de Gastos requiere un JSON válido por stdin");
  }
  for (const url of [base, api]) {
    if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !url.port || url.username || url.password) {
      throw new Error("El laboratorio requiere orígenes HTTP de loopback");
    }
  }
  const { directory, cookieName, identities } = params;
  const sesionValida = (subject) => {
    const identity = identities?.[subject];
    return typeof identity?.jwt === "string" && identity.jwt.length > 0
      && typeof identity.id === "string" && identity.id.length > 0;
  };
  if (typeof directory !== "string" || !directory || typeof cookieName !== "string" || !cookieName
    || !sesionValida("contabilidad-a") || !sesionValida("contabilidad-b")) {
    throw new Error("El navegador de Gastos requiere el directorio, la cookie y las dos sesiones ficticias");
  }
  return { base, api, directory, cookieName, identities };
}

const { base, api, directory, cookieName, identities } = leerEntrada();
const browser = await chromium.launch({ executablePath: chromium.executablePath(), headless: true });
const receipt = { chromium: browser.version(), tenants: {} };
const rowsA = {
  "EXP-2026-4101": ["2026-11-30", "Sin asiento"],
  "EXP-2026-41010": ["2026-12-01", "Sin asiento"],
  "EXP-2026-4105": ["2026-12-02", "Asiento sin líneas"],
  "EXP-2026-4201": ["2026-12-01", "Asiento anulado"],
  "EXP-2026-42010": ["2026-11-30", "Sin asiento"],
};
const rowsB = { "EXP-2026-5101": ["2026-11-30", "Sin asiento"] };

function pending(page) {
  return page.getByRole("region", { name: "Documentos sin asiento" });
}

async function withSession(subject, run) {
  const { jwt, id } = identities[subject];
  const context = await browser.newContext({ locale: "es-VE", acceptDownloads: true, serviceWorkers: "block" });
  await context.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return origin === base.origin || origin === api.origin ? route.continue() : route.abort();
  });
  const claims = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());
  const session = {
    access_token: jwt,
    refresh_token: "renovacion-no-disponible-en-el-laboratorio",
    token_type: "bearer",
    expires_at: claims.exp,
    user: { id, aud: "authenticated", email: subject + "@fixture.invalid", app_metadata: {}, user_metadata: {} },
  };
  await context.addCookies([{
    url: base.origin, name: cookieName,
    value: "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url"),
  }]);
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    page.setDefaultNavigationTimeout(150_000);
    const response = await page.goto(new URL("/studio/contabilidad", base).href, { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe("/studio/contabilidad");
    const tab = page.getByRole("button", { name: "Por contabilizar", exact: true });
    await esperarHidratado(tab, "la pestaña Por contabilizar");
    await tab.click();
    await expect(page).toHaveURL((url) => url.pathname === "/studio/contabilidad" &&
      url.searchParams.get("tab") === "subdiario");
    await expect(pending(page)).toBeVisible();
    await run(page);
  } finally {
    await context.close();
  }
}

async function readPending(page, tenant, expected) {
  const region = pending(page);
  for (const [code, [day, reason]] of Object.entries(expected)) {
    const row = region.getByRole("row").filter({ has: page.getByRole("link", { name: code, exact: true }) });
    await expect(row).toHaveCount(1);
    await expect(row.getByRole("cell", { name: day, exact: true })).toBeVisible();
    await expect(row.getByText(reason, { exact: true })).toBeVisible();
  }
  const visible = await region.locator("tbody a").allTextContents();
  expect(visible.sort()).toEqual(Object.keys(expected).sort());

  const exportButton = region.getByRole("button", { name: "Exportar CSV" });
  await esperarHidratado(exportButton, "el botón Exportar CSV");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    exportButton.click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^reporte-contable-documentos-sin-asiento-/);
  const file = tenant + ".csv";
  await download.saveAs(join(directory, file));
  const [header, ...rows] = (await readFile(join(directory, file), "utf8")).trim().split(/\r?\n/);
  expect(header.replace(/^\uFEFF/, "")).toBe("Tipo,Documento,Fecha,Moneda,Monto,Motivo");
  expect(rows).toHaveLength(visible.length);
  const exported = {};
  for (const row of rows) {
    const [type, code, day, currency, , reason] = row.split(",");
    expect(type).toBe("Gasto");
    expect(currency).toBe("USD");
    exported[code] = [day, reason];
  }
  expect(exported).toEqual(expected);
  receipt.tenants[tenant] = { visible, motivos: exported, csv: file, links: [] };
}

async function followExpense(page, code, month, scope, excluded) {
  const link = pending(page).getByRole("link", { name: code, exact: true });
  const href = await link.getAttribute("href");
  const expected = new URL("/studio/gastos", base);
  expected.search = new URLSearchParams({ q: code, month, scope }).toString();
  expect(new URL(href, base).href).toBe(expected.href);
  await link.click();
  await expect(page).toHaveURL(expected.href);
  await expect(page.locator("[data-row-id=" + JSON.stringify(code) + "]")).toBeVisible();
  await expect(page.locator("[data-row-id=" + JSON.stringify(excluded) + "]")).toHaveCount(0);
  receipt.tenants.A.links.push({ code, month, scope, excludedByMonth: excluded, href });
  await page.goBack({ waitUntil: "domcontentloaded" });
  await expect(pending(page)).toBeVisible();
}

try {
  await withSession("contabilidad-a", async (page) => {
    await readPending(page, "A", rowsA);
    await page.screenshot({ path: join(directory, "por-contabilizar-a.png"), fullPage: true, animations: "disabled" });
    await followExpense(page, "EXP-2026-4101", "2026-11", "external", "EXP-2026-41010");
    await followExpense(page, "EXP-2026-4201", "2026-12", "shipment", "EXP-2026-42010");
  });
  await withSession("contabilidad-b", (page) => readPending(page, "B", rowsB));
  await writeFile(join(directory, "chromium.json"), JSON.stringify(receipt, null, 2) + "\n");
  console.log("CHROMIUM_OK Contabilidad > Por contabilizar > Gastos; 2 tenants, 2 enlaces, 2 CSV");
} finally {
  await browser.close();
}
