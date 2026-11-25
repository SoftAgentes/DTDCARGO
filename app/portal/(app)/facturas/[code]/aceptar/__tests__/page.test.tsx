/**
 * SDD-0549 · La página de aceptación de T&C lee la orden por aceptar, los
 * documentos vigentes y la aceptación previa con el tenant y el Shipping Mark
 * del principal de sesión, igual que la acción (SDD-0397). Ya no relee
 * `clients.tenant_id` con el admin client.
 *
 * El admin client es un doble que aplica los filtros y trae en `clients` un
 * tenant LEGADO distinto del del principal: la versión anterior de la página lo
 * leía y consultaba la orden con ese tenant, así que esta prueba falla con ella.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import {
  CLIENT_A,
  MARKBOX,
  TENANT_A,
  TENANT_B,
  portalDouble,
  type PortalDouble,
} from "@/lib/portal/__tests__/portal-tenant-double";

const h = vi.hoisted(() => ({
  principal: null as unknown,
  admin: null as unknown as PortalDouble,
  crearAdmin: vi.fn(),
  getOrder: vi.fn(),
  prevDocs: vi.fn(),
  docs: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => h.crearAdmin() }));
vi.mock("@/lib/portal/portal-queries", () => ({
  getPortalClientPrincipal: async () => h.principal,
  // Se deja para que una versión que volviera a usarlo corra y falle por la aserción.
  getPortalClient: async () => (h.principal as { client?: unknown } | null)?.client ?? null,
}));
vi.mock("@/lib/portal/portal-legal-queries", () => ({
  getPendingAcceptanceInvoice: h.getOrder,
  latestOrderAcceptanceDocs: h.prevDocs,
}));
vi.mock("@/lib/studio/legal/queries", () => ({ currentClientDocs: h.docs }));
vi.mock("../AcceptanceForm", () => ({
  AcceptanceForm: (p: { invoiceCode: string }) => <form aria-label="Aceptación">{p.invoiceCode}</form>,
}));

import AcceptTermsPage from "../page";

const ORDEN = {
  code: "F-2026-0007",
  invoiceId: "i1",
  shipmentId: "s1",
  shipmentCode: "DTD-A116-06",
  clientName: "Cliente sintético A",
  currency: "USD",
  baseAmount: 876.78,
  ivaRate: 0,
  ivaAmount: 0,
  totalAmount: 876.78,
  fxRate: null,
  cbm: 1.022,
  weightKg: 408.55,
  lines: [{ desc: "Flete DDP", qty: 1, unitPrice: 876.78, shipmentCode: "DTD-A116-06" }],
  notes: null,
  embarques: [{ code: "DTD-A116-06", cbm: 1.022, weightKg: 408.55 }],
};

async function abrir(code = "F-2026-0007") {
  const ui = await AcceptTermsPage({ params: Promise.resolve({ code }) });
  render(ui);
}

beforeEach(() => {
  h.principal = {
    userId: "u1",
    tenantId: TENANT_A,
    client: { id: CLIENT_A, markbox: MARKBOX, name: "Cliente sintético A", email: null, phone: null, address: null },
  };
  h.admin = portalDouble({
    tables: { clients: [{ id: CLIENT_A, tenant_id: TENANT_B, markbox: MARKBOX, deleted_at: null }] },
  });
  h.crearAdmin.mockReset().mockImplementation(() => h.admin.db);
  h.getOrder.mockReset().mockResolvedValue(ORDEN);
  h.prevDocs.mockReset().mockResolvedValue(null);
  h.docs.mockReset().mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
});

describe("/portal/facturas/[code]/aceptar con el principal de sesión (SDD-0549)", () => {
  it.each([[16.5, "17"], [0.5, "1"], [16.49, "16"]])("SDD-0687 · IVA %s entero y conteo agrupado conservan documentos y totales", async (ivaRate, visible) => {
    const embarques = Array.from({ length: 1000 }, (_, i) => ({ code: `ENV-${i}.literal`, cbm: null, weightKg: null }));
    const input = { ...ORDEN, ivaRate, ivaAmount: 165, embarques };
    h.getOrder.mockResolvedValue(input);
    await abrir();
    expect(screen.getByText(`IVA (${visible}%)`).parentElement).toHaveTextContent("USD 165,00");
    expect(screen.getByText("Embarques (1.000)").parentElement).toHaveTextContent("ENV-999.literal");
    expect(input.embarques).toHaveLength(1000);
    expect(input.totalAmount).toBe(876.78);
    expect(h.admin.operations).toEqual([]);
  });
  it.each([
    [1234.56789, "1.234,56789", "USD 2.469,14"], [123456789.012345, "123.456.789,012345", "USD 246.913.578,02"],
    [0.0012, "0,0012", "USD 0,00"], [-1234.5, "-1.234,5", "USD -2.469,00"], [0, "0", "USD 0,00"],
    [null, "", "USD 0,00"], [undefined, "", "USD 0,00"],
  ])("SDD-0687 · cantidad %s conserva dato y aceptación, solo cambia lectura", async (qty, visible, subtotal) => {
    const input = Object.freeze({ ...ORDEN, code: "F-1.234-X", lines: [{ desc: "Concepto 1.234 literal", qty, unitPrice: 2 }] });
    h.getOrder.mockResolvedValue(input);
    await abrir("F-1.234-X");
    const concepto = screen.getByText("Concepto 1.234 literal").parentElement!;
    expect(concepto.textContent?.replace(/\s+/g, " ").trim()).toContain(`${visible} × USD 2,00`.trim());
    expect(input.lines[0].qty).toBe(qty);
    expect(concepto.parentElement).toHaveTextContent(subtotal);
    expect(input.totalAmount).toBe(876.78);
    expect(screen.getByRole("form", { name: "Aceptación" })).toHaveTextContent("F-1.234-X");
    expect(h.admin.operations).toEqual([]);
  });
  it.each([
    [0, 0, "0 m³", "0 kg"],
    [0.0012, 1234.56, "0,0012 m³", "1.235 kg"],
    [1234.5678, 1234.56789, "1.234,5678 m³", "1.235 kg"],
  ])("lectura CBM %s y kg %s conserva el redondeo visual previo y la aceptación", async (cbm, weightKg, volumen, peso) => {
    const input = Object.freeze({ ...ORDEN, cbm, weightKg, embarques: [] });
    h.getOrder.mockResolvedValue(input);
    await abrir();
    expect(screen.getByText(volumen)).toBeInTheDocument();
    expect(screen.getByText(peso)).toBeInTheDocument();
    expect(screen.getAllByText("USD 876,78").length).toBeGreaterThan(0);
    expect(screen.getByRole("form", { name: "Aceptación" })).toHaveTextContent(ORDEN.code);
    expect(input.weightKg).toBe(weightKg);
    expect(h.admin.operations).toEqual([]);
  });

  it("medidas ausentes no se inventan como cero ni cambian el formulario", async () => {
    h.getOrder.mockResolvedValue({ ...ORDEN, cbm: null, weightKg: null, embarques: [] });
    await abrir();
    expect(screen.queryByText("Volumen")).toBeNull();
    expect(screen.queryByText("Peso")).toBeNull();
    expect(screen.getByRole("form", { name: "Aceptación" })).toHaveTextContent(ORDEN.code);
  });
  it("lee orden, documentos vigentes y aceptación previa con el tenant del principal, sin releer clients", async () => {
    await abrir();
    expect(h.getOrder).toHaveBeenCalledTimes(1);
    expect(h.getOrder).toHaveBeenCalledWith(h.admin.db, { tenantId: TENANT_A, markbox: MARKBOX, code: "F-2026-0007" });
    expect(h.docs).toHaveBeenCalledWith(h.admin.db, TENANT_A);
    expect(h.prevDocs).toHaveBeenCalledWith(h.admin.db, { tenantId: TENANT_A, markbox: MARKBOX, orderRef: "DTD-A116-06" });
    expect(h.admin.operations).toEqual([]);
    // Lo que ve el cliente no cambia: la orden y su formulario.
    expect(screen.getByRole("heading", { name: "Confirma tu orden" })).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Aceptación" })).toHaveTextContent("F-2026-0007");
    expect(screen.getByText("DTD-A116-06")).toBeInTheDocument();
  });

  it("sin principal Portal redirige a /entrar sin construir el admin client", async () => {
    h.principal = null;
    await expect(abrir()).rejects.toThrow("NEXT_REDIRECT:/entrar");
    expect(h.crearAdmin).not.toHaveBeenCalled();
    expect(h.getOrder).not.toHaveBeenCalled();
  });

  it("una orden que ya no espera aceptación vuelve a «Mis facturas»", async () => {
    h.getOrder.mockResolvedValue(null);
    await expect(abrir("F-2026-0099")).rejects.toThrow("NEXT_REDIRECT:/portal/facturas");
    expect(h.docs).not.toHaveBeenCalled();
    expect(h.admin.operations).toEqual([]);
  });
});
