/**
 * SDD-0557 · Lectores de los controles del libro, sobre un doble que APLICA los
 * filtros (`listados-double.ts`) y corta cada respuesta en 1.000 filas como
 * `db-max-rows`. Los fixtures son infelices a propósito: borradas, anuladas,
 * borradores, asientos fuera del rango, un crédito de referido con
 * `invoice_id`, un asiento a 4.6, un manual a la propia 4.5, un asiento
 * asentado y borrado, recibos y pagos anulados con su asiento vivo y lecturas
 * que no terminan.
 */
import { describe, expect, it, vi } from "vitest";
import { caracasMonthBounds } from "@/lib/shared/fechas-caracas";
import { dobleListados, type Fila } from "@/lib/studio/__tests__/listados-double";
import {
  cuadreDelLibro,
  ingresoDelPeriodo,
  leerDiarioCompleto,
  reportesDelLibro,
  saldosDeFacturas,
} from "../libro-control-queries";
import { describirIngreso, ESTADOS_DE_INGRESO } from "../ingreso-periodo";
import { sinAsientoCsv } from "../libro-control";
import { countEntries } from "@/lib/studio/journal-queries";
import { accountBalances, listAccounts, listAccountsComplete } from "@/lib/studio/account-queries";
import type { Account } from "@/lib/studio/account-types";
import {
  ESPERADO,
  ESPERADO_EN_USD,
  FACTURAS_DEL_MES,
  FACTURAS_EN_USD,
  RANGO_MES,
  control,
  datosReversoGo1, lectorReversoGo1, controlReversoGo1, RANGOS_REVERSO_GO1,
  tablasDeControl,
} from "./ingreso-fixture";

const SERVER_CAP = 1000;

const cuenta = (id: string, code: string, type: string, name = code): Fila => ({
  id, tenant_id: "t", code, name, type, parent_id: null, qbo_type: null, subtype: null,
  is_postable: true, notes: null, created_at: "", updated_at: "",
});

const PLAN: Fila[] = [
  cuenta("a", "1", "A", "Activo"),
  cuenta("a1", "1.1", "A"),
  cuenta("banco", "1.1.1", "A", "Banco"),
  cuenta("cxc", "1.1.2", "A", "Cuentas por cobrar"),
  cuenta("p", "2", "P"),
  cuenta("p1", "2.1", "P"),
  cuenta("cxp", "2.1.1", "P", "Cuentas por pagar"),
  cuenta("i", "4", "I", "Ingresos"),
  cuenta("ventas", "4.5", "I", "Otros ingresos por servicios"),
  cuenta("forex", "4.6", "I", "Ingreso por cambio de moneda"),
  cuenta("g", "6", "G", "Gastos"),
  cuenta("g1", "6.1", "G", "Gastos generales"),
];

const entrada = (id: string, entry_date: string, status = "asentado", extra: Fila = {}): Fila => ({
  id,
  tenant_id: "t",
  entry_code: `A-${id}`,
  entry_date,
  memo: `Asiento ${id}`,
  status,
  source: "manual",
  invoice_id: null,
  reverses_entry_id: null,
  receipt_id: null,
  bill_id: null,
  supplier_payment_id: null,
  deleted_at: null,
  ...extra,
});
const deFactura = (id: string, entry_date: string, status = "asentado", extra: Fila = {}): Fila =>
  entrada(id, entry_date, status, { source: "invoice", ...extra });
const linea = (id: string, entry_id: string, account_id: string, debit: number, credit: number): Fila => ({
  id, entry_id, account_id, debit, credit, line_memo: null,
});

describe("ingresoDelPeriodo", () => {
  it("la cifra oficial y el filtro que baja a SQL; con bolívares o yuanes y asientos de factura en 4.5, sin diferencia (E1)", async () => {
    const { client, filtros } = dobleListados(tablasDeControl(FACTURAS_DEL_MES, RANGO_MES, control(1500)), { serverCap: SERVER_CAP });
    const i = await ingresoDelPeriodo(client, RANGO_MES, { mayor: control(1500) });
    expect(i.facturado.total).toBe(ESPERADO.total);
    expect(i.sinConvertir).toBe(ESPERADO.sinConvertir);
    expect(i.enOtraMoneda).toBe(ESPERADO.enOtraMoneda);
    expect(i.diferenciaUsd).toBeNull();
    expect(describirIngreso(i).estado).toBe("no_comparable");
    const deFacturas = filtros.filter((f) => f.table === "invoices");
    expect(deFacturas).toContainEqual({ table: "invoices", op: "is", col: "deleted_at", val: null });
    // Las anuladas también bajan: no suman, pero una en VES o CNY puede
    // conservar su asiento al nominal.
    expect(deFacturas).toContainEqual({ table: "invoices", op: "in", col: "status", val: [...ESTADOS_DE_INGRESO, "anulada"] });
    expect(deFacturas).toContainEqual({ table: "invoices", op: "gte", col: "issued_at", val: "2025-03-01" });
    expect(deFacturas).toContainEqual({ table: "invoices", op: "lte", col: "issued_at", val: "2025-03-18" });
  });

  it("una anulada en VES del período, con su asiento vivo, vuelve no comparable el control (llega desde SQL)", async () => {
    const anuladaVes = { ...FACTURAS_DEL_MES[0], id: "fv", currency: "VES", fx_rate: 36.5, status: "anulada" };
    const { client } = dobleListados(tablasDeControl([...FACTURAS_EN_USD, anuladaVes], RANGO_MES, control(1000, 1000, true, ["f1", "fv"])), { serverCap: SERVER_CAP });
    const i = await ingresoDelPeriodo(client, RANGO_MES, { mayor: control(1000, 1000, true, ["f1", "fv"]) });
    expect(i.facturado.total).toBe(ESPERADO_EN_USD.total);
    expect(i.enOtraMoneda).toBe(1);
    expect(describirIngreso(i).estado).toBe("no_comparable");
  });

  it("sin mayor dado: contra la 4.5 de los asientos de FACTURA; el 4.6 y un manual a 4.5 van a otros ingresos", async () => {
    const { client, filtros } = dobleListados(
      {
        invoices: FACTURAS_EN_USD,
        accounts: PLAN,
        journal_entries: [
          deFactura("e1", "2025-03-05"),
          entrada("e2", "2025-03-07"), // manual a 4.6
          entrada("e5", "2025-03-09"), // manual a la propia 4.5
          deFactura("e3", "2025-02-20"), // antes del rango
          deFactura("e7", "2025-03-25"), // después del rango: el tope «hasta»
          deFactura("e4", "2025-03-08", "anulado"),
          deFactura("e6", "2025-03-10", "asentado", { deleted_at: "2025-03-11T00:00:00Z" }),
        ],
        journal_lines: [
          linea("l1", "e1", "cxc", 600, 0),
          linea("l2", "e1", "ventas", 0, 600),
          linea("l3", "e2", "banco", 200, 0),
          linea("l4", "e2", "forex", 0, 200),
          linea("l9", "e5", "banco", 300, 0),
          linea("l10", "e5", "ventas", 0, 300),
          linea("l5", "e3", "cxc", 900, 0),
          linea("l6", "e3", "ventas", 0, 900),
          linea("l13", "e7", "cxc", 250, 0),
          linea("l14", "e7", "ventas", 0, 250),
          linea("l7", "e4", "cxc", 400, 0),
          linea("l8", "e4", "ventas", 0, 400),
          linea("l11", "e6", "cxc", 50, 0),
          linea("l12", "e6", "ventas", 0, 50),
        ],
      },
      { serverCap: SERVER_CAP, proyectar: true },
    );
    const i = await ingresoDelPeriodo(client, RANGO_MES);
    expect(i.mayor).toEqual({ ventas: 600, ventasConMovimiento: true, ingresos: 1100, otrosIngresos: 500 });
    // 1000 − 600. Contra toda la 4.5 (con el manual) daría 100; contra todas
    // las cuentas 4, −100.
    // La resta conocida1000−600=400 no certifica el contexto de e1/e4/e6.
    expect(i.facturado.total).toBe(1000);
    expect(i.diferenciaUsd).toBeNull();
    expect(describirIngreso(i).estado).toBe("requiere_revision");
    expect(i.controlI2.verificacion).toBe("requiere_revision");
    expect(i.controlI2.incidencias.some(x => x.codigo === "documento_no_disponible" || x.codigo === "cabecera_invalida")).toBe(true);
    // SDD-0573: con su contra-asiento, que resta en la fecha en que se anuló.
    expect(filtros).toContainEqual({ table: "journal_entries", op: "in", col: "source", val: ["invoice", "invoice_reversal"] });
  });

  it("sin facturas ni asientos de factura: «sin movimiento», aunque haya un manual a 4.5", async () => {
    const { client } = dobleListados(
      {
        invoices: [],
        accounts: PLAN,
        journal_entries: [entrada("e5", "2025-03-09")],
        journal_lines: [linea("l9", "e5", "banco", 300, 0), linea("l10", "e5", "ventas", 0, 300)],
      },
      { serverCap: SERVER_CAP },
    );
    const i = await ingresoDelPeriodo(client, RANGO_MES);
    expect(i.mayor).toEqual({ ventas: 0, ventasConMovimiento: false, ingresos: 300, otrosIngresos: 300 });
    expect(describirIngreso(i).estado).toBe("sin_movimiento");
  });

  it("una factura en VES sin ningún asiento: el mayor vacío gana sobre «no comparable» (B3)", async () => {
    // 36500 Bs a 36,5 = 1000 USD, como hoy: facturas emitidas sin asiento.
    const ves = { ...FACTURAS_DEL_MES[1], id: "fv", status: "emitida" };
    const { client } = dobleListados(
      { invoices: [ves], accounts: PLAN, journal_entries: [], journal_lines: [] },
      { serverCap: SERVER_CAP },
    );
    const i = await ingresoDelPeriodo(client, RANGO_MES);
    // Sin asiento no cuenta en «no comparable» (decisión 7): ya falta en 4.5.
    expect(i.enOtraMoneda).toBe(0);
    expect(i.mayor).toMatchObject({ ventas: 0, ventasConMovimiento: false });
    expect(i.diferenciaUsd).toBe(1000);
    expect(describirIngreso(i).estado).toBe("mayor_menor");
  });

  /**
   * Decisión 7 del Director (2026-10-19, revisable por Sam), por el lector: la
   * factura en VES cuenta en «no comparable» solo si tiene su asiento
   * `invoice` vivo, y eso sale de la MISMA lectura de asientos de factura que
   * arma 4.5 (`journal_entries.invoice_id`).
   */
  function conVes(asientoVes: "ninguno" | "vivo" | "anulado" | "referido") {
    const usd = { ...FACTURAS_DEL_MES[0], id: "fu", base_amount: 600 };
    const ves = { ...FACTURAS_DEL_MES[1], id: "fv", status: "emitida" };
    const entries: Fila[] = [deFactura("e-u", "2025-03-05", "asentado", { invoice_id: "fu" })];
    const lines: Fila[] = [linea("l-u1", "e-u", "cxc", 600, 0), linea("l-u2", "e-u", "ventas", 0, 600)];
    if (asientoVes === "vivo") entries.push(deFactura("e-v", "2025-03-10", "asentado", { invoice_id: "fv" }));
    if (asientoVes === "anulado") entries.push(deFactura("e-v", "2025-03-10", "anulado", { invoice_id: "fv" }));
    if (asientoVes === "referido") {
      entries.push(entrada("e-v", "2025-03-10", "asentado", { source: "referral_credit", invoice_id: "fv" }));
    }
    if (asientoVes !== "ninguno") {
      lines.push(linea("l-v1", "e-v", "cxc", 36500, 0), linea("l-v2", "e-v", "ventas", 0, 36500));
    }
    // `proyectar`: si el lector deja de pedir `invoice_id` en el select, el
    // asiento de la VES no se puede cruzar y la decisión 7 deja de cumplirse.
    return dobleListados(
      { invoices: [usd, ves], accounts: PLAN, journal_entries: entries, journal_lines: lines },
      { serverCap: SERVER_CAP, proyectar: true },
    ).client;
  }

  it("decisión 7 · una USD asentada y una VES SIN asiento, con 4.5 en movimiento: la diferencia normal", async () => {
    const i = await ingresoDelPeriodo(conVes("ninguno"), RANGO_MES);
    expect(i.enOtraMoneda).toBe(0);
    // 600 + 1000 facturados contra los 600 de la USD en 4.5.
    expect(i.diferenciaUsd).toBe(1000);
    expect(describirIngreso(i).estado).toBe("mayor_menor");
  });

  it("decisión 7 · la misma VES CON su asiento `invoice` vivo: «no comparable»", async () => {
    const i = await ingresoDelPeriodo(conVes("vivo"), RANGO_MES);
    expect(i.enOtraMoneda).toBe(1);
    expect(i.diferenciaUsd).toBeNull();
    expect(describirIngreso(i).estado).toBe("no_comparable");
  });

  it("decisión 7 · controles: un asiento anulado o un crédito de referido de la VES no cuentan", async () => {
    for (const caso of ["anulado", "referido"] as const) {
      const i = await ingresoDelPeriodo(conVes(caso), RANGO_MES);
      expect(i.enOtraMoneda, caso).toBe(0);
      expect(describirIngreso(i).estado, caso).not.toBe("no_comparable");
    }
  });
});

