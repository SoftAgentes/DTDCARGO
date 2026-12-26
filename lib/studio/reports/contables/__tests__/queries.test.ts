import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  consultarAging,
  consultarAsientoReporte,
  consultarPylContenedores,
} from "../queries";
import type { FiltrosReporte } from "../types";

const FILTROS: FiltrosReporte = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  cliente: null,
  contenedor: null,
  moneda: "USD",
  tasa: null,
};

type Row = Record<string, unknown>;

type StubOptions = {
  /** Simula un error de PostgREST en la tabla/select indicado. */
  failSelect?: (
    table: string,
    cols: string,
  ) => { code?: string | null; message: string } | null;
};

/**
 * Doble chainable y paginado de SupabaseClient. Aplica `is`, `eq` e `in` como
 * PostgREST y devuelve las filas por página para `fetchAllPaged`.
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
          if (val === null) rows = rows.filter((r) => r[col] == null);
          else rows = rows.filter((r) => r[col] === val);
          return chain;
        },
        eq(col: string, val: unknown) {
          rows = rows.filter((r) => r[col] === val);
          return chain;
        },
        in(col: string, vals: unknown[]) {
          const set = new Set(vals);
          rows = rows.filter((r) => set.has(r[col]));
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
          return Promise.resolve({
            data: rows.slice(desde, hasta + 1),
            error: null,
          });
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

const COLUMNA_0536 = {
  code: "42703",
  message: "column supplier_bills.consolidation_id does not exist",
};
const COLUMNA_0580 = {
  code: "42703",
  message: "column expenses.expense_consolidation_id does not exist",
};
const COLUMNA_0537 = {
  code: "42703",
  message: "column payment_receipts.payment_report_id does not exist",
};

describe("consultarPylContenedores (queries.ts)", () => {
  it("lee clientes y atribuye el gasto con expense_client_id al embarque del cliente", async () => {
    const supabase = stub({
      consolidations: [
        { id: "C1", ref: "DTD-CONSOL-1", notes: "Carga · contenedor DTD #64 · ddp", container_no: "MSCU1", status: "arribado", deleted_at: null },
        { id: "C2", ref: "ffffffff-ffff-4fff-8fff-ffffffffffff", notes: "Carga · contenedor DTD #63 · fcl", container_no: null, status: "consolidando", deleted_at: null },
        { id: "C3", ref: "DTD-CONSOL-9999", notes: null, container_no: "TLLU7792550", status: "consolidando", deleted_at: null },
      ],
      consolidation_items: [
        { consolidation_id: "C1", shipment_id: "S1", cbm: 10 },
        { consolidation_id: "C1", shipment_id: "S2", cbm: 10 },
      ],
      shipments: [
        { id: "S1", code: "S-1", client_markbox: "DTD-0001", client_name: "Cliente A", shipment_service: "puerta_a_puerta_DDP", created_at: "2026-03-01T12:00:00Z", deleted_at: null },
        { id: "S2", code: "S-2", client_markbox: "DTD-0002", client_name: "Cliente B", shipment_service: "puerta_a_puerta_DDP", created_at: "2026-03-02T12:00:00Z", deleted_at: null },
      ],
      invoices: [],
      supplier_bills: [],
      expenses: [
        {
          id: "E1",
          expense_code: "EXP-1",
          amount: 90,
          amount_usd: 90,
          currency: "USD",
          fx_rate: 1,
          category: "op_local_transport",
          scope: "container",
          shipment_id: null,
          expense_consolidation_id: "C1",
          expense_client_id: "CLI-A",
          occurred_at: "2026-03-12T15:00:00Z",
          deleted_at: null,
        },
      ],
      shipment_costs: [],
      clients: [
        { id: "CLI-A", markbox: "DTD-0001", name: "Cliente A", merged_into_client_id: null, deleted_at: null },
        { id: "CLI-B", markbox: "DTD-0002", name: "Cliente B", merged_into_client_id: null, deleted_at: null },
      ],
      journal_entries: [],
    });

    const consulta = await consultarPylContenedores(supabase, FILTROS);
    expect(consulta.enlacesContenedorDisponibles).toBe(true);
    expect(consulta.enlacesGastosDisponibles).toBe(true);
    expect(consulta.opciones.contenedores.map((c) => c.label)).toEqual([
      "Contenedor TLLU7792550",
      "DDP 64",
      "FCL 63",
    ]);
    expect(consulta.opciones.contenedores.map((c) => c.label).join(" ")).not.toMatch(
      /DTD-CONSOL|ffffffff-ffff-4fff-8fff-ffffffffffff/,
    );
    const c1 = consulta.resultado.contenedores.find((c) => c.id === "C1")!;
    expect(c1.costosUsd).toBe(90);
    const gasto = c1.costos.find((d) => d.codigo === "EXP-1")!;
    expect(gasto.clienteMarkbox).toBe("DTD-0001");
    expect(gasto.montoAtribuidoUsd).toBe(90);

    // Con filtro de otro cliente el gasto atribuido a A no se reparte a B.
    const filtrado = await consultarPylContenedores(supabase, {
      ...FILTROS,
      cliente: "DTD-0002",
    });
    expect(filtrado.resultado.contenedores[0]?.costosUsd ?? 0).toBe(0);
  });

  it("degrada sin romper si faltan las columnas de vínculo 0536 y 0580", async () => {
    const supabase = stub(
      {
        consolidations: [{ id: "C1", ref: "DTD-CONSOL-1", status: "arribado", deleted_at: null }],
        consolidation_items: [{ consolidation_id: "C1", shipment_id: "S1", cbm: 10 }],
        shipments: [
          { id: "S1", code: "S-1", client_markbox: "DTD-0001", client_name: "Cliente A", created_at: "2026-03-01T12:00:00Z", deleted_at: null },
        ],
        invoices: [
          {
            id: "I1",
            invoice_code: "NT-1",
            client_markbox: "DTD-0001",
            client_name: "Cliente A",
            shipment_id: "S1",
            shipment_code: "S-1",
            currency: "USD",
            fx_rate: null,
            base_amount: 1000,
            iva_amount: 0,
            total_amount: 1000,
            status: "emitida",
            issued_at: "2026-03-10",
            paid_amount: 0,
            lines: [],
            created_at: "2026-03-10T12:00:00Z",
            deleted_at: null,
          },
        ],
        supplier_bills: [
          {
            id: "B1",
            bill_code: "CXP-1",
            supplier_id: "SUP1",
            supplier_name: "Proveedor 1",
            currency: "USD",
            fx_rate: null,
            total_amount: 100,
            paid_amount: 0,
            status: "pendiente",
            issue_date: "2026-03-05",
            due_date: "2026-04-05",
            shipment_id: "S1",
            created_at: "2026-03-05T12:00:00Z",
            deleted_at: null,
          },
        ],
        expenses: [
          {
            id: "E1",
            expense_code: "EXP-1",
            amount: 50,
            amount_usd: 50,
            currency: "USD",
            fx_rate: 1,
            category: "taxi",
            scope: "shipment",
            shipment_id: "S1",
            occurred_at: "2026-03-12T15:00:00Z",
            deleted_at: null,
          },
        ],
        shipment_costs: [],
        clients: [],
        journal_entries: [],
      },
      {
        failSelect: (table, cols) => {
          if (table === "supplier_bills" && cols.includes("consolidation_id")) {
            return COLUMNA_0536;
          }
          if (table === "expenses" && cols.includes("expense_consolidation_id")) {
            return COLUMNA_0580;
          }
          return null;
        },
      },
    );

    const consulta = await consultarPylContenedores(supabase, FILTROS);
    expect(consulta.enlacesContenedorDisponibles).toBe(false);
    expect(consulta.enlacesGastosDisponibles).toBe(false);
    const c1 = consulta.resultado.contenedores.find((c) => c.id === "C1")!;
    expect(c1.ingresosUsd).toBe(1000);
    expect(c1.costosUsd).toBe(150); // CxP 100 (por embarque) + gasto de embarque 50
    expect(c1.costos.some((d) => d.tipo === "cxp" && d.codigo === "CXP-1")).toBe(true);
  });
});

function tablasAgingBase(): Record<string, Row[]> {
  return {
    consolidations: [{ id: "C1", ref: "DTD-CONSOL-1", deleted_at: null }],
    consolidation_items: [{ consolidation_id: "C1", shipment_id: "S1", cbm: 10 }],
    shipments: [
      {
        id: "S1",
        code: "S-1",
        client_markbox: "DTD-0001",
        client_name: "Cliente A",
        deleted_at: null,
      },
    ],
    invoices: [
      {
        id: "F1",
        invoice_code: "F-1",
        client_markbox: "DTD-0001",
        client_name: "Cliente A",
        shipment_id: "S1",
        shipment_code: "S-1",
        currency: "USD",
        fx_rate: null,
        base_amount: 1000,
        iva_amount: 0,
        total_amount: 1000,
        status: "parcial",
        issued_at: "2026-01-10",
        due_date: "2026-02-10",
        paid_amount: 0,
        lines: [],
        created_at: "2026-01-10T12:00:00Z",
        deleted_at: null,
      },
    ],
    payment_receipts: [],
    supplier_bills: [],
    supplier_payments: [],
    referrals: [],
    payment_reports: [],
    journal_entries: [],
  };
}

describe("consultarAging (queries.ts)", () => {
  it("degrada sin payment_report_id (pre-0537) y aplica créditos de referido", async () => {
    const supabase = stub(
      {
        consolidations: [{ id: "C1", ref: "DTD-CONSOL-1", deleted_at: null }],
        consolidation_items: [{ consolidation_id: "C1", shipment_id: "S1", cbm: 10 }],
        shipments: [
          { id: "S1", code: "S-1", client_markbox: "DTD-0001", client_name: "Cliente A", deleted_at: null },
        ],
        invoices: [
          {
            id: "F1",
            invoice_code: "F-1",
            client_markbox: "DTD-0001",
            client_name: "Cliente A",
            shipment_id: "S1",
            shipment_code: "S-1",
            currency: "USD",
            fx_rate: null,
            base_amount: 400,
            iva_amount: 0,
            total_amount: 400,
            status: "pagada",
            issued_at: "2026-01-10",
            due_date: "2026-02-10",
            paid_amount: 400,
            lines: [],
            created_at: "2026-01-10T12:00:00Z",
            deleted_at: null,
          },
        ],
        payment_receipts: [
          {
            id: "R1",
            receipt_code: "R-1",
            invoice_id: "F1",
            amount: 200,
            currency: "USD",
            fx_rate: null,
            received_at: "2026-02-01",
            deleted_at: null,
            journal_entry_id: null,
          },
        ],
        supplier_bills: [],
        supplier_payments: [],
        referrals: [
          {
            id: "REF-1",
            status: "aplicado",
            applied_invoice_id: "F1",
            applied_at: "2026-03-20T12:00:00Z",
            reward_usd: 100,
            deleted_at: null,
          },
        ],
        payment_reports: [
          {
            id: "PR-OLD",
            invoice_id: "F1",
            amount: 100,
            currency: "USD",
            status: "confirmado",
            paid_at: "2026-03-10",
            confirmed_at: "2026-03-20T12:00:00Z",
            deleted_at: null,
          },
        ],
        journal_entries: [],
      },
      {
        failSelect: (table, cols) =>
          table === "payment_receipts" && cols.includes("payment_report_id")
            ? COLUMNA_0537
            : null,
      },
    );

    const consulta = await consultarAging(supabase, { ...FILTROS, hasta: "2026-03-15" });
    const doc = consulta.resultado.cxc.grupos
      .flatMap((g) => g.documentos)
      .find((d) => d.codigo === "F-1")!;
    // paid_amount 400 = 200 recibo previo + 100 crédito de referido aplicado
    // después del corte + 100 reporte legado confirmado después del corte.
    // Al 15/03 solo el recibo de 200 estaba aplicado: saldo = 400 - 200 = 200.
    expect(doc.saldoOriginal).toBe(200);
    expect(doc.saldoUsd).toBe(200);
  });

  it("degrada solo ante ausencia conocida de tabla/columna (42P01, PGRST205, 42703, PGRST204)", async () => {
    const casos: { tabla: string; error: { code: string; message: string } }[] = [
      {
        tabla: "referrals",
        error: { code: "42P01", message: 'relation "public.referrals" does not exist' },
      },
      {
        tabla: "referrals",
        error: { code: "42703", message: "column referrals.applied_at does not exist" },
      },
      {
        tabla: "payment_reports",
        error: {
          code: "PGRST205",
          message: "Could not find the table 'public.payment_reports' in the schema cache",
        },
      },
      {
        tabla: "payment_reports",
        error: {
          code: "PGRST204",
          message:
            "Could not find the 'confirmed_at' column of 'payment_reports' in the schema cache",
        },
      },
    ];
    for (const { tabla, error } of casos) {
      const supabase = stub(tablasAgingBase(), {
        failSelect: (t) => (t === tabla ? error : null),
      });
      const consulta = await consultarAging(supabase, { ...FILTROS, hasta: "2026-03-15" });
      const doc = consulta.resultado.cxc.grupos
        .flatMap((g) => g.documentos)
        .find((d) => d.codigo === "F-1");
      expect(doc, `${tabla} ${error.code}`).toBeTruthy();
    }
  });

  it.each([
    [
      "referrals",
      { code: "42501", message: "permission denied for table referrals" },
      /Créditos de referido \(referrals\) \[42501\]: permission denied/i,
    ],
    [
      "referrals",
      { code: "42703", message: "column referrals.other_col does not exist" },
      /Créditos de referido \(referrals\) \[42703\]/i,
    ],
    [
      "referrals",
      { code: "57014", message: "canceling statement due to statement timeout" },
      /Créditos de referido \(referrals\) \[57014\]: canceling statement/i,
    ],
    [
      "payment_reports",
      { code: null, message: "TypeError: fetch failed" },
      /Reportes de pago \(payment_reports\): TypeError: fetch failed/i,
    ],
    [
      "payment_reports",
      { code: "42501", message: "permission denied for table payment_reports" },
      /Reportes de pago \(payment_reports\) \[42501\]: permission denied/i,
    ],
  ])(
    "propaga con contexto un error inesperado en %s (%o)",
    async (tabla, error, patron) => {
      const supabase = stub(tablasAgingBase(), {
        failSelect: (t) => (t === tabla ? error : null),
      });
      await expect(
        consultarAging(supabase, { ...FILTROS, hasta: "2026-03-15" }),
      ).rejects.toThrow(patron);
    },
  );

  it("un recibo anulado ligado a un payment_report confirmado no reclasifica el reporte como legado", async () => {
    const tablas = tablasAgingBase();
    tablas.invoices = [
      {
        ...(tablas.invoices[0] as Row),
        total_amount: 1000,
        paid_amount: 600,
        status: "parcial",
      },
    ];
    tablas.payment_receipts = [
      {
        id: "R1",
        receipt_code: "R-1",
        invoice_id: "F1",
        amount: 600,
        currency: "USD",
        fx_rate: null,
        received_at: "2026-02-01",
        deleted_at: null,
        journal_entry_id: null,
        payment_report_id: null,
      },
      {
        id: "R2",
        receipt_code: "R-2",
        invoice_id: "F1",
        amount: 200,
        currency: "USD",
        fx_rate: null,
        received_at: "2026-03-20",
        deleted_at: "2026-03-21T00:00:00Z",
        journal_entry_id: null,
        payment_report_id: "PR1",
      },
    ];
    tablas.payment_reports = [
      {
        id: "PR1",
        invoice_id: "F1",
        amount: 200,
        currency: "USD",
        status: "confirmado",
        paid_at: "2026-03-20",
        confirmed_at: "2026-03-20T12:00:00Z",
        deleted_at: null,
      },
    ];
    const supabase = stub(tablas);
    const antes = await consultarAging(supabase, { ...FILTROS, hasta: "2026-03-15" });
    const docAntes = antes.resultado.cxc.grupos
      .flatMap((g) => g.documentos)
      .find((d) => d.codigo === "F-1")!;
    expect(docAntes.saldoOriginal).toBe(400);
    const despues = await consultarAging(supabase, { ...FILTROS, hasta: "2026-03-25" });
    const docDespues = despues.resultado.cxc.grupos
      .flatMap((g) => g.documentos)
      .find((d) => d.codigo === "F-1")!;
    expect(docDespues.saldoOriginal).toBe(400);
  });
});

describe("consultarAsientoReporte (queries.ts)", () => {
  it("lee el asiento con líneas, cuentas y documento origen", async () => {
    const supabase = stub({
      journal_entries: [
        {
          id: "JE1",
          entry_code: "A-2026-0001",
          entry_date: "2026-03-10",
          memo: "Venta",
          status: "asentado",
          source: "invoice",
          invoice_id: "I1",
          receipt_id: null,
          bill_id: null,
          supplier_payment_id: null,
          expense_id: null,
          deleted_at: null,
        },
      ],
      journal_lines: [
        { id: "L1", entry_id: "JE1", account_id: "ACC1", debit: 1160, credit: 0, line_memo: null },
        { id: "L2", entry_id: "JE1", account_id: "ACC2", debit: 0, credit: 1000, line_memo: null },
        { id: "L3", entry_id: "JE1", account_id: "ACC3", debit: 0, credit: 160, line_memo: null },
      ],
      accounts: [
        { id: "ACC1", code: "1.1.2", name: "Clientes" },
        { id: "ACC2", code: "4.5", name: "Ingresos" },
        { id: "ACC3", code: "2.1.5", name: "IVA" },
      ],
      invoices: [{ id: "I1", invoice_code: "NT-1" }],
      payment_receipts: [],
      supplier_bills: [],
      supplier_payments: [],
      expenses: [],
    });

    const detalle = await consultarAsientoReporte(supabase, "A-2026-0001");
    expect(detalle).not.toBeNull();
    expect(detalle!.entryCode).toBe("A-2026-0001");
    expect(detalle!.balanced).toBe(true);
    expect(detalle!.lines).toHaveLength(3);
    expect(detalle!.lines[0]).toMatchObject({
      accountCode: "1.1.2",
      accountName: "Clientes",
      debit: 1160,
    });
    expect(detalle!.origenes).toEqual([
      { label: "Nota de entrega NT-1", href: "/studio/facturacion/NT-1" },
    ]);
  });
});
