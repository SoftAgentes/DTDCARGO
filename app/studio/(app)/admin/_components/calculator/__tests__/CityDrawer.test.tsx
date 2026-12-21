import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CalculatorCity } from "@/lib/studio/calculator-cities-types";
import { CityDrawer } from "../CityDrawer";
import { CiudadesPanel } from "../CiudadesPanel";

const mocks = vi.hoisted(() => ({
  update: vi.fn(), create: vi.fn(), remove: vi.fn(), close: vi.fn(),
  router: { refresh: vi.fn(), push: vi.fn() },
  toast: { success: vi.fn() },
}));
vi.mock("../../../calculator-actions", () => ({ updateCityAction: mocks.update, createCityAction: mocks.create, deleteCityAction: mocks.remove }));
vi.mock("next/navigation", () => ({ useRouter: () => mocks.router, usePathname: () => "/studio/admin", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({ useToast: () => mocks.toast }));
vi.mock("@/lib/i18n", () => ({ useT: () => (key: string) => key === "chrome.action.close" ? "Cerrar" : key }));

const city: CalculatorCity = {
  id: "10000000-0000-4000-8000-000000000001", tenant_id: "tenant",
  slug: "acarigua", label: "Acarigua", km: 175, casco: true,
  sort_order: 4, created_at: "2026-10-08", updated_at: "2026-10-08",
};
const checkbox = () => screen.getByRole("checkbox", { name: "Entrega incluida, sin costo adicional" });
const save = () => fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

describe("CityDrawer original · única opción de entrega", () => {
  beforeEach(() => {
    // jsdom no calcula layout: el trap real filtra controles por offsetParent.
    vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockImplementation(function (this: HTMLElement) {
      return this.parentElement;
    });
    mocks.update.mockReset(); mocks.create.mockReset(); mocks.remove.mockReset(); mocks.close.mockReset();
    mocks.router.refresh.mockReset(); mocks.router.push.mockReset(); mocks.toast.success.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it.each([true, false])("carga el estado persistido casco=%s en la única casilla", (included) => {
    render(<CityDrawer mode="edit" city={{ ...city, casco: included }} onClose={mocks.close} />);
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(checkbox()).toHaveProperty("checked", included);
    expect(checkbox()).toHaveAccessibleDescription(/Si está marcada, el cliente no paga recargo/);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it.each([true, false])("envía el FormData original al cambiar casco desde %s y confirma después de guardar", async (included) => {
    mocks.update.mockResolvedValue({ ok: true });
    render(<CityDrawer mode="edit" city={{ ...city, casco: included }} onClose={mocks.close} />);
    fireEvent.click(checkbox());
    save();
    await waitFor(() => expect(mocks.close).toHaveBeenCalledOnce());
    const [id, , data] = mocks.update.mock.calls[0];
    expect(id).toBe(city.id);
    expect(data.get("casco")).toBe(included ? null : "on");
    expect(data.get("label")).toBe(city.label);
    expect(data.get("slug")).toBe(city.slug);
    expect(data.get("km")).toBe(String(city.km));
    expect(data.get("sort_order")).toBe(String(city.sort_order));
    expect(mocks.toast.success).toHaveBeenCalledWith("Ciudad actualizada");
    expect(mocks.router.refresh).toHaveBeenCalledOnce();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("el listado abre sólo Editar ciudad y cancelar descarta el borrador sin mutar", () => {
    render(<CiudadesPanel cities={[city]} isAdmin />);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByText("Zonas con entrega incluida")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Editar ciudad" }));
    expect(screen.getByRole("dialog", { name: "Editar ciudad" })).toBeVisible();
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    fireEvent.click(checkbox());
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Incluida")).toBeVisible();
    expect(mocks.update).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Editar ciudad" }));
    expect(checkbox()).toBeChecked();
  });

  it("conserva la casilla y otros campos ante error, permite reintentar y no anuncia éxito anticipado", async () => {
    let resolve!: (value: { error: string }) => void;
    mocks.update.mockImplementationOnce(() => new Promise((r) => { resolve = r; }));
    render(<CityDrawer mode="edit" city={city} onClose={mocks.close} />);
    fireEvent.click(checkbox());
    fireEvent.change(screen.getByLabelText("Orden"), { target: { value: "8" } });
    save();
    await screen.findByRole("button", { name: "Guardando…" });
    expect(checkbox()).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cerrar" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Guardando…" }));
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(mocks.toast.success).not.toHaveBeenCalled();
    expect(mocks.close).not.toHaveBeenCalled();
    await act(async () => resolve({ error: "No se pudo guardar la ciudad. Tu selección se conserva; intenta de nuevo." }));
    expect(screen.getByRole("alert")).toHaveFocus();
    expect(checkbox()).not.toBeChecked();
    expect(screen.getByLabelText("Orden")).toHaveValue(8);
    expect(mocks.router.refresh).not.toHaveBeenCalled();
    expect(mocks.toast.success).not.toHaveBeenCalled();
    expect(mocks.close).not.toHaveBeenCalled();
    mocks.update.mockResolvedValueOnce({ ok: true });
    save();
    await waitFor(() => expect(mocks.close).toHaveBeenCalledOnce());
    expect(mocks.update.mock.calls[1][2].get("casco")).toBeNull();
    expect(mocks.update.mock.calls[1][2].get("sort_order")).toBe("8");
    expect(mocks.toast.success).toHaveBeenCalledOnce();
  });

  it("un segundo error con el mismo texto devuelve el foco al aviso, y escribir no se lo quita a la persona", async () => {
    mocks.update.mockResolvedValue({ error: "No se pudo guardar la ciudad. Tu selección se conserva; intenta de nuevo." });
    render(<CityDrawer mode="edit" city={city} onClose={mocks.close} />);
    const guardar = screen.getByRole("button", { name: "Guardar cambios" });
    fireEvent.click(guardar);
    const alerta = await screen.findByRole("alert");
    await waitFor(() => expect(alerta).toHaveFocus());

    // Lo que hace el navegador al hacer clic: el foco pasa al botón.
    guardar.focus();
    fireEvent.click(guardar);
    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(alerta).toHaveFocus());

    const nombre = screen.getByLabelText(/^Nombre/);
    nombre.focus();
    fireEvent.change(nombre, { target: { value: "Acarigua Centro" } });
    expect(nombre).toHaveFocus();
  });

  it("no-admin conserva lectura de estados y no abre controles de edición", () => {
    render(<CiudadesPanel cities={[city]} isAdmin={false} />);
    expect(screen.getByText("Incluida")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Editar ciudad" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Nueva ciudad/ })).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("abre en No y devuelve la decisión a Eliminar sin acciones, con Tab dentro del panel", async () => {
    const usuario = userEvent.setup();
    render(<CiudadesPanel cities={[city]} isAdmin />);
    await usuario.click(screen.getByRole("button", { name: "Editar ciudad" }));
    await usuario.click(screen.getByRole("button", { name: "Eliminar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "No" })).toHaveFocus());
    await usuario.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("button", { name: "Eliminar" })).toHaveFocus());
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
    await usuario.tab();
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();
    await usuario.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("anuncia y enfoca cada error de eliminación idéntico sin duplicar, y permite continuar con Tab", async () => {
    const usuario = userEvent.setup();
    let resolver!: (value: { error: string }) => void;
    mocks.remove.mockImplementation(() => new Promise((r) => { resolver = r; }));
    render(<CiudadesPanel cities={[city]} isAdmin />);
    await usuario.click(screen.getByRole("button", { name: "Editar ciudad" }));
    for (let intento = 1; intento <= 2; intento++) {
      await usuario.click(screen.getByRole("button", { name: "Eliminar" }));
      await usuario.tab({ shift: true });
      expect(screen.getByRole("button", { name: "Sí, eliminar" })).toHaveFocus();
      await usuario.keyboard("{Enter}");
      await screen.findByRole("button", { name: "Eliminando…" });
      await usuario.keyboard("{Enter}");
      expect(mocks.remove).toHaveBeenCalledTimes(intento);
      await act(async () => resolver({ error: "Error ficticio eliminar" }));
      await waitFor(() => expect(screen.getByRole("alert")).toHaveFocus());
      expect(screen.getByRole("alert")).toHaveTextContent("Error ficticio eliminar");
      await usuario.tab();
      expect(screen.getByRole("button", { name: "Eliminar" })).toHaveFocus();
    }
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.toast.success).not.toHaveBeenCalled();
  });

  it.each([{ error: "Error tardío" }, { ok: true }])("descarta una eliminación anterior tras cerrar y reabrir: %j", async (resultado) => {
    const usuario = userEvent.setup();
    let resolver!: (value: typeof resultado) => void;
    mocks.remove.mockImplementationOnce(() => new Promise((r) => { resolver = r; }));
    render(<CiudadesPanel cities={[city]} isAdmin />);
    await usuario.click(screen.getByRole("button", { name: "Editar ciudad" }));
    await usuario.click(screen.getByRole("button", { name: "Eliminar" }));
    await usuario.tab({ shift: true });
    await usuario.keyboard("{Enter}");
    await screen.findByRole("button", { name: "Eliminando…" });
    await usuario.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await usuario.click(screen.getByRole("button", { name: "Editar ciudad" }));
    const nombre = screen.getByLabelText(/^Nombre/);
    await usuario.click(nombre);
    await act(async () => resolver(resultado));
    expect(nombre).toHaveFocus();
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(mocks.toast.success).not.toHaveBeenCalled();
  });

  it("el éxito de eliminación cierra la instancia vigente una sola vez", async () => {
    const usuario = userEvent.setup();
    mocks.remove.mockResolvedValueOnce({ ok: true });
    render(<CiudadesPanel cities={[city]} isAdmin />);
    await usuario.click(screen.getByRole("button", { name: "Editar ciudad" }));
    await usuario.click(screen.getByRole("button", { name: "Eliminar" }));
    await usuario.tab({ shift: true });
    await usuario.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(city.id);
    expect(mocks.toast.success).toHaveBeenCalledExactlyOnceWith("Ciudad eliminada");
  });

  it.each([true, false])("el aviso corresponde a la última operación al alternar errores; eliminar primero=%s", async (eliminarPrimero) => {
    const usuario = userEvent.setup();
    mocks.remove.mockResolvedValue({ error: "Error ficticio eliminar" });
    mocks.update.mockResolvedValue({ error: "Error ficticio guardar" });
    render(<CityDrawer mode="edit" city={city} onClose={mocks.close} />);
    async function eliminar() {
      await usuario.click(screen.getByRole("button", { name: "Eliminar" }));
      await usuario.tab({ shift: true });
      await usuario.keyboard("{Enter}");
      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent("Error ficticio eliminar");
        expect(screen.getByRole("alert")).toHaveFocus();
      });
      expect(screen.getByRole("alert")).not.toHaveTextContent("Error ficticio guardar");
    }
    async function guardar() {
      await usuario.click(screen.getByRole("button", { name: "Guardar cambios" }));
      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent("Error ficticio guardar");
        expect(screen.getByRole("alert")).toHaveFocus();
      });
      expect(screen.getByRole("alert")).not.toHaveTextContent("Error ficticio eliminar");
    }
    if (eliminarPrimero) { await eliminar(); await guardar(); }
    else { await guardar(); await eliminar(); }
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(city.id);
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.close).not.toHaveBeenCalled();
    expect(mocks.toast.success).not.toHaveBeenCalled();
  });

  it("crear conserva el borrador ante error y confirma el éxito del reintento", async () => {
    const usuario = userEvent.setup();
    mocks.create.mockResolvedValueOnce({ error: "Error ficticio crear" });
    render(<CityDrawer mode="create" onClose={mocks.close} />);
    await usuario.type(screen.getByLabelText(/^Nombre/), "Ciudad ficticia");
    await usuario.type(screen.getByLabelText(/^Km desde Valencia/), "10");
    await usuario.click(screen.getByRole("button", { name: "Crear ciudad" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveFocus());
    expect(screen.getByRole("alert")).toHaveTextContent("Error ficticio crear");
    expect(screen.getByLabelText(/^Nombre/)).toHaveValue("Ciudad ficticia");
    expect(screen.queryByRole("button", { name: "Eliminar" })).toBeNull();
    mocks.create.mockResolvedValueOnce({ ok: true, createdId: "ciudad-ficticia" });
    await usuario.click(screen.getByRole("button", { name: "Crear ciudad" }));
    await waitFor(() => expect(mocks.close).toHaveBeenCalledOnce());
    expect(mocks.toast.success).toHaveBeenCalledExactlyOnceWith("Ciudad creada");
    expect(mocks.router.push).toHaveBeenCalledExactlyOnceWith("/studio/admin?section=calculadora&tab=ciudades&highlight=ciudad-ficticia&hl-tone=warm");
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  // SDD-0592: el navegador suelta el foco al deshabilitar el botón. jsdom no, e ignora
  // `blur()` en un control deshabilitado: se habilita sólo para soltarlo. El campo con
  // error recibe el foco porque se marca con `aria-invalid`.
  it.each([
    ["label", /^Nombre/],
    ["slug", /^Identificador/],
    ["km", /^Km desde Valencia/],
    ["sort_order", /^Orden/],
  ])("un error sólo en %s marca ese campo y le lleva el foco al terminar el envío", async (name, etiqueta) => {
    let resolve!: (value: { fieldErrors: Record<string, string> }) => void;
    mocks.update.mockImplementationOnce(() => new Promise((r) => { resolve = r; }));
    render(<CityDrawer mode="edit" city={city} onClose={mocks.close} />);
    const guardar = screen.getByRole<HTMLButtonElement>("button", { name: "Guardar cambios" });
    guardar.focus();
    fireEvent.click(guardar);
    await waitFor(() => expect(guardar).toBeDisabled());
    guardar.disabled = false;
    guardar.blur();
    guardar.disabled = true;
    await act(async () => resolve({ fieldErrors: { [name]: "Revisa este dato." } }));
    const campo = screen.getByLabelText(etiqueta);
    expect(campo).toHaveAttribute("aria-invalid", "true");
    await waitFor(() => expect(campo).toHaveFocus());
    expect(mocks.close).not.toHaveBeenCalled();
  });
});
