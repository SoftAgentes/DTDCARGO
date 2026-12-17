// SDD-0071 §15. Todas las identidades y servicios pertenecen al laboratorio local.
import { chromium, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const { fase, cuenta, directorio, studio, api, cookie, identidades } = JSON.parse(readFileSync(0, "utf8"));
for (const url of [studio, api]) {
  expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
}
const browser = await chromium.launch({ headless: true });

async function sesion(actor, comprobar, ruta = "/studio/tesoreria") {
  const { id, jwt } = identidades[actor];
  const context = await browser.newContext({ serviceWorkers: "block", locale: "es-VE" });
  try {
    await context.route("**/*", (route) => {
      const { origin } = new URL(route.request().url());
      return origin === studio || origin === api ? route.continue() : route.abort();
    });
    const session = {
      access_token: jwt, refresh_token: "recarga-ficticia", token_type: "bearer",
      expires_at: JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8")).exp,
      user: { id, aud: "authenticated", email: actor + "@fixture.invalid", app_metadata: {}, user_metadata: {} },
    };
    await context.addCookies([{
      url: studio, name: cookie, value: "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url"),
    }]);
    const page = await context.newPage();
    const errores = [];
    page.on("pageerror", (error) => errores.push(error.name));
    page.setDefaultTimeout(20_000);
    const url = studio + ruta;
    const respuesta = await page.goto(url, { waitUntil: "load", timeout: 180_000 });
    expect(respuesta?.status()).toBe(200);
    expect(page.url()).toBe(url);
    await comprobar(page);
    expect(errores).toEqual([]);
    console.log("CHROMIUM_OK", fase, actor);
  } finally {
    await context.close();
  }
}

function boton(elemento, name) {
  return elemento.getByRole("button", { name, exact: true });
}

async function abrir(control, destino) {
  // Solo en la navegación inicial de lectura por la hidratación de Next.
  // Las decisiones, el registro de pago y los asientos se pulsan una sola vez.
  await expect(async () => {
    if (await destino.isVisible()) return;
    await control.click({ timeout: 3000 });
    await expect(destino).toBeVisible({ timeout: 2500 });
  }).toPass({ timeout: 25_000 });
}

function detalle(page) {
  return page.getByRole("dialog", { name: "Seguimiento del pago" });
}

async function revisar(page, estado, supervisor = false) {
  const fila = page.locator("article").filter({ hasText: "CA9584" });
  if (new URL(page.url()).pathname === "/studio/ordenes-compra") {
    const compra = page.getByRole("button", { name: /CA9584/ });
    await abrir(page.getByRole("button", { name: /^Facturadas/ }), compra);
    const enlace = page.getByRole("link", { name: "Ver pagos previos en Tesorería" });
    await abrir(compra, enlace);
    const destino = "/studio/tesoreria?tab=previos&cxp=" + cuenta;
    await expect(enlace).toHaveAttribute("href", destino);
    await enlace.click();
    await expect(page).toHaveURL(studio + destino, { timeout: 30_000 });
    await expect(page.getByRole("link", { name: "Ver historial completo" })).toBeVisible();
  } else {
    await abrir(page.getByText("Pagos previos", { exact: true }), fila);
  }
  await expect(fila).toContainText(estado);
  await expect(fila).toContainText("Hoy");
  if (estado === "Falta asiento de la deuda" || estado === "Regularizada") {
    await expect(fila).toContainText(/OP-\d+/);
    await expect(fila).toContainText("Saldo $0,00");
  }
  if (supervisor) {
    const filtro = page.getByRole("checkbox", { name: "Solo pendientes" });
    await expect(filtro).not.toBeChecked();
    await filtro.check();
    if (estado === "Regularizada") {
      await expect(fila).toHaveCount(0);
      await expect(page.getByText(/No hay .*en esta página/)).toBeVisible();
      await filtro.uncheck();
      await expect(fila).toContainText("Regularizada");
    } else if (estado === "Falta asiento de la deuda") {
      await expect(fila).toContainText(estado);
      await page.getByRole("region", { name: "Pagos previos al asiento de la deuda" })
        .screenshot({ path: join(directorio, "seguimiento.png") });
    } else {
      await expect(fila).toContainText(estado);
    }
  }
  await boton(fila, "Revisar solicitud").click();
  const panel = detalle(page);
  await expect(panel).toContainText(estado);
  await expect(panel).toContainText("QA-0584");
  if (supervisor) {
    await expect(boton(panel, "Consultar resultado")).toBeVisible();
    for (const nombre of [
      "Solicitar aprobación", "Aprobar", "Rechazar", "Revocar", "Registrar pago aprobado",
      "Confirmar registro", "Registrar asiento de la deuda", "Reintentar asiento del pago",
    ]) await expect(boton(panel, nombre)).toHaveCount(0);
    await expect(panel.getByLabel("Motivo de la decisión")).toHaveCount(0);
    console.log("SUPERVISION_SOLO_LECTURA", estado);
  }
  if (estado === "Falta asiento de la deuda" || estado === "Regularizada") {
    const recibo = panel.getByRole("region", { name: "Constancia original" });
    await expect(recibo).toContainText("Deuda saldada");
    await expect(recibo).toContainText("Saldo al pagar$0,00");
    await expect(recibo).toContainText("Pagado acumulado$42,00");
    const entradas = panel.getByRole("region", { name: "Historial de cambios" }).getByRole("listitem");
    const eventos = ["Solicitud creada", "Aprobación", "Pago registrado", "Asiento del pago registrado"];
    if (estado === "Regularizada") eventos.push("Asiento de la deuda registrado");
    await expect(entradas).toHaveCount(eventos.length);
    await expect(entradas).toContainText(eventos);
    await expect(entradas.nth(1)).toContainText("Soporte ficticio verificado por otra persona");
  }
  return panel;
}

