import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  consultarComprasPorProducto,
  consultarComprasPorProveedor,
} from "../queries";
import {
  CLAVE_SIN_PRODUCTO,
  claveProductoDescripcion,
  type FiltrosCompras,
} from "../compras";

type Row = Record<string, unknown>;
type StubOptions = {
  failSelect?: (
    table: string,
    cols: string,
  ) => { code?: string | null; message: string } | null;
};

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

const FILTROS: FiltrosCompras = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  proveedor: null,
  producto: null,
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
    purchase_orders: [
      {
        id: "o1",
        purchase_order_code: "OC-001",
        client_markbox: "DTD-001",
        supplier_id: "cn1",
        supplier_name: "Proveedor Chino",
        status: "facturada",
        total_cost_usd: 200,
        bill_id: "b1",
        created_at: "2026-03-02T15:00:00Z",
        deleted_at: null,
      },
    ],
    purchase_order_items: [
      { id: "it1", purchase_order_id: "o1", description: "Flete maritimo", qty: 2, unit_cost_usd: 50, position: 0 },
      { id: "it2", purchase_order_id: "o1", description: "Embalaje", qty: 1, unit_cost_usd: 100, position: 1 },
    ],
    supplier_bills: [
      {
        id: "b1",
        bill_code: "CXP-001",
        supplier_id: "p1",
        supplier_name: "Proveedor Uno",
        concept: "Compra",
        expense_account_id: "g61",
        currency: "USD",
        fx_rate: null,
        total_amount: 200,
        paid_amount: 80,
        status: "parcial",
        issue_date: "2026-03-03",
        due_date: "2026-04-03",
        shipment_id: null,
        consolidation_id: null,
        cost_category: null,
        expense_id: null,
        purchase_order_id: "o1",
        journal_entry_id: null,
        created_at: "2026-03-03T12:00:00Z",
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
        amount: 80,
        currency: "USD",
        fx_rate: null,
        paid_at: "2026-03-15",
        deleted_at: null,
        journal_entry_id: null,
      },
    ],
    suppliers: [
      { id: "p1", supplier_code: "PRV-0001", name: "Proveedor Uno", deleted_at: null },
    ],
    suppliers_cn: [
      { id: "cn1", name: "Proveedor Chino", deleted_at: null },
    ],
    accounts: [
      cuentaRow("g61", "6.1", "Fletes", "G"),
      cuentaRow("g62", "6.2", "Servicios", "G"),
    ],
    journal_entries: [
      {
        id: "je1",
        entry_code: "AS-1",
        entry_date: "2026-03-03",
        status: "asentado",
        deleted_at: null,
        source: "supplier_bill",
        invoice_id: null,
        receipt_id: null,
        bill_id: "b1",
        supplier_payment_id: null,
        expense_id: null,
      },
    ],
    journal_lines: [],
  };
}

describe("SDD-0754 · lectores de compras", () => {
  it("lee OC, ítems, CxP, pagos y gastos con sesión y calcula por proveedor y producto", async () => {
    const r = await consultarComprasPorProveedor(stub(tablasBase()), FILTROS);
    expect(r.resultado.totales).toMatchObject({
      ordenadoUsd: 200,
      causadoUsd: 200,
      pagadoUsd: 80,
      pendienteUsd: 120,
      gastoDirectoUsd: 30,
      costoUsd: 230,
    });
    const chino = r.resultado.grupos.find((g) => g.key === "cn:cn1")!;
    expect(chino.label).toBe("Proveedor Chino");
    expect(chino.cxp[0]).toMatchObject({ codigo: "CXP-001", asientoCodigo: "AS-1", montoUsd: 200 });
    expect(r.opciones.proveedores.map((p) => p.value)).toEqual(
      expect.arrayContaining(["cn:cn1", "p:p1"]),
    );
    expect(r.opciones.productos.map((p) => p.value)).toEqual(
      expect.arrayContaining([claveProductoDescripcion("Flete maritimo"), claveProductoDescripcion("Embalaje"), CLAVE_SIN_PRODUCTO]),
    );

    const prod = await consultarComprasPorProducto(stub(tablasBase()), FILTROS);
    expect(prod.resultado.dimension).toBe("producto");
    const flete = prod.resultado.grupos.find((g) => g.key === claveProductoDescripcion("Flete maritimo"))!;
    expect(flete.actual).toMatchObject({ ordenadoUsd: 100, causadoUsd: 100 });
  });

  it("degrada de forma conocida si falta purchase_order_id o suppliers_cn y avisa", async () => {
    const parcial = stub(tablasBase(), {
      failSelect: (table, cols) => {
        if (table === "supplier_bills" && cols.includes("purchase_order_id")) {
          return { code: "42703", message: 'column "purchase_order_id" of relation "supplier_bills" does not exist' };
        }
        if (table === "suppliers_cn") {
          return { code: "42P01", message: 'relation "suppliers_cn" does not exist' };
        }
        return null;
      },
    });
    const r = await consultarComprasPorProveedor(parcial, FILTROS);
    expect(r.resultado.totales).toMatchObject({
      ordenadoUsd: 200,
      causadoUsd: 200,
      pagadoUsd: 80,
      pendienteUsd: 120,
      costoUsd: 230,
    });
    expect(r.resultado.advertencias.join(" ")).toContain("vínculo CxP–OC");
    // Sin purchase_order_id la CxP queda con el proveedor de la CxP y no con la OC.
    expect(r.resultado.grupos.some((g) => g.key === "p:p1")).toBe(true);
  });

  it("propaga errores desconocidos y no los convierte en ceros", async () => {
    const caido = stub(tablasBase(), {
      failSelect: (table) =>
        table === "purchase_orders"
          ? { code: "500", message: "permission denied for table purchase_orders" }
          : null,
    });
    await expect(consultarComprasPorProveedor(caido, FILTROS)).rejects.toThrow(/permission denied/);

    const caidoGastos = stub(tablasBase(), {
      failSelect: (table) =>
        table === "expenses"
          ? { code: "500", message: "permission denied for table expenses" }
          : null,
    });
    await expect(consultarComprasPorProducto(caidoGastos, FILTROS)).rejects.toThrow(/permission denied/);
  });
});
