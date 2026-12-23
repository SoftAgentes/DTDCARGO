import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  consultarBalanceComprobacion,
  consultarBalanceGeneral,
  consultarCuentaReporte,
  consultarEstadoResultados,
} from "../queries";
import type {
  FiltrosBalance,
  FiltrosComprobacion,
  FiltrosCuenta,
  FiltrosPeriodo,
} from "../estados";

type Row = Record<string, unknown>;

type StubOptions = {
  failSelect?: (
    table: string,
    cols: string,
  ) => { code?: string | null; message: string } | null;
  onQuery?: (table: string, method: string, col: string, value: unknown) => void;
};

/**
 * Doble chainable y paginado de SupabaseClient. Proyecta las columnas pedidas
 * en `select` (como PostgREST) para que los controles de forma de fila del
 * contexto I2 vean solo los campos seleccionados, y aplica `is`, `eq`, `in`,
 * `gte`, `lte`, `not`.
 */
function stub(tables: Record<string, Row[]>, options: StubOptions = {}): SupabaseClient {
  return {
    from(table: string) {
      const original = tables[table] ?? [];
      let rows = [...original];
      let cols = "";
      const chain: Record<string, unknown> = {
        select(seleccion: string) {
          cols = seleccion;
          return chain;
        },
        is(col: string, val: unknown) {
          if (val === null) rows = rows.filter((r) => (r[col] ?? null) === null);
          else rows = rows.filter((r) => r[col] === val);
          return chain;
        },
        eq(col: string, val: unknown) {
          rows = rows.filter((r) => r[col] === val);
          return chain;
        },
        in(col: string, vals: unknown[]) {
          options.onQuery?.(table, "in", col, vals);
          const set = new Set(vals);
          rows = rows.filter((r) => set.has(r[col]));
          return chain;
        },
        gte(col: string, val: string) {
          rows = rows.filter((r) => String(r[col] ?? "") >= val);
          return chain;
        },
        lte(col: string, val: string) {
          rows = rows.filter((r) => String(r[col] ?? "") <= val);
          return chain;
        },
        not(col: string, op: string, val: unknown) {
          if (op === "is" && val === null) rows = rows.filter((r) => r[col] != null);
          return chain;
        },
        order() {
          return chain;
        },
        limit() {
          return chain;
        },
        range(desde: number, hasta: number) {
          const error = options.failSelect?.(table, cols) ?? null;
          if (error) return Promise.resolve({ data: null, error });
          const pedidas = cols
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean);
          const page = rows.slice(desde, hasta + 1).map((r) => {
            if (pedidas.length === 0) return { ...r };
            const out: Row = {};
            for (const c of pedidas) out[c] = r[c] ?? null;
            return out;
          });
          return Promise.resolve({ data: page, error: null });
        },
        maybeSingle() {
          const error = options.failSelect?.(table, cols) ?? null;
          if (error) return Promise.resolve({ data: null, error });
          return Promise.resolve({ data: rows[0] ?? null, error: null });
        },
      };
      return chain;
    },
  } as unknown as SupabaseClient;
}

type CuentaFixture = {
  id: string;
  code: string;
  name: string;
  type: string;
  parent_id: string | null;
};

const TS = "tenant-sintetico";

