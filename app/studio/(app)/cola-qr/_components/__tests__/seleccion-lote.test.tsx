import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { QrOrder, QrQueueFilters } from "@/lib/studio/qr-queue-types";

const h = vi.hoisted(() => ({
  router: { replace: vi.fn(), refresh: vi.fn() },
  batch: vi.fn(async (state: unknown, fd: FormData) => {
    void state; void fd;
    return { error: "Control en memoria" };
  }),
  printed: vi.fn(), delivered: vi.fn(), cancel: vi.fn(),
  db: { from: vi.fn() }, denial: vi.fn<(...args: unknown[]) => string | null>(() => null),
}));
vi.mock("@/lib/db/server", () => ({ createClient: async () => h.db }));
vi.mock("@/lib/studio/rbac-guard", () => ({ moduleEditDenial: h.denial }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => h.router,
  usePathname: () => "/studio/cola-qr",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../../actions", () => ({
  batchAssignPrinterAction: h.batch,
  markPrintedAction: h.printed,
  markDeliveredAction: h.delivered,
  cancelQrOrderAction: h.cancel,
}));
vi.mock("@/lib/i18n", () => ({ useT: () => (key: string) => key }));
import { QrQueueClient } from "../QrQueueClient";

function orden(id: string, status: QrOrder["status"] = "pendiente"): QrOrder {
  return {
    id, tenant_id: "tenant-ficticio", order_code: `FICT-${id}`, warehouse_id: "w1",
    markbox: "DTD-0000", client_name: "Cliente ficticio", supplier_name: null,
    bultos: 1, sent_by_operario_id: null, sent_by_name: "Operario ficticio",
    sent_by_phone: null, sent_at: "2026-11-20T10:00:00Z", priority: "normal", status,
    assigned_printer: null, printed_at: null, printed_by: null, delivered_at: null,
    delivered_by: null, cancelled_at: null, cancelled_by: null, cancel_reason: null,
    notes: null, created_at: "2026-11-20T10:00:00Z", updated_at: "2026-11-20T10:00:00Z",
  };
}
const kpis = { pendientes: 2, urgentes: 0, imprimiendo: 0, impresosHoy: 0, bultosCola: 2 };
function vista(orders: QrOrder[], filters: QrQueueFilters = { tab: "cola" }) {
  return <QrQueueClient orders={orders} filters={filters} kpis={kpis}
    warehouses={[{ id: "w1", code: "W1", city: "Ciudad ficticia" }]} />;
}
function casilla(id: string) {
  return within(screen.getByRole("row", { name: new RegExp(`FICT-${id}\\b`) })).getByRole("checkbox");
}
function idsDelPanel() {
  return new FormData(document.querySelector<HTMLFormElement>("#batch-print-form")!).getAll("ids");
}
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("SDD-0688 · selección por lote QR con tabla y panel reales", () => {
  it("A→B por prioridad: cero marcadas visibles nunca entrega A al panel", async () => {
    const user = userEvent.setup();
    const { rerender } = render(vista([orden("A")]));
    await user.click(casilla("A"));
    await user.selectOptions(screen.getAllByRole("combobox")[1], "urgent");
    expect(h.router.replace).toHaveBeenCalledWith("/studio/cola-qr?priority=urgent", { scroll: false });
    rerender(vista([{ ...orden("B"), priority: "urgent" }], { tab: "cola", priority: "urgent" }));
    expect(casilla("B")).not.toBeChecked();
    // En el baseline este camino abre el panel con A aunque solo B esté visible.
    const obsoleta = screen.queryByRole("button", { name: "Asignar impresora" });
    if (obsoleta) {
      await user.click(obsoleta);
      expect(idsDelPanel()).toEqual([]);
    }
    expect(screen.queryByRole("button", { name: "Limpiar" })).not.toBeInTheDocument();
    await user.click(casilla("B"));
    await user.click(screen.getByRole("button", { name: "Asignar impresora" }));
    expect(idsDelPanel()).toEqual(["B"]);
    fireEvent.submit(document.querySelector<HTMLFormElement>("#batch-print-form")!);
    await waitFor(() => expect(h.batch).toHaveBeenCalledTimes(1));
    expect(h.batch.mock.calls[0][1].getAll("ids")).toEqual(["B"]);
  });

  it("nombres accesibles, estado parcial, marcar todas y Limpiar con foco", async () => {
    const user = userEvent.setup();
    render(vista([orden("A"), orden("B"), orden("C", "imprimiendo")]));
    const todas = screen.getByRole("checkbox", { name: "Seleccionar todas las órdenes pendientes visibles" });
    expect(screen.getByRole("checkbox", { name: "Seleccionar orden FICT-A" })).toBe(casilla("A"));
    expect(screen.getAllByRole("checkbox")).toHaveLength(3);
    await user.click(casilla("A"));
    expect(todas).toBePartiallyChecked();
    expect(todas).toHaveAttribute("aria-checked", "mixed");
    expect(screen.getByRole("status", { name: "Selección de órdenes QR" })).toHaveTextContent("1 seleccionada");
    await user.click(todas);
    expect(todas).toBeChecked();
    expect(todas).not.toBePartiallyChecked();
    expect(casilla("A")).toBeChecked(); expect(casilla("B")).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Asignar impresora" }));
    expect(idsDelPanel()).toEqual(["A", "B"]);
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Asignar impresora" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Limpiar" }));
    expect(todas).toHaveFocus();
    expect(casilla("A")).not.toBeChecked(); expect(casilla("B")).not.toBeChecked();
    expect(screen.queryByRole("button", { name: "Limpiar" })).not.toBeInTheDocument();
    await user.keyboard(" ");
    expect(todas).toBeChecked();
    await user.keyboard(" ");
    expect(todas).not.toBeChecked();
  });

  it("refresh de A a B con igual cantidad no marca B ni conserva A", async () => {
    const user = userEvent.setup();
    const { rerender } = render(vista([orden("A")]));
    await user.click(casilla("A"));
    rerender(vista([orden("B")]));
    const todas = screen.getByRole("checkbox", { name: "Seleccionar todas las órdenes pendientes visibles" });
    expect(todas).not.toBeChecked(); expect(casilla("B")).not.toBeChecked();
    expect(screen.queryByRole("button", { name: "Limpiar" })).not.toBeInTheDocument();
    await user.click(todas);
    await user.click(screen.getByRole("button", { name: "Asignar impresora" }));
    expect(idsDelPanel()).toEqual(["B"]);
  });

  it("el panel abierto pierde A por estado y un clic posterior solo envía B", async () => {
    const user = userEvent.setup();
    const { rerender } = render(vista([orden("A"), orden("B")]));
    await user.click(casilla("A")); await user.click(casilla("B"));
    await user.click(screen.getByRole("button", { name: "Asignar impresora" }));
    expect(idsDelPanel()).toEqual(["A", "B"]);
    rerender(vista([orden("A", "imprimiendo"), orden("B")]));
    expect(idsDelPanel()).toEqual(["B"]);
    expect(screen.getByRole("dialog")).toHaveTextContent("1 orden a procesar");
    expect(screen.getByRole("status", { name: "Selección de órdenes QR" })).toHaveTextContent("1 seleccionada");
    fireEvent.submit(document.querySelector<HTMLFormElement>("#batch-print-form")!);
    await waitFor(() => expect(h.batch).toHaveBeenCalledTimes(1));
    expect(h.batch.mock.calls[0][1].getAll("ids")).toEqual(["B"]);
  });

  it("cambiar el filtro con panel abierto retira el formulario y ningún clic envía A", async () => {
    const user = userEvent.setup();
    const { rerender } = render(vista([orden("A")]));
    await user.click(casilla("A"));
    await user.click(screen.getByRole("button", { name: "Asignar impresora" }));
    expect(idsDelPanel()).toEqual(["A"]);
    rerender(vista([{ ...orden("B"), priority: "urgent" }], { tab: "cola", priority: "urgent" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.querySelector("#batch-print-form")).toBeNull();
    expect(screen.getByRole("checkbox", { name: "Seleccionar todas las órdenes pendientes visibles" })).toHaveFocus();
    expect(h.batch).not.toHaveBeenCalled();
    await user.click(casilla("B"));
    await user.click(screen.getByRole("button", { name: "Asignar impresora" }));
    expect(idsDelPanel()).toEqual(["B"]);
  });

  it("sin elegibles cierra el panel, restaura foco y no resucita selección", async () => {
    const user = userEvent.setup();
    const { rerender } = render(vista([orden("A")]));
    await user.click(casilla("A"));
    await user.click(screen.getByRole("button", { name: "Asignar impresora" }));
    rerender(vista([orden("A", "impreso")]));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Almacén" })).toHaveFocus();
    expect(h.batch).not.toHaveBeenCalled();
    rerender(vista([orden("A")]));
    expect(casilla("A")).not.toBeChecked();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each(["almacén", "pestaña", "prioridad externa"])("cambio de %s limpia incluso si conserva el mismo ID", async (cambio) => {
    const user = userEvent.setup();
    const { rerender } = render(vista([orden("A")]));
    await user.click(casilla("A"));
    if (cambio === "almacén") {
      await user.selectOptions(screen.getByRole("combobox", { name: "Almacén" }), "w1");
      expect(h.router.replace).toHaveBeenCalledWith("/studio/cola-qr?warehouse=w1", { scroll: false });
      expect(casilla("A")).not.toBeChecked();
      rerender(vista([orden("A")], { tab: "cola", warehouse: "w1" }));
    } else if (cambio === "pestaña") {
      await user.click(screen.getByRole("tab", { name: "Historial" }));
      rerender(vista([orden("A", "impreso")], { tab: "historial" }));
      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
      rerender(vista([orden("A")]));
    } else {
      rerender(vista([orden("A")], { tab: "cola", priority: "urgent" }));
    }
    expect(casilla("A")).not.toBeChecked();
    expect(screen.queryByRole("button", { name: "Asignar impresora" })).not.toBeInTheDocument();
    expect(h.batch).not.toHaveBeenCalled();
  });

  it("con el envío en curso el botón queda bloqueado y un segundo clic no repite el lote", async () => {
    const user = userEvent.setup();
    render(vista([orden("A"), orden("B")]));
    await user.click(casilla("B"));
    await user.click(screen.getByRole("button", { name: "Asignar impresora" }));
    let resolver!: (valor: { error: string }) => void;
    h.batch.mockImplementationOnce(() => new Promise<{ error: string }>((resolve) => { resolver = resolve; }));
    const enviar = within(screen.getByRole("dialog")).getByRole("button", { name: "Imprimir 1 orden" });
    await user.click(enviar);
    await waitFor(() => expect(h.batch).toHaveBeenCalledTimes(1));
    expect(enviar).toBeDisabled();
    await user.click(enviar);
    expect(h.batch).toHaveBeenCalledTimes(1);
    expect(h.batch.mock.calls[0][1].getAll("ids")).toEqual(["B"]);
    await act(async () => resolver({ error: "Control en memoria" }));
    expect(h.batch).toHaveBeenCalledTimes(1);
  });

  it("con el envío en curso un refresco que vacía la selección no cierra el panel y el error se ve", async () => {
    const user = userEvent.setup();
    const { rerender } = render(vista([orden("A")]));
    await user.click(casilla("A"));
    await user.click(screen.getByRole("button", { name: "Asignar impresora" }));
    let resolver!: (valor: { error: string }) => void;
    h.batch.mockImplementationOnce(() => new Promise<{ error: string }>((resolve) => { resolver = resolve; }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Imprimir 1 orden" }));
    await waitFor(() => expect(h.batch).toHaveBeenCalledTimes(1));
    // El refresco periódico devuelve A ya en otro estado: no quedan elegibles.
    rerender(vista([orden("A", "imprimiendo")]));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(idsDelPanel()).toEqual(["A"]);
    await act(async () => resolver({ error: "RECHAZO_FICTICIO" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByRole("alert")).toHaveTextContent("RECHAZO_FICTICIO");
    // Al terminar se poda: el lote ya no tiene órdenes y no se puede reenviar A.
    expect(idsDelPanel()).toEqual([]);
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: /^Imprimir 0 / })).toBeDisabled();
    expect(h.batch).toHaveBeenCalledTimes(1);
  });

  it("el error de un envío anterior no aparece al abrir el panel para otro lote", async () => {
    const user = userEvent.setup();
    render(vista([orden("A"), orden("B")]));
    await user.click(casilla("A"));
    await user.click(screen.getByRole("button", { name: "Asignar impresora" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Imprimir 1 orden" }));
    await waitFor(() => expect(within(screen.getByRole("dialog")).getByRole("alert")).toHaveTextContent("Control en memoria"));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(casilla("B"));
    await user.click(screen.getByRole("button", { name: "Asignar impresora" }));
    expect(within(screen.getByRole("dialog")).queryByRole("alert")).toBeNull();
  });

  it("la acción real conserva la denegación de edición antes de cualquier escritura (dobles en memoria)", async () => {
    const { batchAssignPrinterAction } = await vi.importActual<typeof import("../../actions")>("../../actions");
    h.denial.mockReturnValueOnce("No tienes permiso para editar");
    const fd = new FormData(); fd.append("ids", "A"); fd.set("printer_label", "Impresora ficticia");
    expect(await batchAssignPrinterAction({}, fd)).toEqual({ error: "No tienes permiso para editar" });
    expect(h.denial).toHaveBeenCalledWith(h.db, "qrqueue");
    expect(h.db.from).not.toHaveBeenCalled();
  });
});
