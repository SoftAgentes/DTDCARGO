/**
 * SDD-0645 · «Pasar a otro cliente»: el modal no deja confirmar sin cliente de
 * la lista, sin vista previa limpia ni sin motivo; muestra los bloqueos y lo
 * que se mueve; sin la migración, dice que no está disponible.
 */
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  preview: vi.fn(),
  reassign: vi.fn(),
  crear: vi.fn(),
  success: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("../../actions", () => ({
  previewReassignShipmentClient: (...a: unknown[]) => mocks.preview(...a),
  reassignShipmentClient: (...a: unknown[]) => mocks.reassign(...a),
  createClientForAssignmentAction: (...a: unknown[]) => mocks.crear(...a),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ show: vi.fn(), success: mocks.success, info: vi.fn(), error: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: mocks.refresh }) }));
// El buscador real habla con el servidor; acá basta con elegir un cliente.
vi.mock("@/app/studio/_components/ui/ClientCombobox", () => ({
  ClientCombobox: (props: {
    id: string;
    value: string;
    onSelect: (c: unknown) => void;
    onManualChange?: (text: string) => void;
    disabled?: boolean;
  }) => (
    <>
      <input id={props.id} value={props.value} readOnly disabled={props.disabled} />
      <button
        type="button"
        disabled={props.disabled}
        onClick={() => props.onManualChange?.("Alejandro Pérez")}
      >
        Escribir Alejandro Pérez
      </button>
      <button
        type="button"
        disabled={props.disabled}
        onClick={() => props.onSelect({ id: "cli-1", markbox: "DTD-1001", name: "Cliente Ficticio", rif: null, person_id: null })}
      >
        Elegir DTD-1001
      </button>
    </>
  ),
}));

const { ReassignClientPanel } = await import("../ReassignClientPanel");

