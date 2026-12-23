import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  consultarLibroDiario,
  consultarLibroMayor,
} from "../queries";
import type { FiltrosDiario, FiltrosLibroMayor } from "../libros";

type Row = Record<string, unknown>;

type Consulta = { table: string; method: string; col: string; value: unknown };

type StubOptions = {
  failSelect?: (
    table: string,
    cols: string,
  ) => { code?: string | null; message: string } | null;
  onQuery?: (table: string, method: string, col: string, value: unknown) => void;
  /** Máximo de filas que devuelve el servidor por respuesta (simula db-max-rows). */
  serverCap?: number;
};

function parseSelect(sel: string): { top: string[]; embedded: string[] | null } {
  const m = sel.match(/journal_entries!inner\s*\(([^)]*)\)/);
  const embedded = m
    ? m[1].split(",").map((s) => s.trim()).filter(Boolean)
    : null;
  const top = sel
    .replace(/,\s*journal_entries!inner\s*\([^)]*\)/, "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return { top, embedded };
}

/**
 * Doble chainable y paginado de SupabaseClient para los lectores de libros:
 * proyecta columnas planas o el embed `journal_entries!inner(...)`, resuelve
 * filtros sobre columnas embebidas (`journal_entries.status`, etc.) y simula un
 * tope de filas por respuesta cuando se indica `serverCap`.
 */
function stub(tables: Record<string, Row[]>, options: StubOptions = {}): SupabaseClient {
  const entries = tables.journal_entries ?? [];
  const entryById = new Map(entries.map((e) => [String(e.id), e]));
  const valueOf = (table: string, row: Row, col: string): unknown => {
    if (col.startsWith("journal_entries.")) {
      const k = col.slice("journal_entries.".length);
      const entry = entryById.get(String(row.entry_id));
      return entry ? entry[k] : undefined;
    }
    return row[col];
  };
  const project = (table: string, row: Row, parsed: ReturnType<typeof parseSelect>): Row => {
    if (parsed.embedded && table === "journal_lines") {
      const out: Row = {};
      for (const c of parsed.top) out[c] = row[c] ?? null;
      const entry = entryById.get(String(row.entry_id));
      if (!entry) {
        out.journal_entries = null;
      } else {
        const emb: Row = {};
        for (const c of parsed.embedded) emb[c] = entry[c] ?? null;
        out.journal_entries = emb;
      }
      return out;
    }
    if (parsed.top.length === 0) return { ...row };
    const out: Row = {};
    for (const c of parsed.top) out[c] = row[c] ?? null;
    return out;
  };

  return {
    from(table: string) {
      const original = tables[table] ?? [];
      let rows = [...original];
      let parsed: ReturnType<typeof parseSelect> = { top: [], embedded: null };
      const chain: Record<string, unknown> = {
        select(sel: string) {
          parsed = parseSelect(sel);
          return chain;
        },
        is(col: string, val: unknown) {
          options.onQuery?.(table, "is", col, val);
          if (val === null) rows = rows.filter((r) => (valueOf(table, r, col) ?? null) === null);
          else rows = rows.filter((r) => valueOf(table, r, col) === val);
          return chain;
        },
        eq(col: string, val: unknown) {
          options.onQuery?.(table, "eq", col, val);
          rows = rows.filter((r) => valueOf(table, r, col) === val);
          return chain;
        },
        in(col: string, vals: unknown[]) {
          options.onQuery?.(table, "in", col, vals);
          const set = new Set(vals);
          rows = rows.filter((r) => set.has(valueOf(table, r, col)));
          return chain;
        },
        gte(col: string, val: string) {
          options.onQuery?.(table, "gte", col, val);
          rows = rows.filter((r) => String(valueOf(table, r, col) ?? "") >= val);
          return chain;
        },
        lte(col: string, val: string) {
          options.onQuery?.(table, "lte", col, val);
          rows = rows.filter((r) => String(valueOf(table, r, col) ?? "") <= val);
          return chain;
        },
        not(col: string, op: string, val: unknown) {
          options.onQuery?.(table, "not", col, val);
          if (op === "is" && val === null) rows = rows.filter((r) => valueOf(table, r, col) != null);
          return chain;
        },
        order() {
          return chain;
        },
        limit() {
          return chain;
        },
        range(desde: number, hasta: number) {
          const error = options.failSelect?.(table, parsed.top.join(",")) ?? null;
          if (error) return Promise.resolve({ data: null, error });
          const pedidas = hasta - desde + 1;
          const size = Math.min(pedidas, options.serverCap ?? pedidas);
          const page = rows
            .slice(desde, desde + Math.max(0, size))
            .map((r) => project(table, r, parsed));
          return Promise.resolve({ data: page, error: null });
        },
        maybeSingle() {
          const error = options.failSelect?.(table, parsed.top.join(",")) ?? null;
          if (error) return Promise.resolve({ data: null, error });
          const first = rows[0] ? project(table, rows[0], parsed) : null;
          return Promise.resolve({ data: first, error: null });
        },
      };
      return chain;
    },
  } as unknown as SupabaseClient;
}

