// @vitest-environment node
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { chromium, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { pgliteLimpio } from "@/vitest/pglite-limpio";
import { crearServidorCobro } from "./fixtures/cobro-manual-servidor";
import { sqlDeFixture } from "./fixtures/cobro-manual-fixture";
import { crearSesionCobro, type AmbitoCobro, type DatosCobro, type IntentoCobro } from "../cobro-manual-sesion";

const ORIGEN = "http://127.0.0.1:13783";
const LAB = "lib/studio/collections/__tests__/fixtures";
const timeout = 45_000;

describe("Perfil sintético en Chromium · Cobranzas y Facturación", () => {
  let navegador: Browser;
  let contexto: BrowserContext;
  let db: PGlite;
  let bundle: string;

  beforeAll(async () => {
    const require = createRequire(import.meta.url);
    const { build } = createRequire(require.resolve("tsx/package.json"))("esbuild");
    const salida = await build({
      stdin: { contents: `import { createRoot } from "react-dom/client";
        import { PerfilCobro } from "./${LAB}/cobro-manual-perfil";
        const datos = JSON.parse(document.getElementById("identidad-laboratorio").textContent);
        createRoot(document.getElementById("perfil")).render(<PerfilCobro {...datos} />);`,
      resolveDir: process.cwd(), loader: "tsx" }, bundle: true, write: false,
      jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' },
    });
    bundle = salida.outputFiles[0].text;
    // El perfil usa la distribución headless de Playwright, sin el Chrome completo de escritorio.
    navegador = await chromium.launch({ headless: true });
  }, timeout);

  beforeEach(async () => {
    db = await pgliteLimpio({ pgcrypto });
    await db.exec(sqlDeFixture());
    contexto = await navegador.newContext({ serviceWorkers: "block" });
  }, timeout);

  afterEach(async () => {
    try {
      await contexto?.close();
    } finally {
      await db?.close();
    }
  });
  afterAll(async () => navegador?.close());

  async function abrir(perdida: "antes" | "despues" | null = null, persona?: string) {
    const servidor = await crearServidorCobro(db, persona);
    const { ambito, cuenta } = servidor;
    const identidad = JSON.stringify({ ambito, cuenta }).replaceAll("<", "\\u003c");
    const cobros: { modulo: string; intento: IntentoCobro; transportado: boolean }[] = [];
    const consultas: { modulo: string; body: object }[] = [];
    let cambiarConstancia: ((dato: unknown) => unknown) | undefined;
    await contexto.route("**/*", async (ruta) => {
      const url = new URL(ruta.request().url());
      if (url.origin !== ORIGEN) return ruta.abort();
      if (url.pathname === "/perfil") return ruta.fulfill({ contentType: "text/html; charset=utf-8", body: `
        <!doctype html><html lang="es"><title>Perfil sintético de cobros</title><div id="perfil"></div>
        <script type="application/json" id="identidad-laboratorio">${identidad}</script>
        <script src="/bundle.js" defer></script></html>` });
      if (url.pathname === "/bundle.js") return ruta.fulfill({ contentType: "application/javascript", body: bundle });
      const m = /^\/laboratorio\/(cobranzas|facturacion)\/(saldo|cobrar|constancia)$/.exec(url.pathname);
      if (!m || ruta.request().method() !== "POST") return ruta.abort();
      const modulo = m[1] === "cobranzas" ? "collections" : "invoices";
      const accion = m[2] as "saldo" | "cobrar" | "constancia";
      const body = ruta.request().postDataJSON();
      if (accion === "cobrar" && perdida === "antes") {
        perdida = null;
        cobros.push({ modulo, intento: body, transportado: false });
        return ruta.abort();
      }
      const resultado = await servidor.atender(modulo, accion, body);
      if (accion === "cobrar") cobros.push({ modulo, intento: body, transportado: resultado.sql });
      if (accion === "constancia") consultas.push({ modulo, body });
      if (accion === "cobrar" && perdida === "despues") {
        perdida = null;
        return ruta.abort();
      }
      const dato = accion === "constancia" && cambiarConstancia && resultado.estado === 200
        ? cambiarConstancia(resultado.valor) : resultado.valor;
      return ruta.fulfill({ status: resultado.estado, json: dato ?? {} });
    });
    const page = await contexto.newPage();
    await page.goto(`${ORIGEN}/perfil`);
    return { page, cobros, consultas, cambiarConstancia: (cambio: typeof cambiarConstancia) => { cambiarConstancia = cambio; } };
  }

  async function llenar(page: Page, monto: string, tercero = false) {
    await page.getByLabel("Monto en USD").fill(monto);
    await page.getByLabel("Referencia").fill("REFERENCIA SINTÉTICA");
    await page.getByLabel("Notas").fill("NOTA PRIVADA FICTICIA");
    if (tercero) {
      await page.getByLabel("Pago de tercero").check();
      await page.getByLabel("Nombre del pagador").fill("PAGADOR FICTICIO");
      await page.getByLabel("Declaración de licitud").check();
    }
  }

  async function contar() {
    const { rows: [fila] } = await db.query<{ pagado: string; recibos: number; intentos: number }>(`select
      i.paid_amount::text as pagado,
      (select count(*)::int from public.payment_receipts where invoice_id=i.id) as recibos,
      (select count(*)::int from cobros_privado.intentos where invoice_id=i.id) as intentos
      from public.invoices i where i.id=pg_temp.fixture_id('inv-open')`);
    return fila;
  }

  it("un doble clic con pérdida tras COMMIT no repite el cobro total al reenviarlo desde Facturación", async () => {
    const { page, cobros } = await abrir("despues");
    await llenar(page, "1000", true);
    await page.getByRole("button", { name: "Confirmar cobro" }).evaluate((b: HTMLButtonElement) => { b.click(); b.click(); });
    await page.getByText("Operación incierta", { exact: true }).waitFor();
    expect(cobros).toHaveLength(1);
    expect(await contar()).toEqual({ pagado: "1000.00", recibos: 1, intentos: 1 });
    const storage = await page.evaluate(() => Object.values(sessionStorage).map((x) => JSON.parse(x)));
    expect(storage).toEqual([cobros[0].intento.clave]);
    expect(cobros[0].intento.datos).toMatchObject({ nombre: "PAGADOR FICTICIO", monto: "1000", notas: "NOTA PRIVADA FICTICIA", licitud: true });

    await page.getByRole("button", { name: "Facturación", exact: true }).click();
    await page.getByRole("button", { name: "Reintentar mismo cobro" }).click();
    await page.getByText("Constancia recuperada", { exact: true }).waitFor();
    await page.getByLabel("Saldo actual").getByText("0.00", { exact: true }).waitFor();
    expect(cobros.map((x) => x.modulo)).toEqual(["collections", "invoices"]);
    expect(cobros[1].intento).toEqual(cobros[0].intento);
    expect(await contar()).toEqual({ pagado: "1000.00", recibos: 1, intentos: 1 });
  }, timeout);

  it("tras recargar solo consulta la constancia y sigue mostrando saldo vigente después de revertir el recibo", async () => {
    const { page, cobros, consultas } = await abrir("despues");
    await llenar(page, "1000", true);
    await page.getByRole("button", { name: "Confirmar cobro" }).click();
    await page.getByText("Operación incierta", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Facturación", exact: true }).click();
    await page.reload();
    await page.getByText("Constancia recuperada", { exact: true }).waitFor();
    expect(cobros).toHaveLength(1);
    expect(consultas).toEqual([{ modulo: "invoices", body: { clave: cobros[0].intento.clave, factura: cobros[0].intento.factura } }]);
    expect(await page.evaluate(() => Object.values(sessionStorage).map((x) => JSON.parse(x)))).toEqual([cobros[0].intento.clave]);

    await db.exec(`select pg_temp.as_actor('accounting-A', pg_temp.void_sql((select receipt_id from cobros_privado.intentos)))`);
    await page.getByRole("button", { name: "Consultar constancia" }).click();
    await page.getByText("Recibo revertido", { exact: true }).waitFor();
    await page.getByLabel("Saldo actual").getByText("1000.00", { exact: true }).waitFor();
    expect(cobros).toHaveLength(1);
    expect(await contar()).toEqual({ pagado: "0.00", recibos: 1, intentos: 1 });
  }, timeout);

  it("una consulta sin constancia tras recargar deja el estado incierto y el envío cerrado", async () => {
    const { page, cobros, consultas } = await abrir("antes");
    await llenar(page, "100");
    await page.getByRole("button", { name: "Confirmar cobro" }).click();
    await page.getByText("Operación incierta", { exact: true }).waitFor();
    await page.reload();
    await page.getByText("Operación incierta", { exact: true }).waitFor();
    expect(consultas).toHaveLength(1);
    expect(cobros.map((x) => x.transportado)).toEqual([false]);
    expect(await page.getByRole("button", { name: /Confirmar cobro|Reintentar mismo cobro|Registrar otro pago/ }).count()).toBe(0);
    expect(await contar()).toEqual({ pagado: "0.00", recibos: 0, intentos: 0 });
  }, timeout);

  it("una operación nueva explícita admite otro pago idéntico con clave diferente", async () => {
    const { page, cobros } = await abrir();
    for (const modulo of ["Cobranzas", "Facturación"]) {
      await page.getByRole("button", { name: modulo, exact: true }).click();
      await llenar(page, "100");
      await page.getByRole("button", { name: "Confirmar cobro" }).click();
      await page.getByText("Cobro confirmado", { exact: true }).waitFor();
      if (modulo === "Cobranzas") await page.getByRole("button", { name: "Registrar otro pago" }).click();
    }
    expect(cobros).toHaveLength(2);
    expect(cobros[1].intento.datos).toEqual(cobros[0].intento.datos);
    expect(cobros[1].intento.clave.id).not.toBe(cobros[0].intento.clave.id);
    expect(await contar()).toEqual({ pagado: "200.00", recibos: 2, intentos: 2 });
  }, timeout);

  it.each([{ receipt_id: randomUUID() }, { receipt_code: "R-2026-9999" }])(
    "una constancia con una identidad distinta conserva el intento incierto: %o", async (alterado) => {
      const { page, cambiarConstancia, cobros } = await abrir();
      await llenar(page, "100");
      await page.getByRole("button", { name: "Confirmar cobro" }).click();
      await page.getByText("Cobro confirmado", { exact: true }).waitFor();
      cambiarConstancia((dato) => ({ ...dato as object, ...alterado }));
      await page.getByRole("button", { name: "Consultar constancia" }).click();
      await page.getByText("Operación incierta", { exact: true }).waitFor();
      expect(cobros).toHaveLength(1);
      expect(await contar()).toEqual({ pagado: "100.00", recibos: 1, intentos: 1 });
    },
    timeout,
  );

  it("los dos endpoints aplican su guard de edición antes del SQL", async () => {
    const { page, cobros } = await abrir(null, "commercial-A");
    for (const modulo of ["Cobranzas", "Facturación"]) {
      // Cada módulo recibe una petición con una sesión ficticia independiente.
      await page.evaluate(() => sessionStorage.clear());
      await page.reload();
      await page.getByRole("button", { name: modulo, exact: true }).click();
      await llenar(page, "100");
      await page.getByRole("button", { name: "Confirmar cobro" }).click();
      await page.getByText("Operación incierta", { exact: true }).waitFor();
    }
    expect(cobros.map(({ modulo, transportado }) => ({ modulo, transportado }))).toEqual([
      { modulo: "collections", transportado: false }, { modulo: "invoices", transportado: false },
    ]);
    expect(await contar()).toEqual({ pagado: "0.00", recibos: 0, intentos: 0 });
  }, timeout);
});

describe("Decodificación del contrato común", () => {
  it.each([
    { request_id: randomUUID() }, { invoice_id: randomUUID() }, { invoice_code: "F-AJENA" },
    { receipt_id: "sin-id" }, { receipt_code: "código-inválido" }, { receipt_state: "unavailable" },
  ])("rechaza identidad o estado incongruente: %o", async (cambio) => {
    const ambito: AmbitoCobro = { actor: randomUUID(), tenant: randomUUID(), factura: { id: randomUUID(), codigo: "F-OPEN" } };
    const datos: DatosCobro = { monto: "100", unidad: "USD", cuenta: randomUUID(), fecha: "2026-06-01",
      metodo: "transferencia", referencia: null, notas: null, pagador: "cliente", nombre: null, relacion: null, licitud: false };
    const mapa = new Map<string, string>();
    const sesion = crearSesionCobro(ambito, { getItem: (k) => mapa.get(k) ?? null, setItem: (k, v) => { mapa.set(k, v); },
      removeItem: (k) => { mapa.delete(k); } });
    await sesion.confirmar("collections", datos, {
      enviar: async (_, intento) => ({ request_id: intento.clave.id, invoice_id: ambito.factura.id,
        invoice_code: ambito.factura.codigo, receipt_id: randomUUID(), receipt_code: "R-2026-0100", receipt_state: "active", ...cambio }),
      consultar: async () => { throw new Error("No es la operación probada"); },
    });
    expect(sesion.estado()).toEqual({ fase: "incierta", admiteConsulta: true, admiteReenvio: true });
  });
});