const PROPS = {
  shipmentId: "shp-1",
  shipmentCode: "S-2026-0064",
  currentMarkbox: "DTD-0000",
  puedeCrearCliente: true,
};
const resultado = (outcome: string, extra: Record<string, unknown> = {}) => ({
  ok: true,
  resultado: {
    outcome,
    shipmentCode: "S-2026-0064",
    oldMarkbox: "DTD-0000",
    newMarkbox: "DTD-1001",
    blockers: {},
    warnings: { tarifa_congelada: 1 },
    portal: { documentos: { bl: 1 }, eventos: 2, eventosConNota: 1 },
    moved: { shipments: 1, warehouse_receipts_cn: 1, warehouse_boxes: 5, invoices: 1 },
    ...extra,
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.preview.mockResolvedValue(resultado("preview"));
  mocks.reassign.mockResolvedValue(resultado("reassigned"));
});
afterEach(cleanup);

async function abrirYElegir() {
  const user = userEvent.setup();
  render(<ReassignClientPanel {...PROPS} />);
  expect(screen.getByText("DTD-0000")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Pasar a otro cliente" }));
  const dialogo = screen.getByRole("dialog", { name: "Pasar a otro cliente" });
  await user.click(within(dialogo).getByRole("button", { name: "Elegir DTD-1001" }));
  return { user, dialogo };
}

describe("ReassignClientPanel", () => {
  it("vista previa, motivo y confirmación con el Shipping Mark nuevo", async () => {
    const { user, dialogo } = await abrirYElegir();
    expect(mocks.preview).toHaveBeenCalledWith("shp-1", "cli-1");
    await within(dialogo).findByText(/Se pasa de DTD-0000 a DTD-1001/);
    expect(dialogo.textContent).toContain("1 recepción del Almacén CN (5 cajas), 1 factura en borrador");
    expect(dialogo.textContent).toContain("DTD-0000 dejará de verlo en el Portal y DTD-1001 lo verá");
    // H-2: qué verá el nuevo, sin contenido. H-1: la tarifa congelada avisa, no bloquea.
    expect(dialogo.textContent).toContain("DTD-1001 va a ver en el Portal: 1 BL, 2 eventos del seguimiento (1 con nota)");
    expect(dialogo.textContent).toContain("1 recepción tiene tarifa congelada del cliente anterior; contabilidad debe reemplazarla antes de facturar.");

    // El motivo queda en la bitácora: se avisa que no lleve datos personales.
    expect(within(dialogo).getByLabelText("Motivo")).toHaveAccessibleDescription(/no escribas datos personales/);

    const confirmar = within(dialogo).getByRole("button", { name: "Pasar a DTD-1001" });
    expect(confirmar).toBeDisabled();
    await user.type(within(dialogo).getByLabelText("Motivo"), "abc");
    expect(confirmar).toBeDisabled();
    await user.type(within(dialogo).getByLabelText("Motivo"), "d");
    expect(confirmar).toBeEnabled();

    await user.click(confirmar);
    await waitFor(() => expect(mocks.reassign).toHaveBeenCalledWith("shp-1", "cli-1", "abcd"));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Embarque S-2026-0064 pasado a DTD-1001"));
    expect(mocks.refresh).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("con bloqueos los muestra y no ofrece motivo ni confirmar", async () => {
    mocks.preview.mockResolvedValue(resultado("blocked", { blockers: { factura_emitida: 1 } }));
    const { dialogo } = await abrirYElegir();
    await within(dialogo).findByText("No se puede pasar todavía");
    expect(dialogo.textContent).toContain("Tiene 1 factura emitida a nombre del cliente actual. Anúlala primero.");
    expect(within(dialogo).queryByLabelText("Motivo")).toBeNull();
    expect(within(dialogo).getByRole("button", { name: "Pasar a DTD-1001" })).toBeDisabled();
  });

  it("sin la migración dice que no está disponible y bloquea el buscador", async () => {
    mocks.preview.mockResolvedValue({ ok: false, error: "Esta acción todavía no está disponible.", noDisponible: true });
    const { dialogo } = await abrirYElegir();
    await within(dialogo).findByText("Esta acción todavía no está disponible.");
    expect(within(dialogo).getByRole("button", { name: "Elegir DTD-1001" })).toBeDisabled();
    expect(mocks.reassign).not.toHaveBeenCalled();
  });

  it("Cancelar cierra sin llamar al cambio", async () => {
    const { user, dialogo } = await abrirYElegir();
    await user.click(within(dialogo).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mocks.reassign).not.toHaveBeenCalled();
  });
});

describe("asignación rápida (DTD-0000)", () => {
  it("motivo de un clic y «Guardar» sin escribir nada", async () => {
    const user = userEvent.setup();
    render(<ReassignClientPanel {...PROPS} sinCliente />);
    await user.click(screen.getByRole("button", { name: "Asignar cliente" }));
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });
    await user.click(within(dialogo).getByRole("button", { name: "Elegir DTD-1001" }));
    await within(dialogo).findByText(/Se pasa de DTD-0000 a DTD-1001/);
    expect(within(dialogo).getByRole("button", { name: "Cliente identificado" })).toHaveAttribute("aria-pressed", "true");
    expect(within(dialogo).queryByLabelText("Otro motivo")).toBeNull();
    // Una sola ventana: no hay «y siguiente» cuando no hay cola.
    expect(within(dialogo).queryByRole("button", { name: "Guardar y siguiente" })).toBeNull();

    await user.click(within(dialogo).getByRole("button", { name: "Etiqueta legible en el almacén" }));
    await user.click(within(dialogo).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(mocks.reassign).toHaveBeenCalledWith("shp-1", "cli-1", "Etiqueta legible en el almacén"));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Embarque S-2026-0064 asignado a DTD-1001"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("«Otro» pide el motivo escrito antes de guardar", async () => {
    const user = userEvent.setup();
    render(<ReassignClientPanel {...PROPS} sinCliente />);
    await user.click(screen.getByRole("button", { name: "Asignar cliente" }));
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });
    await user.click(within(dialogo).getByRole("button", { name: "Elegir DTD-1001" }));
    await within(dialogo).findByText(/Se pasa de DTD-0000 a DTD-1001/);
    await user.click(within(dialogo).getByRole("button", { name: "Otro" }));
    const guardar = within(dialogo).getByRole("button", { name: "Guardar" });
    expect(guardar).toBeDisabled();
    await user.type(within(dialogo).getByLabelText("Otro motivo"), "abcd");
    expect(guardar).toBeEnabled();
  });
});

