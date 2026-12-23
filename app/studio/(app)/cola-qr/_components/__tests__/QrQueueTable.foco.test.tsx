/**
 * SDD-0743 · Cola QR: la región de tabla enfocable muestra foco visible
 * coherente con los tokens y se alcanza con Tab.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { QrOrder } from "@/lib/studio/qr-queue-types";

vi.mock("../../actions", () => ({
  markPrintedAction: vi.fn(),
  markDeliveredAction: vi.fn(),
  cancelQrOrderAction: vi.fn(),
}));

import { QrQueueTable } from "../QrQueueTable";

const orden: QrOrder = {
  id: "qr-1", tenant_id: "t", order_code: "FICT-001", warehouse_id: "w1",
  markbox: "DTD-0000", client_name: "Cliente ficticio", supplier_name: null,
  bultos: 1, sent_by_operario_id: null, sent_by_name: "Operario ficticio",
  sent_by_phone: null, sent_at: "2026-11-20T10:00:00Z", priority: "normal",
  status: "entregado", assigned_printer: null, printed_at: null, printed_by: null,
  delivered_at: "2026-11-20T11:00:00Z", delivered_by: null, cancelled_at: null,
  cancelled_by: null, cancel_reason: null, notes: null,
  created_at: "2026-11-20T10:00:00Z", updated_at: "2026-11-20T10:00:00Z",
};

afterEach(cleanup);

describe("SDD-0743 · foco visible de la región de Cola QR", () => {
  it("la región es alcanzable con Tab y usa la clase con foco visible", async () => {
    const user = userEvent.setup();
    render(
      <QrQueueTable
        orders={[orden]}
        tab="historial"
        selectedIds={new Set()}
        selectableIds={[]}
        selectAllRef={{ current: null }}
        onToggleSelect={() => {}}
        onToggleSelectAll={() => {}}
        onAfterAction={() => {}}
      />,
    );
    const region = screen.getByRole("region", { name: "Órdenes de impresión QR" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toHaveClass("qr-table-scroll");
    await user.tab();
    expect(region).toHaveFocus();
  });

  it("el CSS define outline de foco con el token de acción", () => {
    const css = readFileSync(
      join(process.cwd(), "app/studio/(app)/cola-qr/_components/cola-qr-paneles.css"),
      "utf8",
    );
    expect(css).toMatch(/\.qr-table-scroll\s*\{[^}]*overflow-x:\s*auto/);
    expect(css).toMatch(
      /\.qr-table-scroll:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--accion\)/,
    );
  });
});
