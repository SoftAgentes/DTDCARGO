import { useState } from "react";
import { createClient as createSyntheticClient } from "@supabase/supabase-js";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClientSearchHit } from "@/lib/studio/client-search-action";
import type { SupplierRow } from "./ProveedoresClient";

const ports = vi.hoisted(() => ({ db: vi.fn(), denial: vi.fn(), revalidate: vi.fn(), refresh: vi.fn(), close: vi.fn(), success: vi.fn() }));
vi.mock("@/lib/db/server", () => ({ createClient: ports.db }));
vi.mock("@/lib/studio/rbac-guard", () => ({ moduleEditDenial: ports.denial }));
vi.mock("next/cache", () => ({ revalidatePath: ports.revalidate }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: ports.refresh }) }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({ useToast: () => ({ success: ports.success }) }));
vi.mock("@/lib/i18n", () => ({ useT: () => (key: string) => key === "chrome.action.cancel" ? "Cancelar" : "Cerrar" }));
vi.mock("@/app/studio/_components/ui/ClientCombobox", () => ({ ClientCombobox: (p: { id: string; value: string; onManualChange: (v: string) => void; onSelect: (v: ClientSearchHit) => void }) => <div>
  <input id={p.id} value={p.value} onChange={e => p.onManualChange(e.target.value)} />
  <button type="button" onClick={() => p.onSelect({ id: "cliente-local", markbox: "FICTICIO", name: "Cliente de prueba", rif: null, person_id: null })}>Elegir cliente de prueba</button>
</div> }));

// Acciones, validación, cajón y SDK reales. Solo fetch/puertos de sesión son sintéticos.
import { createStudioSupplierAction, updateStudioSupplierAction } from "../actions";
import { SupplierDrawer } from "./SupplierDrawer";

const TENANT = "00000000-0000-4000-8000-000000000001";
const ID = "00000000-0000-4000-8000-000000000002";
const input = { name: "Proveedor local", city: "Yiwu", wechat: null, contact: null, notes: "Nota local" };
const supplier: SupplierRow = { id: ID, client_markbox: "FICTICIO", supplier_seq: 1, ...input, orderCount: 0 };
type Mode = "alta" | "editar";
type Scenario = "ok" | "perdida" | "sin_fila" | "sin_id" | "json_roto" | "rechazo" | "proxy";

