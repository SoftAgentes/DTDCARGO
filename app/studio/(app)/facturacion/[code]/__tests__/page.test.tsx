// @vitest-environment jsdom
/**
 * SDD-0728 · El detalle de la nota de entrega muestra el código INMUTABLE
 * guardado (F-AAAA-NNNN histórico o NT-NNNN nuevo), sin derivarlo con la
 * configuración vigente; coincide con el listado y los PDF.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Invoice } from "@/lib/studio/invoice-types";

const state = vi.hoisted(() => ({
  invoice: null as Partial<Invoice> | null,
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/db/server", () => ({
  createClient: async () => ({
    from: (table: string) => {
      if (table === "tenants") {
        return {
          select: () => ({
            maybeSingle: async () => ({ data: { iva_enabled: false }, error: null }),
          }),
        };
      }
      throw new Error(`lectura inesperada en ${table}`);
    },
  }),
}));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/studio/rbac-guard", () => ({ requireModuleView: async () => undefined }));
vi.mock("@/lib/studio/invoice-queries", () => ({
  getInvoiceByCode: async () => state.invoice,
}));
vi.mock("@/lib/studio/fiscal/queries", () => ({
  getFiscalSettingsSafe: async () => ({
    fiscal_module_enabled: false,
    default_invoice_iva_mode: "sin_iva",
    iva_rate_general: 16,
  }),
}));
vi.mock("@/lib/studio/fidelizacion/referral-credit-queries", () => ({
  strandedCreditsForInvoice: async () => [],
}));
vi.mock("@/lib/studio/payment-queries", () => ({
  listCashAccounts: async () => [],
  listReceipts: async () => [],
  receiptCodesByReport: async () => new Map(),
}));
vi.mock("@/lib/portal/payment-report-queries", () => ({
  listInvoiceReports: async () => [],
}));
vi.mock("@/lib/portal/payment-proof", () => ({
  createProofSignedUrl: async () => null,
}));
vi.mock("@/lib/studio/fx-rates", () => ({
  tasasVesPorFecha: async () => new Map(),
}));
vi.mock("@/lib/studio/bitacora/dates", () => ({
  todayCaracasISO: () => "2026-12-21",
}));
vi.mock("@/lib/studio/markbox-history-queries", () => ({
  markboxCoincide: (a: string, b: string) =>
    String(a ?? "").trim().toUpperCase() === String(b ?? "").trim().toUpperCase(),
  shippingMarkDeNota: async (_s: unknown, _t: unknown, caja: string) => ({
    caja,
    actual: null,
    anteriores: [],
  }),
}));
vi.mock("@/app/studio/_components/ui/Migas", () => ({
  Migas: ({ actual }: { actual: string }) => <div data-testid="migas">{actual}</div>,
}));
vi.mock("@/app/studio/_components/ui/CopiarCodigo", () => ({ CopiarCodigo: () => null }));
vi.mock("@/app/studio/_components/ui/KpiCard", () => ({ KpiEstado: () => null }));
vi.mock("@/app/studio/_components/EquivalenteBs", () => ({ EquivalenteBs: () => null }));
vi.mock("@/app/studio/_components/ui/Aviso", () => ({ Aviso: () => null }));
vi.mock("@/app/studio/_components/ui/Badge", () => ({
  Badge: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));
vi.mock("@/app/studio/(app)/facturacion/_components/StudioInvoicePaymentReports", () => ({
  StudioInvoicePaymentReports: () => null,
}));
vi.mock("@/app/studio/(app)/facturacion/_components/InvoiceDetailClient", () => ({
  InvoiceDetailClient: ({ codigoVisible }: { codigoVisible?: string }) => (
    <div data-testid="detalle-cliente">{codigoVisible}</div>
  ),
}));

import InvoiceDetailPage from "../page";

function inv(over: Partial<Invoice> = {}): Partial<Invoice> {
  return {
    id: "inv-1",
    tenant_id: "t1",
    invoice_code: "F-2026-0016",
    client_name: "Cliente sintético",
    client_markbox: "DTD-8221",
    client_rif: null,
    client_doc_kind: null,
    shipment_id: null,
    shipment_code: null,
    currency: "USD",
    fx_rate: null,
    iva_rate: 0,
    iva_mode: null,
    base_amount: 300,
    iva_amount: 0,
    total_amount: 300,
    paid_amount: 100,
    last_payment_at: null,
    due_date: null,
    issued_at: "2026-12-21",
    lines: [{ desc: "Flete", qty: 1, unitPrice: 300 }],
    notes: null,
    status: "parcial",
    created_at: "2026-12-21T00:00:00Z",
    updated_at: "2026-12-21T00:00:00Z",
    deleted_at: null,
    ...over,
  };
}

async function abrir(code: string) {
  const ui = await InvoiceDetailPage({ params: Promise.resolve({ code }) });
  render(ui);
}

afterEach(() => {
  cleanup();
  state.invoice = null;
});

describe("SDD-0728 · detalle de la nota de entrega", () => {
  it("muestra el histórico F-2026-0016 sin reenumerarlo a NT-0016", async () => {
    state.invoice = inv();
    await abrir("F-2026-0016");
    expect(screen.getAllByText("F-2026-0016").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId("detalle-cliente")).toHaveTextContent("F-2026-0016");
    expect(screen.queryByText("NT-0016")).toBeNull();
  });

  it("muestra el código nuevo NT-0017 tal cual", async () => {
    state.invoice = inv({ id: "inv-2", invoice_code: "NT-0017" });
    await abrir("NT-0017");
    expect(screen.getAllByText("NT-0017").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId("detalle-cliente")).toHaveTextContent("NT-0017");
  });

  it("dos años con el mismo número se muestran distintos", async () => {
    state.invoice = inv({ invoice_code: "F-2025-0007" });
    await abrir("F-2025-0007");
    expect(screen.getAllByText("F-2025-0007").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("F-2026-0007")).toBeNull();
  });
});
