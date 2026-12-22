/**
 * SDD-0627 + SDD-0721 — la página del detalle usa una sola llegada a puerto y
 * nunca expone al cliente el buque, contenedor, BL ni referencias internas.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { TrackingSnapshotRow } from "@/lib/studio/naviera-tracking/snapshot-queries";
import type { NavieraSnapshot } from "@/lib/studio/naviera-tracking/types";

const h = vi.hoisted(() => ({
  naviera: null as unknown,
  live: null as unknown,
  status: "in_transit",
  plan: null as unknown,
  stepDates: {
    shipped: "2026-11-01T12:00:00Z",
    in_transit: "2026-11-02T12:00:00Z",
  } as Record<string, string>,
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({ cliente: "sesion" }) }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({ cliente: "admin" }) }));
vi.mock("@/lib/portal/portal-queries", () => ({
  getPortalClientPrincipal: async () => null,
  getMyShipment: async (_db: unknown, code: string) => ({
    id: "ship-a",
    code,
    service: "consolidado_lcl",
    status: h.status,
    origin: null,
    destination: null,
    volumeM3: null,
    weightKg: null,
    arrivedDestinationAt: null,
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-11-02T00:00:00.000Z",
  }),
}));
vi.mock("@/lib/studio/notifications/portal-visibility-queries", () => ({
  getHiddenPortalStatusesForPortal: async () => new Set(),
}));
vi.mock("@/lib/portal/shipment-events-queries", () => ({
  listMyShipmentEvents: async () => [],
  stepDatesFromEvents: () => h.stepDates,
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
  getShipmentNaviera: async () => h.naviera,
  getShipmentTrackingSnapshot: async () => h.live,
}));
vi.mock("@/lib/studio/tracking-manual-queries", () => ({
  getPublishedTrackingPlanForShipment: async () => h.plan,
}));

import PortalShipmentDetailPage from "../page";

function naviera(eta: string | null): NavieraSnapshot {
  return {
    consolidationRef: "DTD-CONSOL-0001",
    navieraStatus: "zarpado",
    containerNo: "TEST1234567",
    containerType: "40HC",
    blNumber: "BL-SECRETO-1",
    carrierName: "Naviera de prueba",
    carrierScac: null,
    vessel: "BUQUE DE PRUEBA",
    voyage: "001W",
    pol: "SHA",
    pod: "LGU",
    etd: "2026-11-01",
    eta,
    transitDays: 60,
  };
}

function live(fetchStatus: string, podEta: string | null): TrackingSnapshotRow {
  return {
    id: "snap-1",
    consolidationId: "con-1",
    number: "TEST1234567",
    numberType: "CT",
    sealine: null,
    sealineName: null,
    status: null,
    vessel: null,
    polDate: null,
    polActual: null,
    podEta,
    podActual: null,
    lastLat: null,
    lastLng: null,
    milestones: [],
    fetchStatus,
    errorCode: fetchStatus === "ok" ? null : "TIMEOUT",
    apiRemaining: null,
    fetchedAt: "2026-11-10T00:00:00Z",
  };
}

async function montar() {
  const { container } = render(
    await PortalShipmentDetailPage({ params: Promise.resolve({ code: "ENV-0001" }) }),
  );
  const nota = screen.queryByTestId("seguimiento-estimado-nota")?.textContent ?? "";
  return { nota, html: container.innerHTML };
}

beforeEach(() => {
  h.naviera = null;
  h.live = null;
  h.status = "in_transit";
  h.plan = null;
  h.stepDates = {
    shipped: "2026-11-01T12:00:00Z",
    in_transit: "2026-11-02T12:00:00Z",
  };
});
afterEach(cleanup);

describe("SDD-0627 · una sola llegada a puerto", () => {
  it("SeaRates en ok: la nota usa su ETA y no expone datos internos", async () => {
    h.naviera = naviera("2099-05-20");
    h.live = live("ok", "2099-03-10T12:00:00Z");
    const { nota, html } = await montar();
    expect(nota).toMatch(/Llegada estimada a puerto: 10 mar/);
    expect(nota).toMatch(/2099/);
    expect(nota).not.toMatch(/may/);
    expect(html).not.toContain("TEST1234567");
    expect(html).not.toContain("BUQUE DE PRUEBA");
    expect(html).not.toContain("BL-SECRETO-1");
    expect(html).not.toContain("DTD-CONSOL-0001");
    expect(html).not.toContain("Naviera de prueba");
  });

  it("SeaRates en error: ignora su ETA vieja y usa la del itinerario", async () => {
    h.naviera = naviera("2099-05-20");
    h.live = live("error", "2099-03-10T12:00:00Z");
    const { nota, html } = await montar();
    expect(nota).toMatch(/Llegada estimada a puerto: 20 may/);
    expect(nota).not.toMatch(/10 mar/);
    expect(html).not.toContain("TEST1234567");
    expect(html).not.toContain("BUQUE DE PRUEBA");
  });

  it("plan manual publicado: usa sus fechas y no expone datos internos", async () => {
    h.naviera = naviera("2099-05-20");
    h.plan = {
      departureDate: "2099-12-01",
      transitDays: 24,
      arrivalDate: "2099-12-25",
      customsDays: 10,
      warehouseDays: 2,
      deliveryDays: 2,
      published: true,
      updatedAt: null,
    };
    const { nota, html } = await montar();
    expect(nota).toMatch(/según la planificación de tu carga/);
    expect(nota).toMatch(/25 dic/);
    expect(html).not.toContain("TEST1234567");
    expect(html).not.toContain("BUQUE DE PRUEBA");
  });

  it("SDD-0730 · plan publicado antes del zarpe: muestra las fechas estimadas desde recepción en China", async () => {
    h.status = "in_warehouse";
    h.stepDates = {};
    h.plan = {
      departureDate: "2099-12-01",
      transitDays: 24,
      arrivalDate: "2099-12-25",
      customsDays: 10,
      warehouseDays: 2,
      deliveryDays: 2,
      published: true,
      updatedAt: null,
    };
    const { html } = await montar();
    expect(screen.getByTestId("seguimiento-estimado-nota").textContent).toMatch(
      /según la planificación de tu carga/,
    );
    for (const etapa of ["shipped", "in_transit", "in_customs", "arrived_destination", "delivered"]) {
      expect(screen.getByTestId(`stepper-estimado-${etapa}`).textContent).toMatch(/^Est\. /);
    }
    expect(screen.queryByTestId("stepper-estimado-in_warehouse")).toBeNull();
    expect(screen.queryByTestId("stepper-estimado-consolidating")).toBeNull();
    expect(html).not.toContain("TEST1234567");
    expect(html).not.toContain("DTD-CONSOL-0001");
  });

  it("SDD-0730 · sin plan publicado, antes del zarpe no se inventan fechas", async () => {
    h.status = "in_warehouse";
    h.stepDates = {};
    h.plan = null;
    await montar();
    expect(screen.queryByTestId("seguimiento-estimado-nota")).toBeNull();
    expect(screen.queryAllByText(/^Est\. /)).toEqual([]);
  });

  it("ETA ya pasada: la nota dice por confirmar", async () => {
    h.naviera = naviera("2020-01-15");
    h.live = live("ok", "2020-01-15T12:00:00Z");
    const { nota } = await montar();
    expect(nota).toMatch(/La llegada a puerto está por confirmar/);
  });

  it("una date pura no se corre al día anterior en Caracas", async () => {
    h.naviera = naviera("2099-12-01");
    const { nota } = await montar();
    expect(nota).toMatch(/01 dic/);
    expect(nota).not.toMatch(/30 nov/);
  });

  it("ya en bodega VE sin evento de aduana no dice por confirmar", async () => {
    h.status = "arrived_destination";
    h.naviera = naviera("2020-01-15");
    h.live = live("ok", "2020-01-15T12:00:00Z");
    const { nota } = await montar();
    expect(nota).not.toMatch(/por confirmar/);
  });
});
