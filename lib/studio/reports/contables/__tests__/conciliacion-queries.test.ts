/**
 * SDD-0755 · Pruebas del lector server-only del reporte de conciliación
 * bancaria: lectura con cliente de sesión/RLS, paginación completa con tope,
 * degradación de ausencias conocidas del contrato y fallo cerrado ante errores
 * desconocidos. Fixtures sintéticos sin datos reales ni PII.
 */
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { consultarConciliacionBancaria } from "../queries-conciliacion";
import type { FiltrosConciliacion } from "../conciliacion";

type Row = Record<string, unknown>;

type ErrorStub = { code?: string | null; message: string };

type StubOptions = {
  failSelect?: (table: string, cols: string) => ErrorStub | null;
  onQuery?: (table: string, method: string, col: string, value: unknown) => void;
  serverCap?: number;
  /** Simula una tabla que nunca termina (supera el tope de páginas). */
  infiniteOn?: string;
};

function stub(tables: Record<string, Row[]>, options: StubOptions = {}): SupabaseClient {
  const accounts = new Map((tables.accounts ?? []).map((a) => [String(a.id), a]));
  const entries = new Map((tables.journal_entries ?? []).map((e) => [String(e.id), e]));
  const tableRows = (table: string): Row[] =>
    table === "bank_statements"
      ? tables.bank_statements ?? []
      : table === "bank_statement_lines"
        ? tables.bank_statement_lines ?? []
        : [];

  const project = (table: string, row: Row, cols: string): Row => {
    const out: Row = { ...row };
    if (table === "bank_statements" && cols.includes("accounts")) {
      const acct = accounts.get(String(row.account_id));
      out.accounts = acct ? { code: acct.code ?? null, name: acct.name ?? null } : null;
    }
    if (table === "bank_statement_lines" && cols.includes("journal_entries")) {
      const entry = row.matched_entry_id
        ? entries.get(String(row.matched_entry_id))
        : null;
      out.journal_entries = entry ? { entry_code: entry.entry_code ?? null } : null;
    }
    return out;
  };

  return {
    from(table: string) {
      let rows = [...tableRows(table)];
      let cols = "";
      const chain: Record<string, unknown> = {
        select(sel: string) {
          cols = sel;
          return chain;
        },
        in(col: string, vals: unknown[]) {
          options.onQuery?.(table, "in", col, vals);
          const set = new Set(vals.map(String));
          rows = rows.filter((r) => set.has(String(r[col])));
          return chain;
        },
        order() {
          return chain;
        },
        range(desde: number, hasta: number) {
          const error = options.failSelect?.(table, cols) ?? null;
          if (error) return Promise.resolve({ data: null, error });
          const pedidas = hasta - desde + 1;
          const size = Math.min(pedidas, options.serverCap ?? pedidas);
          if (options.infiniteOn === table) {
            const base = rows[0] ?? { id: `r-${desde}`, tenant_id: "t" };
            const page = Array.from({ length: size }, (_, i) =>
              project(table, { ...base, id: `${base.id}-${desde + i}` }, cols),
            );
            return Promise.resolve({ data: page, error: null });
          }
          const page = rows
            .slice(desde, desde + Math.max(0, size))
            .map((r) => project(table, r, cols));
          return Promise.resolve({ data: page, error: null });
        },
      };
      return chain;
    },
  } as unknown as SupabaseClient;
}

function statement(over: Row & { id: string; account_id: string; period_label: string }): Row {
  return {
    tenant_id: "t",
    period_start: null,
    period_end: null,
    bank_name: "Banco sintético",
    statement_ref: `EXT-${over.id}`,
    opening_balance: 0,
    closing_balance: 0,
    currency: "USD",
    status: "open",
    ...over,
  };
}

function line(over: Row & { id: string; statement_id: string }): Row {
  return {
    tenant_id: "t",
    line_date: "2026-03-05",
    description: `Movimiento ${over.id}`,
    reference: null,
    direction: "credit",
    amount: 100,
    status: "pending",
    matched_entry_id: null,
    match_confidence: null,
    note: null,
    reconciled_at: null,
    ...over,
  };
}