const TS = "tenant-sintetico";

type CuentaFixture = { id: string; code: string; name: string; type: string; postable?: boolean };

const CUENTAS_FIXTURE: CuentaFixture[] = [
  { id: "a1", code: "1", name: "Activo", type: "A", postable: false },
  { id: "a111", code: "1.1.1", name: "Caja", type: "A" },
  { id: "a112", code: "1.1.2", name: "Clientes", type: "A" },
  { id: "p211", code: "2.1.1", name: "Proveedores", type: "P" },
  { id: "i45", code: "4.5", name: "Ventas", type: "I", postable: false },
  { id: "i451", code: "4.5.1", name: "Ventas locales", type: "I" },
  { id: "g61", code: "6.1", name: "Sueldos", type: "G" },
];

function cuentaRow(c: CuentaFixture): Row {
  return {
    id: c.id,
    tenant_id: TS,
    code: c.code,
    name: c.name,
    type: c.type,
    parent_id: null,
    qbo_type: null,
    subtype: null,
    is_postable: c.postable ?? true,
    notes: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

type Doc = { entry: Row; lines: Row[] };

function asiento(
  id: string,
  fecha: string,
  lineas: [string, number, number][],
  over: Row = {},
): Doc {
  return {
    entry: {
      id,
      tenant_id: TS,
      entry_code: `A-2026-${id}`,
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
      line_memo: `Línea ${i} de ${id}`,
    })),
  };
}

function baseTables(): Record<string, Row[]> {
  const docs = [
    asiento("e0", "2026-02-20", [
      ["a111", 500, 0],
      ["i451", 0, 500],
    ]),
    asiento(
      "e1",
      "2026-03-05",
      [
        ["a112", 1000, 0],
        ["i451", 0, 1000],
      ],
      { source: "invoice", invoice_id: "f1", memo: "Factura F-100" },
    ),
    asiento(
      "e2",
      "2026-03-10",
      [
        ["a111", 600, 0],
        ["a112", 0, 600],
      ],
      { source: "receipt", receipt_id: "r1", memo: "Cobro R-100" },
    ),
    asiento(
      "e3",
      "2026-03-15",
      [
        ["g61", 200, 0],
        ["p211", 0, 200],
      ],
      { source: "supplier_bill", bill_id: "b1", memo: "CxP B-100" },
    ),
    asiento("e-borrador", "2026-03-16", [
      ["a111", 999, 0],
      ["i451", 0, 999],
    ], { status: "borrador" }),
    asiento("e-anulado", "2026-03-17", [
      ["a111", 888, 0],
      ["i451", 0, 888],
    ], { status: "anulado" }),
    asiento("e-borrado", "2026-03-18", [
      ["a111", 777, 0],
      ["i451", 0, 777],
    ], { deleted_at: "2026-03-19T00:00:00Z" }),
    asiento("e4", "2026-04-01", [
      ["a111", 50, 0],
      ["i451", 0, 50],
    ]),
  ];
  return {
    accounts: CUENTAS_FIXTURE.map(cuentaRow),
    journal_entries: docs.map((d) => d.entry),
    journal_lines: docs.flatMap((d) => d.lines),
    invoices: [
      { id: "f1", tenant_id: TS, invoice_code: "F-100" },
      { id: "f-borrada", tenant_id: TS, invoice_code: "F-99" },
    ],
    payment_receipts: [{ id: "r1", tenant_id: TS, receipt_code: "R-100" }],
    supplier_bills: [{ id: "b1", tenant_id: TS, bill_code: "B-100", supplier_name: "Proveedor sintético" }],
    supplier_payments: [],
    expenses: [],
  };
}