function cuenta(c: CuentaFixture, postable = true): Row {
  return {
    id: c.id,
    tenant_id: TS,
    code: c.code,
    name: c.name,
    type: c.type,
    parent_id: c.parent_id,
    qbo_type: null,
    subtype: null,
    is_postable: postable,
    notes: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

const CUENTAS_RAW: CuentaFixture[] = [
  { id: "a1", code: "1", name: "Activo", type: "A", parent_id: null },
  { id: "a11", code: "1.1", name: "Caja y bancos", type: "A", parent_id: "a1" },
  { id: "a111", code: "1.1.1", name: "Caja chica", type: "A", parent_id: "a11" },
  { id: "a12", code: "1.2", name: "Clientes", type: "A", parent_id: "a1" },
  { id: "p2", code: "2", name: "Pasivo", type: "P", parent_id: null },
  { id: "p21", code: "2.1", name: "Proveedores", type: "P", parent_id: "p2" },
  { id: "pt3", code: "3", name: "Patrimonio", type: "PT", parent_id: null },
  { id: "pt34", code: "3.4", name: "Resultados acumulados", type: "PT", parent_id: "pt3" },
  { id: "i4", code: "4", name: "Ingresos", type: "I", parent_id: null },
  { id: "i45", code: "4.5", name: "Ventas", type: "I", parent_id: "i4" },
  { id: "i451", code: "4.5.1", name: "Ventas locales", type: "I", parent_id: "i45" },
  { id: "c5", code: "5", name: "Costo de ventas", type: "CGS", parent_id: null },
  { id: "c51", code: "5.1", name: "Fletes", type: "CGS", parent_id: "c5" },
  { id: "g6", code: "6", name: "Gastos", type: "G", parent_id: null },
  { id: "g61", code: "6.1", name: "Sueldos", type: "G", parent_id: "g6" },
];

const CUENTAS = CUENTAS_RAW.map((c) =>
  cuenta(c, c.code.split(".").length > 1),
);

function asiento(
  id: string,
  fecha: string,
  lineas: [string, number, number][],
  over: Row = {},
): { entry: Row; lines: Row[] } {
  return {
    entry: {
      id,
      tenant_id: TS,
      entry_code: `AS-${id}`,
      entry_date: fecha,
      memo: `Asiento ${id}`,
      source: "manual",
      status: "asentado",
      deleted_at: null,
      invoice_id: null,
      receipt_id: null,
      bill_id: null,
      supplier_payment_id: null,
      expense_id: null,
      ...over,
    },
    lines: lineas.map(([account_id, debit, credit], i) => ({
      id: `${id}-l${i}`,
      tenant_id: TS,
      entry_id: id,
      account_id,
      debit,
      credit,
      line_memo: `Línea ${i}`,
    })),
  };
}

function baseTables(): Record<string, Row[]> {
  const e1 = asiento("e1", "2026-03-10", [
    ["i451", 0, 1000],
    ["a111", 1000, 0],
  ]);
  const e2 = asiento("e2", "2026-03-11", [
    ["c51", 300, 0],
    ["p21", 0, 300],
  ]);
  const e3 = asiento("e3", "2026-03-12", [
    ["g61", 200, 0],
    ["p21", 0, 200],
  ]);
  const e0 = asiento("e0", "2026-02-15", [
    ["i451", 0, 500],
    ["a111", 500, 0],
  ]);
  return {
    accounts: CUENTAS,
    journal_entries: [e1, e2, e3, e0].map((x) => x.entry),
    journal_lines: [e1, e2, e3, e0].flatMap((x) => x.lines),
    invoices: [],
    payment_receipts: [],
    supplier_bills: [],
    supplier_payments: [],
    expenses: [],
  };
}

const FILTROS_PERIODO: FiltrosPeriodo = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  moneda: "USD",
  tasa: null,
};

const FILTROS_BALANCE: FiltrosBalance = {
  corte: "2026-03-31",
  corteAnterior: "2026-02-28",
  moneda: "USD",
  tasa: null,
};

const FILTROS_COMPROBACION: FiltrosComprobacion = {
  corte: "2026-03-31",
  comparar: null,
  moneda: "USD",
  tasa: null,
};

describe("SDD-0748 · lectores de estados financieros (sesión/RLS)", () => {
  it("consultarEstadoResultados arma P&L, comparativo y control oficial del mayor", async () => {
    const supabase = stub(baseTables());
    const r = await consultarEstadoResultados(supabase, FILTROS_PERIODO);

    expect(r.totales).toEqual({
      ingresos: 1000,
      costoVentas: 300,
      utilidadBruta: 700,
      gastosOperativos: 200,
      utilidadNeta: 500,
    });
    expect(r.anterior).toEqual({
      ingresos: 500,
      costoVentas: 0,
      utilidadBruta: 500,
      gastosOperativos: 0,
      utilidadNeta: 500,
    });
    expect(r.variaciones.ingresos).toEqual({ delta: 500, pct: 100 });
    expect(r.variaciones.costoVentas).toEqual({ delta: 300, pct: null });
    expect(r.ingresos.map((f) => f.code)).toEqual(["4", "4.5", "4.5.1"]);
    expect(r.costoVentas.map((f) => f.code)).toEqual(["5", "5.1"]);
    expect(r.gastosOperativos.map((f) => f.code)).toEqual(["6", "6.1"]);

    // La cifra oficial se lee aparte (sin facturas del período: 0) y el
    // control contra 4.5 se conserva con su estado; no se sustituye por el mayor.
    expect(r.ingreso.facturado.total).toBe(0);
    expect(r.ingreso.mayor?.ventas).toBe(0);
    expect(r.controlIngreso.estado).toBe("sin_movimiento");
    expect(r.advertencias.some((a) => /Control del ingreso oficial/.test(a))).toBe(true);
  });

  it("consultarEstadoResultados falla cerrado si una lectura de asientos falla", async () => {
    const supabase = stub(baseTables(), {
      failSelect: (table, cols) =>
        table === "journal_lines" && cols.includes("debit")
          ? { code: "42501", message: "permission denied for table journal_lines" }
          : null,
    });
    await expect(consultarEstadoResultados(supabase, FILTROS_PERIODO)).rejects.toThrow(
      /permission denied for table journal_lines/,
    );
  });

  it("consultarBalanceGeneral verifica A = P + PT + R al corte y compara con el corte anterior", async () => {
    const supabase = stub(baseTables());
    const r = await consultarBalanceGeneral(supabase, FILTROS_BALANCE);
    expect(r.totales).toMatchObject({
      assets: 1500,
      liabilities: 500,
      equity: 0,
      netIncome: 1000,
      ok: true,
      difference: 0,
    });
    // Corte anterior: activo 500, pasivo 0, patrimonio 0, resultado 500.
    expect(r.anterior).toMatchObject({
      assets: 500,
      liabilities: 0,
      equity: 0,
      netIncome: 500,
      ok: true,
    });
    expect(r.ecuacion.cuadra).toBe(true);
    expect(r.comparativo.activos).toEqual({ delta: 1000, pct: 200 });
    expect(r.activos.map((f) => f.code)).toEqual(["1", "1.1", "1.1.1"]);
  });

  it("consultarBalanceComprobacion devuelve filas, totales y cuadre sin comparativo", async () => {
    const supabase = stub(baseTables());
    const r = await consultarBalanceComprobacion(supabase, FILTROS_COMPROBACION);
    expect(r.cuadra).toBe(true);
    expect(r.diferencia).toBe(0);
    expect(r.totalDebe).toBe(2000);
    expect(r.totalHaber).toBe(2000);
    expect(r.cantidadFilas).toBe(r.filas.length);
    expect(r.filas.map((f) => f.code)).toEqual([
      "1.1.1",
      "2.1",
      "4.5.1",
      "5.1",
      "6.1",
    ]);
    expect(r.anterior).toBeNull();
    expect(r.filas.find((f) => f.code === "4.5.1")).toMatchObject({
      debe: 0,
      haber: 1500,
      saldoAcreedor: 1500,
    });
  });

  it("consultarBalanceComprobacion falla si una lectura de cuentas no se puede completar", async () => {
    const supabase = stub(baseTables(), {
      failSelect: (table) =>
        table === "accounts"
          ? { code: "42P01", message: 'relation "public.accounts" does not exist' }
          : null,
    });
    await expect(consultarBalanceComprobacion(supabase, FILTROS_COMPROBACION)).rejects.toThrow(
      /plan de cuentas|accounts/i,
    );
  });
});

// ── Drill-down: mayor de la cuenta ─────────────────────────────

describe("SDD-0748 · lector del mayor de la cuenta (drill-down)", () => {
  const FILTROS_CUENTA: FiltrosCuenta = {
    cuentaId: "i45",
    desde: "2026-03-01",
    hasta: "2026-03-31",
    moneda: "USD",
    tasa: null,
  };

  function tablesConOrigenes(): Record<string, Row[]> {
    const base = baseTables();
    base.invoices = [
      {
        id: "inv-1",
        invoice_code: "NT-100",
        status: "emitida",
        issued_at: "2026-03-10",
        currency: "USD",
        fx_rate: null,
        base_amount: 1000,
        fund_class: "local_revenue",
        deleted_at: null,
      },
    ];
    const e1 = asiento(
      "e-fact",
      "2026-03-10",
      [
        ["i451", 0, 1000],
        ["a111", 1000, 0],
      ],
      { source: "invoice", invoice_id: "inv-1" },
    );
    base.journal_entries = [e1.entry, ...base.journal_entries.filter((e) => e.id === "e0")];
    base.journal_lines = [...e1.lines, ...base.journal_lines.filter((l) => l.entry_id === "e0")];
    return base;
  }

  it("lista movimientos de la cuenta y sus subcuentas con saldo corrido natural y enlaces de origen", async () => {
    const supabase = stub(tablesConOrigenes());
    const r = await consultarCuentaReporte(supabase, FILTROS_CUENTA);
    expect(r).not.toBeNull();
    expect(r!.cuenta).toMatchObject({ id: "i45", code: "4.5", name: "Ventas" });
    expect(r!.movimientos).toHaveLength(1);
    const m = r!.movimientos[0];
    expect(m).toMatchObject({
      entryId: "e-fact",
      entryCode: "AS-e-fact",
      debit: 0,
      credit: 1000,
      saldoCorrienteUsd: 1000,
    });
    expect(m.origenes).toEqual([
      {
        label: "Nota de entrega NT-100",
        href: "/studio/facturacion/NT-100",
      },
    ]);
    expect(r!.totalDebe).toBe(0);
    expect(r!.totalHaber).toBe(1000);
    expect(r!.saldoNatural).toBe(1000);
    expect(r!.enlacesOrigenDisponibles).toBe(true);
  });

  it("degrada solo los enlaces si falta una tabla de origen conocida y no rompe los montos", async () => {
    const supabase = stub(tablesConOrigenes(), {
      failSelect: (table) =>
        table === "invoices"
          ? { code: "42P01", message: 'relation "public.invoices" does not exist' }
          : null,
    });
    const r = await consultarCuentaReporte(supabase, FILTROS_CUENTA);
    expect(r).not.toBeNull();
    expect(r!.enlacesOrigenDisponibles).toBe(false);
    expect(r!.movimientos).toHaveLength(1);
    expect(r!.totalHaber).toBe(1000);
    expect(r!.movimientos[0].origenes).toEqual([]);
  });

  it("propaga un error desconocido de una tabla de origen (no degrada en silencio)", async () => {
    const supabase = stub(tablesConOrigenes(), {
      failSelect: (table) =>
        table === "invoices"
          ? { code: "42501", message: "permission denied for table invoices" }
          : null,
    });
    await expect(consultarCuentaReporte(supabase, FILTROS_CUENTA)).rejects.toThrow(
      /facturas de origen \(invoices\) \[42501\]/,
    );
  });

  it("acota la lectura por account_id y luego pide solo los asientos de esas líneas", async () => {
    const tables = tablesConOrigenes();
    const ajeno = asiento("e-ajeno", "2026-03-15", [
      ["g61", 10, 0],
      ["p21", 0, 10],
    ]);
    tables.journal_entries.push(ajeno.entry);
    tables.journal_lines.push(...ajeno.lines);
    const lecturas: { table: string; col: string; vals: unknown[] }[] = [];
    const supabase = stub(tables, {
      onQuery: (table, method, col, value) => {
        if (method === "in" && (col === "account_id" || col === "id")) {
          lecturas.push({ table, col, vals: value as unknown[] });
        }
      },
    });

    const r = await consultarCuentaReporte(supabase, FILTROS_CUENTA);
    expect(r!.movimientos).toHaveLength(1);
    expect(r!.movimientos[0].entryId).toBe("e-fact");

    const lineasPorCuenta = lecturas.find(
      (l) => l.table === "journal_lines" && l.col === "account_id",
    );
    expect(lineasPorCuenta?.vals).toEqual(["i45", "i451"]);

    const asientosPorId = lecturas.filter(
      (l) => l.table === "journal_entries" && l.col === "id",
    );
    expect(asientosPorId.length).toBeGreaterThan(0);
    for (const lectura of asientosPorId) {
      expect(lectura.vals).not.toContain("e-ajeno");
      expect(lectura.vals).toContain("e-fact");
    }
  });

  it("propaga con contexto un error de lectura de las líneas del mayor", async () => {
    const supabase = stub(tablesConOrigenes(), {
      failSelect: (table) =>
        table === "journal_lines"
          ? { code: "42501", message: "permission denied for table journal_lines" }
          : null,
    });
    await expect(consultarCuentaReporte(supabase, FILTROS_CUENTA)).rejects.toThrow(
      /Mayor de la cuenta · líneas \(journal_lines\) \[42501\]/,
    );
  });

  it("devuelve null si la cuenta no existe en el plan", async () => {
    const supabase = stub(tablesConOrigenes());
    expect(
      await consultarCuentaReporte(supabase, { ...FILTROS_CUENTA, cuentaId: "no-existe" }),
    ).toBeNull();
  });
});