function backend(mode: Mode, initial: Scenario) {
  const rows: SupplierRow[] = mode === "editar" ? [{ ...supplier }] : [];
  const writes: Array<{ method: string; body: Record<string, unknown> }> = [];
  let scenario = initial;
  let sequence = 0;
  const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
  const fetch: typeof globalThis.fetch = vi.fn(async (resource: Parameters<typeof globalThis.fetch>[0], options?: Parameters<typeof globalThis.fetch>[1]) => {
    const url = new URL(String(resource));
    expect(url.origin).toBe("https://ejemplo.invalid");
    const route = url.pathname;
    if (route === "/rest/v1/user_tenants") return json([{ tenant_id: TENANT }]);
    if (route === "/rest/v1/clients") return json([{ markbox: "FICTICIO" }]);
    if (route === "/rest/v1/rpc/next_supplier_seq") return json(++sequence);
    expect(route).toBe("/rest/v1/suppliers_cn");
    const method = options?.method ?? "GET";
    expect(method).toBe(mode === "alta" ? "POST" : "PATCH");
    if (method === "PATCH") {
      expect(url.searchParams.get("id")).toBe(`eq.${ID}`);
      expect(url.searchParams.get("tenant_id")).toBe(`eq.${TENANT}`);
      expect(url.searchParams.get("deleted_at")).toBe("is.null");
    }
    if (scenario === "rechazo") return json({ code: "23505", message: "rechazo inequívoco de prueba", details: null, hint: null }, 409);
    const body = JSON.parse(String(options?.body)) as Record<string, unknown>;
    writes.push({ method, body });
    if (mode === "alta") rows.push({ ...supplier, ...input, id: `00000000-0000-4000-8000-${String(sequence + 10).padStart(12, "0")}`, supplier_seq: sequence, name: String(body.name), notes: body.notes as string | null });
    else Object.assign(rows[0], body);
    if (scenario === "perdida") throw new TypeError("fetch failed después de aplicación ficticia");
    if (scenario === "proxy") return new Response("respuesta de proxy no concluyente", { status: 502 });
    if (scenario === "json_roto") return new Response("{", { status: 201, headers: { "Content-Type": "application/json" } });
    if (scenario === "sin_fila") return json(null, 201);
    if (scenario === "sin_id") return json({}, 201);
    return mode === "alta" ? json({ id: rows.at(-1)!.id }, 201) : new Response(null, { status: 204 });
  });
  // Clave y host ficticios. Todo request usa este fetch en memoria; no se lee entorno.
  const client = createSyntheticClient("https://ejemplo.invalid", "fixture-local-sin-credencial-real", {
    global: { fetch }, auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  ports.db.mockResolvedValue(client);
  return { rows, writes, fetch, setScenario: (s: Scenario) => { scenario = s; }, sequence: () => sequence };
}

function mount(mode: Mode) {
  function Parent({ rows }: { rows: SupplierRow[] }) {
    const [open, setOpen] = useState(true);
    return open ? <SupplierDrawer supplier={mode === "editar" ? supplier : undefined} allSuppliers={rows} onClose={() => { ports.close(); setOpen(false); }} /> : <p>Cerrado</p>;
  }
  const view = render(<Parent rows={[]} />);
  if (mode === "alta") {
    fireEvent.click(screen.getByRole("button", { name: "Elegir cliente de prueba" }));
    fireEvent.change(screen.getByLabelText("Nombre del proveedor"), { target: { value: input.name } });
  }
  fireEvent.change(screen.getByLabelText(/Notas internas/), { target: { value: "  Nota literal  " } });
  return { receiveRows: (rows: SupplierRow[]) => view.rerender(<Parent rows={rows} />) };
}
const submit = () => fireEvent.submit(document.getElementById("studio-supplier-form")!);
const invoke = (mode: Mode) => mode === "alta" ? createStudioSupplierAction({ clientMarkbox: "FICTICIO", ...input }) : updateStudioSupplierAction(ID, input);

beforeEach(() => {
  Object.values(ports).forEach(p => p.mockReset()); ports.denial.mockResolvedValue(null);
  vi.spyOn(console, "error").mockImplementation(() => {});
  // Fallo cerrado si un código intenta escapar al fetch sintético de su cliente.
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Red real prohibida en este banco"));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("PostgREST real → acción real → SupplierDrawer", () => {
  it.each((["alta", "editar"] as const).flatMap(mode => (["perdida", "json_roto", "proxy"] as const).map(scenario => ({ mode, scenario }))))("$mode / $scenario: aplicación seguida de pérdida mantiene señal explícita", async ({ mode, scenario }) => {
    const db = backend(mode, scenario);
    const response = await invoke(mode);
    expect(response.resultado).toBe("incierto"); expect(response.ok).not.toBe(true);
    expect(db.writes).toHaveLength(1);
    expect(ports.revalidate).not.toHaveBeenCalled(); expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it.each(["sin_fila", "sin_id"] as const)("alta positiva %s no confirma éxito sin representación esperada", async scenario => {
    const db = backend("alta", scenario); const response = await invoke("alta");
    expect(response.resultado).toBe("incierto"); expect(response.ok).not.toBe(true); expect(db.rows).toHaveLength(1);
  });

  it.each(["alta", "editar"] as const)("%s: transporte interno bloquea segundo submit y revisión no confirma por nombre", async mode => {
    const db = backend(mode, "perdida"); const view = mount(mode); submit();
    await screen.findByText(/Puede haberse aplicado/);
    expect(db.writes).toHaveLength(1); expect(ports.success).not.toHaveBeenCalled();
    act(() => { submit(); submit(); });
    expect(db.writes).toHaveLength(1); expect(db.rows).toHaveLength(1);
    if (mode === "alta") expect(db.sequence()).toBe(1);
    expect(screen.getByLabelText(/Notas internas/)).toHaveValue("  Nota literal  ");
    fireEvent.click(screen.getByRole("button", { name: "Actualizar lista de proveedores" }));
    view.receiveRows([...db.rows]);
    expect(screen.getByRole("list", { name: "Proveedores del cliente del intento" })).toHaveTextContent(input.name);
    submit(); expect(db.writes).toHaveLength(1); expect(ports.close).not.toHaveBeenCalled();
  });

  it.each(["alta", "editar"] as const)("%s: negativo confirmado permite recuperación normal sin señal incierta", async mode => {
    const db = backend(mode, "rechazo"); mount(mode); submit();
    await screen.findByText("No se pudo guardar el proveedor. Prueba de nuevo.");
    expect(db.writes).toHaveLength(0); expect(ports.close).not.toHaveBeenCalled();
    expect(screen.queryByText(/Puede haberse aplicado/)).not.toBeInTheDocument();
    db.setScenario("ok"); submit();
    await waitFor(() => expect(ports.close).toHaveBeenCalledTimes(1));
    expect(db.writes).toHaveLength(1); expect(ports.success).toHaveBeenCalledTimes(1);
  });

  it.each(["alta", "editar"] as const)("%s: incertidumbre interna conserva habilitación deliberada, nunca autoenvía", async mode => {
    const db = backend(mode, "perdida"); const view = mount(mode); submit();
    await screen.findByText(/Puede haberse aplicado/);
    fireEvent.click(screen.getByRole("button", { name: "Actualizar lista de proveedores" })); view.receiveRows([...db.rows]);
    fireEvent.click(screen.getByRole("button", { name: "Revisé la lista; decidir otro intento" }));
    expect(screen.getByRole("button", { name: "Mantener bloqueado" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Mantener bloqueado" })); submit(); expect(db.writes).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Revisé la lista; decidir otro intento" }));
    fireEvent.click(screen.getByRole("button", { name: "Habilitar otro intento" }));
    expect(db.writes).toHaveLength(1); expect(ports.success).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Notas internas/)).toHaveValue("  Nota literal  ");
  });

  it.each(["alta", "editar"] as const)("%s: validación de campo real permanece negativa antes de escribir", async mode => {
    const db = backend(mode, "ok");
    const invalid = { ...input, name: "" };
    const response = mode === "alta" ? await createStudioSupplierAction({ clientMarkbox: "FICTICIO", ...invalid }) : await updateStudioSupplierAction(ID, invalid);
    expect(response.fieldErrors?.name).toBe("Indica el nombre del proveedor.");
    expect(response.resultado).toBeUndefined(); expect(db.writes).toHaveLength(0); expect(db.fetch).not.toHaveBeenCalled();
  });
});
