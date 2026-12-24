import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { consultarSaldosPorCliente, consultarSaldosPorProveedor } from "../queries";
import type { FiltrosSaldos } from "../saldos";

type Row = Record<string, unknown>;
type StubOptions = {
  failSelect?: (
    table: string,
    cols: string,
  ) => { code?: string | null; message: string } | null;
};

/**
 * Doble chainable y paginado de SupabaseClient con proyección de columnas
 * (como PostgREST), filtros y paginación real por `range`.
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
        not(col: string, op: string, val: unknown) {
          if (op === "is" && val === null) rows = rows.filter((r) => r[col] != null);
          return chain;
        },
        order() {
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
      };
      return chain;
    },
  } as unknown as SupabaseClient;
}

const FILTROS: FiltrosSaldos = {
  corte: "2026-03-31",
  corteAnterior: "2026-02-28",
  cliente: null,
  proveedor: null,
  contenedor: null,
  moneda: "USD",
  tasa: null,
};

function tablasBase(): Record<string, Row[]> {
  return {
    consolidations: [
      { id: "C1", ref: "DTD-CONSOL-1", container_no: "MSCU1", status: "arribado", deleted_at: null },
    ],
    consolidation_items: [
      { id: "it1", consolidation_id: "C1", shipment_id: "S1", cbm: 10 },
    ],
    shipments: [
      {
        id: "S1",
        code: "S-1",
        client_markbox: "DTD-0001",
        client_name: "Alfa Cargo",
        deleted_at: null,
      },
    ],
    clients: [
      { id: "CLI-1", markbox: "DTD-0001", name: "Alfa Cargo", merged_into_client_id: null, deleted_at: null },
      { id: "CLI-2", markbox: "DTD-0002", name: "Alfa Viejo", merged_into_client_id: "CLI-1", deleted_at: "2026-01-01T00:00:00Z" },
    ],
    invoices: [
      {
        id: "F1",
        tenant_id: "tenant-sintetico",
        invoice_code: "ND-1",
        client_markbox: "DTD-0001",
        client_name: "Alfa Cargo",
        shipment_id: "S1",
        shipment_code: "S-1",
        currency: "USD",
        fx_rate: null,
        base_amount: 300,
        iva_amount: 0,
        total_amount: 300,
        status: "emitida",
        issued_at: "2026-02-10",
        due_date: "2026-03-10",
        paid_amount: 0,
        lines: [],
        created_at: "2026-02-10T12:00:00Z",
        deleted_at: null,
      },
      {
        id: "F2",
        tenant_id: "tenant-sintetico",
        invoice_code: "ND-2",
        client_markbox: "DTD-0002",
        client_name: "Alfa Viejo",
        shipment_id: null,
        shipment_code: null,
        currency: "USD",
        fx_rate: null,
        base_amount: 200,
        iva_amount: 0,
        total_amount: 200,
        status: "emitida",
        issued_at: "2026-03-05",
        due_date: "2026-04-05",
        paid_amount: 0,
        lines: [],
        created_at: "2026-03-05T12:00:00Z",
        deleted_at: null,
      },
    ],
    payment_receipts: [],
    referrals: [],
    payment_reports: [],
    suppliers: [
      { id: "SUP1", supplier_code: "PRV-0001", name: "Proveedor Uno", deleted_at: null },
      { id: "SUP4", supplier_code: "PRV-0004", name: "Proveedor Sin Saldo", deleted_at: null },
    ],
    supplier_bills: [
      {
        id: "B1",
        tenant_id: "tenant-sintetico",
        bill_code: "CXP-1",
        supplier_id: "SUP1",
        supplier_name: "Proveedor Uno",
        concept: "Flete",
        currency: "USD",
        fx_rate: null,
        total_amount: 400,
        paid_amount: 0,
        status: "pendiente",
        issue_date: "2026-02-01",
        due_date: "2026-03-01",
        shipment_id: "S1",
        consolidation_id: null,
        cost_category: "freight",
        journal_entry_id: null,
        created_at: "2026-02-01T12:00:00Z",
        deleted_at: null,
      },
    ],
    supplier_payments: [],
    journal_entries: [],
  };
}

describe("SDD-0756 · lectores de Saldos", () => {
  it("consulta saldos por cliente con RLS y resuelve clientes fusionados", async () => {
    const consulta = await consultarSaldosPorCliente(stub(tablasBase()), FILTROS);
    expect(consulta.resultado.grupos).toHaveLength(1);
    const alfa = consulta.resultado.grupos[0];
    expect(alfa.key).toBe("DTD-0001");
    expect(alfa.saldoUsd).toBe(500); // F1 vigente + F2 del markbox viejo fusionado
    expect(alfa.anteriorUsd).toBe(300);
    expect(consulta.resultado.totales.saldoUsd).toBe(500);
    expect(consulta.opciones.clientes.map((c) => c.value)).toEqual(["DTD-0001"]);
    expect(consulta.opciones.contenedores).toEqual([
      { value: "C1", label: "DTD-CONSOL-1 · MSCU1" },
    ]);
    expect(consulta.opciones.proveedores).toEqual([]);
  });

  it("filtra saldos por cliente viejo fusionado y por contenedor", async () => {
    const porViejo = await consultarSaldosPorCliente(
      stub(tablasBase()),
      { ...FILTROS, cliente: "DTD-0002" },
    );
    expect(porViejo.resultado.grupos).toHaveLength(1);
    expect(porViejo.resultado.grupos[0].key).toBe("DTD-0001");

    const porContenedor = await consultarSaldosPorCliente(
      stub(tablasBase()),
      { ...FILTROS, contenedor: "C1" },
    );
    // F1 es del embarque S1 (contenedor C1); F2 no tiene embarque y queda fuera.
    expect(porContenedor.resultado.totales.saldoUsd).toBe(300);
    expect(porContenedor.resultado.grupos[0].documentosConTasa.map((d) => d.codigo)).toEqual([
      "ND-1",
    ]);
  });

  it("consulta saldos por proveedor con catálogo y grupos del Aging", async () => {
    const consulta = await consultarSaldosPorProveedor(stub(tablasBase()), FILTROS);
    expect(consulta.resultado.grupos).toHaveLength(1);
    expect(consulta.resultado.grupos[0].key).toBe("SUP1");
    expect(consulta.resultado.grupos[0].saldoUsd).toBe(400);
    expect(consulta.opciones.proveedores.map((p) => p.value)).toEqual(["SUP4", "SUP1"]);
    expect(consulta.opciones.clientes).toEqual([]);

    const filtrado = await consultarSaldosPorProveedor(
      stub(tablasBase()),
      { ...FILTROS, proveedor: "SUP1" },
    );
    expect(filtrado.resultado.totales.saldoUsd).toBe(400);
  });

  it("degrada solo ante ausencia conocida de la tabla de proveedores", async () => {
    const supabase = stub(tablasBase(), {
      failSelect: (table) =>
        table === "suppliers"
          ? { code: "42P01", message: 'relation "public.suppliers" does not exist' }
          : null,
    });
    const consulta = await consultarSaldosPorProveedor(supabase, FILTROS);
    expect(consulta.resultado.totales.saldoUsd).toBe(400);
    expect(consulta.opciones.proveedores).toEqual([{ value: "SUP1", label: "Proveedor Uno" }]);
  });

  it("propaga con contexto un error inesperado en proveedores", async () => {
    const supabase = stub(tablasBase(), {
      failSelect: (table) =>
        table === "suppliers"
          ? { code: "42501", message: "permission denied for table suppliers" }
          : null,
    });
    await expect(consultarSaldosPorProveedor(supabase, FILTROS)).rejects.toThrow(
      /Proveedores \(suppliers\) \[42501\]: permission denied/i,
    );
  });

  it("propaga un error de lectura en facturas sin calcular ceros", async () => {
    const supabase = stub(tablasBase(), {
      failSelect: (table) =>
        table === "invoices"
          ? { code: "57014", message: "canceling statement due to statement timeout" }
          : null,
    });
    await expect(consultarSaldosPorCliente(supabase, FILTROS)).rejects.toThrow(
      /statement timeout/i,
    );
  });

  it("degrada la columna de fusión ausente sin romper el reporte", async () => {
    const tablas = tablasBase();
    tablas.clients = [
      { id: "CLI-1", markbox: "DTD-0001", name: "Alfa Cargo", deleted_at: null },
    ];
    const supabase = stub(tablas, {
      failSelect: (table, cols) =>
        table === "clients" && cols.includes("merged_into_client_id")
          ? { code: "42703", message: "column clients.merged_into_client_id does not exist" }
          : null,
    });
    const consulta = await consultarSaldosPorCliente(supabase, FILTROS);
    expect(consulta.resultado.totales.saldoUsd).toBe(500);
    expect(consulta.opciones.clientes.some((c) => c.value === "DTD-0001")).toBe(true);
  });
});
