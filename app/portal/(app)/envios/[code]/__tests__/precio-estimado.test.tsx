/**
 * SDD-0734 · El detalle del envío muestra el precio estimado (o el monto real
 * de la factura / «Pendiente de medida») en «Detalle de la carga».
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
  envio: null as unknown as Record<string, unknown>,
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
  getMyShipment: async (_db: unknown, code: string) => ({ ...h.envio, code }),
}));
vi.mock("@/lib/studio/notifications/portal-visibility-queries", () => ({
  getHiddenPortalStatusesForPortal: async () => new Set(),
}));
vi.mock("@/lib/portal/shipment-events-queries", () => ({
  listMyShipmentEvents: async () => [],
  stepDatesFromEvents: () => ({}),
}));
vi.mock("@/lib/studio/notifications/notification-history-queries", () => ({
  listShipmentNotificationHistory: async () => [],
}));
vi.mock("@/lib/portal/demo", () => ({ showShipmentAcceptanceCta: () => false }));
vi.mock("@/lib/portal/portal-legal-queries", () => ({
  getPendingAcceptanceForShipment: async () => null,
}));
vi.mock("@/lib/studio/shipment-document-queries", () => ({
  listShipmentDocuments: async () => [],
  signDocumentUrls: async () => ({}),
}));
vi.mock("@/lib/studio/naviera-tracking/queries", () => ({
  getShipmentNaviera: async () => null,
  getShipmentTrackingSnapshot: async () => null,
}));
vi.mock("@/lib/studio/tracking-manual-queries", () => ({
  getPublishedTrackingPlanForShipment: async () => null,
}));

import PortalShipmentDetailPage from "../page";

function envio(extra: Record<string, unknown> = {}) {
  return {
    id: "sh-a",
    code: "ENV-0001",
    service: "consolidado_lcl",
    status: "in_transit",
    origin: "Yiwu",
    destination: "Valencia",
    volumeM3: 2,
    weightKg: 2500,
    arrivedDestinationAt: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-02T00:00:00.000Z",
    ...extra,
  };
}

function recepcion(extra: Row = {}): Row {
  return {
    id: "r1",
    tenant_id: TENANT_A,
    client_markbox: MARKBOX,
    shipment_id: "sh-a",
    total_cbm: 2,
    total_weight_kg: 2500,
    destination_city: "Valencia",
    deleted_at: null,
    ...extra,
  };
}

function snapshot(extra: Row = {}): Row {
  return {
    id: "s1",
    tenant_id: TENANT_A,
    receipt_id: "r1",
    client_id: CLIENT_A,
    client_markbox: MARKBOX,
    service: "consolidado_lcl",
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
    deleted_at: null,
    superseded_at: null,
    ...extra,
  };
}

beforeEach(() => {
  h.envio = envio();
  h.admin = portalDouble({
    tables: {
      warehouse_receipts_cn: [recepcion()],
      shipment_rate_snapshots: [snapshot()],
    },
  });
});
afterEach(cleanup);

describe("SDD-0734 · detalle del envío", () => {
  it("sin factura muestra el estimado con la etiqueta «Estimado»", async () => {
    render(await PortalShipmentDetailPage({ params: Promise.resolve({ code: "ENV-0001" }) }));
    const caja = screen.getByTestId("portal-precio-estimado");
    expect(caja).toHaveTextContent("Estimado");
    expect(caja).toHaveTextContent("USD 321,45");
    expect(caja).toHaveTextContent(/no un cargo ni un saldo/i);
  });

  it("sin medida muestra «Pendiente de medida»", async () => {
    h.envio = envio({ volumeM3: null, weightKg: null });
    h.admin = portalDouble({
      tables: {
        warehouse_receipts_cn: [
          recepcion({ total_cbm: null, total_weight_kg: null }),
        ],
      },
    });
    render(await PortalShipmentDetailPage({ params: Promise.resolve({ code: "ENV-0001" }) }));
    expect(screen.getByTestId("portal-precio-pendiente-medida")).toHaveTextContent(
      "Pendiente de medida",
    );
    expect(screen.queryByTestId("portal-precio-estimado")).toBeNull();
  });

  it("con factura emitida por la OV del recibo de China muestra el monto real y no el estimado", async () => {
    h.admin = portalDouble({
      tables: {
        warehouse_receipts_cn: [
          recepcion({ sales_order_id: "so-1", prealerta_id: null }),
        ],
        shipment_rate_snapshots: [snapshot()],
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
      },
    });
    render(await PortalShipmentDetailPage({ params: Promise.resolve({ code: "ENV-0001" }) }));
    const caja = screen.getByTestId("portal-precio-facturado");
    expect(caja).toHaveTextContent("F-2026-0077");
    expect(caja).toHaveTextContent("USD 888,25");
    expect(screen.queryByTestId("portal-precio-estimado")).toBeNull();
  });

  it("con factura emitida muestra el monto real y no el estimado", async () => {
    h.admin = portalDouble({
      tables: {
        warehouse_receipts_cn: [recepcion()],
        shipment_rate_snapshots: [snapshot()],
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
            lines: [],
            issued_at: "2026-12-21",
            deleted_at: null,
          },
        ],
      },
    });
    render(await PortalShipmentDetailPage({ params: Promise.resolve({ code: "ENV-0001" }) }));
    const caja = screen.getByTestId("portal-precio-facturado");
    expect(caja).toHaveTextContent("F-2026-0001");
    expect(caja).toHaveTextContent("USD 1.234,50");
    expect(screen.queryByTestId("portal-precio-estimado")).toBeNull();
  });
});
