import { useState } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClientSearchHit } from "@/lib/studio/client-search-action";
import type { SupplierRow } from "./ProveedoresClient";
import type { StudioSupplierActionState } from "../actions";

const memory = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), close: vi.fn(), refresh: vi.fn(), success: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: memory.refresh }) }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({ useToast: () => ({ success: memory.success }) }));
vi.mock("@/lib/i18n", () => ({ useT: () => (key: string) => key === "chrome.action.cancel" ? "Cancelar" : "Cerrar" }));
vi.mock("../actions", () => ({ createStudioSupplierAction: memory.create, updateStudioSupplierAction: memory.update }));
// Solo el borde de búsqueda remota; DrawerShell, ConfirmDialog y accesibilidad son reales.
vi.mock("@/app/studio/_components/ui/ClientCombobox", () => ({ ClientCombobox: (props: {
  id: string; value: string; onManualChange: (s: string) => void; onSelect: (hit: ClientSearchHit) => void;
}) => <div>
  <input id={props.id} value={props.value} onChange={(e) => props.onManualChange(e.target.value)} />
  <button type="button" onClick={() => props.onSelect({ id: "cliente-ficticio", markbox: "FICTICIO", name: "Cliente de prueba", rif: null, person_id: null })}>Elegir cliente de prueba</button>
</div> }));

import { SupplierDrawer } from "./SupplierDrawer";

const supplier: SupplierRow = { id: "proveedor-ficticio", supplier_seq: 1, name: "Proveedor de prueba", client_markbox: "FICTICIO", notes: "Nota inicial", city: "Yiwu", wechat: "wechat-prueba", contact: "Contacto", orderCount: 0 };
type Mode = "alta" | "editar";
type Via = "cancelar" | "cerrar" | "escape" | "fondo";
const matrix = (["alta", "editar"] as const).flatMap(mode => (["cancelar", "cerrar", "escape", "fondo"] as const).map(via => ({ mode, via })));

