/**
 * SDD-0734 · Detalle de una compra: precio estimado de cada recepción en China
 * (o monto real facturado / «Pendiente de medida»).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import {
  CLIENT_A,
  MARKBOX,
  TENANT_A,
  portalDouble,
  type PortalDouble,
  type Row,
} from "@/lib/portal/__tests__/portal-tenant-double";

const h = vi.hoisted(() => ({
  admin: null as unknown as PortalDouble,
  recepcion: {
    recepciones: [] as unknown[],
    cajasRecibidas: 0,
    cbmTotal: null as number | null,
    pesoTotal: null as number | null,
    primeraRecepcion: null as string | null,
  },
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({ cliente: "sesion" }) }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => h.admin.db }));
vi.mock("@/lib/portal/portal-queries", () => ({
  getPortalClientPrincipal: async () => ({
    userId: "u1",
    tenantId: TENANT_A,
    client: { id: CLIENT_A, markbox: MARKBOX, name: "Cliente sintético A" },
  }),
}));
vi.mock("@/lib/studio/prealertas/queries", () => ({
  getPrealertaByCode: async () => ({
    id: "pre-a",
    code: "PA-0001",
    status: "recibida",
    description: "Lámparas de escritorio",
    boxes: 4,
    supplier_id: null,
    tracking_cn: null,
    est_value_usd: null,
    created_at: "2026-10-01T12:00:00Z",
    client_note: null,
    sales_order_id: null,
  }),
  listPredeclaredBoxes: async () => [],
  listPrealertaServiceRequests: async () => [],
  listSuppliers: async () => [],
}));
vi.mock("@/lib/portal/purchase-reception-queries", async (original) => ({
  ...(await original<typeof import("@/lib/portal/purchase-reception-queries")>()),
  listarRecepcionesDeCompra: async () => h.recepcion,
}));
vi.mock("@/lib/portal/packing-list-queries", async (original) => ({
  ...(await original<typeof import("@/lib/portal/packing-list-queries")>()),
  obtenerPackingListDeCompra: async () => null,
}));
vi.mock("@/lib/portal/portal-avisos-queries", () => ({ listMyPortalAvisos: async () => [] }));
vi.mock("@/lib/portal/tracking-en-construccion", () => ({ TRACKING_EN_CONSTRUCCION: false }));

import PortalPurchaseDetailPage from "../page";

function recepcionItem(extra: Row = {}): Row {
  return {
    id: "r1",
    receiptCode: "WR-CN-0042",
    receivedAt: "2026-12-20",
    boxes: 4,
    cbm: 2,
    weightKg: 2500,
    status: "pendiente_consolidacion",
    supplierName: null,
    enEmbarque: false,
    fotos: [],
    ...extra,
  };
}

function tablas(extra: Record<string, Row[]> = {}): Record<string, Row[]> {
  return {
    prealertas: [
      {
        id: "pre-a",
        tenant_id: TENANT_A,
        client_markbox: MARKBOX,
        invoice_id: null,
        sales_order_id: null,
        deleted_at: null,
      },
    ],
    warehouse_receipts_cn: [
      {
        id: "r1",
        tenant_id: TENANT_A,
        client_markbox: MARKBOX,
        prealerta_id: "pre-a",
        shipment_id: null,
        total_cbm: 2,
        total_weight_kg: 2500,
        destination_city: "Valencia",
        deleted_at: null,
      },
    ],
    shipment_rate_snapshots: [
      {
        id: "s1",
        tenant_id: TENANT_A,
        receipt_id: "r1",
        client_id: CLIENT_A,
        client_markbox: MARKBOX,
        service: "puerta_a_puerta_DDP",
        destination: "Valencia",
        source: "lista",
        per_cbm: 100,
        min_charge: 50,
        cbm: 2,
        weight_kg: 2500,
        included_kg_per_cbm: 1000,
        amount_to_invoice: 321.45,
        excess_weight_kg: 500,
        frozen_at: "2026-12-20T12:00:00Z",
        superseded_at: null,
        ...extra.shipment_rate_snapshots?.[0],
      },
    ],
    ...extra,
  };
}

beforeEach(() => {
  h.recepcion = {
    recepciones: [recepcionItem()],
    cajasRecibidas: 4,
    cbmTotal: 2,
    pesoTotal: 2500,
    primeraRecepcion: "2026-12-20",
  };
  h.admin = portalDouble({ tables: tablas() });
});
afterEach(cleanup);

describe("SDD-0734 · detalle de la compra", () => {
  it("muestra el estimado de la recepción desde el snapshot", async () => {
    render(
      await PortalPurchaseDetailPage({ params: Promise.resolve({ code: "PA-0001" }) }),
    );
    const caja = screen.getByTestId("portal-precio-estimado");
    expect(caja).toHaveTextContent("Estimado");
    expect(caja).toHaveTextContent("USD 321,45");
  });

  it("sin medida en la recepción muestra «Pendiente de medida»", async () => {
    h.recepcion = {
      ...h.recepcion,
      recepciones: [recepcionItem({ cbm: null, weightKg: null })],
    };
    h.admin = portalDouble({
      tables: {
        ...tablas(),
        warehouse_receipts_cn: [
          {
            id: "r1",
            tenant_id: TENANT_A,
            client_markbox: MARKBOX,
            prealerta_id: "pre-a",
            shipment_id: null,
            total_cbm: null,
            total_weight_kg: null,
            destination_city: null,
            deleted_at: null,
          },
        ],
        shipment_rate_snapshots: [],
      },
    });
    render(
      await PortalPurchaseDetailPage({ params: Promise.resolve({ code: "PA-0001" }) }),
    );
    expect(screen.getByTestId("portal-precio-pendiente-medida")).toHaveTextContent(
      "Pendiente de medida",
    );
  });

  it("con factura emitida muestra el monto real de la compra y no el estimado", async () => {
    h.admin = portalDouble({
      tables: {
        ...tablas(),
        prealertas: [
          {
            id: "pre-a",
            tenant_id: TENANT_A,
            client_markbox: MARKBOX,
            invoice_id: "f1",
            sales_order_id: null,
            deleted_at: null,
          },
        ],
        invoices: [
          {
            id: "f1",
            invoice_code: "F-2026-0009",
            tenant_id: TENANT_A,
            client_markbox: MARKBOX,
            status: "emitida",
            currency: "USD",
            fx_rate: null,
            total_amount: 512.75,
            paid_amount: 0,
            shipment_id: null,
            shipment_code: null,
            sales_order_id: null,
            lines: [],
            issued_at: "2026-12-21",
            deleted_at: null,
          },
        ],
      },
    });
    render(
      await PortalPurchaseDetailPage({ params: Promise.resolve({ code: "PA-0001" }) }),
    );
    const caja = screen.getByTestId("portal-precio-facturado");
    expect(caja).toHaveTextContent("F-2026-0009");
    expect(caja).toHaveTextContent("USD 512,75");
    expect(screen.queryByTestId("portal-precio-estimado")).toBeNull();
  });
});
