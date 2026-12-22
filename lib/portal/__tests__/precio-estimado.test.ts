/**
 * SDD-0734 · Precio estimado en el Portal.
 *
 * Cubre el orden de fuentes (snapshot congelado → tarifa del cliente → precio
 * público), la regla de sobrepeso de Ajustes, «Pendiente de medida», la factura
 * emitida que manda sobre el estimado, y el filtrado por tenant/markbox/cliente.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CLIENT_A,
  MARKBOX,
  TENANT_A,
  TENANT_B,
  portalDouble,
  type PortalDouble,
  type Row,
} from "./portal-tenant-double";
import { leerPrecioDeEnvio, leerPreciosDeCompra } from "../precio-estimado";

const h = vi.hoisted(() => ({
  publicRate: null as { per_cbm: number; min_charge: number | null; valid_until: null } | null,
  publicConfig: null as null | Record<string, number>,
  publicCities: [] as { id: string; label: string; km: number; casco: boolean }[],
  carrier: [] as {
    citySlug: string;
    priceUsdCbm: number;
    minChargeUsd: number | null;
    dispatchFrequencyDays: number | null;
    transitDays: string | null;
  }[],
}));

vi.mock("@/lib/public/rates-queries", async (original) => ({
  ...(await original<typeof import("@/lib/public/rates-queries")>()),
  getPublicCbmRate: async () => h.publicRate,
  getPublicCalculatorConfig: async () => h.publicConfig,
  getPublicCalculatorCities: async () => h.publicCities,
  getPublicCarrierTariffs: async () => h.carrier,
}));

const SCOPE_A = { tenantId: TENANT_A, clientId: CLIENT_A, markbox: MARKBOX };

function snapshotRow(id: string, receiptId: string, amount: number, source = "lista", extra: Row = {}): Row {
  return {
    id,
    tenant_id: TENANT_A,
    receipt_id: receiptId,
    shipment_id: null,
    client_id: CLIENT_A,
    client_markbox: MARKBOX,
    service: "consolidado_lcl",
    destination: "Valencia",
    source,
    rate_origin: null,
    rate_id: null,
    price_book_id: null,
    quote_id: null,
    discount_pct: null,
    per_cbm: 100,
    min_charge: 50,
    cbm: 2,
    weight_kg: 2500,
    included_kg_per_cbm: 1000,
    amount_to_invoice: amount,
    excess_weight_kg: 500,
    reason: null,
    frozen_at: "2026-12-20T12:00:00Z",
    frozen_by: null,
    superseded_at: null,
    superseded_by_id: null,
    ...extra,
  };
}

function receiptRow(id: string, extra: Row = {}): Row {
  return {
    id,
    tenant_id: TENANT_A,
    client_markbox: MARKBOX,
    prealerta_id: "p1",
    shipment_id: "sh-a",
    receipt_code: `WR-${id}`,
    received_at: "2026-12-20",
    boxes: 2,
    total_cbm: 2,
    total_weight_kg: 2500,
    destination_city: "Valencia",
    status: "consolidado",
    rate_pending_reason: null,
    deleted_at: null,
    ...extra,
  };
}

function envio(extra: Partial<Parameters<typeof leerPrecioDeEnvio>[0]["envio"]> = {}) {
  return {
    id: "sh-a",
    code: "ENV-0001",
    service: "consolidado_lcl" as const,
    destination: "Valencia",
    volumeM3: 2,
    weightKg: 2500,
    ...extra,
  };
}

function calcularSettings(pesoIncluido: number, recargo: number): Row {
  return {
    tenant_id: TENANT_A,
    peso_incluido_kg: pesoIncluido,
    recargo_excedente_kg: recargo,
    peso_max_envio_kg: 9000,
    descuento_valencia: 0,
    recargo_embalaje_especial: 50,
    recargo_bateria_mult: 1.5,
    threshold_casco_km: 200,
    tarifa_km_fuera_casco: 1,
    cbm_max_contenedor: 68,
    peso_max_contenedor_kg: 27000,
    updated_at: "2026-12-20T00:00:00Z",
    updated_by: null,
  };
}

beforeEach(() => {
  h.publicRate = null;
  h.publicConfig = null;
  h.publicCities = [];
  h.carrier = [];
});

function dbWith(tables: Record<string, Row[]>, rpc?: Record<string, unknown>): PortalDouble {
  return portalDouble({ tables, rpc });
}

describe("SDD-0734 · envío consolidado", () => {
  it("usa el snapshot congelado y no cambia si Ajustes cambia (no recalcula)", async () => {
    const db = dbWith({
      warehouse_receipts_cn: [receiptRow("r1")],
      shipment_rate_snapshots: [snapshotRow("s1", "r1", 321.45)],
      // Ajustes cambiados después de congelar: no deben alterar el monto.
      calculator_settings: [calcularSettings(800, 3)],
    });
    const precio = await leerPrecioDeEnvio({ admin: db.db, scope: SCOPE_A, envio: envio() });
    expect(precio).toEqual({
      estado: "estimado",
      montoUsd: 321.45,
      origen: "cliente",
      congelado: true,
    });
    expect(db.rpcCalls).toHaveLength(0);
    const filtros = db.on("shipment_rate_snapshots").map((op) => op.filters);
    expect(filtros.length).toBeGreaterThan(0);
    for (const f of filtros) {
      expect(f).toEqual(
        expect.arrayContaining([
          { column: "tenant_id", op: "eq", value: TENANT_A },
          { column: "client_markbox", op: "eq", value: MARKBOX },
          { column: "client_id", op: "eq", value: CLIENT_A },
        ]),
      );
    }
  });

  it("sin medida (CBM/peso) muestra «Pendiente de medida» y no inventa monto", async () => {
    const db = dbWith({
      warehouse_receipts_cn: [
        receiptRow("r1", { total_cbm: null, total_weight_kg: null }),
      ],
    });
    const precio = await leerPrecioDeEnvio({
      admin: db.db,
      scope: SCOPE_A,
      envio: envio({ volumeM3: null, weightKg: null }),
    });
    expect(precio).toEqual({ estado: "pendiente_medida" });
  });

  it("sin snapshot usa la tarifa del cliente antes que el precio público y aplica el sobrepeso de Ajustes", async () => {
    h.publicRate = { per_cbm: 900, min_charge: 50, valid_until: null };
    const db = dbWith({
      warehouse_receipts_cn: [receiptRow("r1", { total_weight_kg: 2500 })],
      calculator_settings: [calcularSettings(1000, 2)],
      aliados: [{ id: "ali1", tenant_id: TENANT_A, parent_aliado_id: null, deleted_at: null }],
      clients: [{ id: CLIENT_A, tenant_id: TENANT_A, aliado_id: "ali1", deleted_at: null }],
      price_books: [
        {
          id: "pb-cli",
          tenant_id: TENANT_A,
          aliado_id: "ali1",
          is_house: false,
          name: "Lista cliente",
          discount_pct: null,
          base_per_cbm: null,
          deleted_at: null,
        },
      ],
      rates: [
        {
          id: "rate-cli",
          tenant_id: TENANT_A,
          service: "consolidado_lcl",
          destination: "Valencia",
          per_cbm: 100,
          flat_rate: null,
          min_charge: 50,
          transit_days: null,
          valid_from: null,
          valid_until: null,
          is_public: false,
          status: "published",
          notes: null,
          price_book_id: "pb-cli",
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-01T00:00:00Z",
          deleted_at: null,
        },
      ],
    });
    const precio = await leerPrecioDeEnvio({ admin: db.db, scope: SCOPE_A, envio: envio() });
    // 2 CBM × $100 = 200; incluidos 2.000 kg, exceso 500 kg × $2 = 1.000.
    expect(precio).toEqual({
      estado: "estimado",
      montoUsd: 1200,
      origen: "cliente",
      congelado: false,
    });
    expect(db.rpcCalls.map((c) => c.name)).toContain("congelar_tarifa_recepcion_automatica");
  });

  it("sin tarifa del cliente cae al precio público con la regla de sobrepeso editada en Ajustes", async () => {
    h.publicRate = { per_cbm: 100, min_charge: 50, valid_until: null };
    const db = dbWith({
      warehouse_receipts_cn: [
        receiptRow("r1", {
          shipment_id: null,
          total_cbm: 2,
          total_weight_kg: 2500,
          destination_city: "Valencia",
        }),
      ],
      // Ajustes: 800 kg/CBM incluidos y $3/kg extra.
      calculator_settings: [calcularSettings(800, 3)],
    });
    const precio = await leerPrecioDeEnvio({
      admin: db.db,
      scope: SCOPE_A,
      envio: envio({
        service: "puerta_a_puerta_DDP",
        volumeM3: 2,
        weightKg: 2500,
      }),
    });
    // 2 × $100 = 200; incluidos 2×800 = 1.600 kg; exceso 900 kg × $3 = 2.700.
    expect(precio).toEqual({
      estado: "estimado",
      montoUsd: 2900,
      origen: "publico",
      congelado: false,
    });
  });

  it("snapshots parciales: usa el snapshot que existe y resuelve la otra recepción sin recalcular el envío entero", async () => {
    const db = dbWith({
      warehouse_receipts_cn: [
        receiptRow("r1"),
        receiptRow("r2", {
          total_cbm: 1,
          total_weight_kg: 500,
          destination_city: null,
        }),
      ],
      shipment_rate_snapshots: [snapshotRow("s1", "r1", 200)],
      // Si el código cayera al fallback del envío entero, este volumen/peso
      // daría un monto muy distinto al de los snapshots por recepción.
      calculator_settings: [calcularSettings(1000, 2)],
    });
    const precio = await leerPrecioDeEnvio({
      admin: db.db,
      scope: SCOPE_A,
      envio: envio({ volumeM3: 10, weightKg: 9999 }),
    });
    // Snapshot congelado de r1 ($200) + consolidado público de r2 (1 CBM × $580).
    expect(precio).toEqual({
      estado: "estimado",
      montoUsd: 780,
      origen: "cliente",
      congelado: false,
    });
  });

  it("recepción no estimable: no produce un monto equivocado con la medida del envío", async () => {
    const db = dbWith({
      warehouse_receipts_cn: [
        receiptRow("r1"),
        receiptRow("r2", { total_cbm: null, total_weight_kg: null }),
      ],
      shipment_rate_snapshots: [snapshotRow("s1", "r1", 200)],
    });
    const precio = await leerPrecioDeEnvio({
      admin: db.db,
      scope: SCOPE_A,
      envio: envio({ volumeM3: 2, weightKg: 2500 }),
    });
    // r2 no tiene medida: el envío queda pendiente y no se recalcula con 2/2500.
    expect(precio).toEqual({ estado: "pendiente_medida" });
  });

  it("recepción sin precio resoluble: devuelve sin precio y no cae al fallback del envío", async () => {
    const db = dbWith({
      warehouse_receipts_cn: [
        receiptRow("r1", { service: "puerta_a_puerta_DDP" }),
        receiptRow("r2", {
          total_cbm: 1,
          total_weight_kg: 500,
          destination_city: null,
        }),
      ],
      shipment_rate_snapshots: [snapshotRow("s1", "r1", 200)],
    });
    const precio = await leerPrecioDeEnvio({
      admin: db.db,
      scope: SCOPE_A,
      envio: envio({
        service: "puerta_a_puerta_DDP",
        destination: "Valencia",
        volumeM3: 2,
        weightKg: 2500,
      }),
    });
    expect(precio).toEqual({ estado: "sin_precio" });
  });

  it("factura emitida por la OV del recibo de China: muestra el monto real y no el estimado", async () => {
    const db = dbWith({
      warehouse_receipts_cn: [
        receiptRow("r1", { sales_order_id: "so-1", prealerta_id: null }),
      ],
      shipment_rate_snapshots: [snapshotRow("s1", "r1", 999)],
      invoices: [
        {
          id: "f-ov",
          invoice_code: "F-2026-0077",
          tenant_id: TENANT_A,
          client_markbox: MARKBOX,
          status: "emitida",
          currency: "USD",
          fx_rate: null,
          total_amount: 888.25,
          paid_amount: 0,
          shipment_id: null,
          shipment_code: null,
          sales_order_id: "so-1",
          lines: [],
          issued_at: "2026-12-21",
          deleted_at: null,
        },
      ],
    });
    const precio = await leerPrecioDeEnvio({ admin: db.db, scope: SCOPE_A, envio: envio() });
    expect(precio.estado).toBe("facturado");
    if (precio.estado === "facturado") {
      expect(precio.facturas.map((f) => f.code)).toEqual(["F-2026-0077"]);
      expect(precio.facturas[0].total).toBe(888.25);
    }
  });

  it("con factura emitida muestra el monto real y no el estimado (aunque el ítem del catálogo esté desactivado)", async () => {
    const db = dbWith({
      warehouse_receipts_cn: [receiptRow("r1")],
      shipment_rate_snapshots: [snapshotRow("s1", "r1", 999)],
      catalog_items: [{ id: "item-off", tenant_id: TENANT_A, deactivated_at: "2026-01-01T00:00:00Z" }],
      invoices: [
        {
          id: "f1",
          invoice_code: "F-2026-0001",
          tenant_id: TENANT_A,
          client_markbox: MARKBOX,
          status: "emitida",
          currency: "USD",
          fx_rate: null,
          total_amount: 1234.5,
          paid_amount: 0,
          shipment_id: "sh-a",
          shipment_code: "ENV-0001",
          sales_order_id: null,
          lines: [{ desc: "Flete", qty: 1, unitPrice: 1234.5, itemId: "item-off" }],
          issued_at: "2026-12-21",
          deleted_at: null,
        },
      ],
    });
    const precio = await leerPrecioDeEnvio({ admin: db.db, scope: SCOPE_A, envio: envio() });
    expect(precio.estado).toBe("facturado");
    if (precio.estado === "facturado") {
      expect(precio.facturas).toHaveLength(1);
      expect(precio.facturas[0]).toMatchObject({
        code: "F-2026-0001",
        total: 1234.5,
        currency: "USD",
      });
    }
    for (const f of db.on("invoices").map((op) => op.filters)) {
      expect(f).toEqual(
        expect.arrayContaining([
          { column: "tenant_id", op: "eq", value: TENANT_A },
          { column: "client_markbox", op: "eq", value: MARKBOX },
        ]),
      );
    }
  });

  it("no muestra filas de otro tenant con el mismo Shipping Mark", async () => {
    const db = dbWith({
      warehouse_receipts_cn: [
        receiptRow("r1", { total_cbm: null, total_weight_kg: null }),
        receiptRow("r-b", {
          tenant_id: TENANT_B,
          shipment_id: "sh-a",
          total_cbm: 2,
          total_weight_kg: 2500,
        }),
      ],
      shipment_rate_snapshots: [
        snapshotRow("s-b", "r1", 777, "lista", {
          tenant_id: TENANT_B,
          client_markbox: MARKBOX,
        }),
      ],
    });
    const precio = await leerPrecioDeEnvio({
      admin: db.db,
      scope: SCOPE_A,
      envio: envio({ volumeM3: null, weightKg: null }),
    });
    expect(precio).toEqual({ estado: "pendiente_medida" });
    for (const f of db.on("warehouse_receipts_cn").map((op) => op.filters)) {
      expect(f).toEqual(
        expect.arrayContaining([
          { column: "tenant_id", op: "eq", value: TENANT_A },
          { column: "client_markbox", op: "eq", value: MARKBOX },
        ]),
      );
    }
  });
});

describe("SDD-0734 · compra / recepción en China", () => {
  function compraTables(extra: Record<string, Row[]> = {}): Record<string, Row[]> {
    return {
      prealertas: [
        {
          id: "p1",
          tenant_id: TENANT_A,
          client_markbox: MARKBOX,
          sales_order_id: null,
          invoice_id: null,
          deleted_at: null,
        },
      ],
      warehouse_receipts_cn: [receiptRow("r1")],
      shipment_rate_snapshots: [snapshotRow("s1", "r1", 250, "publico")],
      ...extra,
    };
  }

  it("muestra el estimado de la recepción desde el snapshot congelado", async () => {
    const db = dbWith(compraTables());
    const res = await leerPreciosDeCompra({
      admin: db.db,
      scope: SCOPE_A,
      prealerta: { id: "p1", sales_order_id: null },
      recepciones: [{ id: "r1", cbm: 2, weightKg: 2500 }],
    });
    expect(res.facturado).toEqual([]);
    expect(res.porRecepcion.r1).toEqual({
      estado: "estimado",
      montoUsd: 250,
      origen: "publico",
      congelado: true,
    });
  });

  it("si falta la medida de la recepción queda «Pendiente de medida»", async () => {
    const db = dbWith({
      prealertas: compraTables().prealertas,
      warehouse_receipts_cn: [
        receiptRow("r1", { total_cbm: 2, total_weight_kg: null }),
      ],
    });
    const res = await leerPreciosDeCompra({
      admin: db.db,
      scope: SCOPE_A,
      prealerta: { id: "p1", sales_order_id: null },
      recepciones: [{ id: "r1", cbm: 2, weightKg: null }],
    });
    expect(res.porRecepcion.r1).toEqual({ estado: "pendiente_medida" });
  });

  it("con factura emitida de la compra muestra el monto real y no estima la recepción", async () => {
    const db = dbWith(
      compraTables({
        prealertas: [
          {
            id: "p1",
            tenant_id: TENANT_A,
            client_markbox: MARKBOX,
            sales_order_id: null,
            invoice_id: "f1",
            deleted_at: null,
          },
        ],
        invoices: [
          {
            id: "f1",
            invoice_code: "F-2026-0002",
            tenant_id: TENANT_A,
            client_markbox: MARKBOX,
            status: "pagada",
            currency: "USD",
            fx_rate: null,
            total_amount: 512.75,
            paid_amount: 512.75,
            shipment_id: "sh-a",
            shipment_code: "ENV-0001",
            sales_order_id: null,
            lines: [],
            issued_at: "2026-12-21",
            deleted_at: null,
          },
        ],
      }),
    );
    const res = await leerPreciosDeCompra({
      admin: db.db,
      scope: SCOPE_A,
      prealerta: { id: "p1", sales_order_id: null },
      recepciones: [{ id: "r1", cbm: 2, weightKg: 2500 }],
    });
    expect(res.porRecepcion).toEqual({});
    expect(res.facturado).toHaveLength(1);
    expect(res.facturado[0]).toMatchObject({
      code: "F-2026-0002",
      total: 512.75,
      currency: "USD",
    });
  });
});