describe("saldosDeFacturas", () => {
  it("el rango baja a SQL sobre entry_date, con sus dos topes", async () => {
    const { client, filtros } = dobleListados(
      { accounts: PLAN, journal_entries: [deFactura("e1", "2025-03-05")], journal_lines: [] },
      { serverCap: SERVER_CAP },
    );
    await saldosDeFacturas(client, RANGO_MES, PLAN as unknown as Account[]);
    // Cada página (la de datos y la vacía del final) lleva los dos topes.
    const fechas = filtros.filter((f) => f.table === "journal_entries" && f.col === "entry_date");
    const gte = { table: "journal_entries", op: "gte", col: "entry_date", val: "2025-03-01" };
    const lte = { table: "journal_entries", op: "lte", col: "entry_date", val: "2025-03-18" };
    expect(fechas.length).toBeGreaterThan(0);
    expect(fechas.filter((f) => f.op === "gte")).toEqual(Array(fechas.length / 2).fill(gte));
    expect(fechas.filter((f) => f.op === "lte")).toEqual(Array(fechas.length / 2).fill(lte));
  });

  it("las facturas con asiento salen de la misma lectura: solo asientos `invoice` vivos del rango (decisión 7)", async () => {
    const { client } = dobleListados(
      {
        accounts: PLAN,
        journal_entries: [
          deFactura("e1", "2025-03-05", "asentado", { invoice_id: "f-viva" }),
          deFactura("e2", "2025-03-06", "anulado", { invoice_id: "f-anulado" }),
          deFactura("e3", "2025-03-07", "asentado", { invoice_id: "f-borrado", deleted_at: "2025-03-08T00:00:00Z" }),
          deFactura("e4", "2025-03-25", "asentado", { invoice_id: "f-despues" }),
          entrada("e5", "2025-03-09", "asentado", { source: "referral_credit", invoice_id: "f-referido" }),
        ],
        journal_lines: [linea("l1", "e1", "cxc", 10, 0), linea("l2", "e1", "ventas", 0, 10)],
      },
      { serverCap: SERVER_CAP },
    );
    const r = await saldosDeFacturas(client, RANGO_MES, PLAN as unknown as Account[]);
    expect([...r.facturas]).toEqual(["f-viva"]);
    expect(r.saldos.ventas).toMatchObject({ credit: 10 });
  });

  it("ERR-01 · más de 60 asientos de factura en el rango con 1 fila por respuesta: rechaza con su nombre", async () => {
    const entries: Fila[] = [];
    for (let n = 0; n < 61; n++) entries.push(deFactura(`v${String(n).padStart(3, "0")}`, "2025-03-05"));
    const { client } = dobleListados({ accounts: PLAN, journal_entries: entries, journal_lines: [] }, { serverCap: 1 });
    await expect(saldosDeFacturas(client, RANGO_MES, PLAN as unknown as Account[])).rejects.toThrow(
      /^Control del mayor · asientos de factura: la lectura supera el tope; el control no se puede calcular completo\.$/,
    );
  });

  it("ERR-01 · 30 asientos de factura con 60 líneas y 1 fila por respuesta: rechaza con su nombre", async () => {
    const entries: Fila[] = [];
    const lines: Fila[] = [];
    for (let n = 0; n < 30; n++) {
      const id = `w${String(n).padStart(3, "0")}`;
      entries.push(deFactura(id, "2025-03-05"));
      lines.push(linea(`${id}-d`, id, "cxc", 1, 0), linea(`${id}-h`, id, "ventas", 0, 1));
    }
    const { client } = dobleListados({ accounts: PLAN, journal_entries: entries, journal_lines: lines }, { serverCap: 1 });
    await expect(saldosDeFacturas(client, RANGO_MES, PLAN as unknown as Account[])).rejects.toThrow(
      /^Control del mayor · líneas de factura: la lectura supera el tope; el control no se puede calcular completo\.$/,
    );
  });
});

describe("reportesDelLibro", () => {
  it("P&L del rango; balance y comprobación al corte; ingreso con el control del período", async () => {
    const { client, filtros } = dobleListados(
      {
        // FICTICIO local explícito: f1 es el documento enlazado a e1.
        invoices: [{
          id: "f1", tenant_id: "t", status: "emitida", issued_at: "2025-03-05",
          currency: "USD", fx_rate: 1, base_amount: 1000,
          fund_class: "local_revenue", deleted_at: null,
        }],
        accounts: PLAN,
        journal_entries: [deFactura("e1", "2025-03-05", "asentado", { invoice_id: "f1" }), entrada("e0", "2025-02-10")],
        journal_lines: [
          linea("l1", "e1", "cxc", 600, 0),
          linea("l2", "e1", "ventas", 0, 600),
          linea("l3", "e0", "g1", 300, 0),
          linea("l4", "e0", "banco", 0, 300),
        ],
      },
      { serverCap: SERVER_CAP, proyectar: true },
    );
    const r = await reportesDelLibro(client, RANGO_MES);
    expect(r.pnl.income).toBe(600);
    expect(r.pnl.expenses).toBe(0); // el gasto de febrero no es del período
    expect(r.comprobacion.totalDebe).toBe(900); // al corte sí entra
    expect(r.comprobacion.cuadra).toBe(true);
    expect(r.balance.netIncome).toBe(300); // acumulado, sin cierre a 3.4
    expect(r.ingreso.mayor?.ventas).toBe(600);
    expect(r.ingreso.diferenciaUsd).toBe(400);
    const fechas = filtros.filter((f) => f.table === "journal_entries" && f.col === "entry_date");
    expect(fechas).toContainEqual({ table: "journal_entries", op: "gte", col: "entry_date", val: "2025-03-01" });
    expect(fechas.filter((f) => f.op === "lte").every((f) => f.val === "2025-03-18")).toBe(true);
  });
});

/**
 * 1.200 asentados de dos líneas, 50 anulados, 1 borrador y 1 asentado BORRADO
 * (con su propio monto, 777), del 1 al 18 de marzo.
 */
function diarioGrande(): Record<string, Fila[]> {
  const entries: Fila[] = [];
  const lines: Fila[] = [];
  const dia = (n: number) => `2025-03-${String((n % 18) + 1).padStart(2, "0")}`;
  for (let n = 0; n < 1200; n++) {
    const id = `e${String(n).padStart(5, "0")}`;
    entries.push(entrada(id, dia(n)));
    lines.push(linea(`${id}-d`, id, "banco", 10, 0), linea(`${id}-h`, id, "ventas", 0, 10));
  }
  for (let n = 0; n < 50; n++) {
    const id = `x${String(n).padStart(5, "0")}`;
    entries.push(entrada(id, dia(n), "anulado"));
    lines.push(linea(`${id}-d`, id, "cxc", 999, 0), linea(`${id}-h`, id, "ventas", 0, 999));
  }
  entries.push(entrada("b00001", "2025-03-05", "borrador"));
  lines.push(linea("b-d", "b00001", "cxc", 7, 0), linea("b-h", "b00001", "ventas", 0, 7));
  entries.push(entrada("d00001", "2025-03-05", "asentado", { deleted_at: "2025-03-06T00:00:00Z" }));
  lines.push(linea("d-d", "d00001", "cxc", 777, 0), linea("d-h", "d00001", "ventas", 0, 777));
  return { accounts: PLAN, journal_entries: entries, journal_lines: lines };
}

describe("leerDiarioCompleto", () => {
  it("baja TODO: 1.200 asentados × 2 líneas, sin anulados, borradores ni borrados, con el tope de 1.000 por respuesta", async () => {
    const { client } = dobleListados(diarioGrande(), { serverCap: SERVER_CAP });
    const filas = await leerDiarioCompleto(client, {});
    expect(filas).toHaveLength(2400);
    expect(filas.some((f) => f.asiento.startsWith("A-x") || f.asiento.startsWith("A-b"))).toBe(false);
    expect(filas[0]).toMatchObject({ fecha: "2025-03-01", cuenta: "1.1.1", debe: 10, origen: "Manual" });
  });

  it("un asiento asentado con deleted_at no aparece en el CSV", async () => {
    const { client } = dobleListados(diarioGrande(), { serverCap: SERVER_CAP });
    const filas = await leerDiarioCompleto(client, {});
    expect(filas.some((f) => f.asiento === "A-d00001")).toBe(false);
    expect(filas.some((f) => f.debe === 777 || f.haber === 777)).toBe(false);
  });

  it("aplica desde y hasta sobre entry_date", async () => {
    const { client } = dobleListados(diarioGrande(), { serverCap: SERVER_CAP });
    const filas = await leerDiarioCompleto(client, { from: "2025-03-10", to: "2025-03-12" });
    const asientos = diarioGrande().journal_entries.filter(
      (e) =>
        e.status === "asentado" &&
        e.deleted_at == null &&
        (e.entry_date as string) >= "2025-03-10" &&
        (e.entry_date as string) <= "2025-03-12",
    );
    expect(filas).toHaveLength(asientos.length * 2);
    expect(filas.every((f) => f.fecha >= "2025-03-10" && f.fecha <= "2025-03-12")).toBe(true);
  });

  it("invariante: Σ debe del diario hasta el corte = total debe de la comprobación al corte (con el borrado en la base)", async () => {
    const { client } = dobleListados(
      { ...diarioGrande(), invoices: [] },
      { serverCap: SERVER_CAP },
    );
    const corte = "2025-03-15";
    const [filas, reportes] = await Promise.all([
      leerDiarioCompleto(client, { to: corte }),
      reportesDelLibro(client, { from: "2025-03-01", to: corte }),
    ]);
    const debe = Math.round(filas.reduce((s, f) => s + f.debe, 0) * 100) / 100;
    expect(debe).toBeGreaterThan(0);
    expect(debe).toBe(reportes.comprobacion.totalDebe);
  });

  it("ERR-01 · si los asientos no terminan de leerse, rechaza con su nombre (no devuelve un diario corto)", async () => {
    // Con un tope de 1 fila por respuesta, 61 asientos superan MAX_PAGES (60).
    const entries: Fila[] = [];
    for (let n = 0; n < 61; n++) entries.push(entrada(`h${String(n).padStart(3, "0")}`, "2025-03-01"));
    const { client } = dobleListados({ accounts: PLAN, journal_entries: entries, journal_lines: [] }, { serverCap: 1 });
    await expect(leerDiarioCompleto(client, {})).rejects.toThrow(
      /^Diario · asientos: la lectura supera el tope; el control no se puede calcular completo\.$/,
    );
  });

  it("ERR-01 · si las líneas no terminan de leerse, rechaza con su nombre", async () => {
    // 30 asientos se leen en 31 respuestas; sus 60 líneas, no.
    const entries: Fila[] = [];
    const lines: Fila[] = [];
    for (let n = 0; n < 30; n++) {
      const id = `k${String(n).padStart(3, "0")}`;
      entries.push(entrada(id, "2025-03-01"));
      lines.push(linea(`${id}-d`, id, "banco", 1, 0), linea(`${id}-h`, id, "ventas", 0, 1));
    }
    const { client } = dobleListados({ accounts: PLAN, journal_entries: entries, journal_lines: lines }, { serverCap: 1 });
    await expect(leerDiarioCompleto(client, {})).rejects.toThrow(
      /^Diario · líneas: la lectura supera el tope; el diario saldría incompleto\.$/,
    );
  });
});