try {
  if (fase === "solicitud") {
    await sesion("solicita", async (page) => {
      const pagar = boton(page, "Registrar pago");
      await abrir(page.getByRole("button", { name: /CXP-\d+/ }), pagar);
      await pagar.click();
      await page.getByLabel("Motivo de la excepción").fill("Prueba de pago total antes del asiento");
      await page.getByLabel("Referencia del soporte").fill("QA-0584");
      await boton(page, "Solicitar aprobación").click();
      const panel = detalle(page);
      await expect(panel).toContainText("Por aprobar", { timeout: 20_000 });
      await expect(boton(panel, "Aprobar")).toHaveCount(0);
      await expect(boton(panel, "Registrar pago aprobado")).toHaveCount(0);
    });
  } else if (fase === "pago") {
    await sesion("supervisa", (page) => revisar(page, "Por aprobar", true));
    await sesion("aprueba", async (page) => {
      const panel = await revisar(page, "Por aprobar");
      await panel.getByLabel("Motivo de la decisión").fill("Soporte ficticio verificado por otra persona");
      await boton(panel, "Aprobar").click();
      await expect(panel).toContainText("Aprobada");
    });
    await sesion("supervisa", (page) => revisar(page, "Aprobada", true));
    await sesion("solicita", async (page) => {
      const panel = await revisar(page, "Aprobada");
      await boton(panel, "Registrar pago aprobado").click();
      const confirmar = page.getByRole("dialog", { name: "Registrar pago aprobado" });
      for (const dato of ["Causación pendiente", "CA9584", "$42,00", "Banco ficticio", "Saldo actual"]) {
        await expect(confirmar).toContainText(dato);
      }
      await boton(confirmar, "Confirmar registro").click();
      await expect(panel).toContainText("Falta asiento de la deuda", { timeout: 20_000 });
      await expect(panel.getByText("Asentado", { exact: true })).toHaveCount(1);
    });
    await sesion("supervisa", async (page) => {
      const panel = await revisar(page, "Falta asiento de la deuda", true);
      await page.setViewportSize({ width: 1370, height: 1410 });
      await panel.screenshot({ path: join(directorio, "detalle.png") });
      await expect(panel.getByText("Pendiente", { exact: true })).toHaveCount(1);
      await expect(panel.getByText("Asentado", { exact: true })).toHaveCount(1);
      await expect(boton(panel, "Registrar pago aprobado")).toHaveCount(0);
    });
  } else {
    expect(fase).toBe("cierre");
    await sesion("solicita", async (page) => {
      const panel = await revisar(page, "Falta asiento de la deuda");
      await boton(panel, "Registrar asiento de la deuda").click();
      await expect(panel).toContainText("Regularizada", { timeout: 20_000 });
    }, "/studio/ordenes-compra");
    await sesion("supervisa", async (page) => {
      const panel = await revisar(page, "Regularizada", true);
      await expect(panel.getByText("Asentado", { exact: true })).toHaveCount(2);
      await expect(boton(panel, "Registrar pago aprobado")).toHaveCount(0);
    });
  }
} finally {
  await browser.close();
}
