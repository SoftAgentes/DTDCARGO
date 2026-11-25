import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopiarCodigo } from "./CopiarCodigo";
import { readFileSync } from "node:fs";
import { ShipmentHeader } from "@/app/studio/(app)/tracking/[id]/_components/ShipmentHeader";
import { envioMigas } from "@/scripts/fixtures/migas";
import { segunVisibilidad } from "@/lib/studio/privacidad-cn";

const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
afterEach(() => {
  cleanup();
  if (original) Object.defineProperty(navigator, "clipboard", original);
  else Reflect.deleteProperty(navigator, "clipboard");
});
function clipboard(writeText?: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: writeText ? { writeText } : undefined });
}

describe("CopiarCodigo proposed · F17", () => {
  it.each([true, false])("Tracking real solo copia su código; nombres visibles=%s", async visible => {
    const write = vi.fn().mockResolvedValue(undefined); clipboard(write);
    const { container } = render(<ShipmentHeader shipment={segunVisibilidad(envioMigas, visible)} nombresOcultos={!visible} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copiar envío" })));
    expect(write).toHaveBeenCalledExactlyOnceWith(envioMigas.code);
    expect(screen.getByRole("button").outerHTML).not.toContain(envioMigas.client_name);
    if (!visible) expect(container.innerHTML).not.toContain(envioMigas.client_name);
  });
  it.each([
    ["facturacion/[code]/page.tsx", "invoice.invoice_code", "factura"],
    ["tracking/[id]/_components/ShipmentHeader.tsx", "shipment.code", "envío"],
    ["clientes/_components/ClientDetailContent.tsx", "client.markbox", "Shipping Mark"],
    ["embarques/_components/EmbarquesClient.tsx", "c?.containerNo", "contenedor"],
  ])("composición estática %s pasa únicamente el literal autorizado", (file, codigo, tipo) => {
    const source = readFileSync(`app/studio/(app)/${file}`, "utf8");
    const copies = source.match(/<CopiarCodigo\s[^>]+\/>/g);
    expect(copies).toEqual([`<CopiarCodigo codigo={${codigo}} tipo="${tipo}" />`]);
    if (tipo === "Shipping Mark") expect(source).toContain("<ShippingMarkChip");
    if (tipo === "contenedor") expect(source).toContain(`</button>\n            <CopiarCodigo codigo={${codigo}} tipo="${tipo}" />`);
  });
  it.each([null, undefined, "", "   "])("no inventa código ni control para %s", codigo => {
    render(<CopiarCodigo codigo={codigo} tipo="factura" />);
    expect(screen.queryByRole("button")).toBeNull();
  });
  it("copia literal una sola vez mientras está pendiente y confirma solo al resolver", async () => {
    let resolve!: () => void;
    const write = vi.fn(() => new Promise<void>(r => { resolve = r; }));
    clipboard(write);
    const code = "  F-FICTICIA/á-001  ";
    render(<CopiarCodigo codigo={code} tipo="factura" />);
    const button = screen.getByRole("button", { name: "Copiar factura" });
    button.focus(); fireEvent.click(button); fireEvent.click(button);
    expect(write).toHaveBeenCalledExactlyOnceWith(code);
    expect(screen.getByRole("status")).toHaveTextContent("Copiando…");
    expect(button).toHaveFocus();
    await act(async () => resolve());
    expect(screen.getByRole("status")).toHaveTextContent("Copiado");
    expect(button).toHaveFocus();
    fireEvent.click(button); expect(write).toHaveBeenCalledTimes(2);
    await act(async () => resolve());
  });
  it("rechazo, selección manual y reintento conservan el valor y el foco", async () => {
    const user = userEvent.setup();
    const write = vi.fn().mockRejectedValueOnce(Error("denegado")).mockResolvedValue(undefined);
    clipboard(write);
    render(<CopiarCodigo codigo="DTD-0000" tipo="Shipping Mark" />);
    await user.tab(); await user.keyboard("{Enter}");
    const button = screen.getByRole("button"); expect(button).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("No se pudo copiar");
    await user.tab();
    const input = screen.getByRole("textbox") as HTMLInputElement;
    expect(input).toHaveFocus(); expect(input.value).toBe("DTD-0000");
    expect(input.selectionStart).toBe(0); expect(input.selectionEnd).toBe(8);
    await user.tab({ shift: true }); await user.keyboard(" ");
    expect(write).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("status")).toHaveTextContent("Copiado");
    expect(screen.queryByRole("textbox")).toBeNull(); expect(button).toHaveFocus();
  });
  it("API ausente ofrece selección manual sin un falso Copiado", async () => {
    clipboard(); render(<CopiarCodigo codigo="CONT-FICTICIO" tipo="contenedor" />);
    await act(async () => fireEvent.click(screen.getByRole("button")));
    expect(screen.getByRole("status")).toHaveTextContent("No se pudo copiar");
    expect(screen.getByRole("textbox")).toHaveValue("CONT-FICTICIO");
  });
  it("un resultado viejo no confirma otro código y no activa la fila", async () => {
    let resolve!: () => void;
    clipboard(() => new Promise<void>(r => { resolve = r; }));
    const row = vi.fn();
    const view = render(<div onClick={row}><CopiarCodigo codigo="A" tipo="envío" /></div>);
    fireEvent.click(screen.getByRole("button")); expect(row).not.toHaveBeenCalled();
    view.rerender(<div onClick={row}><CopiarCodigo codigo="B" tipo="envío" /></div>);
    await act(async () => resolve());
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.getByRole("button")).toHaveAttribute("aria-disabled", "false");
  });
});
