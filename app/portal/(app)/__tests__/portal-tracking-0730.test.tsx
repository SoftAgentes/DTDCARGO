/**
 * SDD-0730 · tracking completo del contenedor en el Portal.
 *
 * Prueba de punta a punta las pantallas reales con el doble de sesión/admin:
 *  - portada: el plan manual publicado por contenedor manda en la entrega
 *    estimada antes y después del zarpe;
 *  - agrupado: la ETA del plan reemplaza la del zarpe;
 *  - sin plan publicado se conserva la ETA anterior (no se inventan fechas);
 *  - un envío sin factura muestra su tracking y el balance sigue oculto hasta
 *    facturar;
 *  - no se filtran fechas ni datos de otros clientes/tenants ni identificadores
 *    del contenedor.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  CLIENT_A,
  MARKBOX,
  TENANT_A,
  TENANT_B,
  portalDouble,
  portalMembership,
  type PortalDouble,
  type Row,
} from "@/lib/portal/__tests__/portal-tenant-double";
import { estimatePortalEta } from "@/lib/portal/portal-types";
import type { PortalShipmentEvent } from "@/lib/portal/shipment-events-queries";
import type { ShipmentStatus } from "@/lib/shared/shipment-public";

const h = vi.hoisted(() => ({
  doble: null as unknown as PortalDouble,
  eventos: {} as Record<string, PortalShipmentEvent[]>,
}));

vi.mock("@/lib/db/server", () => ({ createClient: async () => h.doble.db }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => h.doble.db }));
vi.mock("@/app/portal/_components/PortalHubTabs", () => ({ EnviosHubTabs: () => null }));
vi.mock("@/app/portal/_components/PortalPushOptIn", () => ({
  PortalPushOptIn: () => null,
}));
vi.mock("@/lib/portal/shipment-events-queries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/portal/shipment-events-queries")>();
  return {
    ...actual,
    listMyShipmentEvents: async (_db: unknown, shipmentId: string) => h.eventos[shipmentId] ?? [],
  };
});

import PortalHomePage from "../page";
import PortalShipmentsPage from "../envios/page";
import PortalFinanzasPage from "../finanzas/page";
import PortalShipmentDetailPage from "../envios/[code]/page";

const CONS_A = "30000000-0000-4000-8000-0000000000a1";
const CONS_B = "30000000-0000-4000-8000-0000000000b2";
const OTRO_MARKBOX = "DTD-0002";
const PLAN_ARRIVAL = "2099-12-25";
const PLAN_DELIVERY_ISO = "2100-01-08T12:00:00.000Z";

function shipment(id: string, tenantId: string, code: string, markbox: string, over: Row = {}): Row {
  return {
    id,
    tenant_id: tenantId,
    client_markbox: markbox,
    code,
    shipment_service: "consolidado_lcl",
    status: "in_warehouse",
    origin: "Yiwu, China",
    destination: "Valencia, Venezuela",
    volume_m3: 1.5,
    weight_kg: 300,
    arrived_destination_at: null,
    created_at: "2026-10-01T00:00:00.000Z",
    updated_at: "2099-11-01T00:00:00.000Z",
    deleted_at: null,
    ...over,
  };
}

function planRow(over: Row = {}): Row {
  return {
    id: "50000000-0000-4000-8000-000000000001",
    tenant_id: TENANT_A,
    consolidation_id: CONS_A,
    departure_date: "2099-12-01",
    transit_days: 24,
    arrival_date: PLAN_ARRIVAL,
    customs_days: 10,
    warehouse_days: 2,
    delivery_days: 2,
    published: true,
    updated_by: null,
    created_at: "2099-11-01T00:00:00Z",
    updated_at: "2099-11-01T00:00:00Z",
    ...over,
  };
}

function montarDoble(opciones: {
  publicado?: boolean;
  planPropio?: Row | null;
  estadoPropio?: ShipmentStatus;
  factura?: Row;
  hiddenStatuses?: string[];
  eventos?: Record<string, PortalShipmentEvent[]>;
} = {}): PortalDouble {
  const estado = opciones.estadoPropio ?? "in_warehouse";
  h.eventos = opciones.eventos ?? {};
  const planes: Row[] = [];
  if (opciones.planPropio !== null) planes.push(opciones.planPropio ?? planRow({ published: opciones.publicado ?? true }));
  // Plan de otro tenant con el mismo id de consolidación: jamás debe usarse.
  planes.push(planRow({
    id: "50000000-0000-4000-8000-000000000009",
    tenant_id: TENANT_B,
    arrival_date: "2099-01-01",
    departure_date: "2098-12-01",
  }));

  const invoices: Row[] = opciones.factura ? [opciones.factura] : [];
  return portalDouble({
    tables: {
      client_users: [portalMembership()],
      clients: [{
        id: CLIENT_A,
        tenant_id: TENANT_A,
        markbox: MARKBOX,
        name: "Cliente sintético A",
        portal_approved_at: "2099-01-01T00:00:00Z",
        address: "Valencia",
        cedula_photo_path: "foto.jpg",
        deleted_at: null,
      }],
      shipments: [
        // Envíos de otros clientes/tenants primero: el filtro del principal
        // debe dejarlos fuera.
        shipment("ship-otro", TENANT_A, "DTD-0002-99", OTRO_MARKBOX, { status: "in_transit" }),
        shipment("ship-b", TENANT_B, "DTD-0001-B9", MARKBOX, { status: "in_transit" }),
        shipment("ship-a", TENANT_A, "DTD-0001-01", MARKBOX, { status: estado }),
      ],
      invoices,
      consolidation_items: [
        { shipment_id: "ship-otro", consolidation_id: CONS_A, created_at: "2099-11-01T00:00:00Z" },
        { shipment_id: "ship-a", consolidation_id: CONS_A, created_at: "2099-11-01T00:00:00Z" },
      ],
      consolidations: [
        {
          id: CONS_A,
          tenant_id: TENANT_A,
          ref: "CONS-SECRETO-1",
          container_no: "DTDU-SECRETO-1",
          sailing_id: "sail-a",
          deleted_at: null,
        },
        { id: CONS_B, tenant_id: TENANT_B, ref: "CONS-B", container_no: "DTDU-B", deleted_at: null },
      ],
      sailings: [{
        id: "sail-a",
        tenant_id: TENANT_A,
        pol: "Ningbo",
        pod: "La Guaira",
        etd: "2099-12-01",
        eta: "2099-03-30",
        cutoff: "2020-01-01",
        transit_days: 24,
        space: "alta",
        status: "zarpado",
        deleted_at: null,
      }],
      consolidation_tracking_plans: planes,
      shipment_events: [],
    },
    rpc: {
      get_portal_hidden_shipment_statuses: opciones.hiddenStatuses ?? [],
      get_portal_advisor: null,
      get_portal_client_id: CLIENT_A,
    },
  });
}

function fechaLarga(iso: string): string {
  return new Date(iso).toLocaleDateString("es-VE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function fechaCorta(iso: string): string {
  return new Date(iso).toLocaleDateString("es-VE", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

const heuristica = estimatePortalEta({
  status: "in_warehouse",
  service: "consolidado_lcl",
  arrivedDestinationAt: null,
  createdAt: "2026-10-01T00:00:00.000Z",
})!;

afterEach(cleanup);

describe("SDD-0730 · portada con plan manual publicado", () => {
  it.each(["in_warehouse", "consolidating", "shipped", "in_transit"] as const)(
    "muestra la entrega estimada del plan en estado %s",
    async (estado) => {
      h.doble = montarDoble({ estadoPropio: estado, publicado: true });
      const { container } = render((await PortalHomePage())!);
      expect(screen.getByRole("link", { name: "Ver detalle del próximo arribo DTD-0001-01" })).toBeInTheDocument();
      expect(container.textContent).toContain(fechaLarga(PLAN_DELIVERY_ISO));
      expect(container.textContent).not.toContain(fechaLarga(heuristica));
      // El contenedor, sus referencias y los otros clientes no viajan al HTML.
      expect(container.innerHTML).not.toContain("DTDU-SECRETO-1");
      expect(container.innerHTML).not.toContain("CONS-SECRETO-1");
      expect(container.innerHTML).not.toContain("DTD-0002-99");
      expect(container.innerHTML).not.toContain("DTD-0001-B9");
      expect(container.innerHTML).not.toContain("Seguimiento en construcción");
    },
  );

  it("sin plan publicado conserva la ETA heurística anterior", async () => {
    h.doble = montarDoble({ estadoPropio: "in_warehouse", publicado: false });
    const { container } = render((await PortalHomePage())!);
    expect(container.textContent).toContain(fechaLarga(heuristica));
    expect(container.textContent).not.toContain(fechaLarga(PLAN_DELIVERY_ISO));
  });

  it("plan vencido: portada y detalle dicen «Pendiente de confirmar»", async () => {
    const planVencido = planRow({
      departure_date: "2020-01-01",
      transit_days: 30,
      arrival_date: "2020-02-01",
    });
    h.doble = montarDoble({ estadoPropio: "in_warehouse", planPropio: planVencido });
    const portada = render((await PortalHomePage())!);
    const heroe = within(portada.container).getByRole("link", {
      name: "Ver detalle del próximo arribo DTD-0001-01",
    });
    expect(within(heroe).getByText("Pendiente de confirmar")).toBeInTheDocument();
    expect(within(heroe).queryByText("—")).toBeNull();
    cleanup();

    h.doble = montarDoble({ estadoPropio: "in_warehouse", planPropio: planVencido });
    render(await PortalShipmentDetailPage({ params: Promise.resolve({ code: "DTD-0001-01" }) }));
    expect(screen.getByText("Pendiente de confirmar")).toBeInTheDocument();
    expect(screen.getByText("Entrega estimada")).toBeInTheDocument();
  });
});

describe("SDD-0730 · seguimiento agrupado con plan manual publicado", () => {
  it.each(["in_warehouse", "in_transit"] as const)(
    "en estado %s el grupo muestra la ETA del plan y no la del zarpe",
    async (estado) => {
      h.doble = montarDoble({ estadoPropio: estado, publicado: true });
      const { container } = render((await PortalShipmentsPage())!);
      await userEvent.click(screen.getByRole("button", { name: /Seguimiento total/ }));
      expect(container.textContent).toContain(`llega aprox. ${fechaCorta(PLAN_ARRIVAL)}`);
      expect(container.textContent).not.toContain(`llega aprox. ${fechaCorta("2099-03-30")}`);
      expect(container.innerHTML).not.toContain("DTDU-SECRETO-1");
      expect(container.innerHTML).not.toContain("CONS-SECRETO-1");
      expect(container.innerHTML).not.toContain("DTD-0002-99");
      expect(container.innerHTML).not.toContain("DTD-0001-B9");
      expect(container.textContent).toContain("DTD-0001-01");
    },
  );

  it("sin plan publicado conserva la ETA del zarpe", async () => {
    h.doble = montarDoble({ estadoPropio: "in_transit", publicado: false });
    const { container } = render((await PortalShipmentsPage())!);
    await userEvent.click(screen.getByRole("button", { name: /Seguimiento total/ }));
    expect(container.textContent).toContain(`llega aprox. ${fechaCorta("2099-03-30")}`);
    expect(container.textContent).not.toContain(`llega aprox. ${fechaCorta(PLAN_ARRIVAL)}`);
  });

  it("hito oculto: agrupado y detalle usan el mismo status crudo y no inventan otra ETA", async () => {
    h.doble = montarDoble({
      estadoPropio: "in_customs",
      publicado: true,
      hiddenStatuses: ["in_customs"],
    });
    const agrupado = render((await PortalShipmentsPage())!);
    await userEvent.click(screen.getByRole("button", { name: /Seguimiento total/ }));
    expect(agrupado.container.textContent).not.toContain(`llega aprox. ${fechaCorta(PLAN_ARRIVAL)}`);
    cleanup();

    h.doble = montarDoble({
      estadoPropio: "in_customs",
      publicado: true,
      hiddenStatuses: ["in_customs"],
    });
    render(await PortalShipmentDetailPage({ params: Promise.resolve({ code: "DTD-0001-01" }) }));
    const nota = screen.getByTestId("seguimiento-estimado-nota").textContent ?? "";
    expect(nota).toMatch(/según la planificación de tu carga/);
    expect(nota).not.toContain("Llegada estimada a puerto");
  });

  it("hito real en shipment_events: agrupado y detalle coinciden con puerto real", async () => {
    const eventos = {
      "ship-a": [
        {
          id: "ev-1",
          status: "in_customs" as const,
          occurredAt: "2099-12-25T12:00:00Z",
          note: null,
        },
      ],
    };
    h.doble = montarDoble({
      estadoPropio: "in_transit",
      publicado: true,
      eventos,
    });
    const agrupado = render((await PortalShipmentsPage())!);
    await userEvent.click(screen.getByRole("button", { name: /Seguimiento total/ }));
    expect(agrupado.container.textContent).not.toContain(`llega aprox. ${fechaCorta(PLAN_ARRIVAL)}`);
    cleanup();

    h.doble = montarDoble({
      estadoPropio: "in_transit",
      publicado: true,
      eventos,
    });
    render(await PortalShipmentDetailPage({ params: Promise.resolve({ code: "DTD-0001-01" }) }));
    const nota = screen.getByTestId("seguimiento-estimado-nota").textContent ?? "";
    expect(nota).not.toContain("Llegada estimada a puerto");
  });
});

describe("SDD-0730 · sin factura: tracking y estimado sí, balance no", () => {
  it("el detalle muestra el plan y el precio estimado, sin balance real", async () => {
    h.doble = montarDoble({ estadoPropio: "in_warehouse", publicado: true });
    const { container } = render(
      await PortalShipmentDetailPage({ params: Promise.resolve({ code: "DTD-0001-01" }) }),
    );
    expect(screen.getByTestId("seguimiento-estimado-nota").textContent).toMatch(
      /según la planificación de tu carga/,
    );
    expect(screen.getByTestId("stepper-estimado-shipped").textContent).toMatch(/^Est\. /);
    // SDD-0734: sin factura el detalle muestra el precio ESTIMADO (1,5 CBM ×
    // $580 del consolidado público), pero nunca el balance real ni lo facturado.
    const estimado = screen.getByTestId("portal-precio-estimado");
    expect(estimado).toHaveTextContent("Estimado");
    expect(estimado).toHaveTextContent("USD 870,00");
    expect(estimado).toHaveTextContent(/no un cargo ni un saldo/i);
    expect(screen.queryByTestId("portal-precio-facturado")).toBeNull();
    expect(container.textContent).not.toMatch(/Total facturado|Saldo pendiente/);
    expect(container.innerHTML).not.toContain("DTDU-SECRETO-1");
    expect(container.innerHTML).not.toContain("CONS-SECRETO-1");
  });

  it("Finanzas no muestra balance mientras no haya factura; con factura sí", async () => {
    h.doble = montarDoble({ estadoPropio: "in_warehouse", publicado: true });
    const sinFactura = render(await PortalFinanzasPage());
    expect(sinFactura.container.textContent).toContain("Todavía no tienes facturas.");
    expect(sinFactura.container.textContent).not.toContain("Total facturado");
    expect(sinFactura.container.textContent).not.toContain("Saldo pendiente");
    cleanup();

    h.doble = montarDoble({
      estadoPropio: "in_warehouse",
      publicado: true,
      factura: {
        id: "inv-a",
        tenant_id: TENANT_A,
        client_markbox: MARKBOX,
        invoice_code: "F-2099-0001",
        status: "emitida",
        currency: "USD",
        fx_rate: null,
        total_amount: 1000,
        paid_amount: 0,
        issued_at: "2099-11-01T00:00:00Z",
        due_date: "2099-12-01",
        shipment_code: "DTD-0001-01",
        deleted_at: null,
        created_at: "2099-11-01T00:00:00Z",
      },
    });
    const conFactura = render(await PortalFinanzasPage());
    expect(conFactura.container.textContent).toContain("Total facturado");
    expect(conFactura.container.textContent).toContain("Saldo pendiente");
    expect(conFactura.container.textContent).toContain("USD 1.000,00");
  });
});