function baseTables(): Record<string, Row[]> {
  return {
    accounts: [
      { id: "a1", code: "1.1.1.1", name: "Banco Operativo USD" },
      { id: "a2", code: "1.1.1.2", name: "Banco Nómina USD" },
    ],
    journal_entries: [
      { id: "e1", entry_code: "A-2026-001" },
      { id: "e4", entry_code: "A-2026-004" },
    ],
    bank_statements: [
      statement({
        id: "s1",
        account_id: "a1",
        period_label: "2026-03",
        opening_balance: 1000,
        closing_balance: 1550,
      }),
      statement({
        id: "s2",
        account_id: "a1",
        period_label: "2026-02",
        opening_balance: 500,
        closing_balance: 600,
        status: "reconciled",
      }),
      statement({
        id: "s4",
        account_id: "a2",
        period_label: "2026-03",
        opening_balance: 0,
        closing_balance: 200,
      }),
      statement({
        id: "s-far",
        account_id: "a1",
        period_label: "2025-01",
        opening_balance: 0,
        closing_balance: 10,
      }),
      statement({
        id: "s-sin-periodo",
        account_id: "a1",
        period_label: "2026-13",
        opening_balance: 0,
        closing_balance: 0,
      }),
    ],
    bank_statement_lines: [
      line({
        id: "l1",
        statement_id: "s1",
        direction: "credit",
        amount: 500,
        status: "matched",
        matched_entry_id: "e1",
        line_date: "2026-03-02",
      }),
      line({
        id: "l2",
        statement_id: "s1",
        direction: "debit",
        amount: 200,
        status: "manual",
        line_date: "2026-03-05",
      }),
      line({
        id: "l3",
        statement_id: "s1",
        direction: "credit",
        amount: 300,
        status: "pending",
        line_date: "2026-03-10",
      }),
      line({
        id: "l4",
        statement_id: "s1",
        direction: "debit",
        amount: 50,
        status: "ignored",
        line_date: "2026-03-12",
      }),
      line({
        id: "l20",
        statement_id: "s2",
        direction: "credit",
        amount: 100,
        status: "matched",
        matched_entry_id: "e1",
        line_date: "2026-02-10",
      }),
      line({
        id: "l40",
        statement_id: "s4",
        direction: "credit",
        amount: 200,
        status: "matched",
        matched_entry_id: "e4",
        line_date: "2026-03-04",
      }),
      line({
        id: "l-far",
        statement_id: "s-far",
        direction: "credit",
        amount: 10,
        status: "pending",
        line_date: "2025-01-05",
      }),
    ],
  };
}

const FILTROS: FiltrosConciliacion = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  cuenta: null,
  moneda: "USD",
  tasa: null,
};