describe("AsignarClienteDialog con cola", () => {
  it("«Guardar y siguiente» guarda y pasa al próximo sin cerrar", async () => {
    const { AsignarClienteDialog } = await import("../AsignarClienteDialog");
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <AsignarClienteDialog
        cola={[{ id: "shp-1", code: "S-1" }, { id: "shp-2", code: "S-2" }]}
        sinCliente
        onClose={onClose}
      />,
    );
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });
    expect(dialogo.textContent).toContain("Sigue S-2");
    await user.click(within(dialogo).getByRole("button", { name: "Elegir DTD-1001" }));
    await within(dialogo).findByText(/Se pasa de DTD-0000 a DTD-1001/);
    await user.click(within(dialogo).getByRole("button", { name: "Guardar y siguiente" }));
    await waitFor(() => expect(mocks.reassign).toHaveBeenCalledWith("shp-1", "cli-1", "Cliente identificado"));
    await waitFor(() => expect(dialogo.textContent).toContain("Es el último sin cliente de la lista."));
    expect(dialogo.textContent).toContain("S-2");
    expect(onClose).not.toHaveBeenCalled();
    expect(within(dialogo).queryByRole("button", { name: "Guardar y siguiente" })).toBeNull();

    await user.click(within(dialogo).getByRole("button", { name: "Elegir DTD-1001" }));
    await waitFor(() => expect(mocks.preview).toHaveBeenLastCalledWith("shp-2", "cli-1"));
  });
});

describe("AsignarClienteDialog: la vista previa decide el modo rápido", () => {
  it("si otro asignó el embarque mientras la cola estaba abierta, pide motivo escrito y no ofrece «siguiente»", async () => {
    mocks.preview.mockResolvedValue(resultado("preview", { oldMarkbox: "DTD-2002" }));
    const { AsignarClienteDialog } = await import("../AsignarClienteDialog");
    const user = userEvent.setup();
    render(
      <AsignarClienteDialog
        cola={[{ id: "shp-1", code: "S-1" }, { id: "shp-2", code: "S-2" }]}
        sinCliente
        onClose={vi.fn()}
      />,
    );
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });
    await user.click(within(dialogo).getByRole("button", { name: "Elegir DTD-1001" }));
    await within(dialogo).findByText(/S-1 ya tiene cliente \(DTD-2002\)/);
    expect(within(dialogo).queryByRole("button", { name: "Cliente identificado" })).toBeNull();
    expect(within(dialogo).queryByRole("button", { name: "Guardar y siguiente" })).toBeNull();
    const pasar = within(dialogo).getByRole("button", { name: "Pasar a DTD-1001" });
    expect(pasar).toBeDisabled();
    await user.type(within(dialogo).getByLabelText("Motivo"), "abcd");
    await user.click(pasar);
    await waitFor(() => expect(mocks.reassign).toHaveBeenCalledWith("shp-1", "cli-1", "abcd"));
  });

  it("al pasar al siguiente, el foco vuelve al buscador y se anuncia el embarque", async () => {
    const { AsignarClienteDialog } = await import("../AsignarClienteDialog");
    const user = userEvent.setup();
    render(
      <AsignarClienteDialog
        cola={[{ id: "shp-1", code: "S-1" }, { id: "shp-2", code: "S-2" }]}
        sinCliente
        onClose={vi.fn()}
      />,
    );
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });
    await user.click(within(dialogo).getByRole("button", { name: "Elegir DTD-1001" }));
    await within(dialogo).findByText(/Se pasa de DTD-0000 a DTD-1001/);
    await user.click(within(dialogo).getByRole("button", { name: "Guardar y siguiente" }));
    await waitFor(() => expect(document.activeElement?.id).toBe("reasignar-cliente"));
    expect(dialogo.textContent).toContain("Guardado. Ahora: embarque S-2.");
  });
});

