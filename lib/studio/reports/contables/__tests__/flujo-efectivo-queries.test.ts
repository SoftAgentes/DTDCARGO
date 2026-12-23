import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { consultarEstadoFlujosEfectivo } from "../queries";
import type { FiltrosFlujo } from "../flujo";

type Row = Record<string, unknown>;
type Consulta = { table: string; method: string; col: string; value: unknown };

type StubOptions = {
  failSelect?: (
    table: string,
    cols: string,
  ) => { code?: string | null; message: string } | null;
  onQuery?: (table: string, method: string, col: string, value: unknown) => void;
  serverCap?: number;
};

function parseSelect(sel: string): { top: string[]; embedded: string[] | null } {
  const m = sel.match(/journal_entries!inner\s*\(([^)]*)\)/);
  const embedded = m
    ? m[1].split(",").map((s) => s.trim()).filter(Boolean)
    : null;
  const top = sel
    .replace(/,\s*journal_entries!inner\s*\([^)]*\)/, "")
    .replace(/journal_entries!inner\s*\([^)]*\),\s*/, "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return { top, embedded };
}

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
      if (!entry) out.journal_entries = null;
      else {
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

type CuentaFixture = {
  id: string;
  code: string;
  name: string;
  type: string;
  qbo_type?: string | null;
  subtype?: string | null;
  postable?: boolean;
};

const CUENTAS_FIXTURE: CuentaFixture[] = [
  { id: "a1", code: "1", name: "Activo", type: "A", postable: false },
  { id: "a1111", code: "1.1.1.1", name: "Caja chica", type: "A", subtype: "banco_caja" },
  {
    id: "a1112",
    code: "1.1.1.2",
    name: "Banco cuenta corriente",
    type: "A",
    qbo_type: "Bank",
    subtype: "banco_caja",
  },
  { id: "a1113", code: "1.1.1.3", name: "Banco USD (USDT)", type: "A", subtype: "banco_caja" },
  { id: "a112", code: "1.1.2", name: "Clientes", type: "A", subtype: "cuentas_cobrar" },
  {
    id: "a121",
    code: "1.2.1",
    name: "Flota",
    type: "A",
    qbo_type: "Fixed Assets",
    subtype: "activo_fijo",
  },
  { id: "p211", code: "2.1.1", name: "Proveedores", type: "P", subtype: "cuentas_pagar" },
  {
    id: "p222",
    code: "2.2.2",
    name: "Préstamo bancario largo plazo",
    type: "P",
    qbo_type: "Long Term Liabilities",
    subtype: "pasivo_largo",
  },
  { id: "pt32", code: "3.2", name: "Aportes del propietario", type: "PT", subtype: "aportes" },
  { id: "i45", code: "4.5", name: "Ventas", type: "I" },
  { id: "g61", code: "6.1", name: "Sueldos", type: "G" },
  { id: "g610", code: "6.10", name: "Comisiones bancarias", type: "G" },
];

function cuentaRow(c: CuentaFixture): Row {
  return {
    id: c.id,
    tenant_id: TS,
    code: c.code,
    name: c.name,
    type: c.type,
    parent_id: null,
    qbo_type: c.qbo_type ?? null,
    subtype: c.subtype ?? null,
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
  const docs: Doc[] = [
    asiento("e0", "2026-01-15", [["a1112", 1000, 0], ["i45", 0, 1000]]),
    asiento("e0b", "2026-01-20", [["a1111", 400, 0], ["i45", 0, 400]]),
    asiento(
      "ep1",
      "2026-02-20",
      [
        ["a1112", 300, 0],
        ["a112", 0, 300],
      ],
      { source: "receipt", receipt_id: "r0", memo: "Cobro R-090" },
    ),
    asiento(
      "e1",
      "2026-03-05",
      [
        ["a1112", 500, 0],
        ["a112", 0, 500],
      ],
      { source: "receipt", receipt_id: "r1", memo: "Cobro R-100" },
    ),
    asiento(
      "e2",
      "2026-03-06",
      [
        ["p211", 200, 0],
        ["a1112", 0, 200],
      ],
      { source: "supplier_payment", supplier_payment_id: "p1", bill_id: "b1", memo: "Pago OP-100" },
    ),
    asiento(
      "e3",
      "2026-03-07",
      [
        ["g61", 50, 0],
        ["a1111", 0, 50],
      ],
      { source: "expense", expense_id: "exp1", memo: "Gasto EXP-100" },
    ),
    // Inversión: activo fijo por qbo_type/subtipo.
    asiento("e4", "2026-03-08", [["a121", 300, 0], ["a1112", 0, 300]]),
    // Financiamiento: préstamo largo plazo y aporte de patrimonio.
    asiento("e5", "2026-03-08", [["a1112", 400, 0], ["p222", 0, 400]]),
    asiento("e6", "2026-03-08", [["a1112", 150, 0], ["pt32", 0, 150]]),
    // Comisión bancaria: operación.
    asiento("e7", "2026-03-09", [["g610", 5, 0], ["a1112", 0, 5]]),
    // Transferencia entre cuentas propias: neteada.
    asiento("e8", "2026-03-09", [["a1112", 200, 0], ["a1111", 0, 200]]),
    // Efectivo fuera de banco (USDT): operación.
    asiento("e9", "2026-03-09", [["a1113", 70, 0], ["i45", 0, 70]]),
    // Excluidos.
    asiento("e-borrador", "2026-03-09", [["a1112", 999, 0], ["i45", 0, 999]], {
      status: "borrador",
    }),
    asiento("e-borrado", "2026-03-09", [["a1112", 777, 0], ["i45", 0, 777]], {
      deleted_at: "2026-03-09T12:00:00Z",
    }),
    asiento("e-futuro", "2026-03-11", [["a1112", 60, 0], ["i45", 0, 60]]),
  ];
  return {
    accounts: CUENTAS_FIXTURE.map(cuentaRow),
    journal_entries: docs.map((d) => d.entry),
    journal_lines: docs.flatMap((d) => d.lines),
    invoices: [],
    payment_receipts: [
      {
        id: "r1",
        tenant_id: TS,
        receipt_code: "R-100",
        client_name: "Cliente X",
        client_markbox: "DTD-0001",
      },
      {
        id: "r0",
        tenant_id: TS,
        receipt_code: "R-090",
        client_name: "Cliente Previo",
        client_markbox: "DTD-0002",
      },
    ],
    supplier_bills: [
      { id: "b1", tenant_id: TS, bill_code: "B-100", supplier_name: "Proveedor Y" },
    ],
    supplier_payments: [
      {
        id: "p1",
        tenant_id: TS,
        payment_code: "OP-100",
        bill_id: "b1",
        supplier_name: "Proveedor Y",
      },
    ],
    expenses: [
      {
        id: "exp1",
        tenant_id: TS,
        expense_code: "EXP-100",
        occurred_at: "2026-03-07T12:00:00Z",
        scope: "shipment",
        supplier_id: "s1",
      },
    ],
    suppliers: [{ id: "s1", tenant_id: TS, name: "Proveedor Z" }],
  };
}

const FILTROS: FiltrosFlujo = {
  desde: "2026-03-01",
  hasta: "2026-03-10",
  cuenta: null,
  moneda: "USD",
  tasa: null,
};

// Saldos esperados: inicial 1400 (1000 banco + 400 caja); cambio neto:
// operación 500 − 200 − 50 − 5 + 70 = 315; inversión −300; financiamiento +550
// (400 + 150); transferencia 200 neta 0. Total 565. Saldo final 1965.
describe("SDD-0752 · lector del estado de flujos de efectivo (sesión/RLS)", () => {
  it("clasifica por subtipo/qbo_type, concilia contra accountBalances y resuelve orígenes", async () => {
    const consultas: Consulta[] = [];
    const supabase = stub(baseTables(), {
      onQuery: (table, method, col, value) =>
        consultas.push({ table, method, col, value }),
    });
    const consulta = await consultarEstadoFlujosEfectivo(supabase, FILTROS);
    const r = consulta.reporte;

    expect(r.saldoInicialUsd).toBe(1700);
    expect(r.entradasUsd).toBe(1120);
    expect(r.salidasUsd).toBe(555);
    expect(r.cambioNetoUsd).toBe(565);
    expect(r.saldoFinalUsd).toBe(2265);
    const porSeccion = Object.fromEntries(r.secciones.map((s) => [s.seccion, s]));
    expect(porSeccion.operacion.netoUsd).toBe(315);
    expect(porSeccion.inversion.netoUsd).toBe(-300);
    expect(porSeccion.financiamiento.netoUsd).toBe(550);
    expect(porSeccion.no_clasificada.netoUsd).toBe(0);
    expect(r.sumaTresSeccionesUsd).toBe(565);
    expect(r.cuadre.clasificacionCompleta).toBe(true);
    expect(r.cuadre.sumaTresSeccionesIgualCambioNeto).toBe(true);
    expect(r.cuadre.cuadra).toBe(true);
    expect(r.conciliacion).toMatchObject({
      saldoBalanceAlDiaAnteriorUsd: 1700,
      saldoBalanceAlHastaUsd: 2265,
      cambioNetoBalanceUsd: 565,
      cambioNetoFlujoUsd: 565,
      sumaTresSeccionesUsd: 565,
      diferenciaUsd: 0,
      diferenciaTresSeccionesBalanceUsd: 0,
      conciliado: true,
      conciliadoTresSecciones: true,
    });

    const inversion = r.movimientos.find((m) => m.entryId === "e4")!;
    expect(inversion.seccionPrincipal).toBe("inversion");
    expect(inversion.asignaciones[0]).toMatchObject({
      code: "1.2.1",
      regla: expect.stringMatching(/activo fijo/i),
    });
    const prestamo = r.movimientos.find((m) => m.entryId === "e5")!;
    expect(prestamo.seccionPrincipal).toBe("financiamiento");
    const aporte = r.movimientos.find((m) => m.entryId === "e6")!;
    expect(aporte.seccionPrincipal).toBe("financiamiento");
    const comision = r.movimientos.find((m) => m.entryId === "e7")!;
    expect(comision.seccionPrincipal).toBe("operacion");
    const usdt = r.movimientos.find((m) => m.entryId === "e9")!;
    expect(usdt).toMatchObject({ cuentaCode: "1.1.1.3", seccionPrincipal: "operacion" });
    const transferencias = r.movimientos.filter((m) => m.entryId === "e8");
    expect(transferencias).toHaveLength(2);
    expect(transferencias.every((m) => m.seccionPrincipal === "transferencia")).toBe(true);

    const cobro = r.movimientos.find((m) => m.entryId === "e1")!;
    expect(cobro.contraparte).toBe("Cliente X");
    expect(cobro.origenes).toEqual([
      { label: "Recibo de cobro R-100", href: "/studio/cobranzas/recibo/R-100" },
    ]);
    const pago = r.movimientos.find((m) => m.entryId === "e2")!;
    expect(pago.contraparte).toBe("Proveedor Y");
    expect(pago.origenes.map((o) => o.label)).toContain("Orden de pago OP-100");
    const gasto = r.movimientos.find((m) => m.entryId === "e3")!;
    expect(gasto.contraparte).toBe("Proveedor Z");
    expect(gasto.origenes.map((o) => o.label)).toContain("Gasto EXP-100");

    expect(consulta.opciones.cuentas.map((c) => c.value)).toEqual(["a1111", "a1112", "a1113"]);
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
      method: "in",
      col: "account_id",
      value: ["a1111", "a1112", "a1113"],
    });
  });

  it("filtra una sola cuenta y mantiene transferencias netas fuera de las secciones", async () => {
    const supabase = stub(baseTables());
    const consulta = await consultarEstadoFlujosEfectivo(supabase, {
      ...FILTROS,
      cuenta: "1.1.1.2",
    });
    const r = consulta.reporte;
    // Banco: inicial 1300 (1000 + cobro previo 300); operación 500-200-5=295;
    // inversión -300; financiamiento 550; transferencia +200 neta.
    // Cambio total 745; saldo final 2045.
    expect(r.saldoInicialUsd).toBe(1300);
    expect(r.operacionUsd).toBe(295);
    expect(r.inversionUsd).toBe(-300);
    expect(r.financiamientoUsd).toBe(550);
    expect(r.sumaTresSeccionesUsd).toBe(545);
    expect(r.cambioNetoUsd).toBe(745);
    expect(r.cuadre.transferenciasNetasUsd).toBe(200);
    expect(r.cuadre.diferenciaTresSeccionesCambioNetoUsd).toBe(-200);
    expect(r.cuadre.cuadra).toBe(true);
    expect(r.conciliacion).toMatchObject({
      cambioNetoBalanceUsd: 745,
      conciliado: true,
      conciliadoTresSecciones: false,
    });
    expect(r.movimientos.every((m) => m.cuentaCode === "1.1.1.2")).toBe(true);
  });

  it("cuenta inexistente o no efectiva devuelve reporte marcado sin consultar movimientos", async () => {
    for (const cuenta of ["no-existe", "a112", "p222"]) {
      const consultas: Consulta[] = [];
      const supabase = stub(baseTables(), {
        onQuery: (table, method, col, value) =>
          consultas.push({ table, method, col, value }),
      });
      const consulta = await consultarEstadoFlujosEfectivo(supabase, {
        ...FILTROS,
        cuenta,
      });
      expect(consulta.reporte.cuentaFiltradaNoEncontrada).toBe(true);
      expect(consulta.reporte.conciliacion).toBeNull();
      expect(
        consulta.reporte.advertencias.some((a) => /no existe.*cuenta de efectivo/i.test(a)),
      ).toBe(true);
      expect(consultas.some((c) => c.table === "journal_lines")).toBe(false);
      expect(consulta.opciones.cuentas.map((c) => c.value)).toEqual(["a1111", "a1112", "a1113"]);
    }
  });

  it("degrada solo los enlaces documentales si falta una tabla conocida y propaga errores desconocidos", async () => {
    const degradado = stub(baseTables(), {
      failSelect: (table) =>
        table === "payment_receipts"
          ? { code: "42P01", message: 'relation "public.payment_receipts" does not exist' }
          : null,
    });
    const r = (await consultarEstadoFlujosEfectivo(degradado, FILTROS)).reporte;
    expect(r.cambioNetoUsd).toBe(565);
    expect(r.enlacesOrigenDisponibles).toBe(false);
    expect(r.advertencias.some((a) => /tablas de origen documental/.test(a))).toBe(true);
    expect(r.movimientos.find((m) => m.entryId === "e1")?.origenes).toEqual([]);

    const roto = stub(baseTables(), {
      failSelect: (table) =>
        table === "payment_receipts"
          ? { code: "42501", message: "permission denied for table payment_receipts" }
          : null,
    });
    await expect(consultarEstadoFlujosEfectivo(roto, FILTROS)).rejects.toThrow(
      /Libros · recibos de origen \(payment_receipts\) \[42501\]/,
    );
  });

  it("falla en voz alta si los movimientos de efectivo superan el tope de lectura", async () => {
    const tables = baseTables();
    for (let n = 0; n < 60; n += 1) {
      const id = `cap-${String(n).padStart(3, "0")}`;
      const doc = asiento(id, "2026-03-02", [
        ["a1112", 1, 0],
        ["i45", 0, 1],
      ]);
      tables.journal_entries.push(doc.entry);
      tables.journal_lines.push(...doc.lines);
    }
    const supabase = stub(tables, { serverCap: 1 });
    await expect(consultarEstadoFlujosEfectivo(supabase, FILTROS)).rejects.toThrow(
      /^Estado de flujos de efectivo · movimientos de efectivo: la lectura supera el tope; el reporte no se puede calcular completo\. Acota el período\.$/,
    );
  });

  it("falla en voz alta si las líneas de los asientos del período superan el tope", async () => {
    const tables = baseTables();
    const lineasExtra: Row[] = [];
    for (let n = 0; n < 62; n += 1) {
      lineasExtra.push({
        id: `extra-l${String(n).padStart(3, "0")}`,
        tenant_id: TS,
        entry_id: "e1",
        account_id: "a112",
        debit: 0,
        credit: 0,
        line_memo: "Relleno sintético",
      });
    }
    tables.journal_lines.push(...lineasExtra);
    const supabase = stub(tables, { serverCap: 1 });
    await expect(consultarEstadoFlujosEfectivo(supabase, FILTROS)).rejects.toThrow(
      /^Estado de flujos de efectivo · líneas de asientos del período: la lectura supera el tope; el reporte no se puede calcular completo\. Acota el período\.$/,
    );
  });

  it("propaga un error desconocido al leer los movimientos de efectivo", async () => {
    const roto = stub(baseTables(), {
      failSelect: (table) =>
        table === "journal_lines"
          ? { code: "42501", message: "permission denied for table journal_lines" }
          : null,
    });
    await expect(consultarEstadoFlujosEfectivo(roto, FILTROS)).rejects.toThrow(
      /permission denied/,
    );
  });
});