describe("cuadreDelLibro", () => {
  it("documentos sin asiento, anulados con asiento vivo y subdiario contra 1.1.2", async () => {
    const tablas: Record<string, Fila[]> = {
      accounts: PLAN,
      invoices: [
        { id: "f1", invoice_code: "F-1", status: "emitida", issued_at: "2025-03-05", currency: "USD", fx_rate: null, total_amount: 500, paid_amount: 0, deleted_at: null },
        { id: "f2", invoice_code: "F-2", status: "emitida", issued_at: "2025-03-06", currency: "USD", fx_rate: null, total_amount: 300, paid_amount: 0, deleted_at: null },
        { id: "f3", invoice_code: "F-3", status: "anulada", issued_at: "2025-03-07", currency: "USD", fx_rate: null, total_amount: 200, paid_amount: 0, deleted_at: null },
        { id: "f4", invoice_code: "F-4", status: "borrador", issued_at: null, currency: "USD", fx_rate: null, total_amount: 90, paid_amount: 0, deleted_at: null },
        { id: "f5", invoice_code: "F-5", status: "emitida", issued_at: "2025-03-08", currency: "USD", fx_rate: null, total_amount: 80, paid_amount: 0, deleted_at: "2025-03-09T00:00:00Z" },
      ],
      payment_receipts: [
        { id: "r1", receipt_code: "R-1", received_at: "2025-03-10", currency: "USD", amount: 100, journal_entry_id: "e-r1", deleted_at: null },
      ],
      supplier_bills: [],
      supplier_payments: [],
      journal_entries: [
        entrada("e-f1", "2025-03-05", "asentado", { source: "invoice", invoice_id: "f1" }),
        // F-2 solo tiene el crédito de referido: no es su asiento de venta.
        entrada("e-ref", "2025-03-06", "asentado", { source: "referral_credit", invoice_id: "f2" }),
        entrada("e-f3", "2025-03-07", "asentado", { source: "invoice", invoice_id: "f3" }),
        entrada("e-r1", "2025-03-10", "anulado", { source: "receipt", receipt_id: "r1" }),
      ],
      journal_lines: [],
    };
    const { client, filtros } = dobleListados(tablas, { serverCap: SERVER_CAP });
    const saldos = await accountBalances(client);
    const accounts = await listAccounts(client);
    // El saldo del mayor que se le pasa: 1.1.2 con 500 al debe.
    saldos.cxc = { debit: 500, credit: 0, balance: 500 };
    const c = await cuadreDelLibro(client, { accounts, saldos, hoy: "2025-03-18" });

    expect(c.documentos.sinAsiento.map((h) => [h.codigo, h.motivo])).toEqual([
      ["F-2", "sin_asiento"],
      ["R-1", "asiento_anulado"],
    ]);
    expect(c.documentos.anuladosConAsiento.map((h) => h.codigo)).toEqual(["F-3"]);
    // El borrador no se revisa y la borrada no se lee. La anulada va aparte
    // del denominador de «sin asiento».
    expect(c.documentos.conteo.factura).toMatchObject({ revisados: 3, vivos: 2, anulados: 1 });
    expect(c.subdiario.clientes).toMatchObject({ subdiarioUsd: 800, mayorUsd: 500, diferenciaUsd: 300, estado: "no_cuadra" });
    expect(c.subdiario.proveedores).toMatchObject({ mayorUsd: 0, estado: "sin_movimiento" });
    // Bajan a SQL los orígenes documentales y la reclasificación (SDD-0562); el
    // cruce de «sin asiento» repite el filtro de origen en memoria.
    expect(filtros).toContainEqual({
      table: "journal_entries",
      op: "in",
      col: "source",
      // SDD-0562: más receipt_reclass, para saber si un recibo identificado ya toca 1.1.2.
      // SDD-0573: más invoice_reversal, para saber qué asiento de venta tiene su contra-asiento.
      val: ["invoice", "receipt", "supplier_bill", "supplier_payment", "expense", "receipt_reclass", "invoice_reversal"],
    });
    expect(filtros).toContainEqual({ table: "invoices", op: "is", col: "deleted_at", val: null });
  });

  /**
   * E1 por el recibo: una factura en USD cobrada con un recibo en bolívares
   * cuyo asiento `receipt` está vivo. La factura se asienta en USD, pero el
   * recibo convierte: 1.1.2 deja de ser comparable. Con un recibo en USD o
   * USDT, el caso normal, sigue siendo comparable.
   */
  function conReciboVes(recibo: {
    asiento: string;
    borrado?: boolean;
    moneda?: string;
    /** SDD-0562: sin factura es un pago sin referencia (asentado a 2.1.8). */
    sinFactura?: boolean;
    identificado?: boolean;
    /** Estado de su `receipt_reclass`, unido por receipt_id; sin él, no hay reclasificación. */
    reclasificacion?: string;
  }) {
    const moneda = recibo.moneda ?? "VES";
    const tablas: Record<string, Fila[]> = {
      accounts: PLAN,
      invoices: [
        { id: "f1", invoice_code: "F-1", status: "pagada", issued_at: "2025-03-05", currency: "USD", fx_rate: null, total_amount: 1160, paid_amount: 1160, deleted_at: null },
      ],
      payment_receipts: [
        {
          id: "r1", receipt_code: "R-1", received_at: "2025-03-10", currency: moneda,
          amount: moneda === "VES" ? 42340 : 1160,
          journal_entry_id: "e-r1", deleted_at: recibo.borrado ? "2025-03-11T00:00:00Z" : null,
          invoice_id: recibo.sinFactura ? null : "f1",
          identified_at: recibo.identificado ? "2025-03-12T00:00:00Z" : null,
        },
      ],
      supplier_bills: [],
      supplier_payments: [],
      journal_entries: [
        entrada("e-f1", "2025-03-05", "asentado", { source: "invoice", invoice_id: "f1" }),
        entrada("e-r1", "2025-03-10", recibo.asiento, { source: "receipt", receipt_id: "r1" }),
        ...(recibo.reclasificacion
          ? [entrada("e-r1x", "2025-03-12", recibo.reclasificacion, { source: "receipt_reclass", receipt_id: "r1" })]
          : []),
      ],
      journal_lines: [],
    };
    return dobleListados(tablas, { serverCap: SERVER_CAP }).client;
  }

  it("E1 por el recibo: un recibo vivo en VES con asiento `receipt` asentado vuelve no comparable a clientes", async () => {
    const client = conReciboVes({ asiento: "asentado" });
    const accounts = await listAccounts(client);
    const saldos = await accountBalances(client);
    saldos.cxc = { debit: 1160, credit: 1160, balance: 0 };
    const c = await cuadreDelLibro(client, { accounts, saldos, hoy: "2025-03-18" });
    expect(c.subdiario.clientes).toMatchObject({ estado: "no_comparable", diferenciaUsd: null });
  });

  it("E1 por el recibo · controles: con el asiento anulado, o con el recibo anulado, no cuenta", async () => {
    for (const recibo of [{ asiento: "anulado" }, { asiento: "asentado", borrado: true }]) {
      const client = conReciboVes(recibo);
      const accounts = await listAccounts(client);
      const saldos = await accountBalances(client);
      saldos.cxc = { debit: 1160, credit: 1160, balance: 0 };
      const c = await cuadreDelLibro(client, { accounts, saldos, hoy: "2025-03-18" });
      expect(c.subdiario.clientes).toMatchObject({ estado: "cuadra", diferenciaUsd: 0 });
    }
  });

  /** SDD-0562 · el estado de clientes con el recibo del caso, 1.1.2 en movimiento y cuadrado. */
  async function estadoClientes(recibo: Parameters<typeof conReciboVes>[0]) {
    const client = conReciboVes(recibo);
    const accounts = await listAccounts(client);
    const saldos = await accountBalances(client);
    saldos.cxc = { debit: 1160, credit: 1160, balance: 0 };
    const c = await cuadreDelLibro(client, { accounts, saldos, hoy: "2025-03-18" });
    return c.subdiario.clientes.estado;
  }

  it("SDD-0562 · el pago sin referencia en VES (asentado a 2.1.8) no toca 1.1.2: clientes cuadra", async () => {
    expect(await estadoClientes({ asiento: "asentado", sinFactura: true })).toBe("cuadra");
  });

  it("SDD-0562 · el identificado sin reclasificar no toca 1.1.2; con la reclasificación viva, sí", async () => {
    expect(await estadoClientes({ asiento: "asentado", identificado: true })).toBe("cuadra");
    expect(await estadoClientes({ asiento: "asentado", identificado: true, reclasificacion: "anulado" })).toBe("cuadra");
    expect(await estadoClientes({ asiento: "asentado", identificado: true, reclasificacion: "asentado" })).toBe("no_comparable");
  });

  it("E1 por el recibo · en positivo: un recibo vivo en USD, o en USDT, con asiento `receipt` asentado deja clientes en «cuadra»", async () => {
    for (const moneda of ["USD", "USDT"]) {
      const client = conReciboVes({ asiento: "asentado", moneda });
      const accounts = await listAccounts(client);
      const saldos = await accountBalances(client);
      saldos.cxc = { debit: 1160, credit: 1160, balance: 0 };
      const c = await cuadreDelLibro(client, { accounts, saldos, hoy: "2025-03-18" });
      expect(c.subdiario.clientes, moneda).toMatchObject({ estado: "cuadra", diferenciaUsd: 0 });
    }
  });

  /**
   * Decisiones 6 y 7 del Director (2026-10-19, revisables por Sam) por el
   * lector: una factura en VES (36500 Bs a 36,5 = 1000 USD), abierta o pagada,
   * con o sin su asiento `invoice` vivo, contra 1.1.2 con o sin movimiento. El
   * asiento vivo sale del mismo cruce de «documentos sin asiento». Desde la
   * SDD-0563 (enmienda de la decisión 7), la abierta es «no comparable» con
   * asiento o sin él; el asiento vivo decide en la que ya no está abierta.
   */
  async function cuadreConVes(o: {
    asiento: boolean | "anulado" | "referido";
    cxc: { debit: number; credit: number; balance: number };
    pagada?: boolean;
  }) {
    const tablas: Record<string, Fila[]> = {
      accounts: PLAN,
      invoices: [
        {
          id: "fv", invoice_code: "F-V", status: o.pagada ? "pagada" : "emitida", issued_at: "2025-03-05", currency: "VES",
          fx_rate: 36.5, total_amount: 36500, paid_amount: o.pagada ? 36500 : 0, deleted_at: null,
        },
      ],
      payment_receipts: [],
      supplier_bills: [],
      supplier_payments: [],
      journal_entries:
        o.asiento === true
          ? [entrada("e-fv", "2025-03-05", "asentado", { source: "invoice", invoice_id: "fv" })]
          : o.asiento === "anulado"
            ? [entrada("e-fv", "2025-03-05", "anulado", { source: "invoice", invoice_id: "fv" })]
            : o.asiento === "referido"
              ? [entrada("e-fv", "2025-03-05", "asentado", { source: "referral_credit", invoice_id: "fv" })]
              : [],
      journal_lines: [],
    };
    const { client } = dobleListados(tablas, { serverCap: SERVER_CAP });
    const accounts = await listAccounts(client);
    const saldos = await accountBalances(client);
    saldos.cxc = o.cxc;
    return cuadreDelLibro(client, { accounts, saldos, hoy: "2025-03-18" });
  }

  it("decisión 7 · con movimiento en 1.1.2 y la VES con su asiento vivo: «no comparable»", async () => {
    const c = await cuadreConVes({ asiento: true, cxc: { debit: 36500, credit: 0, balance: 36500 } });
    expect(c.subdiario.clientes).toMatchObject({ estado: "no_comparable", diferenciaUsd: null });
  });

  it("enmienda de la decisión 7 (SDD-0563) · con movimiento en 1.1.2 y la VES abierta SIN asiento: «no comparable», y la misma factura sigue en «sin asiento»", async () => {
    const c = await cuadreConVes({ asiento: false, cxc: { debit: 500, credit: 0, balance: 500 } });
    // No se convierte: no suma y vuelve no comparable la cuenta.
    expect(c.subdiario.clientes).toMatchObject({ subdiarioUsd: 0, mayorUsd: 500, diferenciaUsd: null, sinConvertir: 1, estado: "no_comparable" });
    // «Sin asiento» habla del documento; «no comparable», de la cuenta: la factura está en los dos.
    expect(c.documentos.sinAsiento.map((h) => h.codigo)).toEqual(["F-V"]);
  });

  it("decisión 7 · la VES pagada con su asiento vivo: «no comparable»", async () => {
    const c = await cuadreConVes({ asiento: true, pagada: true, cxc: { debit: 500, credit: 0, balance: 500 } });
    expect(c.subdiario.clientes).toMatchObject({ estado: "no_comparable", diferenciaUsd: null });
  });

  it.each([false, "anulado", "referido"] as const)(
    "decisión 7 · la VES pagada con asiento %s: no es vivo, da la diferencia (como en Reportes)",
    async (asiento) => {
      const c = await cuadreConVes({ asiento, pagada: true, cxc: { debit: 500, credit: 0, balance: 500 } });
      expect(c.subdiario.clientes).toMatchObject({ subdiarioUsd: 0, sinConvertir: 0, diferenciaUsd: -500, estado: "no_cuadra" });
    },
  );

  it("decisión 6 · 1.1.2 sin movimiento y la VES abierta: «sin movimiento en el mayor», sin diferencia", async () => {
    const c = await cuadreConVes({ asiento: false, cxc: { debit: 0, credit: 0, balance: 0 } });
    expect(c.subdiario.clientes).toMatchObject({ subdiarioUsd: 0, sinConvertir: 1, mayorUsd: 0, diferenciaUsd: null, estado: "mayor_sin_movimiento" });
  });

  it("recibos y pagos anulados (deleted_at) con asiento vivo, CxP viva sin asiento y CxP abierta en el subdiario", async () => {
    const tablas: Record<string, Fila[]> = {
      accounts: PLAN,
      invoices: [],
      payment_receipts: [
        { id: "r9", receipt_code: "R-9", received_at: "2025-03-10", currency: "USD", amount: 100, journal_entry_id: "e-r9", deleted_at: "2025-03-11T00:00:00Z" },
      ],
      supplier_bills: [
        { id: "b1", bill_code: "CXP-1", issue_date: "2025-03-02", currency: "USD", fx_rate: null, total_amount: 300, paid_amount: 0, status: "pendiente", journal_entry_id: null, deleted_at: null },
        { id: "b2", bill_code: "CXP-2", issue_date: "2025-03-03", currency: "USD", fx_rate: null, total_amount: 700, paid_amount: 200, status: "parcial", journal_entry_id: "e-b2", deleted_at: null },
      ],
      supplier_payments: [
        { id: "p9", payment_code: "PP-9", paid_at: "2025-03-12", currency: "USD", amount: 80, journal_entry_id: "e-p9", deleted_at: "2025-03-13T00:00:00Z" },
      ],
      journal_entries: [
        entrada("e-r9", "2025-03-10", "asentado", { source: "receipt", receipt_id: "r9" }),
        entrada("e-b2", "2025-03-03", "asentado", { source: "supplier_bill", bill_id: "b2" }),
        entrada("e-p9", "2025-03-12", "asentado", { source: "supplier_payment", supplier_payment_id: "p9" }),
      ],
      journal_lines: [],
    };
    const { client } = dobleListados(tablas, { serverCap: SERVER_CAP });
    const accounts = await listAccounts(client);
    const saldos = await accountBalances(client);
    saldos.cxp = { debit: 0, credit: 800, balance: 800 };
    const c = await cuadreDelLibro(client, { accounts, saldos, hoy: "2025-03-18" });

    expect(c.documentos.anuladosConAsiento.map((h) => [h.tipo, h.codigo])).toEqual([
      ["recibo", "R-9"],
      ["pago_proveedor", "PP-9"],
    ]);
    expect(c.documentos.sinAsiento.map((h) => [h.codigo, h.motivo])).toEqual([["CXP-1", "sin_asiento"]]);
    expect(c.documentos.conteo.recibo).toMatchObject({ vivos: 0, anulados: 1, anuladosConAsiento: 1 });
    expect(c.documentos.conteo.pago_proveedor).toMatchObject({ vivos: 0, anulados: 1, anuladosConAsiento: 1 });
    expect(c.documentos.conteo.cxp).toMatchObject({ vivos: 2, sinAsiento: 1 });
    // Saldo abierto: 300 + (700 − 200) = 800, contra 800 en 2.1.1.
    expect(c.subdiario.proveedores).toMatchObject({ subdiarioUsd: 800, mayorUsd: 800, documentos: 2, estado: "cuadra" });
  });
});

