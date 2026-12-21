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
  // JSDOM no calcula geometría; el banco Chromium comprueba la reserva real.
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.clearAllMocks(); h.url = "hub=YIW";
  h.pay.mockResolvedValue({ error: "Control en memoria" }); h.status.mockResolvedValue({ error: "Control en memoria" });
  h.remove.mockResolvedValue({ error: "Control en memoria" }); h.freeze.mockResolvedValue({ ok: false, error: "Control en memoria" });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("SDD-0688 · CN selección efectiva, tabla y barra reales", () => {
  for (const accion of ["pay", "status", "freeze", "remove"] as const) {
    for (const parcial of [false, true]) {
      it.each(["error", "éxito"] as const)(`${accion}: resultado %s de lote original sobrevive a pérdida ${parcial ? "parcial" : "total"} sin limpiar la nueva selección`, async (resultado) => {
        const user = userEvent.setup();
        const enviados = parcial ? ["A", "B"] : ["A"];
        const { rerender } = render(vista(enviados, true, true));
        for (const id of enviados) await user.click(marcar(id));
        let resolver!: (valor: Record<string, unknown>) => void;
        h[accion].mockImplementationOnce(() => new Promise(resolve => { resolver = resolve; }));
        const nombre = { pay: "Marcar pagados", status: "Marcar incidencia", freeze: "Congelar tarifas pendientes", remove: "Eliminar…" }[accion];
        await user.click(within(barra()).getByRole("button", { name: nombre }));
        if (accion === "remove") {
          const dialogo = screen.getByRole("dialog");
          await user.type(within(dialogo).getByRole("textbox"), "Motivo ficticio de control");
          await user.click(within(dialogo).getByRole("button", { name: parcial ? "Eliminar recepciones" : "Eliminar recepción" }));
        }
        expect(h[accion]).toHaveBeenCalledTimes(1);
        expect(h[accion].mock.calls[0][0]).toEqual(enviados);
        rerender(vista(parcial ? ["B", "C"] : ["B"], true, true));
        const nueva = parcial ? "C" : "B";
        await user.click(marcar(nueva));
        expect(within(barra()).getByRole("button", { name: nombre })).toBeDisabled();
        await user.click(within(barra()).getByRole("button", { name: nombre }));
        expect(h[accion]).toHaveBeenCalledTimes(1);
        const retorno = resultado === "error" ? { ok: false, error: "RECHAZO_FICTICIO" }
          : accion === "freeze" ? { ok: true, frozen: enviados.length, alreadyFrozen: 0, skipped: [] }
          : accion === "remove" ? { ok: true, deleted: enviados.length, codes: enviados.map(id => `WR-${id}`) }
          : { ok: true, updated: enviados.length };
        await act(async () => resolver(retorno));
        expect(marcar(nueva)).toBeChecked();
        if (parcial) expect(marcar("B")).toBeChecked();
        const recibo = resultado === "error" ? screen.getByRole("alert") : within(barra()).getAllByRole("status").find(el => el.textContent?.includes("WR-A"))!;
        expect(recibo).toHaveTextContent("WR-A");
        if (parcial) expect(recibo).toHaveTextContent("WR-B");
        expect(h.router.refresh).toHaveBeenCalledTimes(resultado === "éxito" ? 1 : 0);
        rerender(vista(parcial ? ["B", "C"] : ["B"], true, true));
        expect(h.router.refresh).toHaveBeenCalledTimes(resultado === "éxito" ? 1 : 0);
        if (resultado === "error") {
          await user.click(within(barra()).getByRole("button", { name: nombre }));
          if (accion === "remove") {
            const dialogo = screen.getByRole("dialog");
            await user.type(within(dialogo).getByRole("textbox"), "Reintento ficticio");
            await user.click(within(dialogo).getByRole("button", { name: parcial ? "Eliminar recepciones" : "Eliminar recepción" }));
          }
          await waitFor(() => expect(h[accion]).toHaveBeenCalledTimes(2));
          expect(h[accion].mock.calls[1][0]).toEqual(parcial ? ["B", "C"] : ["B"]);
        }
      });
    }
  }

  it("pago iniciado conserva rechazo al cambiar hub; sin selección no ofrece reenvío de A", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista(["A"]));
    await user.click(marcar("A"));
    let resolver!: (valor: { error: string }) => void;
    h.pay.mockImplementationOnce(() => new Promise(resolve => { resolver = resolve; }));
    await user.click(within(barra()).getByRole("button", { name: "Marcar pagados" }));
    h.url = "hub=CAN"; rerender(vista(["B"]));
    expect(screen.getByRole("status")).toHaveTextContent("WR-A");
    await act(async () => resolver({ error: "RECHAZO_DE_A" }));
    expect(screen.getByRole("alert")).toHaveTextContent("RECHAZO_DE_A WR-A");
    expect(screen.queryByRole("button", { name: "Marcar pagados" })).toBeNull();
    rerender(vista(["A", "B"])); expect(marcar("A")).not.toBeChecked();
    await user.click(marcar("B")); await user.click(within(barra()).getByRole("button", { name: "Marcar pagados" }));
    await waitFor(() => expect(h.pay).toHaveBeenCalledTimes(2));
    expect(h.pay.mock.calls[1][0]).toEqual(["B"]);
  });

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

  it("el aviso del lote se cierra con su botón y no se borra solo", async () => {
    const user = userEvent.setup(); render(vista(["A", "B"]));
    await user.click(marcar("A"));
    await user.click(within(barra()).getByRole("button", { name: "Marcar pagados" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Control en memoria WR-A"));
    const cerrar = within(barra()).getByRole("button", { name: "Cerrar aviso" });
    expect(cerrar).toHaveAttribute("type", "button");
    expect(cerrar.style.minWidth).toBe("32px"); expect(cerrar.style.minHeight).toBe("32px");
    await user.click(cerrar);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(marcar("A")).toBeChecked();
    expect(h.pay).toHaveBeenCalledTimes(1);
  });

  it("empezar otra selección borra el aviso del lote anterior", async () => {
    const user = userEvent.setup(); const { rerender } = render(vista(["A", "B"]));
    await user.click(marcar("A"));
    h.pay.mockResolvedValueOnce({ ok: true, updated: 1 });
    await user.click(within(barra()).getByRole("button", { name: "Marcar pagados" }));
    const exito = () => screen.queryAllByRole("status").find(el => el.textContent?.includes("WR-A"));
    await waitFor(() => expect(exito()).toBeDefined());
    rerender(vista(["B"]));
    // Sin selección, el éxito sigue a la vista hasta que el usuario haga algo.
    expect(marcar("B")).not.toBeChecked();
    expect(exito()).toBeDefined();
    await user.click(marcar("B"));
    expect(exito()).toBeUndefined();
    expect(within(barra()).queryByRole("button", { name: "Cerrar aviso" })).toBeNull();
    expect(barra()).toHaveAccessibleName("Acciones masivas · 1 seleccionadas");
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