describe("SDD-0755 · lector de conciliación bancaria", () => {
  it("lee extractos y movimientos con sesión/RLS, resuelve cuenta y asiento, y pide solo los extractos relevantes", async () => {
    const consulted: { table: string; method: string; col: string; value: unknown }[] = [];
    const supabase = stub(baseTables(), {
      onQuery: (table, method, col, value) => consulted.push({ table, method, col, value }),
    });
    const { reporte, opciones } = await consultarConciliacionBancaria(supabase, FILTROS);

    expect(opciones.cuentas).toEqual([
      { value: "a1", label: "1.1.1.1 · Banco Operativo USD" },
      { value: "a2", label: "1.1.1.2 · Banco Nómina USD" },
    ]);
    expect(reporte.cuentaFiltradaNoEncontrada).toBe(false);
    expect(reporte.cuentas.map((c) => c.cuenta.code)).toEqual(["1.1.1.1", "1.1.1.2"]);
    const s1 = reporte.cuentas[0].extractos[0];
    expect(s1.id).toBe("s1");
    expect(s1.bankName).toBe("Banco sintético");
    expect(s1.resumen.conciliados).toBe(2);
    expect(s1.resumen.pendientes).toBe(1);
    expect(s1.resumen.ignorados).toBe(1);
    expect(s1.diferenciaContraExtractoUsd).toBe(250);
    expect(s1.movimientos.find((m) => m.id === "l1")?.matchedEntryCode).toBe("A-2026-001");
    expect(s1.movimientos.find((m) => m.id === "l1")?.hrefAsiento).toContain("/studio/reportes/asiento/e1?volver=");
    // Febrero (s2) alimenta el comparativo anterior, no el período actual.
    expect(reporte.cuentas[0].anterior.movimientos).toBe(1);
    expect(reporte.cuentas[0].actual.extractos).toBe(1);
    // El extracto sin período válido se entrega al motor para que lo cuente y avise.
    expect(reporte.extractosSinPeriodo).toBe(1);
    expect(reporte.advertencias.some((a) => /sin período válido/i.test(a))).toBe(true);

    const lineIn = consulted.filter((c) => c.table === "bank_statement_lines" && c.method === "in");
    expect(lineIn.length).toBeGreaterThan(0);
    expect(lineIn[0].value).toEqual(["s1", "s2", "s4"]);
    expect(lineIn[0].value).not.toContain("s-far");
    // La paginación reconstruye la consulta en cada página con el mismo lote.
    expect(
      lineIn.every((c) => JSON.stringify(c.value) === JSON.stringify(["s1", "s2", "s4"])),
    ).toBe(true);
  });

  it("filtra por cuenta (código) y solo lee los movimientos de esa cuenta", async () => {
    const consulted: { table: string; method: string; col: string; value: unknown }[] = [];
    const supabase = stub(baseTables(), {
      onQuery: (table, method, col, value) => consulted.push({ table, method, col, value }),
    });
    const { reporte } = await consultarConciliacionBancaria(supabase, {
      ...FILTROS,
      cuenta: "1.1.1.2",
    });
    expect(reporte.cuentaFiltro?.id).toBe("a2");
    expect(reporte.cuentas.map((c) => c.cuenta.id)).toEqual(["a2"]);
    expect(reporte.totales.movimientos).toBe(1);
    const lineIn = consulted.filter((c) => c.table === "bank_statement_lines" && c.method === "in");
    expect(lineIn[0].value).toEqual(["s4"]);
  });

  it("cuenta filtrada inexistente devuelve error de reporte sin leer movimientos", async () => {
    const consulted: { table: string; method: string; col: string; value: unknown }[] = [];
    const supabase = stub(baseTables(), {
      onQuery: (table, method, col, value) => consulted.push({ table, method, col, value }),
    });
    const { reporte } = await consultarConciliacionBancaria(supabase, {
      ...FILTROS,
      cuenta: "no-existe",
    });
    expect(reporte.cuentaFiltradaNoEncontrada).toBe(true);
    expect(reporte.sinExtractos).toBe(true);
    expect(consulted.filter((c) => c.table === "bank_statement_lines")).toEqual([]);
  });

  it("propaga errores desconocidos de extractos y movimientos", async () => {
    const errStatements = stub(baseTables(), {
      failSelect: (table) =>
        table === "bank_statements" ? { code: "42501", message: "permission denied" } : null,
    });
    await expect(consultarConciliacionBancaria(errStatements, FILTROS)).rejects.toThrow(
      "Conciliación bancaria · extractos: permission denied",
    );

    const errLines = stub(baseTables(), {
      failSelect: (table) =>
        table === "bank_statement_lines" ? { code: "PGRST000", message: "connection lost" } : null,
    });
    await expect(consultarConciliacionBancaria(errLines, FILTROS)).rejects.toThrow(
      "Conciliación bancaria · movimientos: connection lost",
    );
  });

  it("falla en voz alta si la lectura de extractos supera el tope", async () => {
    const supabase = stub(baseTables(), { infiniteOn: "bank_statements" });
    await expect(consultarConciliacionBancaria(supabase, FILTROS)).rejects.toThrow(
      /extractos: la lectura superó el tope/,
    );
  });

  it("falla en voz alta si la lectura de movimientos supera el tope", async () => {
    const supabase = stub(baseTables(), { infiniteOn: "bank_statement_lines" });
    await expect(consultarConciliacionBancaria(supabase, FILTROS)).rejects.toThrow(
      /movimientos del extracto: la lectura superó el tope/,
    );
  });

  it("tolera ausencia conocida de las tablas core y devuelve módulo no disponible con aviso", async () => {
    const supabase = stub(baseTables(), {
      failSelect: (table) =>
        table === "bank_statements" ? { code: "PGRST205", message: "table not found" } : null,
    });
    const { reporte, opciones } = await consultarConciliacionBancaria(supabase, FILTROS);
    expect(reporte.moduloNoDisponible).toBe(true);
    expect(reporte.sinExtractos).toBe(true);
    expect(reporte.cuentas).toEqual([]);
    expect(reporte.advertencias[0]).toContain("no está disponible");
    expect(opciones.cuentas).toEqual([]);
  });

  it("tolera ausencia conocida de la relación con cuentas y degrada sin ocultar los datos", async () => {
    const supabase = stub(baseTables(), {
      failSelect: (table, cols) =>
        table === "bank_statements" && cols.includes("accounts")
          ? { code: "PGRST200", message: "relationship not found" }
          : null,
    });
    const { reporte } = await consultarConciliacionBancaria(supabase, FILTROS);
    expect(reporte.moduloNoDisponible).toBe(false);
    expect(reporte.cuentas[0].cuenta).toEqual({
      id: "a1",
      code: "—",
      name: "Cuenta a1",
    });
    expect(reporte.totales.movimientos).toBeGreaterThan(0);
    expect(
      reporte.advertencias.some((a) => /código y nombre de las cuentas/i.test(a)),
    ).toBe(true);
  });

  it("tolera ausencia conocida de la relación con journal_entries y avisa que falta el código", async () => {
    const supabase = stub(baseTables(), {
      failSelect: (table, cols) =>
        table === "bank_statement_lines" && cols.includes("journal_entries")
          ? { code: "PGRST200", message: "relationship not found" }
          : null,
    });
    const { reporte } = await consultarConciliacionBancaria(supabase, FILTROS);
    const s1 = reporte.cuentas[0].extractos[0];
    const l1 = s1.movimientos.find((m) => m.id === "l1")!;
    expect(l1.matchedEntryCode).toBeNull();
    expect(l1.hrefAsiento).toContain("/studio/reportes/asiento/e1?volver=");
    expect(
      reporte.advertencias.some((a) => /código del asiento vinculado/i.test(a)),
    ).toBe(true);
  });

  it("tolera ausencia conocida de bank_statement_lines como módulo no disponible", async () => {
    const supabase = stub(baseTables(), {
      failSelect: (table) =>
        table === "bank_statement_lines" ? { code: "42P01", message: "undefined_table" } : null,
    });
    const { reporte } = await consultarConciliacionBancaria(supabase, FILTROS);
    expect(reporte.moduloNoDisponible).toBe(true);
    expect(reporte.advertencias[0]).toContain("no está disponible");
  });
});