describe("AsignarClienteDialog: frenos del guardado", () => {
  it("en DTD-0000, «Guardar» está deshabilitado hasta que llega la vista previa", async () => {
    let soltar: (v: unknown) => void = () => {};
    mocks.preview.mockReturnValue(new Promise((r) => { soltar = r; }));
    const { AsignarClienteDialog } = await import("../AsignarClienteDialog");
    const user = userEvent.setup();
    render(<AsignarClienteDialog cola={[{ id: "shp-1", code: "S-1" }]} sinCliente onClose={vi.fn()} />);
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });
    const guardar = within(dialogo).getByRole("button", { name: "Guardar" });
    expect(guardar).toBeDisabled();
    await user.click(within(dialogo).getByRole("button", { name: "Elegir DTD-1001" }));
    expect(within(dialogo).getByRole("button", { name: "Guardar" })).toBeDisabled();
    expect(within(dialogo).getByRole("button", { name: "Guardar" })).toHaveAccessibleDescription(
      /Espera a que termine la revisión del cliente|Revisa el resultado para el cliente elegido/,
    );
    soltar(resultado("preview"));
    await within(dialogo).findByText(/Se pasa de DTD-0000 a DTD-1001/);
    // Misma espera determinista del caso de doble clic: la vista previa puede
    // pintarse un tick antes de que React apague la transición `cargando`.
    await waitFor(() =>
      expect(within(dialogo).getByRole("button", { name: "Guardar" })).toBeEnabled(),
    );
  });

  it("dos clics seguidos guardan una sola vez; ni el fondo ni Escape cierran mientras guarda", async () => {
    let soltar: (v: unknown) => void = () => {};
    mocks.reassign.mockReturnValue(new Promise((r) => { soltar = r; }));
    const { AsignarClienteDialog } = await import("../AsignarClienteDialog");
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <AsignarClienteDialog
        cola={[{ id: "shp-1", code: "S-1" }, { id: "shp-2", code: "S-2" }]}
        sinCliente
        onClose={onClose}
      />,
    );
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });
    await user.click(within(dialogo).getByRole("button", { name: "Elegir DTD-1001" }));
    await within(dialogo).findByText(/Se pasa de DTD-0000 a DTD-1001/);
    const guardar = within(dialogo).getByRole("button", { name: "Guardar" });
    const siguiente = within(dialogo).getByRole("button", { name: "Guardar y siguiente" });
    // Espera determinista: React 19 puede pintar la vista previa un tick antes
    // de apagar la transición `cargando`; mientras tanto los botones siguen
    // deshabilitados y un `.click()` crudo se ignora (flake del CI). Se espera
    // a que el freno de la vista previa suelte antes de probar el del ref.
    await waitFor(() => expect(guardar).toBeEnabled());
    expect(siguiente).toBeEnabled();
    // Mismo tick: el estado todavía no se pintó; el freno es el ref.
    guardar.click();
    siguiente.click();
    await waitFor(() => expect(mocks.reassign).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled();
    const fondo = dialogo.parentElement as HTMLElement;
    await user.click(fondo);
    await user.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    soltar(resultado("reassigned"));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(mocks.reassign).toHaveBeenCalledTimes(1);
  });
});