describe("countEntries", () => {
  it("cuenta el diario entero, no los 500 de la pantalla", async () => {
    const entries: Fila[] = [];
    for (let n = 0; n < 600; n++) entries.push(entrada(`e${n}`, "2025-03-01"));
    entries.push(entrada("b1", "2025-03-01", "borrador"));
    entries.push(entrada("d1", "2025-03-01", "asentado", { deleted_at: "2025-03-02T00:00:00Z" }));
    const { client } = dobleListados({ journal_entries: entries }, { serverCap: SERVER_CAP });
    expect(await countEntries(client)).toEqual({ total: 601, asentados: 600 });
  });
});

describe("cuadreDelLibro · el contra-asiento de la 0497 (SDD-0573)", () => {
  const tablas = (): Record<string, Fila[]> => ({
    accounts: PLAN,
    invoices: [
      { id: "f3", invoice_code: "F-3", status: "anulada", issued_at: "2025-03-07", currency: "USD", fx_rate: null, total_amount: 200, paid_amount: 0, deleted_at: null },
    ],
    payment_receipts: [],
    supplier_bills: [],
    supplier_payments: [],
    journal_entries: [
      entrada("e-f3", "2025-03-07", "asentado", { source: "invoice", invoice_id: "f3" }),
      entrada("e-rev-f3", "2025-03-12", "asentado", { source: "invoice_reversal", invoice_id: "f3", reverses_entry_id: "e-f3" }),
    ],
    journal_lines: [],
  });

  it("la anulada con su reverso no sale como «anulada con asiento vivo»", async () => {
    const { client } = dobleListados(tablas(), { serverCap: SERVER_CAP, proyectar: true });
    const saldos = await accountBalances(client);
    const accounts = await listAccounts(client);
    const c = await cuadreDelLibro(client, { accounts, saldos, hoy: "2025-03-18" });
    expect(c.documentos.anuladosConAsiento).toEqual([]);
  });

  it("sin la 0497 (42703 en reverses_entry_id) degrada a lo de antes en vez de no cargar", async () => {
    const { client } = dobleListados(tablas(), { serverCap: SERVER_CAP, proyectar: true });
    const sinColumna = {
      ...client,
      from(table: string) {
        const q = client.from(table) as unknown as { select: (c?: string, o?: unknown) => unknown };
        if (table !== "journal_entries") return q;
        return {
          ...q,
          select(cols?: string, opts?: unknown) {
            if (cols?.includes("reverses_entry_id")) {
              const fallo = {
                is: () => fallo, in: () => fallo, eq: () => fallo, order: () => fallo,
                range: async () => ({ data: null, error: { code: "42703", message: "column journal_entries.reverses_entry_id does not exist" } }),
              };
              return fallo;
            }
            return q.select(cols, opts);
          },
        };
      },
    } as typeof client;
    const saldos = await accountBalances(client);
    const accounts = await listAccounts(client);
    const c = await cuadreDelLibro(sinColumna, { accounts, saldos, hoy: "2025-03-18" });
    // Sin saber del reverso, el par se ve como antes: la anulada con su asiento vivo.
    expect(c.documentos.anuladosConAsiento.map((h) => h.codigo)).toEqual(["F-3"]);
  });
});

describe("I2 · contexto completo con cliente de sesión", () => {
  it("positivo íntegro: oficial600+400, sólo600asentada y manuales500 conservan diferencia400", async () => {
    const emitida = (id: string, base: number) => ({ id, tenant_id: "t", status: "emitida", issued_at: "2025-03-05",
      currency: "USD", fx_rate: null, base_amount: base, fund_class: "local_revenue", deleted_at: null });
    const { client } = dobleListados({ accounts: PLAN, invoices: [emitida("f600", 600), emitida("f400", 400)],
      journal_entries: [deFactura("e600", "2025-03-05", "asentado", { invoice_id: "f600", reverses_entry_id: null }),
        entrada("m200", "2025-03-07"), entrada("m300", "2025-03-09")],
      journal_lines: [linea("l600-ar", "e600", "cxc", 600, 0), linea("l600-v", "e600", "ventas", 0, 600),
        linea("l200-b", "m200", "banco", 200, 0), linea("l200-fx", "m200", "forex", 0, 200),
        linea("l300-b", "m300", "banco", 300, 0), linea("l300-v", "m300", "ventas", 0, 300)],
    }, { serverCap: 1, proyectar: true });
    const i = await ingresoDelPeriodo(client, RANGO_MES);
    expect(i.facturado.total).toBe(1000);
    expect(i.mayor).toEqual({ ventas: 600, ventasConMovimiento: true, ingresos: 1100, otrosIngresos: 500 });
    expect(i).toMatchObject({ ajusteAnulacionesUsd: 0, baseComparacionUsd: 1000, diferenciaUsd: 400,
      controlI2: { verificacion: "completa", incidencias: [] } });
    expect(describirIngreso(i).estado).toBe("mayor_menor");
  });
  it.each([true, false])("lee ambos extremos y metadata fuera de emisión, mayor precalculado=%s", async precalculado => {
    const datos = datosReversoGo1();
    const rango = RANGOS_REVERSO_GO1.octubre;
    const lector = lectorReversoGo1(datos, { limiteServidor: 1 });
    const i = await ingresoDelPeriodo(lector.client, rango,
      precalculado ? { mayor: controlReversoGo1(datos, rango) } : {});
    expect(i).toMatchObject({ ajusteAnulacionesUsd: -100, baseComparacionUsd: -100, diferenciaUsd: 0,
      controlI2: { verificacion: "completa", unidadMayor: "usd" } });
    const metadata = lector.consultas.filter(q => q.tabla === "invoices" && q.filtros.some(f => f[0] === "in" && f[1] === "id"));
    expect(metadata.length).toBeGreaterThan(0);
    expect(metadata.every(q => !q.filtros.some(f => f[1] === "issued_at" || f[1] === "status" || f[1] === "deleted_at"))).toBe(true);
    expect(lector.consultas.some(q => q.tabla === "journal_entries" && q.filtros.some(f => f[1] === "reverses_entry_id"))).toBe(true);
  });
  it("mayor null evita las lecturas contables del Dashboard", async () => {
    const lector = lectorReversoGo1(datosReversoGo1());
    const i = await ingresoDelPeriodo(lector.client, RANGOS_REVERSO_GO1.septiembre, { mayor: null });
    expect(i.mayor).toBeNull();
    expect(lector.consultas.every(q => q.tabla === "invoices")).toBe(true);
  });
  it.each(["accounts", "journal_lines", "journal_entries"])("propaga error real de %s sin producir cero", async tabla => {
    const d = datosReversoGo1();
    const lector = lectorReversoGo1(d, { errorTabla: tabla });
    await expect(ingresoDelPeriodo(lector.client, RANGOS_REVERSO_GO1.octubre,
      { mayor: controlReversoGo1(d, RANGOS_REVERSO_GO1.octubre) })).rejects.toThrow("fallo-lectura-sintetico-go1");
  });
  it.each(["documento", "cuenta", "original"])("un extremo %s oculto por RLS conserva incidencia genérica", async oculto => {
    const d = datosReversoGo1();
    if (oculto === "documento") d.invoices[0].tenant_id = "otro-tenant";
    if (oculto === "cuenta") d.accounts[0].tenant_id = "otro-tenant";
    if (oculto === "original") d.journal_entries[0].tenant_id = "otro-tenant";
    const lector = lectorReversoGo1(d);
    const i = await ingresoDelPeriodo(lector.client, RANGOS_REVERSO_GO1.octubre,
      { mayor: controlReversoGo1(d, RANGOS_REVERSO_GO1.octubre) });
    expect(i.diferenciaUsd).toBeNull();
    expect(i.controlI2.verificacion).toBe("requiere_revision");
    expect(JSON.stringify(i)).not.toContain("otro-tenant");
  });
  it("resuelve cuentas pertinentes y su padre aunque estén después de la primera página del plan", async () => {
    const d = datosReversoGo1();
    d.accounts[1].parent_id = "padre-remoto";
    d.accounts.unshift(...Array.from({ length: 1001 }, (_, n) => ({ id: `irrelevante-${n}`, tenant_id: "tenant-go1",
      code: `9.${n}`, type: "G", parent_id: null })));
    d.accounts.push({ id: "padre-remoto", tenant_id: "tenant-go1", code: "4", type: "I", parent_id: null });
    const lector = lectorReversoGo1(d, { limiteServidor: 1 });
    const i = await ingresoDelPeriodo(lector.client, RANGOS_REVERSO_GO1.septiembre,
      { mayor: controlReversoGo1(d, RANGOS_REVERSO_GO1.septiembre) });
    expect(i.diferenciaUsd).toBe(0);
    expect(i.controlI2.verificacion).toBe("completa");
    expect(lector.consultas.some(q => q.tabla === "accounts" && q.filtros.some(f => f[1] === "id" && (f[2] as string[]).includes("padre-remoto")))).toBe(true);
    expect(lector.consultas.filter(q => q.tabla === "accounts").every(q => q.filtros.some(f => f[1] === "id"))).toBe(true);
  });
  it("sin opts.mayor, una subcuenta nominal omitida del plan no transforma neto0 en USD/Cuadra", async () => {
    const d = datosReversoGo1({ currency: "VES", base: 3650, fxRate: 36.5 });
    const raiz = "a-raiz-ventas-go1";
    const hoja = "zz-hoja-ventas-go1";
    d.accounts[1].id = hoja;
    d.accounts[1].code = "4.5.zz";
    d.accounts[1].parent_id = raiz;
    for (const l of d.journal_lines) if (l.account_id === "ingreso-go1") l.account_id = hoja;
    d.accounts.push({ id: raiz, tenant_id: "tenant-go1", code: "4.5", type: "I", parent_id: null },
      ...Array.from({ length: 1001 }, (_, n) => ({ id: `relleno-${n}`, tenant_id: "tenant-go1",
        code: `4.5.${String(n).padStart(4, "0")}`, type: "I", parent_id: raiz })));
    // Dos conjuntos sintéticos declarados: el catálogo anterior es completo
    // SIN hoja; las lecturas posteriores por identidad sí pueden verla.
    const anterior = lectorReversoGo1({ ...d, accounts: d.accounts.filter(c => c.id !== hoja) });
    const posterior = lectorReversoGo1(d);
    const observado = observarTransporteDePlan((tabla, pasos) =>
      tabla === "accounts" && !pasos.some(p => p.metodo === "in" && p.args[0] === "id")
        ? { client: anterior.client, conjunto: "catalogo-anterior" }
        : { client: posterior.client, conjunto: "contexto-posterior" });
    const lector = { client: observado.client, consultas: posterior.consultas };
    const planAcotado = await listAccounts(lector.client);
    expect(planAcotado).toHaveLength(1000);
    expect(planAcotado.some(c => c.id === raiz)).toBe(true);
    expect(planAcotado.some(c => c.id === hoja)).toBe(false);
    const i = await ingresoDelPeriodo(lector.client, RANGOS_REVERSO_GO1.combinado);
    // El catálogo anterior agotado no contiene la hoja; el contexto porIDs
    // posterior sí la transporta. Se conserva el saldo real de ese catálogo.
    expect(i.mayor).toMatchObject({ ventas: 0, ventasConMovimiento: false });
    expect(i.enOtraMoneda).toBe(1);
    expect(i.controlI2).toMatchObject({ unidadMayor: "nominal_mixto", verificacion: "requiere_revision", hayActividad: true });
    expect(i.controlI2.incidencias).toContainEqual({ codigo: "mayor_inconsistente", cantidad: 1 });
    expect(i.diferenciaUsd).toBeNull();
    expect(describirIngreso(i).estado).toBe("no_comparable");
    expect(lector.consultas.some(q => q.tabla === "accounts" && q.filtros.some(f => f[0] === "in" && f[1] === "id" && (f[2] as string[]).includes(hoja)))).toBe(true);
    expect(lector.consultas.some(q => q.tabla === "accounts" && q.filtros.some(f => f[0] === "in" && f[1] === "id" && (f[2] as string[]).includes(raiz)))).toBe(true);
    const catalogoLeido = observado.transportes.filter(t => t.conjunto === "catalogo-anterior"
      && t.pasos.some(p => p.metodo === "range"));
    expect(catalogoLeido.flatMap(t => t.filas)).toHaveLength(d.accounts.length - 1);
    expect(catalogoLeido.at(-1)?.filas).toEqual([]);
    expect(catalogoLeido.flatMap(t => t.filas).some(c => c.id === raiz)).toBe(true);
    expect(catalogoLeido.flatMap(t => t.filas).some(c => c.id === hoja)).toBe(false);
    expect(catalogoLeido.every(t => t.pasos.some(p => p.metodo === "order" && p.args[0] === "id"))).toBe(true);
    expect(catalogoLeido.every(t => t.pasos.some(p => p.metodo === "select"
      && String(p.args[0]).includes("is_postable")))).toBe(true);
    const cuentasPosteriores = observado.transportes.filter(t => t.tabla === "accounts"
      && t.conjunto === "contexto-posterior").flatMap(t => t.filas);
    expect(observado.transportes.filter(t => t.tabla === "accounts" && t.conjunto === "contexto-posterior")
      .every(t => t.pasos.some(p => p.metodo === "in" && p.args[0] === "id")
        && t.pasos.some(p => p.metodo === "order" && p.args[0] === "id")
        && t.pasos.some(p => p.metodo === "range"))).toBe(true);
    expect(cuentasPosteriores).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: hoja, tenant_id: "tenant-go1", code: "4.5.zz", parent_id: raiz }),
      expect.objectContaining({ id: raiz, tenant_id: "tenant-go1", code: "4.5" }),
    ]));
    expect(catalogoLeido.flatMap(t => t.filas).every(c => c.tenant_id === "tenant-go1")).toBe(true);
    const lineasTransportadas = observado.transportes.filter(t => t.tabla === "journal_lines").flatMap(t => t.filas);
    expect(lineasTransportadas).toEqual(expect.arrayContaining(d.journal_lines));
    expect(lineasTransportadas.some(l => l.account_id === hoja && Number(l.debit) > 0)).toBe(true);
    expect(lineasTransportadas.some(l => l.account_id === hoja && Number(l.credit) > 0)).toBe(true);
    expect(observado.transportes.filter(t => t.tabla === "journal_entries").flatMap(t => t.filas))
      .toEqual(expect.arrayContaining(d.journal_entries.map(a => expect.objectContaining({
        id: a.id, tenant_id: "tenant-go1", invoice_id: "invoice-go1", status: "asentado", deleted_at: null,
      }))));
  });
  it.each([
    { moneda: "USD", base: 100, tasa: null, unidad: "usd", estado: "requiere_revision" },
    { moneda: "VES", base: 3650, tasa: 36.5, unidad: "nominal_mixto", estado: "no_comparable" },
  ])("ventasnull y flagtrue con movimiento raw $moneda conservan revisión, sin inventar ausencia de4.5", async ({ moneda, base, tasa, unidad, estado }) => {
    const d = datosReversoGo1({ currency: moneda, base, fxRate: tasa });
    const lector = lectorReversoGo1(d);
    const mayor = { ventas: null, ventasConMovimiento: true, ingresos: 0, facturasConAsiento: new Set(["invoice-go1"]) };
    const i = await ingresoDelPeriodo(lector.client, RANGOS_REVERSO_GO1.combinado, { mayor });
    expect(i.mayor).toMatchObject({ ventas: null, ventasConMovimiento: true });
    expect(i).toMatchObject({ ajusteAnulacionesUsd: null, baseComparacionUsd: null, diferenciaUsd: null });
    expect(i.controlI2).toMatchObject({ verificacion: "requiere_revision", unidadMayor: unidad, hayActividad: true });
    expect(i.controlI2.incidencias).toContainEqual({ codigo: "mayor_inconsistente", cantidad: 1 });
    expect(describirIngreso(i).estado).toBe(estado);
    expect(describirIngreso(i).estado).not.toBe("sin_cuenta");
  });
  it("las líneas por ID también deben alcanzar una página vacía antes del tope", async () => {
    const d = datosReversoGo1();
    d.journal_lines.push(...Array.from({ length: 60 }, (_, n) => ({ ...d.journal_lines[0], id: `extra-${n}` })));
    const lector = lectorReversoGo1(d, { limiteServidor: 1 });
    await expect(ingresoDelPeriodo(lector.client, RANGOS_REVERSO_GO1.octubre,
      { mayor: controlReversoGo1(d, RANGOS_REVERSO_GO1.octubre) })).rejects.toThrow(/líneas de los extremos.*tope/);
  });
});

