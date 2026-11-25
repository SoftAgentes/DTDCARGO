import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WarehouseReceiptRow } from "@/lib/studio/warehouse-cn-types";

const h = vi.hoisted(() => ({
  url: "hub=YIW", router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() },
  pay: vi.fn(), status: vi.fn(), remove: vi.fn(), freeze: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => h.router, usePathname: () => "/studio/cn",
  useSearchParams: () => new URLSearchParams(h.url),
}));
vi.mock("../../actions", () => ({
  bulkChangeReceiptPaymentStatusAction: h.pay, bulkChangeReceiptStatusAction: h.status,
  deleteReceiptsAction: h.remove, changeReceiptPaymentStatusAction: vi.fn(),
  changeReceiptStatusAction: vi.fn(), markReceiptVerifiedAction: vi.fn(), createReceiptAction: vi.fn(),
}));
vi.mock("../../rate-snapshot-actions", () => ({ freezePendingRatesAction: h.freeze }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ show: vi.fn(), success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }),
}));
import { AlmacenCnClient } from "../AlmacenCnClient";

function fila(id: string): WarehouseReceiptRow {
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
  } as WarehouseReceiptRow;
}
function vista(ids: string[], permisos = true, tarifasDisponibles = false) {
  return <AlmacenCnClient receipts={ids.map(fila)} warehouses={[]} clients={[]} cities={[]} filters={{}}
    puedeCongelarTarifas={permisos}
    tarifas={tarifasDisponibles ? { disponible: true, porRecepcion: {} } : undefined}
    eliminacion={permisos ? { estado: "lista", info: Object.fromEntries(ids.map(id => [id, { bloqueos: {}, avisos: { boxes: 2 } }])) } : undefined} />;
}
const marcar = (id: string) => screen.getByRole("checkbox", { name: `Seleccionar WR-${id}` });
const barra = () => screen.getByRole("region", { name: /Acciones masivas/ });
beforeEach(() => {
  vi.clearAllMocks(); h.url = "hub=YIW";
  h.pay.mockResolvedValue({ error: "Control en memoria" }); h.status.mockResolvedValue({ error: "Control en memoria" });
  h.remove.mockResolvedValue({ error: "Control en memoria" }); h.freeze.mockResolvedValue({ ok: false, error: "Control en memoria" });
});
afterEach(cleanup);

describe("SDD-0688 · CN selección efectiva, tabla y barra reales", () => {
  it("A→B por refresh no ofrece marcar pagado a A oculta", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista(["A"]));
    await user.click(marcar("A")); rerender(vista(["B"]));
    expect(marcar("B")).not.toBeChecked();
    const antigua = screen.queryByRole("button", { name: "Marcar pagados" });
    if (antigua) await user.click(antigua);
    expect(h.pay).not.toHaveBeenCalled();
    expect(screen.queryByRole("region", { name: /Acciones masivas/ })).toBeNull();
    rerender(vista(["A", "B"])); expect(marcar("A")).not.toBeChecked();
  });

  it.each([
    ["Marcar pagados", "pay", "pagado"], ["Marcar pago parcial", "pay", "parcial"],
    ["Marcar pago pendiente", "pay", "pendiente"], ["Volver a pendiente", "status", "pendiente_consolidacion"],
    ["Marcar incidencia", "status", "incidencia"], ["Congelar tarifas pendientes", "freeze", undefined],
  ] as const)("A+B→B: %s recibe solo B", async (nombre, accion, estado) => {
    const user = userEvent.setup(); const { rerender } = render(vista(["A", "B"], true, accion === "freeze"));
    await user.click(marcar("A")); await user.click(marcar("B"));
    rerender(vista(["B", "C"], true, accion === "freeze"));
    expect(marcar("B")).toBeChecked(); expect(marcar("C")).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Limpiar selección" })).toBePartiallyChecked();
    expect(barra()).toHaveAccessibleName("Acciones masivas · 1 seleccionadas");
    await user.click(within(barra()).getByRole("button", { name: nombre }));
    await waitFor(() => expect(h[accion]).toHaveBeenCalledTimes(1));
    expect(h[accion].mock.calls[0][0]).toEqual(["B"]);
    if (estado) expect(h[accion].mock.calls[0][1]).toBe(estado);
  });

  it("confirmación de pago abierta muestra códigos efectivos y aplica solo el subconjunto vigente", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista(["A", "B", "C", "D", "E"]));
    for (const id of ["A", "B", "C", "D", "E"]) await user.click(marcar(id));
    await user.click(within(barra()).getByRole("button", { name: "Marcar pagados" }));
    expect(screen.getByRole("button", { name: "Sí, aplicar" })).toBeEnabled();
    rerender(vista(["B", "Z"]));
    expect(barra()).toHaveTextContent("WR-B"); expect(barra()).not.toHaveTextContent("WR-A");
    await user.click(screen.getByRole("button", { name: "Sí, aplicar" }));
    await waitFor(() => expect(h.pay).toHaveBeenCalledWith(["B"], "pagado"));
  });

  it("borrado abierto actualiza códigos y callback; al perder todas no reaparece al volver A", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista(["A", "B"]));
    await user.click(marcar("A")); await user.click(marcar("B"));
    await user.click(within(barra()).getByRole("button", { name: "Eliminar…" }));
    rerender(vista(["B"]));
    const dialogo = screen.getByRole("dialog");
    expect(dialogo).toHaveTextContent("WR-B"); expect(dialogo).not.toHaveTextContent("WR-A");
    await user.type(within(dialogo).getByRole("textbox"), "Motivo ficticio de control");
    await user.click(within(dialogo).getByRole("button", { name: "Eliminar recepción" }));
    await waitFor(() => expect(h.remove).toHaveBeenCalledWith(["B"], "Motivo ficticio de control"));
    rerender(vista([])); expect(screen.queryByRole("dialog")).toBeNull();
    rerender(vista(["A"])); expect(marcar("A")).not.toBeChecked(); expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("cambio de hub conserva la limpieza por key aunque el ID continúe visible", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista(["A"]));
    await user.click(marcar("A")); h.url = "hub=CAN"; rerender(vista(["A"]));
    expect(marcar("A")).not.toBeChecked(); expect(screen.queryByRole("region", { name: /Acciones masivas/ })).toBeNull();
  });

  it("sin permisos no ofrece borrar/congelar y pending impide repetir pago", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista(["A", "B"], false, true));
    await user.click(marcar("A"));
    expect(within(barra()).queryByRole("button", { name: "Eliminar…" })).toBeNull();
    expect(within(barra()).queryByRole("button", { name: "Congelar tarifas pendientes" })).toBeNull();
    let resolver!: (valor: { error: string }) => void;
    h.pay.mockImplementationOnce(() => new Promise(resolve => { resolver = resolve; }));
    await user.click(within(barra()).getByRole("button", { name: "Marcar pagados" }));
    rerender(vista(["A", "B"], false));
    expect(within(barra()).getByRole("button", { name: "Marcar pagados" })).toBeDisabled();
    await user.click(within(barra()).getByRole("button", { name: "Marcar pagados" }));
    expect(h.pay).toHaveBeenCalledTimes(1);
    await act(async () => resolver({ error: "Denegado en memoria" }));
    expect(barra()).toHaveTextContent("Denegado en memoria");
  });
});
