// @vitest-environment node
/**
 * SDD-0728 · PDF de la nota de entrega en el Studio: usa el código INMUTABLE
 * guardado en la nota (histórico F-AAAA-NNNN o nuevo NT-NNNN), sin derivarlo
 * con la configuración vigente.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Invoice } from "@/lib/studio/invoice-types";

const state = vi.hoisted(() => ({
  invoice: null as Partial<Invoice> | null,
  allowed: true,
  rendered: [] as Array<Record<string, unknown>>,
  opciones: null as { nombreArchivo: string } | null,
}));

vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  getStudioAccess: async () => ({ role: "accounting", overrides: {}, grants: {} }),
}));
vi.mock("@/lib/studio/rbac", () => ({
  canAccessModule: () => state.allowed,
}));
vi.mock("@/lib/studio/invoice-queries", () => ({
  getInvoiceByCode: async () => state.invoice,
}));
vi.mock("@/lib/studio/company-queries", () => ({
  getCompanyData: async () => ({
    identity: {
      tradeName: "DTD Cargo",
      legalName: "Empresa sintética, C.A.",
      rif: "J-00000000-0",
      commercialEmail: "hola@example.test",
      phone: "",
      website: "",
    },
    bankAccounts: [],
  }),
}));
vi.mock("@/lib/studio/markbox-history-queries", () => ({
  shippingMarkDeNota: async (_s: unknown, _t: unknown, caja: string) => ({
    caja,
    actual: null,
    anteriores: [],
  }),
}));
vi.mock("@/lib/studio/pdf/factura-pdf", () => ({ FacturaDocument: () => null }));
vi.mock("@/lib/studio/pdf/pdf-response", () => ({
  noEncontrado: () => new Response("no", { status: 404 }),
  nombreSeguro: (s: string) => s,
  respuestaPdf: async (
    doc: { props: Record<string, unknown> },
    opciones: { nombreArchivo: string },
  ) => {
    state.rendered.push(doc.props);
    state.opciones = opciones;
    return new Response("%PDF", {
      status: 200,
      headers: { "Content-Disposition": `inline; filename="${opciones.nombreArchivo}"` },
    });
  },
}));

const { GET } = await import("../route");

function inv(over: Partial<Invoice> = {}): Partial<Invoice> {
  return {
    id: "inv-1",
    tenant_id: "t1",
    invoice_code: "F-2026-0016",
    client_name: "Cliente sintético",
    client_markbox: "DTD-8221",
    status: "emitida",
    currency: "USD",
    fx_rate: null,
    iva_rate: 0,
    base_amount: 100,
    iva_amount: 0,
    total_amount: 100,
    paid_amount: 0,
    issued_at: "2026-12-21",
    due_date: "2027-01-20",
    shipment_code: null,
    lines: [{ desc: "Flete", qty: 1, unitPrice: 100 }],
    notes: null,
    ...over,
  };
}

const params = (code: string) => ({ params: Promise.resolve({ code }) });

beforeEach(() => {
  state.invoice = inv();
  state.allowed = true;
  state.rendered = [];
  state.opciones = null;
});

describe("SDD-0728 · PDF Studio de la nota de entrega", () => {
  it("el histórico F-2026-0016 sale tal cual, sin reenumerar a NT", async () => {
    const res = await GET(new Request("http://x"), params("F-2026-0016"));
    expect(res.status).toBe(200);
    expect((state.rendered[0].invoice as Record<string, unknown>).code).toBe("F-2026-0016");
    expect(state.opciones?.nombreArchivo).toBe("nota-entrega-F-2026-0016.pdf");
  });

  it("el código nuevo NT-0017 sale tal cual y el nombre del archivo lo respeta", async () => {
    state.invoice = inv({ id: "inv-2", invoice_code: "NT-0017" });
    const res = await GET(new Request("http://x"), params("NT-0017"));
    expect(res.status).toBe(200);
    expect((state.rendered[0].invoice as Record<string, unknown>).code).toBe("NT-0017");
    expect(state.opciones?.nombreArchivo).toBe("nota-entrega-NT-0017.pdf");
  });

  it("borrador responde 409 sin generar PDF", async () => {
    state.invoice = inv({ status: "borrador" });
    const res = await GET(new Request("http://x"), params("F-2026-0016"));
    expect(res.status).toBe(409);
    expect(state.rendered).toEqual([]);
  });
});