describe("cuadreDelLibro · gastos diarios", () => {
  const codigoGasto = (n: number) => `EXP-2025-${String(n).padStart(4, "0")}`;

  function gasto(n: number, extras: Fila = {}): Fila {
    return {
      id: `g-${n}`, tenant_id: "t", expense_code: codigoGasto(n),
      occurred_at: "2025-04-01T04:00:00.000Z", currency: "USD", amount: "12.50", scope: "shipment",
      deleted_at: null, updated_at: "2025-04-01T05:00:00Z",
      account_id: "g1", amount_usd: 12.5, method: "cash",
      note: "NOTA-PRIVADA-CENTINELA", user_id: "USUARIO-CENTINELA",
      ...extras,
    };
  }

  const leer = (client: ReturnType<typeof dobleListados>["client"]) =>
    cuadreDelLibro(client, { accounts: [], saldos: {}, hoy: "2025-04-01" });

  const asiento = (n: number, status = "asentado", extra: Fila = {}) => entrada(
    `a-${n}`, "2025-04-02", status, { source: "expense", expense_id: `g-${n}`,
      updated_at: "2025-04-02T05:00:00Z", ...extra },
  );
  const debe = (n: number, importe = 12.5, id = `d-${n}`) => linea(id, `a-${n}`, "g1", importe, 0);
  const haber = (n: number, importe = 12.5, id = `h-${n}`) => linea(id, `a-${n}`, "banco", 0, importe);

  // El doble general pagina la raíz. Este adaptador modela el FK embebido
  // de la relectura, incluyendo los filtros del hijo en cada página.
  function dobleGastos(
    tablas: Record<string, Fila[]>,
    opciones: Parameters<typeof dobleListados>[1] = {},
    antesDeLineas?: () => void,
    fallaAlRevalidar = false,
  ) {
    const { client, filtros } = dobleListados(tablas, opciones);
    let leyoLineas = false;
    const adaptado = {
      from(tabla: string) {
        if (tabla === "journal_lines" && !leyoLineas) {
          leyoLineas = true;
          antesDeLineas?.();
        }
        if (tabla !== "expenses") return client.from(tabla);
        return {
          select(columnas: string) {
            const prefijo = "journal_entries!journal_entries_expense_id_fkey(";
            if (!columnas.includes(prefijo)) return client.from(tabla).select(columnas);
            const [raiz, relacion] = columnas.split(", " + prefijo);
            const campos = relacion.slice(0, -1).split(", ");
            const consulta = client.from(tabla).select(raiz);
            const { eq, is, range } = consulta as unknown as {
              eq: (columna: string, valor: unknown) => unknown;
              is: (columna: string, valor: null) => unknown;
              range: (desde: number, hasta: number) => Promise<{ data: Fila[]; error: null }>;
            };
            const filtrosHijo: [string, unknown][] = [];
            function filtrar(columna: string, valor: unknown, aplicarRaiz: () => unknown) {
              if (!columna.startsWith("journal_entries.")) return aplicarRaiz();
              filtrosHijo.push([columna.slice("journal_entries.".length), valor]);
              return consulta;
            }
            return Object.assign(consulta, {
              eq: (columna: string, valor: unknown) => filtrar(columna, valor, () => eq(columna, valor)),
              is: (columna: string, valor: null) => filtrar(columna, valor, () => is(columna, valor)),
              async range(desde: number, hasta: number) {
                if (fallaAlRevalidar) return { data: null, error: { message: "FALLO-RELECTURA-SINTETICO" } };
                const respuesta = await range(desde, hasta);
                return { ...respuesta, data: respuesta.data.map((gasto) => ({ ...gasto,
                  journal_entries: (tablas.journal_entries ?? [])
                    .filter((a) => a.expense_id === gasto.id && filtrosHijo.every(([campo, valor]) => a[campo] === valor))
                    .map((a) => Object.fromEntries(campos.map((campo) => [campo, a[campo]]))),
                })) };
              },
            });
          },
        };
      },
    };
    return { client: adaptado as unknown as typeof client, filtros };
  }

  it("comparte hallazgos y fechas del historial con el CSV, sin afectar el subdiario", async () => {
    const gastos = [
      gasto(1), // sano
      gasto(2, { occurred_at: "2025-04-01T03:59:59.999Z", currency: "CNY", amount: "90.00", scope: "external" }),
      gasto(3), // asiento anulado
      gasto(4, { deleted_at: "2025-04-01T15:00:00Z" }),
      gasto(5, { deleted_at: "2025-04-01T15:00:00Z", scope: "container" }), // conserva asiento vivo
      gasto(6, { tenant_id: "otro-tenant" }),
      gasto(7), // vínculo de otro tenant
      gasto(8), // asiento borrado
      gasto(9, { scope: "container" }), // borrador
      gasto(10), // origen distinto
    ];
    const journal_entries = [
      asiento(1), asiento(3, "anulado"), asiento(5), asiento(7, "asentado", { tenant_id: "otro-tenant" }),
      asiento(8, "asentado", { deleted_at: "2025-04-02T12:00:00Z" }),
      asiento(9, "borrador"), asiento(10, "asentado", { source: "manual" }),
    ];
    // La RLS entrega documentos del tenant de la sesión. Un vínculo cruzado que
    // aparezca en el transporte no acredita el asiento para un gasto visible.
    const visibles = gastos.filter((g) => g.tenant_id === "t");
    const { client, filtros } = dobleGastos({
      expenses: visibles, journal_entries, accounts: PLAN, journal_lines: [debe(1), haber(1), debe(7), haber(7)],
    }, { serverCap: 1, proyectar: true });
    const { documentos, subdiario } = await leer(client);
    const base = await leer(dobleListados({}).client);

    expect(subdiario).toEqual(base.subdiario);
    expect(documentos.conteo.gasto).toEqual({
      revisados: 9, vivos: 7, anulados: 2, sinAsiento: 6, sinMonto: 0, anuladosConAsiento: 1,
    });
    expect(documentos.sinAsiento.map((h) => h.codigo).sort()).toEqual(
      [2, 3, 7, 8, 9, 10].map(codigoGasto).sort(),
    );
    expect(documentos.sinAsiento[0]).toMatchObject({
      codigo: codigoGasto(2), fecha: "2025-03-31", moneda: "CNY", monto: 90,
      motivo: "sin_asiento", enlace: "/studio/gastos?q=EXP-2025-0002&month=2025-03&scope=external",
    });
    expect(documentos.sinAsiento.find((h) => h.codigo === codigoGasto(3))).toMatchObject({
      fecha: "2025-04-01", motivo: "asiento_anulado",
      enlace: "/studio/gastos?q=EXP-2025-0003&month=2025-04&scope=shipment",
    });
    expect(documentos.sinAsiento.find((h) => h.codigo === codigoGasto(9))).toMatchObject({
      enlace: "/studio/gastos?q=EXP-2025-0009&month=2025-04&scope=container",
    });
    expect(documentos.anuladosConAsiento).toEqual([
      expect.objectContaining({
        codigo: codigoGasto(5), motivo: "anulado_con_asiento_vivo",
        enlace: "/studio/gastos?q=EXP-2025-0005&month=2025-04&scope=container",
      }),
    ]);
    const csv = sinAsientoCsv(documentos)?.content ?? "";
    for (const hallazgo of [...documentos.sinAsiento, ...documentos.anuladosConAsiento]) {
      expect(csv).toContain(`Gasto,${hallazgo.codigo},${hallazgo.fecha},${hallazgo.moneda},`);
    }
    for (const valor of [codigoGasto(1), codigoGasto(4), codigoGasto(6),
      "NOTA-PRIVADA-CENTINELA", "USUARIO-CENTINELA", "otro-tenant"]) {
      expect(csv).not.toContain(valor);
      expect(JSON.stringify(documentos)).not.toContain(valor);
    }
    expect(filtros.filter((filtro) => filtro.table === "expenses" && filtro.col === "occurred_at")).toEqual([]);
    const lotes = filtros.filter((filtro) => filtro.table === "journal_lines" && filtro.op === "in");
    expect(lotes.length).toBeGreaterThan(0);
    for (const lote of lotes) expect(lote.val).toEqual(["a-1"]);
  });

  it("distingue cabecera vacía, línea única y descuadre, sin verificar líneas de factura", async () => {
    const { client, filtros } = dobleGastos({
      expenses: [gasto(1), gasto(2), gasto(3), gasto(4)],
      journal_entries: [asiento(1), asiento(2), asiento(3), asiento(4), asiento(2, "anulado", { id: "anterior" }),
        deFactura("asiento-f1", "2025-04-02", "asentado", { invoice_id: "f1" })],
      invoices: [{ id: "f1", invoice_code: "F-1", status: "emitida", issued_at: "2025-04-02",
        currency: "USD", total_amount: 10, paid_amount: 0, deleted_at: null }],
      journal_lines: [debe(2), debe(3), haber(3, 12.49), { ...debe(4), debit: "12.50" }, haber(4)],
      accounts: PLAN,
    }, { serverCap: 1, proyectar: true });
    const { documentos } = await leer(client);

    expect(documentos.conteo.factura).toMatchObject({ vivos: 1, sinAsiento: 0 });
    expect(documentos.sinAsiento.map(({ codigo, motivo }) => [codigo, motivo])).toEqual([
      [codigoGasto(1), "asiento_sin_lineas"],
      [codigoGasto(2), "asiento_una_linea"],
      [codigoGasto(3), "asiento_descuadrado"],
    ]);
    expect(sinAsientoCsv(documentos)?.content).toContain("Gasto,EXP-2025-0003,2025-04-01,USD,12.5,Asiento descuadrado");
    const lotes = filtros.filter((f) => f.table === "journal_lines" && f.op === "in").map((f) => f.val);
    expect(lotes).toContainEqual(["a-1", "a-2", "a-3", "a-4"]);
    expect(JSON.stringify(lotes)).not.toContain("asiento-f1");
  });

  it.each([
    { caso: "monto en ambos lados", invalida: { debit: 13, credit: 0.5 } },
    { caso: "monto cero", invalida: { debit: 0, credit: 0 } },
    { caso: "monto negativo", invalida: { debit: 12.5, credit: -1 } },
    { caso: "importe ilegible", invalida: { debit: null } },
    { caso: "cuenta ausente", invalida: { account_id: "no-visible" } },
    { caso: "cuenta de otro tenant", invalida: { account_id: "ajena" } },
    { caso: "cuenta no postable", invalida: { account_id: "grupo" } },
  ])("no acredita un asiento que contiene $caso", async ({ invalida }) => {
    const { client } = dobleGastos({
      expenses: [gasto(1)],
      journal_entries: [asiento(1)],
      journal_lines: [{ ...debe(1), ...invalida }, haber(1)],
      accounts: [
        ...PLAN, { ...cuenta("ajena", "6.41", "G"), tenant_id: "otro-tenant" },
        { ...cuenta("grupo", "6.4", "G"), is_postable: false },
      ],
    }, { proyectar: true });
    expect((await leer(client)).documentos.sinAsiento).toEqual([
      expect.objectContaining({ codigo: codigoGasto(1), motivo: "asiento_lineas_invalidas" }),
    ]);
  });

  it.each([
    "anulación", "reposteo", "versión de cabecera", "vínculo distinto", "cabecera invisible",
    "cabecera de otro tenant", "cabecera de otro origen", "versión del gasto", "gasto editado",
    "gasto invisible", "cuenta del gasto", "importe USD del gasto", "método del gasto", "error de relectura",
  ])("con %s entre cabeceras y líneas, conserva el gasto con el mismo diagnóstico para tabla y CSV", async (cambio) => {
    const tablas = {
      expenses: [gasto(1), gasto(2)],
      journal_entries: [asiento(1), asiento(2)],
      journal_lines: [debe(1), haber(1), debe(2), haber(2)],
      accounts: PLAN,
    };
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const { client } = dobleGastos(tablas, { serverCap: 1, proyectar: true }, () => {
        const anterior = tablas.journal_entries[0];
        switch (cambio) {
          case "anulación":
            anterior.status = "anulado";
            break;
          case "reposteo":
            anterior.status = "anulado";
            tablas.journal_entries.push(asiento(1, "asentado", { id: "a-reposteado" }));
            break;
          case "versión de cabecera":
            anterior.updated_at = "2025-04-02T05:01:00Z";
            break;
          case "vínculo distinto":
            anterior.expense_id = "otro-gasto";
            break;
          case "cabecera invisible":
            tablas.journal_entries.shift();
            break;
          case "cabecera de otro tenant":
            anterior.tenant_id = "otro-tenant";
            break;
          case "cabecera de otro origen":
            anterior.source = "manual";
            break;
          case "versión del gasto":
            tablas.expenses[0].updated_at = "2025-04-01T05:01:00Z";
            break;
          case "gasto editado":
            tablas.expenses[0].occurred_at = "2025-04-01T03:59:59.999Z";
            break;
          case "gasto invisible":
            tablas.expenses.shift();
            break;
          case "cuenta del gasto":
            tablas.expenses[0].account_id = "otro-gasto-imputable";
            break;
          case "importe USD del gasto":
            tablas.expenses[0].amount_usd = 15;
            break;
          case "método del gasto":
            tablas.expenses[0].method = "transfer";
            break;
        }
      }, cambio === "error de relectura");
      const { documentos } = await leer(client);
      const codigos = cambio === "error de relectura" ? [codigoGasto(1), codigoGasto(2)] : [codigoGasto(1)];
      expect(documentos.sinAsiento.map(({ codigo, motivo }) => [codigo, motivo]))
        .toEqual(codigos.map((codigo) => [codigo, "lineas_sin_verificar"]));
      const csv = sinAsientoCsv(documentos)?.content ?? "";
      for (const codigo of codigos) {
        expect(csv).toContain(`Gasto,${codigo},2025-04-01,USD,12.5,Líneas del asiento sin verificar`);
      }
      if (codigos.length === 1) {
        expect(csv).not.toContain(codigoGasto(2));
        expect(documentos.sinAsiento[0].enlace).toBe("/studio/gastos?q=EXP-2025-0001&month=2025-04&scope=shipment");
        expect(aviso).toHaveBeenCalledWith(expect.stringContaining("cambió o dejó de ser verificable"), 1);
      } else {
        expect(aviso).toHaveBeenCalledWith(expect.stringContaining("una página completa"), "gastos y cabeceras");
      }
    } finally {
      aviso.mockRestore();
    }
  });

  it("un prefijo equilibrado con lectura truncada queda sin verificar en el CSV", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const { client } = dobleListados({
        expenses: [gasto(1)],
        journal_entries: [asiento(1)],
        journal_lines: Array.from({ length: 31 }, (_, i) => [
          debe(1, 1, `d-${i}`), haber(1, 1, `h-${i}`),
        ]).flat(),
        accounts: PLAN,
      }, { serverCap: 1, proyectar: true });
      const { documentos } = await leer(client);
      expect(documentos.sinAsiento[0]?.motivo).toBe("lineas_sin_verificar");
      expect(sinAsientoCsv(documentos)?.content).toContain("Líneas del asiento sin verificar");
      expect(aviso).toHaveBeenCalledWith(expect.stringContaining("tope de lectura"), "journal_lines");
    } finally {
      aviso.mockRestore();
    }
  });

  it("una página que repite una línea no acredita el asiento ni se presenta como vacía", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const { client } = dobleListados({
        expenses: [gasto(1)],
        journal_entries: [asiento(1)],
        journal_lines: [debe(1), debe(1), haber(1, 25)],
        accounts: PLAN,
      }, { serverCap: 1, proyectar: true });
      expect((await leer(client)).documentos.sinAsiento[0]?.motivo).toBe("lineas_sin_verificar");
      expect(aviso).toHaveBeenCalledWith(expect.stringContaining("una página completa"), "journal_lines");
    } finally {
      aviso.mockRestore();
    }
  });

  it("si queda una página pendiente, rechaza en vez de publicar el cruce parcial", async () => {
    const expenses = Array.from({ length: 61 }, (_, n) => gasto(n));
    const { client } = dobleListados({ expenses }, { serverCap: 1, proyectar: true });
    await expect(leer(client)).rejects.toThrow("Por contabilizar · gastos: la lectura supera el tope");
  });

  it("una fila proyectada incompleta no se confunde con un gasto en cero", async () => {
    const { client } = dobleListados({ expenses: [gasto(1, { amount: undefined })] }, { proyectar: true });
    await expect(leer(client)).rejects.toThrow("Por contabilizar · gastos: fila incompleta");
  });

  it("una fecha sin zona no se asigna a un mes según la configuración del servidor", async () => {
    const { client } = dobleListados({ expenses: [gasto(1, { occurred_at: "2025-04-01T03:59:59" })] },
      { proyectar: true });
    await expect(leer(client)).rejects.toThrow("Instante inválido: incluye hora y zona explícita.");
  });

  it.each([
    { scope: "external", occurred_at: "2025-04-01T03:59:59.999Z", month: "2025-03" },
    { scope: "shipment", occurred_at: "2025-04-01T04:00:00.000Z", month: "2025-04" },
  ])("el enlace de $scope abre el intervalo Caracas que contiene el gasto", async ({ scope, occurred_at, month }) => {
    const { client } = dobleListados({ expenses: [gasto(1, { scope, occurred_at })] }, { proyectar: true });
    const { documentos } = await leer(client);
    const hallazgo = documentos.sinAsiento[0];
    const params = new URL(hallazgo.enlace, "http://localhost").searchParams;
    expect(params.get("scope")).toBe(scope);
    expect(params.get("month")).toBe(month);
    expect(params.get("q")).toBe(codigoGasto(1));
    const { start, end } = caracasMonthBounds(params.get("month")!);
    expect(occurred_at >= start && occurred_at < end).toBe(true);
    expect(hallazgo).not.toHaveProperty("scope");
    expect(sinAsientoCsv(documentos)?.content).toMatch(
      /^Tipo,Documento,Fecha,Moneda,Monto,Motivo\r\nGasto,EXP-2025-0001,2025-0[34]-\d{2},USD,12\.5,Sin asiento$/,
    );
  });

  it.each([null, undefined, "otro"])("rechaza un scope no canónico: %j", async (scope) => {
    const { client } = dobleListados({ expenses: [gasto(1, { scope })] }, { proyectar: true });
    await expect(leer(client)).rejects.toThrow("Por contabilizar · gastos: fila incompleta");
  });
});