const FILTROS_MAYOR: FiltrosLibroMayor = {
  cuentaId: "a111",
  desde: "2026-03-01",
  hasta: "2026-03-31",
  moneda: "USD",
  tasa: null,
};

const FILTROS_DIARIO: FiltrosDiario = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  cuenta: null,
  origen: null,
  moneda: "USD",
  tasa: null,
};

describe("SDD-0750 · lector del libro mayor (sesión/RLS)", () => {
  it("sin cuenta o con cuenta inexistente no consulta el mayor y devuelve opciones", async () => {
    const consultas: Consulta[] = [];
    const supabase = stub(baseTables(), {
      onQuery: (table, method, col, value) =>
        consultas.push({ table, method, col, value }),
    });
    const sinCuenta = await consultarLibroMayor(supabase, { ...FILTROS_MAYOR, cuentaId: null });
    expect(sinCuenta.reporte).toBeNull();
    expect(sinCuenta.opciones.cuentas).toHaveLength(CUENTAS_FIXTURE.length);
    const inexistente = await consultarLibroMayor(supabase, { ...FILTROS_MAYOR, cuentaId: "no-existe" });
    expect(inexistente.reporte).toBeNull();
    expect(consultas.some((c) => c.table === "journal_lines")).toBe(false);
  });

  it("calcula saldo inicial, movimiento y saldo final con enlaces al documento origen", async () => {
    const consultas: Consulta[] = [];
    const supabase = stub(baseTables(), {
      onQuery: (table, method, col, value) =>
        consultas.push({ table, method, col, value }),
    });
    const consulta = await consultarLibroMayor(supabase, FILTROS_MAYOR);
    const r = consulta.reporte!;
    expect(r).not.toBeNull();
    expect(r.saldoInicialUsd).toBe(500);
    expect(r.totalDebeUsd).toBe(600);
    expect(r.saldoFinalUsd).toBe(1100);
    expect(r.movimientos).toHaveLength(1);
    expect(r.movimientos[0]).toMatchObject({
      entryId: "e2",
      origenLabel: "Cobro",
      origenes: [
        {
          label: "Recibo de cobro R-100",
          href: "/studio/cobranzas/recibo/R-100",
        },
      ],
    });
    expect(r.enlacesOrigenDisponibles).toBe(true);
    // La lectura del mayor filtra estado/borrado y limita hasta en SQL.
    expect(consultas).toContainEqual({
      table: "journal_lines",
      method: "eq",
      col: "journal_entries.status",
      value: "asentado",
    });
    expect(consultas).toContainEqual({
      table: "journal_lines",
      method: "is",
      col: "journal_entries.deleted_at",
      value: null,
    });
    expect(consultas).toContainEqual({
      table: "journal_lines",
      method: "lte",
      col: "journal_entries.entry_date",
      value: "2026-03-31",
    });
  });

  it("incluye las subcuentas de la cuenta padre al consultar el mayor", async () => {
    const consultas: Consulta[] = [];
    const supabase = stub(baseTables(), {
      onQuery: (table, method, col, value) =>
        consultas.push({ table, method, col, value }),
    });
    const consulta = await consultarLibroMayor(supabase, { ...FILTROS_MAYOR, cuentaId: "i45" });
    const r = consulta.reporte!;
    expect(r.incluyeSubcuentas).toBe(true);
    expect(r.totalHaberUsd).toBe(1000);
    expect(r.movimientos[0]).toMatchObject({
      cuentaCode: "4.5.1",
      origenes: [{ label: "Nota de entrega F-100", href: "/studio/facturacion/F-100" }],
    });
    expect(consultas).toContainEqual({
      table: "journal_lines",
      method: "in",
      col: "account_id",
      value: ["i45", "i451"],
    });
  });

  it("degrada solo los enlaces documentales si falta una tabla conocida y no rompe montos", async () => {
    const supabase = stub(baseTables(), {
      failSelect: (table) =>
        table === "invoices"
          ? { code: "42P01", message: 'relation "public.invoices" does not exist' }
          : null,
    });
    const consulta = await consultarLibroMayor(supabase, { ...FILTROS_MAYOR, cuentaId: "i45" });
    const r = consulta.reporte!;
    expect(r.saldoFinalUsd).toBe(1500);
    expect(r.enlacesOrigenDisponibles).toBe(false);
    expect(r.advertencias.some((a) => /tablas de origen documental/.test(a))).toBe(true);
    expect(r.movimientos[0].origenes).toEqual([]);
  });

  it("propaga un error desconocido de origen documental (no degrada en silencio)", async () => {
    const supabase = stub(baseTables(), {
      failSelect: (table) =>
        table === "invoices"
          ? { code: "42501", message: "permission denied for table invoices" }
          : null,
    });
    await expect(
      consultarLibroMayor(supabase, { ...FILTROS_MAYOR, cuentaId: "i45" }),
    ).rejects.toThrow(/Libros · facturas de origen \(invoices\) \[42501\]/);
  });

  it("falla en voz alta si el mayor de la cuenta supera el tope de lectura", async () => {
    const tables = baseTables();
    const ajeno = asiento("e-mas", "2026-03-12", [
      ["a111", 1, 0],
      ["i451", 0, 1],
    ]);
    tables.journal_entries.push(ajeno.entry);
    tables.journal_lines.push(...ajeno.lines);
    tableCap(tables, "a111", 60);
    const supabase = stub(tables, { serverCap: 1 });
    await expect(consultarLibroMayor(supabase, FILTROS_MAYOR)).rejects.toThrow(
      /El libro mayor de esta cuenta supera el tope de lectura/,
    );
  });
});