describe("AsignarClienteDialog: el freno del guardado se suelta", () => {
  it("después de «Guardar y siguiente», el siguiente se guarda y la ventana cierra", async () => {
    const { AsignarClienteDialog } = await import("../AsignarClienteDialog");
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <AsignarClienteDialog
        cola={[{ id: "shp-1", code: "S-1" }, { id: "shp-2", code: "S-2" }]}
        sinCliente
        onClose={onClose}
      />,
    );
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });
    await user.click(within(dialogo).getByRole("button", { name: "Elegir DTD-1001" }));
    await within(dialogo).findByText(/Se pasa de DTD-0000 a DTD-1001/);
    await user.click(within(dialogo).getByRole("button", { name: "Guardar y siguiente" }));
    await waitFor(() => expect(dialogo.textContent).toContain("Es el último sin cliente de la lista."));
    await user.click(within(dialogo).getByRole("button", { name: "Elegir DTD-1001" }));
    await within(dialogo).findByText(/Se pasa de DTD-0000 a DTD-1001/);
    await user.click(within(dialogo).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(mocks.reassign).toHaveBeenCalledTimes(2));
    expect(mocks.reassign).toHaveBeenLastCalledWith("shp-2", "cli-1", "Cliente identificado");
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it.each([
    ["devuelve un error", () => mocks.reassign.mockResolvedValue({ ok: false, error: "No se pudo guardar." })],
    ["lanza", () => mocks.reassign.mockRejectedValue(new Error("Red caída"))],
  ])("si el guardado %s, la ventana se puede cerrar después", async (_caso, preparar) => {
    preparar();
    const { AsignarClienteDialog } = await import("../AsignarClienteDialog");
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<AsignarClienteDialog cola={[{ id: "shp-1", code: "S-1" }]} sinCliente onClose={onClose} />);
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });
    await user.click(within(dialogo).getByRole("button", { name: "Elegir DTD-1001" }));
    await within(dialogo).findByText(/Se pasa de DTD-0000 a DTD-1001/);
    await user.click(within(dialogo).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(mocks.reassign).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(within(dialogo).getByRole("button", { name: "Cancelar" })).toBeEnabled());
    expect(onClose).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
    await user.click(within(dialogo).getByRole("button", { name: "Cancelar" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe("AsignarClienteDialog: crear cliente nuevo (SDD-0725)", () => {
  it("prellena el nombre con lo buscado, crea el cliente y encadena la asignación", async () => {
    mocks.preview.mockResolvedValue(resultado("preview", { newMarkbox: "DTD-9059" }));
    mocks.reassign.mockResolvedValue(resultado("reassigned", { newMarkbox: "DTD-9059" }));
    mocks.crear.mockResolvedValue({
      ok: true,
      createdMarkbox: "DTD-9059",
      createdClient: {
        id: "cli-nuevo",
        markbox: "DTD-9059",
        name: "Alejandro Pérez",
        rif: "V-12345678",
        person_id: null,
      },
    });
    const user = userEvent.setup();
    render(<ReassignClientPanel {...PROPS} sinCliente />);
    await user.click(screen.getByRole("button", { name: "Asignar cliente" }));
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });

    await user.click(within(dialogo).getByRole("button", { name: "Escribir Alejandro Pérez" }));
    await user.click(within(dialogo).getByRole("button", { name: "+ Crear cliente nuevo" }));

    const nombre = within(dialogo).getByLabelText(/^Nombre/);
    expect(nombre).toHaveValue("Alejandro Pérez");
    expect(within(dialogo).getByText(/Se crea sin acceso al Portal/)).toBeInTheDocument();
    await user.type(within(dialogo).getByLabelText(/^Cédula/), "V-12345678");
    await user.click(within(dialogo).getByRole("button", { name: "Crear cliente" }));

    await waitFor(() => expect(mocks.crear).toHaveBeenCalledTimes(1));
    const fd = mocks.crear.mock.calls[0][0] as FormData;
    expect(fd.get("doc_kind")).toBe("persona");
    expect(fd.get("name")).toBe("Alejandro Pérez");
    expect(fd.get("tier")).toBe("regular");
    expect(fd.get("rif")).toBe("V-12345678");
    expect(fd.get("email")).toBeNull();

    await waitFor(() => expect(mocks.preview).toHaveBeenCalledWith("shp-1", "cli-nuevo"));
    await within(dialogo).findByText(/Se pasa de DTD-0000 a DTD-9059/);
    expect(mocks.success).toHaveBeenCalledWith("Cliente DTD-9059 creado");
    expect((dialogo.querySelector("#reasignar-cliente") as HTMLInputElement).value).toBe(
      "DTD-9059 · Alejandro Pérez",
    );

    await user.click(within(dialogo).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(mocks.reassign).toHaveBeenCalledWith("shp-1", "cli-nuevo", "Cliente identificado"));
    await waitFor(() =>
      expect(mocks.success).toHaveBeenCalledWith("Embarque S-2026-0064 asignado a DTD-9059"),
    );
  });

  it("pide el nombre antes de llamar al servidor", async () => {
    const user = userEvent.setup();
    render(<ReassignClientPanel {...PROPS} sinCliente />);
    await user.click(screen.getByRole("button", { name: "Asignar cliente" }));
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });
    await user.click(within(dialogo).getByRole("button", { name: "+ Crear cliente nuevo" }));
    await user.click(within(dialogo).getByRole("button", { name: "Crear cliente" }));
    // El mensaje puede pintarse primero en el Aviso del botón (altaError) y en
    // el siguiente render quedarse solo bajo el campo (altaFieldErrors.name);
    // esperamos el error de campo estable en vez de un elemento que se reemplaza.
    await waitFor(() =>
      expect(within(dialogo).getByText("Indica el nombre.")).toHaveAttribute(
        "id",
        "reasignar-nuevo-nombre-error",
      ),
    );
    expect(mocks.crear).not.toHaveBeenCalled();
    expect(mocks.preview).not.toHaveBeenCalled();
  });

  it("si el alta falla, se queda en el formulario y «Volver a buscar» conserva el texto", async () => {
    mocks.crear.mockResolvedValue({ error: "Ya existe un cliente con ese RIF/cédula en este tenant." });
    const user = userEvent.setup();
    render(<ReassignClientPanel {...PROPS} sinCliente />);
    await user.click(screen.getByRole("button", { name: "Asignar cliente" }));
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });
    await user.click(within(dialogo).getByRole("button", { name: "Escribir Alejandro Pérez" }));
    await user.click(within(dialogo).getByRole("button", { name: "+ Crear cliente nuevo" }));
    await user.click(within(dialogo).getByRole("button", { name: "Crear cliente" }));

    await waitFor(() =>
      expect(
        within(dialogo).getByText("Ya existe un cliente con ese RIF/cédula en este tenant."),
      ).toBeInTheDocument(),
    );
    expect(within(dialogo).getByLabelText(/^Nombre/)).toBeInTheDocument();
    expect(mocks.preview).not.toHaveBeenCalled();

    await user.click(within(dialogo).getByRole("button", { name: "Volver a buscar" }));
    expect((dialogo.querySelector("#reasignar-cliente") as HTMLInputElement).value).toBe("Alejandro Pérez");
  });

  it("sin permiso de Clientes no muestra «+ Crear cliente nuevo»", async () => {
    const user = userEvent.setup();
    render(<ReassignClientPanel {...PROPS} sinCliente puedeCrearCliente={false} />);
    await user.click(screen.getByRole("button", { name: "Asignar cliente" }));
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });
    expect(within(dialogo).queryByRole("button", { name: "+ Crear cliente nuevo" })).toBeNull();
    expect(within(dialogo).getByLabelText("Cliente nuevo")).toBeInTheDocument();
    expect(mocks.crear).not.toHaveBeenCalled();
  });

  it("un doble clic crea una sola vez y la ventana no se cierra mientras crea", async () => {
    let soltar: (v: unknown) => void = () => {};
    mocks.crear.mockReturnValue(new Promise((r) => { soltar = r; }));
    const { AsignarClienteDialog } = await import("../AsignarClienteDialog");
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <AsignarClienteDialog
        cola={[{ id: "shp-1", code: "S-1" }, { id: "shp-2", code: "S-2" }]}
        sinCliente
        puedeCrearCliente
        onClose={onClose}
      />,
    );
    const dialogo = screen.getByRole("dialog", { name: "Asignar cliente" });
    await user.click(within(dialogo).getByRole("button", { name: "+ Crear cliente nuevo" }));
    await user.type(within(dialogo).getByLabelText(/^Nombre/), "Alejandro");
    const crear = within(dialogo).getByRole("button", { name: "Crear cliente" });
    crear.click();
    crear.click();
    await waitFor(() => expect(mocks.crear).toHaveBeenCalledTimes(1));
    const fondo = dialogo.parentElement as HTMLElement;
    await user.click(fondo);
    await user.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    soltar({ ok: false, error: "No se pudo crear." });
    await waitFor(() => expect(within(dialogo).getByRole("button", { name: "Crear cliente" })).toBeEnabled());
    expect(onClose).not.toHaveBeenCalled();
  });
});