describe("T03 · lector completo y degradación de cabeceras", () => {
  const tablas = (): Record<string, Fila[]> => ({
    invoices: [{ id: "f3", invoice_code: "F-3", status: "anulada", issued_at: "2025-03-07",
      currency: "USD", total_amount: 200, paid_amount: 0, deleted_at: null }],
    journal_entries: [
      entrada("a-original", "2024-01-01", "asentado", { source: "invoice", invoice_id: "f3" }),
      entrada("z-reverso", "2026-10-21", "asentado", { source: "invoice_reversal", invoice_id: "f3", reverses_entry_id: "a-original" }),
    ],
    journal_lines: [],
  });
  const leer = (client: ReturnType<typeof dobleListados>["client"]) =>
    cuadreDelLibro(client, { accounts: PLAN as unknown as Account[], saldos: {}, hoy: "2025-03-18" });
  type RespuestaCruce = { data: unknown; error: { code: string; message: string } | null };
  type PaginaCruce = { columnas: string; desde: number; hasta: number; real: () => Promise<RespuestaCruce> };
  // Conserva el select, filtros, orden, proyección y range reales del doble.
  // Sólo intercepta la respuesta de transporte que éste no modela.
  function interceptar(client: ReturnType<typeof dobleListados>["client"], responder: (p: PaginaCruce) => Promise<RespuestaCruce>) {
    return {
      ...client,
      from(table: string) {
        const q = client.from(table) as unknown as { select: (cols?: string, opts?: unknown) => Record<string, unknown> };
        if (table !== "journal_entries") return q;
        return {
          ...q,
          select(cols?: string, opts?: unknown) {
            const cadena = q.select(cols, opts);
            const range = cadena.range as (desde: number, hasta: number) => Promise<RespuestaCruce>;
            cadena.range = (desde: number, hasta: number) => responder({ columnas: cols ?? "", desde, hasta,
              real: () => range(desde, hasta) });
            return cadena;
          },
        };
      },
    } as unknown as typeof client;
  }
  const faltaColumna = { data: null, error: { code: "42703", message: "column journal_entries.reverses_entry_id does not exist" } };

  it("lee ambos extremos separados por más de500 filas, fechas ajenas y páginas proyectadas sin exigir líneas", async () => {
    const datos = tablas();
    datos.journal_entries.push(...Array.from({ length: 510 }, (_, n) =>
      entrada(`m-${String(n).padStart(3, "0")}`, "2025-03-01", "asentado", { source: "receipt" })));
    const { client, filtros } = dobleListados(datos, { serverCap: 17, proyectar: true });
    const paginas: number[] = [];
    const c = await leer(interceptar(client, async p => { paginas.push(p.desde); return p.real(); }));
    expect(c.documentos.anuladosConAsiento).toEqual([]);
    expect(datos.journal_lines).toEqual([]);
    expect(paginas[0]).toBe(0);
    expect(paginas[paginas.length - 1]).toBe(512); // Página final vacía, después de los dos extremos.
    expect(filtros.filter(f => f.table === "journal_entries").some(f => f.col === "entry_date")).toBe(false);
  });

  it.each([
    { nombre: "borrado original", lado: 0, campo: "deleted_at" },
    { nombre: "borrado reverso", lado: 1, campo: "deleted_at" },
    { nombre: "tenant original", lado: 0, campo: "tenant_id" },
    { nombre: "tenant reverso", lado: 1, campo: "tenant_id" },
    { nombre: "backlink original", lado: 0, campo: "reverses_entry_id" },
    { nombre: "backlink reverso", lado: 1, campo: "reverses_entry_id" },
  ])("$nombre no proyectado conserva F-3, sin convertir ausencia en null", async ({ lado, campo }) => {
    const datos = tablas();
    delete datos.journal_entries[lado][campo];
    const { client } = dobleListados(datos, { serverCap: 1, proyectar: true });
    const c = await leer(client);
    expect(c.documentos.anuladosConAsiento.map(h => h.codigo)).toEqual(["F-3"]);
  });

  it.each(["tenant numérico", "identidades numéricas"])("%s no se acreditan mediante String(value)", async caso => {
    const datos = tablas();
    if (caso === "tenant numérico") for (const a of datos.journal_entries) a.tenant_id = 7;
    else {
      datos.journal_entries[0].id = 7;
      datos.journal_entries[1].reverses_entry_id = 7;
    }
    const { client } = dobleListados(datos, { serverCap: 1, proyectar: true });
    const c = await leer(client);
    expect(c.documentos.anuladosConAsiento.map(h => h.codigo)).toEqual(["F-3"]);
  });

  it.each(["42501", "57014"])("un error nativo %s que menciona la columna no autoriza fallback", async code => {
    const { client } = dobleListados(tablas(), { proyectar: true });
    const selecciones: string[] = [];
    const conError = interceptar(client, async p => {
      selecciones.push(p.columnas);
      return { data: null, error: { code, message: `fallo-${code}-reverses_entry_id` } };
    });
    await expect(leer(conError)).rejects.toThrow(`fallo-${code}-reverses_entry_id`);
    expect(selecciones).toHaveLength(1);
  });

  it.each([
    "column journal_entries.invoice_id does not exist",
    "column otro.reverses_entry_id does not exist",
    "column journal_entries.invoice_id does not exist (reverses_entry_id)",
  ])("42703 de otro identificador o mención incidental rechaza: %s", async message => {
    const { client } = dobleListados(tablas(), { proyectar: true });
    const selecciones: string[] = [];
    await expect(leer(interceptar(client, async p => {
      selecciones.push(p.columnas);
      return { data: null, error: { code: "42703", message } };
    }))).rejects.toThrow(message);
    expect(selecciones).toHaveLength(1);
  });

  it("un error después de una página válida conserva la causa y no entrega cruce parcial", async () => {
    const { client } = dobleListados(tablas(), { serverCap: 1, proyectar: true });
    await expect(leer(interceptar(client, async p => p.desde === 0 ? p.real()
      : { data: null, error: { code: "57014", message: "lectura-interrumpida" } }))).rejects.toThrow("lectura-interrumpida");
  });

  it.each([
    { nombre: "null", data: null },
    { nombre: "objeto", data: {} },
    { nombre: "fila null", data: [null] },
    { nombre: "fila array", data: [[]] },
    { nombre: "escalar", data: 0 },
  ])("una página ilegible $nombre no equivale a una página vacía válida", async ({ data }) => {
    const { client } = dobleListados(tablas(), { proyectar: true });
    await expect(leer(interceptar(client, async () => ({ data, error: null })))).rejects.toThrow(
      "Por contabilizar · asientos: respuesta de página ilegible.");
  });

  it("42703 exacto tardío reinicia desde cero sin mezclar páginas y mantiene el diagnóstico F-3", async () => {
    const { client } = dobleListados(tablas(), { serverCap: 1, proyectar: true });
    const paginas: { vinculo: boolean; desde: number }[] = [];
    const c = await leer(interceptar(client, async p => {
      const vinculo = p.columnas.includes("reverses_entry_id");
      paginas.push({ vinculo, desde: p.desde });
      return vinculo && p.desde === 1 ? faltaColumna : p.real();
    }));
    expect(paginas).toEqual([{ vinculo: true, desde: 0 }, { vinculo: true, desde: 1 },
      { vinculo: false, desde: 0 }, { vinculo: false, desde: 1 }, { vinculo: false, desde: 2 }]);
    expect(c.documentos.anuladosConAsiento.map(h => h.codigo)).toEqual(["F-3"]);
    expect(c.documentos.conteo.factura).toMatchObject({ revisados: 1, anuladosConAsiento: 1 });
  });

  it("el fallback no oculta un error de su lectura base", async () => {
    const { client } = dobleListados(tablas(), { proyectar: true });
    await expect(leer(interceptar(client, async p => p.columnas.includes("reverses_entry_id")
      ? faltaColumna : { data: null, error: { code: "42501", message: "base-sin-permiso" } }))).rejects.toThrow("base-sin-permiso");
  });

  it("el fallback tampoco acepta una página base ilegible", async () => {
    const { client } = dobleListados(tablas(), { proyectar: true });
    await expect(leer(interceptar(client, async p => p.columnas.includes("reverses_entry_id")
      ? faltaColumna : { data: null, error: null }))).rejects.toThrow("respuesta de página ilegible");
  });

  it.each([false, true])("un corte al tope de páginas rechaza también con degradación=%s", async degradar => {
    const datos = tablas();
    datos.journal_entries.push(...Array.from({ length: 59 }, (_, n) =>
      entrada(`m-${n}`, "2025-03-01", "asentado", { source: "receipt" })));
    const { client } = dobleListados(datos, { serverCap: 1, proyectar: true });
    await expect(leer(interceptar(client, async p => degradar && p.columnas.includes("reverses_entry_id")
      ? faltaColumna : p.real()))).rejects.toThrow(
      "Por contabilizar · asientos: la lectura supera el tope; el control no se puede calcular completo.");
  });
});