// Agrega líneas viejas de la cuenta para superar MAX_PAGES con tope de 1 fila.
function tableCap(tables: Record<string, Row[]>, accountId: string, cantidad: number) {
  for (let n = 0; n < cantidad; n += 1) {
    const id = `cap-${String(n).padStart(3, "0")}`;
    tables.journal_entries.push({
      id,
      tenant_id: TS,
      entry_code: `A-2026-${id}`,
      entry_date: "2026-03-11",
      memo: "Relleno sintético",
      source: "manual",
      status: "asentado",
      deleted_at: null,
      invoice_id: null,
      receipt_id: null,
      bill_id: null,
      supplier_payment_id: null,
      expense_id: null,
    });
    tables.journal_lines.push({
      id: `${id}-l0`,
      tenant_id: TS,
      entry_id: id,
      account_id: accountId,
      debit: 1,
      credit: 0,
      line_memo: null,
    });
  }
}

describe("SDD-0750 · lector del libro diario (sesión/RLS)", () => {
  it("lista asientos vivos del rango, líneas, totales y opciones de cuenta y origen", async () => {
    const consultas: Consulta[] = [];
    const supabase = stub(baseTables(), {
      onQuery: (table, method, col, value) =>
        consultas.push({ table, method, col, value }),
    });
    const consulta = await consultarLibroDiario(supabase, FILTROS_DIARIO);
    const r = consulta.reporte;
    expect(r.totalAsientos).toBe(3);
    expect(r.totalLineas).toBe(6);
    expect(r.totalDebeUsd).toBe(1800);
    expect(r.totalHaberUsd).toBe(1800);
    expect(r.cuadra).toBe(true);
    expect(r.lineas.some((l) => /e-(borrador|anulado|borrado)|e0|e4/.test(l.entryId))).toBe(false);
    expect(r.lineas[0].origenes).toEqual([
      { label: "Nota de entrega F-100", href: "/studio/facturacion/F-100" },
    ]);
    expect(r.lineas.find((l) => l.entryId === "e2")?.origenes).toEqual([
      { label: "Recibo de cobro R-100", href: "/studio/cobranzas/recibo/R-100" },
    ]);
    expect(r.lineas.find((l) => l.entryId === "e3")?.origenes).toEqual([
      { label: "CxP B-100 · Proveedor sintético", href: "/studio/tesoreria?tab=previos&cxp=b1" },
    ]);
    expect(consulta.opciones.cuentas).toHaveLength(CUENTAS_FIXTURE.length);
    expect(consulta.opciones.origenes).toEqual([
      { value: "supplier_bill", label: "Causación CxP" },
      { value: "receipt", label: "Cobro" },
      { value: "invoice", label: "Factura" },
    ]);
    // El rango de fechas baja a SQL y se excluyen borradores y borrados.
    expect(consultas).toContainEqual({
      table: "journal_entries",
      method: "gte",
      col: "entry_date",
      value: "2026-03-01",
    });
    expect(consultas).toContainEqual({
      table: "journal_entries",
      method: "lte",
      col: "entry_date",
      value: "2026-03-31",
    });
    expect(consultas).toContainEqual({
      table: "journal_entries",
      method: "eq",
      col: "status",
      value: "asentado",
    });
    expect(consultas).toContainEqual({
      table: "journal_entries",
      method: "is",
      col: "deleted_at",
      value: null,
    });
  });

  it("pasa los filtros de cuenta y origen al motor puro", async () => {
    const supabase = stub(baseTables());
    const porOrigen = await consultarLibroDiario(supabase, { ...FILTROS_DIARIO, origen: "invoice" });
    expect(porOrigen.reporte.totalAsientos).toBe(1);
    expect(porOrigen.reporte.totalDebeUsd).toBe(1000);

    const porCuenta = await consultarLibroDiario(supabase, { ...FILTROS_DIARIO, cuenta: "a111" });
    expect(porCuenta.reporte.totalLineas).toBe(1);
    expect(porCuenta.reporte.totalDebeUsd).toBe(600);
    expect(porCuenta.reporte.filtroCuenta).toMatchObject({ code: "1.1.1" });
  });

  it("degrada solo los enlaces documentales y propaga errores desconocidos", async () => {
    const degradado = stub(baseTables(), {
      failSelect: (table) =>
        table === "invoices"
          ? { code: "42P01", message: 'relation "public.invoices" does not exist' }
          : null,
    });
    const r = (await consultarLibroDiario(degradado, FILTROS_DIARIO)).reporte;
    expect(r.totalDebeUsd).toBe(1800);
    expect(r.enlacesOrigenDisponibles).toBe(false);
    expect(r.advertencias.some((a) => /tablas de origen documental/.test(a))).toBe(true);
    expect(r.lineas[0].origenes).toEqual([]);

    const roto = stub(baseTables(), {
      failSelect: (table) =>
        table === "invoices"
          ? { code: "42501", message: "permission denied for table invoices" }
          : null,
    });
    await expect(consultarLibroDiario(roto, FILTROS_DIARIO)).rejects.toThrow(
      /Libros · facturas de origen \(invoices\) \[42501\]/,
    );
  });

  it("falla en voz alta si los asientos superan el tope de lectura", async () => {
    const tables = baseTables();
    for (let n = 0; n < 61; n += 1) {
      tables.journal_entries.push({
        id: `tope-e-${String(n).padStart(3, "0")}`,
        tenant_id: TS,
        entry_code: `A-2026-tope${n}`,
        entry_date: "2026-03-02",
        memo: null,
        source: "manual",
        status: "asentado",
        deleted_at: null,
        invoice_id: null,
        receipt_id: null,
        bill_id: null,
        supplier_payment_id: null,
        expense_id: null,
      });
    }
    const supabase = stub(tables, { serverCap: 1 });
    await expect(consultarLibroDiario(supabase, FILTROS_DIARIO)).rejects.toThrow(
      /^Libro diario · asientos: la lectura supera el tope; el reporte no se puede calcular completo\. Acota el período\.$/,
    );
  });

  it("falla en voz alta si las líneas superan el tope de lectura", async () => {
    const tables = baseTables();
    const docs = [];
    for (let n = 0; n < 30; n += 1) {
      const id = `tope-l-${String(n).padStart(3, "0")}`;
      const a = asiento(id, "2026-03-02", [
        ["a111", 1, 0],
        ["i451", 0, 1],
      ]);
      docs.push(a);
    }
    tables.journal_entries = [
      ...tables.journal_entries.filter(
        (e) => e.entry_date === "2026-03-05" || e.entry_date === "2026-03-10" || e.entry_date === "2026-03-15",
      ),
      ...docs.map((d) => d.entry),
    ];
    tables.journal_lines = [
      ...tables.journal_lines.filter((l) =>
        ["e1", "e2", "e3"].some((id) => String(l.entry_id) === id),
      ),
      ...docs.flatMap((d) => d.lines),
    ];
    const supabase = stub(tables, { serverCap: 1 });
    await expect(consultarLibroDiario(supabase, FILTROS_DIARIO)).rejects.toThrow(
      /^Libro diario · líneas: la lectura supera el tope; el reporte saldría incompleto\.$/,
    );
  });
});