function mount(mode: Mode, initialRows: SupplierRow[] = []) {
  function Parent({ rows }: { rows: SupplierRow[] }) {
    const [open, setOpen] = useState(true);
    return open ? <SupplierDrawer supplier={mode === "editar" ? supplier : undefined} allSuppliers={rows} onClose={() => { memory.close(); setOpen(false); }} />
      : <button onClick={() => setOpen(true)}>Reabrir</button>;
  }
  const view = render(<Parent rows={initialRows} />);
  return { ...view, receiveRows: (rows: SupplierRow[]) => view.rerender(<Parent rows={rows} />) };
}
const notes = () => screen.getByLabelText(/Notas internas/);
const form = () => document.getElementById("studio-supplier-form") as HTMLFormElement;
function exit(via: Via) {
  const panel = document.querySelector("aside[role=dialog]")!;
  if (via === "cancelar") fireEvent.click(within(panel as HTMLElement).getByRole("button", { name: "Cancelar" }));
  if (via === "cerrar") fireEvent.click(panel.querySelector("header button")!);
  if (via === "escape") fireEvent.keyDown(document, { key: "Escape" });
  if (via === "fondo") fireEvent.click(panel.parentElement!);
}
function ready(mode: Mode) {
  if (mode === "alta") {
    fireEvent.click(screen.getByRole("button", { name: "Elegir cliente de prueba" }));
    fireEvent.change(screen.getByLabelText("Nombre del proveedor"), { target: { value: "  Proveedor nuevo  " } });
  }
  fireEvent.change(notes(), { target: { value: "  Borrador local  " } });
}
function noWrites() { expect(memory.create).not.toHaveBeenCalled(); expect(memory.update).not.toHaveBeenCalled(); }
function deferred() {
  let resolve!: (value: StudioSupplierActionState) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<StudioSupplierActionState>((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}
beforeEach(() => { Object.values(memory).forEach(fn => fn.mockReset()); });
afterEach(() => { cleanup(); });

describe("SupplierDrawer · FRM-01 con acciones solo en memoria", () => {
  it.each(matrix)("$mode / $via: conserva borrador, foco y descarte deliberado", async ({ mode, via }) => {
    mount(mode);
    fireEvent.change(notes(), { target: { value: "Borrador local" } });
    act(() => notes().focus());
    exit(via);
    const dialog = screen.getByRole("dialog", { name: "Descartar cambios sin guardar" });
    expect(memory.close).not.toHaveBeenCalled();
    expect(within(dialog).getByRole("button", { name: "Seguir editando" })).toHaveFocus();
    fireEvent.click(within(dialog).getByRole("button", { name: "Seguir editando" }));
    await waitFor(() => expect(notes()).toHaveFocus());
    expect(notes()).toHaveValue("Borrador local");
    exit(via);
    fireEvent.click(screen.getByRole("button", { name: "Descartar cambios" }));
    expect(memory.close).toHaveBeenCalledTimes(1);
    noWrites();
    fireEvent.click(screen.getByRole("button", { name: "Reabrir" }));
    expect(notes()).toHaveValue(mode === "alta" ? "" : "Nota inicial");
  });

  it.each(matrix)("$mode / $via: intacto cierra sin preguntar", ({ mode, via }) => {
    mount(mode); exit(via);
    expect(memory.close).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); noWrites();
  });

  it.each(matrix)("$mode / $via: cambios revertidos y espacios normalizados no avisan", ({ mode, via }) => {
    mount(mode);
    fireEvent.change(notes(), { target: { value: "Cambio temporal" } });
    fireEvent.change(notes(), { target: { value: mode === "alta" ? "  " : "  Nota inicial  " } });
    exit(via); expect(memory.close).toHaveBeenCalledTimes(1); noWrites();
  });

  it.each(matrix)("$mode / $via: pendiente bloquea salida y doble envío; éxito cierra una vez", async ({ mode, via }) => {
    const d = deferred(); (mode === "alta" ? memory.create : memory.update).mockReturnValue(d.promise);
    mount(mode); ready(mode);
    act(() => { fireEvent.submit(form()); fireEvent.submit(form()); });
    expect(mode === "alta" ? memory.create : memory.update).toHaveBeenCalledTimes(1);
    expect(mode === "alta" ? memory.update : memory.create).not.toHaveBeenCalled();
    exit(via);
    expect(memory.close).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: "Descartar cambios sin guardar" })).not.toBeInTheDocument();
    const payload = { name: mode === "alta" ? "Proveedor nuevo" : supplier.name, city: mode === "alta" ? null : supplier.city, wechat: mode === "alta" ? null : supplier.wechat, contact: mode === "alta" ? null : supplier.contact, notes: "Borrador local" };
    if (mode === "alta") expect(memory.create).toHaveBeenCalledWith({ clientMarkbox: "FICTICIO", ...payload });
    else expect(memory.update).toHaveBeenCalledWith(supplier.id, payload);
    await act(async () => d.resolve({ ok: true, supplierId: supplier.id }));
    expect(memory.close).toHaveBeenCalledTimes(1); expect(memory.refresh).toHaveBeenCalledTimes(1); expect(memory.success).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each(matrix)("$mode / $via: fallo conserva datos, advierte al salir y permite reintento", async ({ mode, via }) => {
    const action = mode === "alta" ? memory.create : memory.update;
    const registros: unknown[] = [];
    action.mockResolvedValueOnce({ error: "No se pudo guardar la prueba" } satisfies StudioSupplierActionState)
      .mockImplementationOnce((...args: unknown[]) => { registros.push(args); return Promise.resolve({ ok: true, supplierId: supplier.id } satisfies StudioSupplierActionState); });
    mount(mode); ready(mode); fireEvent.submit(form());
    await screen.findByText("No se pudo guardar la prueba");
    expect(registros).toHaveLength(0);
    expect(notes()).toHaveValue("  Borrador local  "); expect(memory.close).not.toHaveBeenCalled();
    exit(via); fireEvent.click(screen.getByRole("button", { name: "Seguir editando" }));
    fireEvent.submit(form()); await waitFor(() => expect(memory.close).toHaveBeenCalledTimes(1));
    expect(action).toHaveBeenCalledTimes(2); expect(memory.success).toHaveBeenCalledTimes(1);
    expect(registros).toHaveLength(1);
  });

  it.each(matrix)("$mode / $via: aplicado y respuesta perdida no repite; puede revisar y salir", async ({ mode, via }) => {
    const registros: unknown[] = [];
    const d = deferred();
    const action = mode === "alta" ? memory.create : memory.update;
    action.mockImplementation((...args: unknown[]) => { registros.push(args); return d.promise; });
    const view = mount(mode); ready(mode); fireEvent.submit(form());
    expect(registros).toHaveLength(1);
    await act(async () => d.reject(new Error("detalle privado del transporte")));
    await screen.findByText(/Puede haberse aplicado/);
    expect(screen.queryByText("detalle privado del transporte")).not.toBeInTheDocument();
    expect(notes()).toHaveValue("  Borrador local  ");
    expect(screen.getByRole("button", { name: mode === "alta" ? "Crear proveedor" : "Guardar cambios" })).toBeDisabled();
    fireEvent.submit(form()); fireEvent.change(notes(), { target: { value: "Sigo editando" } }); fireEvent.submit(form());
    expect(action).toHaveBeenCalledTimes(1); expect(registros).toHaveLength(1);
    expect(memory.success).not.toHaveBeenCalled(); expect(memory.close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Actualizar lista de proveedores" }));
    expect(screen.getByRole("status")).toHaveTextContent("hasta recibirla");
    expect(screen.queryByRole("button", { name: "Revisé la lista; decidir otro intento" })).not.toBeInTheDocument();
    // Simula la lectura de la lista del servidor, con el alta ya aplicada.
    view.receiveRows([{ ...supplier, name: mode === "alta" ? "Proveedor nuevo" : supplier.name, notes: "Borrador local" }]);
    expect(screen.getByRole("list", { name: "Proveedores del cliente del intento" })).toHaveTextContent("Borrador local");
    expect(screen.getByText(/Lista actualizada recibida/)).toHaveTextContent("un nombre igual no confirma");
    fireEvent.submit(form()); expect(action).toHaveBeenCalledTimes(1);
    act(() => notes().focus()); exit(via);
    fireEvent.click(screen.getByRole("button", { name: "Seguir editando" }));
    await waitFor(() => expect(notes()).toHaveFocus());
    expect(notes()).toHaveValue("Sigo editando");
    exit(via); fireEvent.click(screen.getByRole("button", { name: "Descartar cambios" }));
    expect(memory.close).toHaveBeenCalledTimes(1); expect(registros).toHaveLength(1);
  });

  it.each(["alta", "editar"] as const)("%s: revisar homónimo no confirma ni desbloquea automáticamente", async mode => {
    const action = mode === "alta" ? memory.create : memory.update;
    action.mockRejectedValueOnce(new Error("respuesta perdida"));
    const view = mount(mode); ready(mode); fireEvent.submit(form());
    await screen.findByText(/Puede haberse aplicado/);
    fireEvent.click(screen.getByRole("button", { name: "Actualizar lista de proveedores" }));
    view.receiveRows([{ ...supplier, id: "homonimo", name: mode === "alta" ? "Proveedor nuevo" : supplier.name, notes: "Otro proveedor anterior" }]);
    expect(memory.success).not.toHaveBeenCalled(); expect(memory.close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Revisé la lista; decidir otro intento" }));
    expect(screen.getByRole("button", { name: "Mantener bloqueado" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Mantener bloqueado" }));
    fireEvent.submit(form()); expect(action).toHaveBeenCalledTimes(1);
  });

  it.each(["alta", "editar"] as const)("%s: rechazo antes de aplicar, revisión vigente y habilitación explícita permiten recuperar", async mode => {
    const registros: unknown[] = [];
    const action = mode === "alta" ? memory.create : memory.update;
    action.mockRejectedValueOnce(new Error("no se aplicó, pero el transporte no lo confirma"))
      .mockImplementationOnce((...args: unknown[]) => { registros.push(args); return Promise.resolve({ ok: true, supplierId: supplier.id } satisfies StudioSupplierActionState); });
    const view = mount(mode); ready(mode); fireEvent.submit(form());
    await screen.findByText(/Puede haberse aplicado/);
    fireEvent.click(screen.getByRole("button", { name: "Actualizar lista de proveedores" }));
    view.receiveRows([]);
    fireEvent.click(screen.getByRole("button", { name: "Revisé la lista; decidir otro intento" }));
    fireEvent.click(screen.getByRole("button", { name: "Habilitar otro intento" }));
    expect(action).toHaveBeenCalledTimes(1); expect(registros).toHaveLength(0);
    expect(notes()).toHaveValue("  Borrador local  ");
    fireEvent.submit(form());
    await waitFor(() => expect(memory.close).toHaveBeenCalledTimes(1));
    expect(action).toHaveBeenCalledTimes(2); expect(registros).toHaveLength(1);
    expect(memory.success).toHaveBeenCalledTimes(1);
  });

  it.each(["alta", "editar"] as const)("%s: fieldErrors es negativo confirmado, conserva literal y permite corregir sin fingir éxito", async mode => {
    const action = mode === "alta" ? memory.create : memory.update;
    const registros: unknown[] = [];
    action.mockResolvedValueOnce({ fieldErrors: { name: "Nombre inválido", notes: "Revisa las notas" } } satisfies StudioSupplierActionState)
      .mockImplementationOnce((...args: unknown[]) => { registros.push(args); return Promise.resolve({ ok: true, supplierId: supplier.id } satisfies StudioSupplierActionState); });
    mount(mode); ready(mode); fireEvent.submit(form());
    await screen.findByText("Nombre inválido");
    expect(screen.getByLabelText("Nombre del proveedor")).toHaveAttribute("aria-invalid", "true");
    expect(notes()).toHaveValue("  Borrador local  "); expect(registros).toHaveLength(0);
    expect(memory.close).not.toHaveBeenCalled(); expect(memory.success).not.toHaveBeenCalled();
    fireEvent.change(notes(), { target: { value: "  Corregido  " } }); fireEvent.submit(form());
    await waitFor(() => expect(memory.close).toHaveBeenCalledTimes(1));
    expect(registros).toHaveLength(1);
  });

  it.each([{}, { ok: false }] satisfies StudioSupplierActionState[])("respuesta incompleta %j no equivale a éxito", async response => {
    memory.create.mockResolvedValueOnce(response); mount("alta"); ready("alta"); fireEvent.submit(form());
    await screen.findByText(/Puede haberse aplicado/);
    expect(memory.close).not.toHaveBeenCalled(); expect(memory.success).not.toHaveBeenCalled();
    fireEvent.submit(form()); expect(memory.create).toHaveBeenCalledTimes(1);
  });

  it.each(["name", "city", "wechat", "contact", "notes"])("editar: protege el campo controlado %s aunque no tenga name", field => {
    mount("editar"); fireEvent.change(document.getElementById(`ssd-${field}`)!, { target: { value: "Cambio" } });
    exit("cancelar"); expect(screen.getByRole("dialog", { name: "Descartar cambios sin guardar" })).toBeInTheDocument(); noWrites();
  });

  it.each(["cancelar", "cerrar", "escape", "fondo"] as const)("alta / %s: buscar sin seleccionar no es borrador efectivo", via => {
    mount("alta"); fireEvent.change(document.getElementById("ssd-client")!, { target: { value: "Búsqueda sin elegir" } });
    exit(via); expect(memory.close).toHaveBeenCalledTimes(1); noWrites();
  });
  it("alta: selección cuenta como cambio y quitarla revierte el borrador", () => {
    mount("alta"); fireEvent.click(screen.getByRole("button", { name: "Elegir cliente de prueba" }));
    exit("cancelar"); expect(memory.close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Seguir editando" }));
    fireEvent.change(document.getElementById("ssd-client")!, { target: { value: "Otra búsqueda" } });
    exit("cancelar"); expect(memory.close).toHaveBeenCalledTimes(1); noWrites();
  });
});