describe("T03 · enmienda de conservación del transporte ajeno", () => {
  it.each([
    { source: "receipt", tabla: "payment_receipts", tipo: "recibo" as const, fk: "receipt_id", codigo: "R-LEG",
      documento: { id: "doc-legado", receipt_code: "R-LEG", received_at: "2025-03-10", currency: "USD", amount: 100,
        journal_entry_id: "asiento-legado", invoice_id: null, identified_at: null, deleted_at: null } },
    { source: "supplier_bill", tabla: "supplier_bills", tipo: "cxp" as const, fk: "bill_id", codigo: "CXP-LEG",
      documento: { id: "doc-legado", bill_code: "CXP-LEG", issue_date: "2025-03-10", currency: "USD", total_amount: 100,
        paid_amount: 0, fx_rate: null, status: "pendiente", journal_entry_id: "asiento-legado", deleted_at: null } },
    { source: "supplier_payment", tabla: "supplier_payments", tipo: "pago_proveedor" as const, fk: "supplier_payment_id", codigo: "PP-LEG",
      documento: { id: "doc-legado", payment_code: "PP-LEG", paid_at: "2025-03-10", currency: "USD", amount: 100,
        journal_entry_id: "asiento-legado", deleted_at: null } },
  ])("$source conserva el hallazgo legado ante deleted_at numérico en la respuesta", async ({ source, tabla, tipo, fk, codigo, documento }) => {
    const { client, filtros } = dobleListados({
      [tabla]: [documento],
      journal_entries: [entrada("asiento-legado", "2025-03-10", "asentado", { source, [fk]: "doc-legado" })],
      journal_lines: [],
    }, { serverCap: 1, proyectar: true });
    const transportadas: Fila[] = [];
    const transporteInvalido = {
      ...client,
      from(table: string) {
        const q = client.from(table) as unknown as { select: (cols?: string, opts?: unknown) => Record<string, unknown> };
        if (table !== "journal_entries") return q;
        return {
          ...q,
          select(cols?: string, opts?: unknown) {
            const cadena = q.select(cols, opts);
            const range = cadena.range as (desde: number, hasta: number) => Promise<{ data: Fila[]; error: null }>;
            cadena.range = async (desde: number, hasta: number) => {
              const respuesta = await range(desde, hasta);
              // Primero operan filtros/proyección reales sobre metadata válida.
              // Sólo la respuesta observada por el mapper trae el dato inválido.
              return { ...respuesta, data: respuesta.data.map(a => {
                const invalida = { ...a, deleted_at: 7 };
                transportadas.push(invalida);
                return invalida;
              }) };
            };
            return cadena;
          },
        };
      },
    } as unknown as typeof client;
    const c = await cuadreDelLibro(transporteInvalido,
      { accounts: PLAN as unknown as Account[], saldos: {}, hoy: "2025-03-18" });
    expect(transportadas).toHaveLength(1);
    expect(transportadas[0]).toMatchObject({ id: "asiento-legado", source, status: "asentado", deleted_at: 7 });
    expect(filtros).toContainEqual({ table: "journal_entries", op: "is", col: "deleted_at", val: null });
    expect(c.documentos.sinAsiento.map(h => [h.tipo, h.codigo, h.motivo])).toEqual([[tipo, codigo, "sin_asiento"]]);
    expect(c.documentos.conteo[tipo]).toMatchObject({ revisados: 1, vivos: 1, sinAsiento: 1, anuladosConAsiento: 0 });
  });
});


/** Observa transporte crudo; el cliente elegido ejecuta filtros/proyección/ranges reales. */
type PasoDePlan = { metodo: string; args: unknown[] };
type RespuestaDePlan = { data: Fila[] | null; error: unknown };
type ClienteDePlan = ReturnType<typeof dobleListados>["client"];
type CadenaDePlan = PromiseLike<RespuestaDePlan> & {
  select(columnas: string): CadenaDePlan;
  eq(col: string, valor: unknown): CadenaDePlan;
  is(col: string, valor: unknown): CadenaDePlan;
  in(col: string, valores: readonly unknown[]): CadenaDePlan;
  gte(col: string, valor: unknown): CadenaDePlan;
  lte(col: string, valor: unknown): CadenaDePlan;
  order(col: string, opciones?: { ascending?: boolean }): CadenaDePlan;
  limit(n: number): CadenaDePlan;
  range(desde: number, hasta: number): CadenaDePlan;
};
function observarTransporteDePlan(
  elegir: (tabla: string, pasos: readonly PasoDePlan[]) => { client: ClienteDePlan; conjunto: string },
) {
  const transportes: { tabla: string; conjunto: string; pasos: PasoDePlan[]; filas: Fila[] }[] = [];
  function from(tabla: string) {
    const pasos: PasoDePlan[] = [];
    const registrar = (metodo: string, args: unknown[]): CadenaDePlan => { pasos.push({ metodo, args }); return chain; };
    async function responder(): Promise<RespuestaDePlan> {
      const origen = elegir(tabla, pasos);
      type Consulta = Record<string, (...args: unknown[]) => unknown> & PromiseLike<RespuestaDePlan>;
      let consulta = origen.client.from(tabla) as unknown as Consulta;
      for (const paso of pasos) consulta = consulta[paso.metodo](...paso.args) as Consulta;
      const respuesta = await consulta;
      transportes.push({ tabla, conjunto: origen.conjunto,
        pasos: pasos.map(p => ({ metodo: p.metodo, args: [...p.args] })),
        filas: Array.isArray(respuesta.data) ? respuesta.data.map(f => ({ ...f })) : [] });
      return respuesta;
    }
    const chain: CadenaDePlan = {
      select(columnas: string) { return registrar("select", [columnas]); },
      eq(col: string, valor: unknown) { return registrar("eq", [col, valor]); },
      is(col: string, valor: unknown) { return registrar("is", [col, valor]); },
      in(col: string, valores: readonly unknown[]) { return registrar("in", [col, valores]); },
      gte(col: string, valor: unknown) { return registrar("gte", [col, valor]); },
      lte(col: string, valor: unknown) { return registrar("lte", [col, valor]); },
      order(col: string, opciones?: { ascending?: boolean }) { return registrar("order", [col, opciones]); },
      limit(n: number) { return registrar("limit", [n]); },
      range(desde: number, hasta: number) { return registrar("range", [desde, hasta]); },
      then<TResult1 = RespuestaDePlan, TResult2 = never>(
        fulfilled?: ((value: RespuestaDePlan) => TResult1 | PromiseLike<TResult1>) | null,
        rejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
      ) {
        return Promise.resolve().then(responder).then(fulfilled, rejected);
      },
    };
    return chain;
  }
  return { client: { from } as unknown as ClienteDePlan, transportes };
}

