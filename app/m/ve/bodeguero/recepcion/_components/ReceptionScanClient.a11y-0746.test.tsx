/**
 * SDD-0746 · D4 + D6 + D9 — `/m/ve/bodeguero/recepcion/[id]`: el estado
 * «Recibiendo» se ve sobre la tarjeta navy, las cajas escaneadas llevan tinta
 * AA (no --success como texto) y el enlace «Lista» mide al menos 44px.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WarehouseReceiptVeWithBoxes } from "@/lib/studio/warehouse-receipt-ve-types";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/m/ve/bodeguero/recepcion",
}));

vi.mock("@/lib/studio/hooks/use-realtime-refresh", () => ({
  useRealtimeRefresh: () => ({ status: "connected" }),
}));

vi.mock("@/app/studio/_components/ui/RealtimeIndicator", () => ({
  RealtimeIndicator: () => <span data-testid="realtime" />,
}));

vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

vi.mock("@/app/m/_components/QrScanner", () => ({
  QrScanner: () => <div data-testid="qrscanner" />,
}));

vi.mock("../actions", () => ({
  scanBoxAction: vi.fn(),
  sealReceiptAction: vi.fn(),
}));

import { ReceptionScanClient } from "./ReceptionScanClient";

afterEach(cleanup);

const RECEIPT: WarehouseReceiptVeWithBoxes = {
  id: "dcdcdcdc-0000-4000-8000-000000000001",
  tenant_id: "33333333-3333-4333-8333-333333333333",
  receipt_code: "REC-DEMO-001",
  container_code: "CONT-DEMO",
  vessel: "Buque Demo",
  port: "Puerto Demo",
  eta: "2026-12-20",
  expected_cbm: 1.5,
  expected_boxes: 2,
  status: "recibiendo",
  received_by_operario_id: "aaaaaaaa-0000-4000-8000-000000000002",
  sealed_by_operario_id: null,
  started_at: "2026-12-23T10:00:00.000Z",
  sealed_at: null,
  notes: null,
  incident_note: null,
  deleted_at: null,
  created_at: "2026-12-23T09:00:00.000Z",
  updated_at: "2026-12-23T10:00:00.000Z",
  scanned_count: 2,
  expected_count: 2,
  boxes: [
    {
      id: "b1",
      tenant_id: "33333333-3333-4333-8333-333333333333",
      receipt_id: "dcdcdcdc-0000-4000-8000-000000000001",
      code: "DTDU0000000002",
      markbox: "DTD-9001",
      client_name: "Cliente Demo",
      cbm: 0.75,
      weight_kg: 10,
      source_receipt_cn_id: null,
      scanned_at: "2026-12-23T10:05:00.000Z",
      scanned_by_operario_id: "aaaaaaaa-0000-4000-8000-000000000002",
      scanned_manual: false,
      created_at: "2026-12-23T09:30:00.000Z",
    },
    {
      id: "b2",
      tenant_id: "33333333-3333-4333-8333-333333333333",
      receipt_id: "dcdcdcdc-0000-4000-8000-000000000001",
      code: "DTDU0000000003",
      markbox: "DTD-9001",
      client_name: "Cliente Demo",
      cbm: 0.75,
      weight_kg: 12,
      source_receipt_cn_id: null,
      scanned_at: "2026-12-23T10:06:00.000Z",
      scanned_by_operario_id: "aaaaaaaa-0000-4000-8000-000000000002",
      scanned_manual: false,
      created_at: "2026-12-23T09:31:00.000Z",
    },
  ],
};

describe("SDD-0746 · ReceptionScanClient", () => {
  it("muestra el estado «Recibiendo» con contraste claro sobre la tarjeta navy", () => {
    render(
      <ReceptionScanClient
        receipt={RECEIPT}
        tenantId={RECEIPT.tenant_id}
        operario={{ operario_id: "op-demo", firstName: "Operario" }}
      />,
    );

    const estado = screen.getByTestId("receipt-status");
    expect(estado).toHaveAttribute("role", "status");
    expect(estado).toHaveTextContent("Recibiendo");
    expect(estado.getAttribute("style")).toContain("var(--ink-side-strong)");
    expect(estado.getAttribute("style")).not.toMatch(/color:\s*var\(--ink\);/);
  });

  it("usa tinta AA en códigos y conteo escaneados en vez de --success como texto", () => {
    render(
      <ReceptionScanClient
        receipt={RECEIPT}
        tenantId={RECEIPT.tenant_id}
        operario={{ operario_id: "op-demo", firstName: "Operario" }}
      />,
    );

    const codigo = screen.getByText("DTDU0000000002");
    expect(codigo.getAttribute("style")).toContain("color: var(--ink)");
    expect(codigo.getAttribute("style")).not.toMatch(/color:\s*var\(--success\)/);

    const conteo = screen.getByText("2/2");
    expect(conteo.getAttribute("style")).toContain("color: var(--ink)");
    expect(conteo.getAttribute("style")).not.toMatch(/color:\s*var\(--success\)/);
  });

  it("el enlace «Lista» mide al menos 44px", () => {
    render(
      <ReceptionScanClient
        receipt={RECEIPT}
        tenantId={RECEIPT.tenant_id}
        operario={{ operario_id: "op-demo", firstName: "Operario" }}
      />,
    );
    const link = screen.getByRole("link", { name: /Lista/ });
    expect(link.style.minHeight).toBe("44px");
    expect(link.style.minWidth).toBe("44px");
  });
});
