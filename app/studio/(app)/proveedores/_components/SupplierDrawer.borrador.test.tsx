import { useState } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClientSearchHit } from "@/lib/studio/client-search-action";
import type { SupplierRow } from "./ProveedoresClient";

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

function mount(mode: Mode) {
  function Parent() {
    const [open, setOpen] = useState(true);
    return open ? <SupplierDrawer supplier={mode === "editar" ? supplier : undefined} allSuppliers={[]} onClose={() => { memory.close(); setOpen(false); }} />
      : <button onClick={() => setOpen(true)}>Reabrir</button>;
  }
  return render(<Parent />);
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
  let resolve!: (value: { error?: string }) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<{ error?: string }>((ok, fail) => { resolve = ok; reject = fail; });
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
    await act(async () => d.resolve({}));
    expect(memory.close).toHaveBeenCalledTimes(1); expect(memory.refresh).toHaveBeenCalledTimes(1); expect(memory.success).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each(matrix)("$mode / $via: fallo conserva datos, advierte al salir y permite reintento", async ({ mode, via }) => {
    const action = mode === "alta" ? memory.create : memory.update;
    action.mockResolvedValueOnce({ error: "No se pudo guardar la prueba" }).mockResolvedValueOnce({});
    mount(mode); ready(mode); fireEvent.submit(form());
    await screen.findByText("No se pudo guardar la prueba");
    expect(notes()).toHaveValue("  Borrador local  "); expect(memory.close).not.toHaveBeenCalled();
    exit(via); fireEvent.click(screen.getByRole("button", { name: "Seguir editando" }));
    fireEvent.submit(form()); await waitFor(() => expect(memory.close).toHaveBeenCalledTimes(1));
    expect(action).toHaveBeenCalledTimes(2); expect(memory.success).toHaveBeenCalledTimes(1);
  });

  it.each(["alta", "editar"] as const)("%s: rechazo inesperado conserva borrador y permite corregir", async mode => {
    const action = mode === "alta" ? memory.create : memory.update;
    action.mockRejectedValueOnce(new Error("detalle privado del doble")).mockResolvedValueOnce({});
    mount(mode); ready(mode); fireEvent.submit(form());
    await screen.findByText(/No se pudo guardar el proveedor/);
    expect(screen.queryByText("detalle privado del doble")).not.toBeInTheDocument();
    expect(notes()).toHaveValue("  Borrador local  ");
    fireEvent.change(notes(), { target: { value: "Corregido" } }); fireEvent.submit(form());
    await waitFor(() => expect(memory.close).toHaveBeenCalledTimes(1));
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
