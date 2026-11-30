import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopiarCodigo } from "./CopiarCodigo";

const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
afterEach(() => {
  cleanup();
  if (original) Object.defineProperty(navigator, "clipboard", original);
  else Reflect.deleteProperty(navigator, "clipboard");
});
function clipboard(writeText?: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: writeText ? { writeText } : undefined });
}

// Corte desde main: entra proposed y sin consumidores; los contratos de
// adopción (Tracking, Facturación, Clientes, Embarques) llegan con cada módulo.
describe("CopiarCodigo proposed · F17", () => {
  it.each([
    ["factura", "F-FICTICIA-001"],
    ["envío", "S-FICTICIO-001"],
    ["Shipping Mark", "DTD-8001"],
    ["contenedor", "CONT-FICTICIO"],
  ] as const)("tipo %s nombra el botón y copia solo su literal", async (tipo, codigo) => {
    const write = vi.fn().mockResolvedValue(undefined); clipboard(write);
    render(<CopiarCodigo codigo={codigo} tipo={tipo} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: `Copiar ${tipo}` })));
    expect(write).toHaveBeenCalledExactlyOnceWith(codigo);
    expect(screen.getByRole("status")).toHaveTextContent("Copiado");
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
