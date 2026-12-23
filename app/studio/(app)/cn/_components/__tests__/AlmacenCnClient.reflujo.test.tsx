/**
 * SDD-0743 · Almacén CN: tabla con scroll propio, checkbox con blanco táctil,
 * celda de huérfana contenida y menú de acciones fuera del recorte del contenedor.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WarehouseReceiptRow } from "@/lib/studio/warehouse-cn-types";

const h = vi.hoisted(() => ({
  url: "",
  router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() },
  pay: vi.fn(), status: vi.fn(), remove: vi.fn(), freeze: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => h.router,
  usePathname: () => "/studio/cn",
  useSearchParams: () => new URLSearchParams(h.url),
}));
vi.mock("../../actions", () => ({
  bulkChangeReceiptPaymentStatusAction: h.pay, bulkChangeReceiptStatusAction: h.status,
  deleteReceiptsAction: h.remove, changeReceiptPaymentStatusAction: vi.fn(),
  changeReceiptStatusAction: vi.fn(), markReceiptVerifiedAction: vi.fn(), createReceiptAction: vi.fn(),
}));
vi.mock("../../rate-snapshot-actions", () => ({
  freezePendingRatesAction: h.freeze,
  loadRateDrawerAction: vi.fn(),
  previewRateAction: vi.fn(),
  freezeRateAction: vi.fn(),
  previewElevatedRateAction: vi.fn(),
  freezeElevatedRateAction: vi.fn(),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ show: vi.fn(), success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }),
}));

import { AlmacenCnClient } from "../AlmacenCnClient";
import { ReceiptRowActions } from "../ReceiptRowActions";
import { ReceiptRateCell } from "../ReceiptRateCell";

function fila(id: string, extra: Partial<WarehouseReceiptRow> = {}): WarehouseReceiptRow {
  return {
    id, tenant_id: "ficticio", receipt_code: `WR-${id}`, warehouse_id: "w1",
    client_markbox: "DTD-0000", client_name: null, is_orphan: false, orphan_marks: null,
    orphan_brought_by: null, orphan_suspected_client: null, supplier_name: "Proveedor ficticio",
    supplier_name_translated: null, boxes: 2, total_cbm: 1, total_weight_kg: 10,
    status: "pendiente_consolidacion", shipment_id: null, received_at: "2026-11-20",
    notes: null, destination_city: null, payment_status: "pendiente", invoice_verified_at: null,
    deleted_at: null, created_at: "2026-11-20T10:00:00Z", updated_at: "2026-11-20T10:00:00Z",
    warehouse: { code: "YIW-A1", hub_code: "YIW", hub_name_es: "Yiwu", hub_name_cn: "义乌" },
    items: [], items_count: 0,
    ...extra,
  };
}

const RAIZ = process.cwd();
const fuente = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.clearAllMocks();
  h.url = "";
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.querySelectorAll(".studio-sys").forEach((el) => el.remove());
});

describe("SDD-0743 · Almacén CN sin recortes", () => {
  it("la tabla vive en una región desplazable y el checkbox tiene área de 32 px", () => {
    render(
      <AlmacenCnClient
        receipts={[
          fila("1", { is_orphan: true, orphan_marks: "DTD-9999 / una marca huérfana muy larga" }),
        ]}
        warehouses={[]} clients={[]} cities={[]} filters={{}}
        tarifas={{ disponible: true, porRecepcion: {} }}
      />,
    );
    const region = screen.getByRole("region", { name: "Recepciones de almacén China" });
    expect(region).toHaveAttribute("tabindex", "0");
    const checkbox = screen.getByRole("checkbox", { name: "Seleccionar WR-1" });
    expect(checkbox.parentElement?.tagName).toBe("LABEL");
    expect(checkbox.parentElement).toHaveStyle({ width: "32px", height: "32px" });
    expect(screen.getByText("Sin tarifa").closest("button")).toHaveStyle({ minHeight: "32px" });
  });

  it("la marca huérfana queda contenida en su celda (sin pisar al proveedor)", () => {
    render(
      <AlmacenCnClient
        receipts={[fila("1", { is_orphan: true, orphan_marks: "DTD-9999 / una marca huérfana muy larga" })]}
        warehouses={[]} clients={[]} cities={[]} filters={{}}
      />,
    );
    const marca = screen.getByTitle("DTD-9999 / una marca huérfana muy larga");
    expect(marca.parentElement).toHaveStyle({ maxWidth: "100%", minWidth: "0px" });
    expect(marca).toHaveStyle({ flex: "1 1 auto", minWidth: "0px" });
  });

  it("el CSS de CN da scroll horizontal con overscroll contenido", () => {
    const css = fuente("app/studio/(app)/cn/_components/cn-paneles.css");
    expect(css).toMatch(/\.studio-cn-table-scroll\s*\{[^}]*overflow-x:\s*auto/);
    expect(css).toMatch(/\.studio-cn-table-scroll\s*\{[^}]*overscroll-behavior-x:\s*contain/);
  });

  it("el menú de acciones se monta en un portal fijo y no lo recorta la tabla", async () => {
    const user = userEvent.setup();
    const host = document.createElement("div");
    host.className = "studio-sys";
    document.body.appendChild(host);
    const { container } = render(
      <ReceiptRowActions receiptId="rec-1" currentStatus="pendiente_consolidacion" />,
    );
    const trigger = container.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!;
    await user.click(trigger);
    const menu = await screen.findByRole("menu");
    expect(menu.parentElement).toBe(host);
    expect(container.contains(menu)).toBe(false);
    expect(menu).toHaveStyle({ position: "fixed" });
    expect(menu.style.top !== "" || menu.style.bottom !== "").toBe(true);
  });

  it("el menú se cierra al hacer clic fuera incluso desde el portal", async () => {
    const user = userEvent.setup();
    render(<ReceiptRowActions receiptId="rec-1" currentStatus="pendiente_consolidacion" />);
    await user.click(document.querySelector('button[aria-haspopup="menu"]')!);
    expect(await screen.findByRole("menu")).toBeInTheDocument();
    await user.click(document.body);
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });

  it("los filtros de CN no imponen un ancho mínimo que desborde la página angosta", () => {
    render(
      <AlmacenCnClient
        receipts={[]} warehouses={[]} clients={[]} cities={[]} filters={{}}
      />,
    );
    for (const id of ["cn-q", "cn-hub", "cn-status"]) {
      const contenedor = document.getElementById(id)?.parentElement;
      expect(contenedor).toHaveStyle({ minWidth: "0px", maxWidth: "100%" });
      expect(contenedor?.style.flexShrink).not.toBe("0");
    }
    const fuenteCn = fuente("app/studio/(app)/cn/_components/AlmacenCnClient.tsx");
    expect(fuenteCn).not.toContain("minWidth: 240");
    expect(fuenteCn).not.toContain('flex: "0 0 220px"');
  });

  it("la celda de tarifa conserva el alto mínimo táctil aunque esté sin tarifa", () => {
    render(
      <ReceiptRateCell
        snapshot={null}
        disponible
        currentCbm={1}
        receiptCode="WR-1"
        onOpen={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: /WR-1/ })).toHaveStyle({ minHeight: "32px" });
  });
});