describe("T03 · plan completo compartido, sin cambiar el default legacy", () => {
  function datosDeBalance(): Record<string, Fila[]> {
    return {
      accounts: [cuenta("banco", "1.1.1", "A"), cuenta("ventas", "4.5", "I")],
      journal_entries: [entrada("entry-plan", "2025-03-05")],
      journal_lines: [linea("plan-d", "entry-plan", "banco", 100, 0), linea("plan-h", "entry-plan", "ventas", 0, 100)],
    };
  }
  function clienteDePagina(
    pagina: (desde: number, hasta: number) => Promise<{ data: unknown; error: unknown }>,
  ): ClienteDePlan {
    const chain = {
      select() { return chain; },
      order() { return chain; },
      range: pagina,
    };
    return { from: () => chain } as unknown as ClienteDePlan;
  }

  it("catálogo cap1 conserva columnas y orden natural, y consume la página vacía", async () => {
    const real = dobleListados({ accounts: [...PLAN].reverse() }, { serverCap: 1, proyectar: true });
    const lector = observarTransporteDePlan(() => ({ client: real.client, conjunto: "único" }));
    const accounts = await listAccountsComplete(lector.client);
    expect(accounts.map(a => a.code)).toEqual(["1", "1.1", "1.1.1", "1.1.2", "2", "2.1", "2.1.1", "4", "4.5", "4.6", "6", "6.1"]);
    expect(accounts.find(a => a.id === "ventas")).toMatchObject({
      tenant_id: "t", name: "Otros ingresos por servicios", type: "I", parent_id: null,
      qbo_type: null, subtype: null, is_postable: true, notes: null, created_at: "", updated_at: "",
    });
    expect(lector.transportes).toHaveLength(PLAN.length + 1);
    expect(lector.transportes.at(-1)?.filas).toEqual([]);
    expect(lector.transportes.every(t => t.pasos.some(p => p.metodo === "order" && p.args[0] === "id"
      && (p.args[1] as { ascending?: boolean })?.ascending === true))).toBe(true);
    expect(lector.transportes.map(t => t.pasos.find(p => p.metodo === "range")?.args[0]))
      .toEqual(Array.from({ length: PLAN.length + 1 }, (_, n) => n));
    expect(lector.transportes.every(t => !t.pasos.some(p => p.metodo === "limit"))).toBe(true);
  });

  it("default ingreso recupera 4.5 posterior a1000 y conserva el reverso de octubre", async () => {
    const datos = datosReversoGo1();
    datos.accounts[1].id = "zz-ventas";
    for (const l of datos.journal_lines) if (l.account_id === "ingreso-go1") l.account_id = "zz-ventas";
    datos.accounts.push(...Array.from({ length: 1001 }, (_, n) => ({
      id: "relleno-" + String(n).padStart(4, "0"), tenant_id: "tenant-go1",
      code: "9." + n, type: "G", parent_id: null,
    })));
    const real = lectorReversoGo1(datos, { limiteServidor: 100 });
    const lector = observarTransporteDePlan(() => ({ client: real.client, conjunto: "único" }));
    const i = await ingresoDelPeriodo(lector.client, RANGOS_REVERSO_GO1.octubre);
    expect(i.mayor).toMatchObject({ ventas: -100, ventasConMovimiento: true });
    expect(i).toMatchObject({ ajusteAnulacionesUsd: -100, baseComparacionUsd: -100, diferenciaUsd: 0,
      controlI2: { verificacion: "completa", unidadMayor: "usd" } });
    const catalogo = lector.transportes.filter(t => t.tabla === "accounts"
      && !t.pasos.some(p => p.metodo === "in"));
    expect(catalogo.flatMap(t => t.filas)).toHaveLength(1003);
    expect(catalogo.flatMap(t => t.filas).findIndex(a => a.id === "zz-ventas")).toBeGreaterThanOrEqual(1000);
    expect(catalogo.at(-1)?.filas).toEqual([]);
    expect(catalogo.at(-1)?.pasos.find(p => p.metodo === "range")?.args[0]).toBe(1003);
    expect(catalogo.every(t => !t.pasos.some(p => p.metodo === "limit"))).toBe(true);
  });

  it.each(["ingreso", "reportes"] as const)("error nativo del catálogo detiene %s sin producir saldo0", async superficie => {
    const real = lectorReversoGo1(datosReversoGo1(), { errorTabla: "accounts", limiteServidor: 1 });
    const llamada = superficie === "ingreso"
      ? ingresoDelPeriodo(real.client, RANGOS_REVERSO_GO1.octubre)
      : reportesDelLibro(real.client, RANGOS_REVERSO_GO1.octubre);
    await expect(llamada).rejects.toThrow("Plan de cuentas completo: fallo-lectura-sintetico-go1");
    expect(real.consultas.some(q => q.tabla === "journal_entries" || q.tabla === "journal_lines")).toBe(false);
  });

  it.each([
    { tipo: "null", data: null },
    { tipo: "objeto", data: { id: "no-es-array" } },
    { tipo: "fila-null", data: [null] },
    { tipo: "fila-array", data: [[]] },
    { tipo: "texto", data: "no-es-página" },
  ])("página $tipo inválida del catálogo rechaza con nombre, sin convertirla en vacía", async ({ data }) => {
    const client = clienteDePagina(async () => ({ data, error: null }));
    await expect(listAccountsComplete(client)).rejects.toThrow("Plan de cuentas completo: respuesta ilegible.");
  });

  it("sesenta páginas no vacías rechazan el corte sin elevar el tope", async () => {
    const desdeObservados: number[] = [];
    const client = clienteDePagina(async desde => {
      desdeObservados.push(desde);
      return { data: [cuenta("persistente", "4.5", "I")], error: null };
    });
    await expect(listAccountsComplete(client)).rejects.toThrow("Plan de cuentas completo: la lectura supera el tope de páginas.");
    expect(desdeObservados).toEqual(Array.from({ length: 60 }, (_, n) => n));
  });

  it("accountBalances con dos argumentos conserva la lectura legacy limitada y sus filtros", async () => {
    const real = dobleListados(datosDeBalance(), { serverCap: 1, proyectar: true });
    const lector = observarTransporteDePlan(() => ({ client: real.client, conjunto: "único" }));
    const balances = await accountBalances(lector.client, { fromDate: RANGO_MES.from, upToDate: RANGO_MES.to });
    expect(balances).toEqual({ banco: { debit: 100, credit: 0, balance: 100 } });
    const plan = lector.transportes.filter(t => t.tabla === "accounts");
    expect(plan).toHaveLength(1);
    expect(plan[0].pasos).toContainEqual({ metodo: "limit", args: [1000] });
    expect(plan[0].pasos.some(p => p.metodo === "range")).toBe(false);
    const entradas = lector.transportes.filter(t => t.tabla === "journal_entries");
    expect(entradas.every(t => t.pasos.some(p => p.metodo === "eq" && p.args[0] === "status" && p.args[1] === "asentado"))).toBe(true);
    expect(entradas.every(t => t.pasos.some(p => p.metodo === "is" && p.args[0] === "deleted_at" && p.args[1] === null))).toBe(true);
    expect(entradas.every(t => t.pasos.some(p => p.metodo === "gte" && p.args[0] === "entry_date" && p.args[1] === RANGO_MES.from))).toBe(true);
    expect(entradas.every(t => t.pasos.some(p => p.metodo === "lte" && p.args[0] === "entry_date" && p.args[1] === RANGO_MES.to))).toBe(true);
  });

  it("accountBalances usa el plan completo transportado sin volver a consultar accounts", async () => {
    const real = dobleListados(datosDeBalance(), { serverCap: 1, proyectar: true });
    const lector = observarTransporteDePlan(() => ({ client: real.client, conjunto: "único" }));
    const plan = await listAccountsComplete(lector.client);
    const marca = lector.transportes.length;
    const balances = await accountBalances(lector.client, { fromDate: RANGO_MES.from, upToDate: RANGO_MES.to }, plan);
    expect(balances).toEqual({
      banco: { debit: 100, credit: 0, balance: 100 },
      ventas: { debit: 0, credit: 100, balance: 100 },
    });
    expect(lector.transportes.slice(marca).some(t => t.tabla === "accounts")).toBe(false);
    expect(lector.transportes.slice(marca).some(t => t.tabla === "journal_lines" && t.filas.length > 0)).toBe(true);
  });

  it("accountBalances respeta el plan explícito vacío y no dispara fallback legacy", async () => {
    const real = lectorReversoGo1(datosReversoGo1(), { errorTabla: "accounts", limiteServidor: 1 });
    const balances = await accountBalances(real.client, {
      fromDate: RANGOS_REVERSO_GO1.septiembre.from, upToDate: RANGOS_REVERSO_GO1.septiembre.to,
    }, []);
    expect(balances).toEqual({});
    expect(real.consultas.some(q => q.tabla === "accounts")).toBe(false);
    expect(real.consultas.some(q => q.tabla === "journal_lines")).toBe(true);
  });

  it("Reportes cap1 comparte un catálogo y conserva período, corte y diferencia400", async () => {
    const emitida = (id: string, base: number) => ({ id, tenant_id: "t", status: "emitida", issued_at: "2025-03-05",
      currency: "USD", fx_rate: null, base_amount: base, fund_class: "local_revenue", deleted_at: null });
    const real = dobleListados({
      accounts: PLAN, invoices: [emitida("f600", 600), emitida("f400", 400)],
      journal_entries: [deFactura("e600", "2025-03-05", "asentado", { invoice_id: "f600", reverses_entry_id: null }),
        entrada("m200", "2025-03-07"), entrada("m300", "2025-03-09"), entrada("anterior", "2025-02-10")],
      journal_lines: [linea("l600-ar", "e600", "cxc", 600, 0), linea("l600-v", "e600", "ventas", 0, 600),
        linea("l200-b", "m200", "banco", 200, 0), linea("l200-fx", "m200", "forex", 0, 200),
        linea("l300-b", "m300", "banco", 300, 0), linea("l300-v", "m300", "ventas", 0, 300),
        linea("antes-g", "anterior", "g1", 300, 0), linea("antes-b", "anterior", "banco", 0, 300)],
    }, { serverCap: 1, proyectar: true });
    const lector = observarTransporteDePlan(() => ({ client: real.client, conjunto: "único" }));
    const r = await reportesDelLibro(lector.client, RANGO_MES);
    expect(r.pnl).toMatchObject({ income: 1100, expenses: 0, netIncome: 1100 });
    expect(r.balance.netIncome).toBe(800);
    expect(r.comprobacion).toMatchObject({ totalDebe: 1400, totalHaber: 1400, cuadra: true });
    expect(r.ingreso.facturado.total).toBe(1000);
    expect(r.ingreso.mayor).toEqual({ ventas: 600, ventasConMovimiento: true, ingresos: 1100, otrosIngresos: 500 });
    expect(r.ingreso).toMatchObject({ diferenciaUsd: 400, controlI2: { verificacion: "completa", incidencias: [] } });
    const catalogo = lector.transportes.filter(t => t.tabla === "accounts" && !t.pasos.some(p => p.metodo === "in"));
    expect(catalogo).toHaveLength(PLAN.length + 1);
    expect(catalogo.flatMap(t => t.filas)).toHaveLength(PLAN.length);
    expect(catalogo.at(-1)?.filas).toEqual([]);
    expect(catalogo.every(t => !t.pasos.some(p => p.metodo === "limit"))).toBe(true);
    const entradas = lector.transportes.filter(t => t.tabla === "journal_entries" && t.pasos.some(p => p.metodo === "select" && p.args[0] === "id"));
    expect(entradas.some(t => t.pasos.some(p => p.metodo === "gte" && p.args[1] === RANGO_MES.from))).toBe(true);
    expect(entradas.some(t => !t.pasos.some(p => p.metodo === "gte"))).toBe(true);
    expect(entradas.every(t => t.pasos.some(p => p.metodo === "lte" && p.args[1] === RANGO_MES.to))).toBe(true);
  });
});
