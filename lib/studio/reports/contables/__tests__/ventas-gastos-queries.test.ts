import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  consultarGastosPorCuenta,
  consultarGastosPorProveedor,
  consultarIngresosPorCliente,
  consultarVentasPorCliente,
  consultarVentasPorProducto,
} from "../queries";
import type { FiltrosGastos } from "../gastos";
import type { FiltrosVentas } from "../ventas";

type Row = Record<string, unknown>;
type StubOptions = {
  failSelect?: (
    table: string,
    cols: string,
  ) => { code?: string | null; message: string } | null;
};

/**
 * Doble chainable y paginado de SupabaseClient, con proyección de columnas
 * (como PostgREST), filtros `is`, `eq`, `in`, `gte`, `lte`, `not`, `order`,
 * `range` y `maybeSingle`.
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

const FILTROS_VENTAS: FiltrosVentas = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  cliente: null,
  contenedor: null,
  moneda: "USD",
  tasa: null,
};

const FILTROS_GASTOS: FiltrosGastos = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  proveedor: null,
  cuenta: null,
  contenedor: null,
  moneda: "USD",
  tasa: null,
};

function cuentaRow(id: string, code: string, name: string, type: string): Row {
  return {
    id,
    tenant_id: "tenant-sintetico",
    code,
    name,
    type,
    parent_id: null,
    qbo_type: null,
    subtype: null,
    is_postable: true,
    notes: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function tablasBase(): Record<string, Row[]> {
  return {
    consolidations: [],
    consolidation_items: [],
    shipments: [],
    clients: [
      { id: "c1", markbox: "DTD-001", name: "Alfa Cargo", merged_into_client_id: null, deleted_at: null },
      { id: "c2", markbox: "DTD-002", name: "Alfa Viejo", merged_into_client_id: "c1", deleted_at: "2026-01-01T00:00:00Z" },
    ],
    invoices: [
      {
        id: "f1",
        tenant_id: "tenant-sintetico",
        invoice_code: "ND-001",
        client_markbox: "DTD-002",
        client_name: "Alfa Viejo",
        shipment_id: null,
        shipment_code: null,
        currency: "USD",
        fx_rate: null,
        base_amount: 100,
        iva_amount: 16,
        total_amount: 116,
        status: "emitida",
        issued_at: "2026-03-10",
        due_date: null,
        paid_amount: 50,
        lines: [{ itemId: "i1", desc: "Flete", qty: 1, unitPrice: 100 }],
        created_at: "2026-03-10T12:00:00Z",
        deleted_at: null,
      },
    ],
    payment_receipts: [
      {
        id: "r1",
        receipt_code: "RC-001",
        invoice_id: "f1",
        amount: 50,
        currency: "USD",
        fx_rate: null,
        received_at: "2026-03-15",
        deleted_at: null,
        journal_entry_id: null,
        payment_report_id: null,
      },
    ],
    referrals: [],
    payment_reports: [],
    invoice_catalog: [
      { id: "i1", code: "FLETE", name: "Flete marítimo", kind: "Flete", unit: "m³", account_id: "a1", deactivated_at: null },
    ],
    suppliers: [
      { id: "p1", supplier_code: "PRV-0001", name: "Proveedor Uno", deleted_at: null },
    ],
    supplier_bills: [
      {
        id: "b1",
        bill_code: "CXP-001",
        supplier_id: "p1",
        supplier_name: "Proveedor Uno",
        concept: "Flete",
        expense_account_id: "g61",
        currency: "USD",
        fx_rate: null,
        total_amount: 100,
        paid_amount: 40,
        status: "parcial",
        issue_date: "2026-03-05",
        due_date: "2026-04-05",
        shipment_id: null,
        consolidation_id: null,
        cost_category: null,
        expense_id: null,
        journal_entry_id: null,
        created_at: "2026-03-05T12:00:00Z",
        deleted_at: null,
      },
    ],
    expenses: [
      {
        id: "e1",
        expense_code: "EXP-001",
        amount: 30,
        currency: "USD",
        amount_usd: 30,
        fx_rate: null,
        category: "otro",
        scope: "external",
        shipment_id: null,
        expense_consolidation_id: null,
        expense_client_id: null,
        supplier_id: "p1",
        supplier_bill_id: null,
        billing_mode: "paid",
        account_id: "g61",
        occurred_at: "2026-03-08T15:00:00Z",
        deleted_at: null,
      },
    ],
    supplier_payments: [
      {
        id: "pay1",
        payment_code: "OP-001",
        bill_id: "b1",
        supplier_id: "p1",
        supplier_name: "Proveedor Uno",
        amount: 40,
        currency: "USD",
        fx_rate: null,
        paid_at: "2026-03-15",
        deleted_at: null,
        journal_entry_id: null,
      },
    ],
    accounts: [
      cuentaRow("g61", "6.1", "Fletes", "G"),
      cuentaRow("i45", "4.5", "Ventas", "I"),
    ],
    journal_entries: [
      { id: "je1", entry_code: "AS-1", entry_date: "2026-03-20", status: "asentado", deleted_at: null, source: "manual", invoice_id: null, receipt_id: null, bill_id: null, supplier_payment_id: null, expense_id: null },
    ],
    journal_lines: [
      { id: "jl1", entry_id: "je1", account_id: "i45", debit: 0, credit: 250, line_memo: null },
    ],
  };
}

describe("SDD-0749 · lectores de ventas", () => {
  it("consulta ventas por cliente con sesión y opciones de clientes fusionados", async () => {
    const consulta = await consultarVentasPorCliente(stub(tablasBase()), FILTROS_VENTAS);
    expect(consulta.resultado.totales.facturadoBaseUsd).toBe(100);
    expect(consulta.resultado.grupos).toHaveLength(1);
    expect(consulta.resultado.grupos[0].key).toBe("DTD-001");
    expect(consulta.opciones.clientes.map((c) => c.value)).toContain("DTD-001");
    expect(consulta.opciones.clientes.map((c) => c.value)).not.toContain("DTD-002");
  });

  it("degrada si falta invoice_catalog y propaga errores desconocidos", async () => {
    const sinCatalogo = stub(tablasBase(), {
      failSelect: (table) =>
        table === "invoice_catalog"
          ? { code: "42P01", message: 'relation "invoice_catalog" does not exist' }
          : null,
    });
    const consulta = await consultarVentasPorProducto(sinCatalogo, FILTROS_VENTAS);
    expect(consulta.resultado.totales.baseUsd).toBe(100);
    expect(consulta.resultado.grupos[0].key).toBe("item:i1");
    expect(consulta.resultado.grupos[0].nombre).toBe("Ítem i1");

    const caido = stub(tablasBase(), {
      failSelect: (table) => (table === "invoices" ? { message: "network timeout" } : null),
    });
    await expect(consultarVentasPorCliente(caido, FILTROS_VENTAS)).rejects.toThrow(/network timeout/);
  });

  it("consulta ingresos por cliente conciliando contra el ingreso del P&L del mayor", async () => {
    const consulta = await consultarIngresosPorCliente(stub(tablasBase()), FILTROS_VENTAS);
    expect(consulta.resultado.conciliado).toBe(true);
    expect(consulta.resultado.ingresoPnlUsd).toBe(250);
    expect(consulta.resultado.totalAtribuidoUsd).toBe(100);
    expect(consulta.resultado.sinClienteUsd).toBe(150);
    expect(consulta.resultado.totalConciliadoUsd).toBe(250);
    expect(consulta.resultado.diferenciaUsd).toBe(0);
  });
});

describe("SDD-0749 · lectores de gastos", () => {
  it("lee y calcula gastos por proveedor y por cuenta con sesión", async () => {
    const r = await consultarGastosPorProveedor(stub(tablasBase()), FILTROS_GASTOS);
    expect(r.resultado.totales).toMatchObject({
      causadoUsd: 100,
      pagadoUsd: 40,
      gastoDirectoUsd: 30,
      costoUsd: 130,
    });
    expect(r.opciones.proveedores.map((p) => p.value)).toContain("p1");
    expect(r.opciones.cuentas.map((c) => c.value)).toContain("g61");

    const rc = await consultarGastosPorCuenta(stub(tablasBase()), FILTROS_GASTOS);
    expect(rc.resultado.dimension).toBe("cuenta");
    expect(rc.resultado.grupos.some((g) => g.key === "g61")).toBe(true);
  });

  it("degrada de forma conocida si faltan columnas opcionales de 0604 y 0580", async () => {
    const parcial = stub(tablasBase(), {
      failSelect: (table, cols) => {
        if (table === "expenses" && cols.includes("billing_mode")) {
          return { code: "42703", message: 'column "billing_mode" of relation "expenses" does not exist' };
        }
        if (table === "supplier_bills" && cols.includes("expense_id")) {
          return { code: "42703", message: 'column "expense_id" of relation "supplier_bills" does not exist' };
        }
        return null;
      },
    });
    const r = await consultarGastosPorProveedor(parcial, FILTROS_GASTOS);
    expect(r.resultado.totales.causadoUsd).toBe(100);
    expect(r.resultado.totales.pagadoUsd).toBe(40);
    expect(r.resultado.totales.gastoDirectoUsd).toBe(30);
    expect(r.resultado.advertencias.join(" ")).toContain("columnas opcionales");
  });

  it("propaga errores desconocidos en gastos y no los convierte en ceros", async () => {
    const caido = stub(tablasBase(), {
      failSelect: (table) =>
        table === "expenses" ? { code: "500", message: "permission denied for table expenses" } : null,
    });
    await expect(consultarGastosPorProveedor(caido, FILTROS_GASTOS)).rejects.toThrow(/permission denied/);
  });
});
