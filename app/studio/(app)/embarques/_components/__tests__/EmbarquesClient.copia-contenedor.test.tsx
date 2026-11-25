import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ShipmentListRow } from "@/lib/studio/shipment-queries";
import type { ContenedoresDeEmbarques } from "@/lib/studio/embarques-contenedores";
import { ToastProvider } from "@/app/studio/_components/ui/ToastProvider";
import { EmbarquesClient } from "../EmbarquesClient";

// La lista, selección, cabecera y CopiarCodigo son reales. No se abre detalle ni se escribe negocio.
vi.mock("../ShipmentDetailDrawer", () => ({ ShipmentDetailDrawer: () => <div role="dialog">Detalle ficticio</div> }));
vi.mock("../../actions", () => ({ deleteShipmentsAction: vi.fn(async () => { throw Error("Acción real bloqueada"); }) }));

const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
afterEach(() => {
  cleanup();
  if (original) Object.defineProperty(navigator, "clipboard", original);
  else Reflect.deleteProperty(navigator, "clipboard");
});
const envio = (id: string): ShipmentListRow => ({
  id, code: `FICTICIO-${id}`, client_name: "Cliente ficticio", client_markbox: "DTD-8001",
  origin: "Origen ficticio", destination: "Destino ficticio", shipment_service: "puerta_a_puerta_DDP",
  status: "draft", weight_kg: 1, volume_m3: 1, created_at: "2026-11-24T12:00:00Z",
});
const contenedores: ContenedoresDeEmbarques = {
  contenedores: [
    { id: "c64", ref: "REFERENCIA-NO-COPIABLE", containerNo: "FICT0000001", numeroDtd: 64, status: "zarpado", naviera: null, eta: null, createdAt: "2026-11-01T12:00:00Z" },
    { id: "c63", ref: "REFERENCIA-SIN-NUMERO", containerNo: null, numeroDtd: 63, status: "zarpado", naviera: null, eta: null, createdAt: "2026-10-01T12:00:00Z" },
  ], porEmbarque: { A1: "c64", A2: "c63" },
};
function montar() {
  return render(<ToastProvider><EmbarquesClient pestanaInicial="all" shipments={[envio("A1"), envio("A2")]}
    contenedores={contenedores} adjuntos={undefined} eliminacion={{ estado: "lista", info: {
      A1: { bloqueos: {}, avisos: {} }, A2: { bloqueos: {}, avisos: {} },
    } }} /></ToastProvider>);
}
function memoria(writeText?: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: writeText ? { writeText } : undefined });
}

describe("F17 compuesto con F7 · ListaDeContenedores real", () => {
  it("copia el número visible una vez, conserva expansión/selección/foco y no ofrece copia sin número", async () => {
    const user = userEvent.setup();
    let resolver!: () => void;
    const write = vi.fn(() => new Promise<void>(r => { resolver = r; })); memoria(write);
    montar();
    const region = screen.getByRole("region", { name: "DDP 64" });
    const header = region.querySelector<HTMLButtonElement>("button.emb-cont-header")!;
    const copy = within(region).getByRole("button", { name: "Copiar contenedor" });
    expect(header).toHaveTextContent("FICT0000001");
    expect(header.contains(copy)).toBe(false);
    const expanded = header.getAttribute("aria-expanded") ?? "false";
    copy.focus(); await user.keyboard("{Enter}{Enter}");
    expect(write).toHaveBeenCalledExactlyOnceWith("FICT0000001");
    expect(copy).toHaveFocus(); expect(header).toHaveAttribute("aria-expanded", expanded);
    expect(within(region).queryByText("Copiado", { exact: true })).toBeNull();
    await act(async () => resolver());
    expect(within(region).getByText("Copiado", { exact: true })).toBeVisible();
    if (header.getAttribute("aria-expanded") !== "true") await user.click(header);
    const selected = within(region).getByRole("checkbox", { name: "Seleccionar FICTICIO-A1", exact: true });
    await user.click(selected); expect(selected).toBeChecked();
    await user.click(copy); await act(async () => resolver());
    expect(selected).toBeChecked(); expect(header).toHaveAttribute("aria-expanded", "true"); expect(copy).toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
    const withoutNumber = screen.getByRole("region", { name: "DDP 63" });
    expect(within(withoutNumber).queryByRole("button", { name: "Copiar contenedor" })).toBeNull();
    expect(within(withoutNumber).getByText("REFERENCIA-SIN-NUMERO")).toBeVisible();
    expect(write).toHaveBeenCalledTimes(2);
  });

  it("rechazo y API ausente permiten selección manual y reintento sin alterar el contenedor", async () => {
    const user = userEvent.setup();
    const write = vi.fn().mockRejectedValueOnce(Error("Fallo ficticio")).mockResolvedValue(undefined); memoria(write);
    montar();
    const region = screen.getByRole("region", { name: "DDP 64" });
    const header = region.querySelector<HTMLButtonElement>("button.emb-cont-header")!;
    if (header.getAttribute("aria-expanded") !== "true") await user.click(header);
    const selected = within(region).getByRole("checkbox", { name: "Seleccionar FICTICIO-A1", exact: true });
    await user.click(selected); expect(selected).toBeChecked();
    const before = header.getAttribute("aria-expanded") ?? "false";
    const copy = within(region).getByRole("button", { name: "Copiar contenedor" });
    copy.focus(); await user.keyboard("{Enter}"); expect(copy).toHaveFocus();
    const manual = within(region).getByRole("textbox", { name: "Código de contenedor para copiar manualmente" }) as HTMLInputElement;
    await user.tab(); expect(manual).toHaveFocus(); expect(manual.value).toBe("FICT0000001");
    expect(manual.selectionStart).toBe(0); expect(manual.selectionEnd).toBe(11);
    await user.tab({ shift: true }); await user.keyboard(" ");
    expect(within(region).getByText("Copiado", { exact: true })).toBeVisible(); expect(copy).toHaveFocus();
    memoria(); await user.keyboard("{Enter}");
    expect(within(region).getByRole("textbox")).toHaveValue("FICT0000001");
    expect(header).toHaveAttribute("aria-expanded", before); expect(screen.queryByRole("dialog")).toBeNull();
    expect(selected).toBeChecked();
    expect(write).toHaveBeenCalledTimes(2);
  });
});
