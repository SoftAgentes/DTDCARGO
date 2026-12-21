import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AvisoCobroEnDolares } from "./AvisoCobroEnDolares";

afterEach(cleanup);

describe("AvisoCobroEnDolares", () => {
  it("no anuncia nada para un saldo cobrable en USD", () => {
    const { container } = render(<AvisoCobroEnDolares mensajeOriginal={null} sinSaldo={false} />);
    expect(container).toBeEmptyDOMElement();
  });
  it("conserva el mensaje original con status canónico compacto", () => {
    const mensaje = "Esta factura no tiene tasa: el cobro se registra en yuanes";
    render(<AvisoCobroEnDolares mensajeOriginal={mensaje} sinSaldo={false} />);
    expect(screen.getByRole("status")).toHaveTextContent(mensaje);
    expect(screen.getByRole("status")).toHaveClass("studio-aviso", "studio-aviso-compacto");
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("prioriza sin saldo y anuncia el bloqueo como alerta canónica", () => {
    render(<AvisoCobroEnDolares mensajeOriginal="Sin tasa" sinSaldo />);
    expect(screen.getByRole("alert")).toHaveTextContent("La factura no tiene saldo disponible para cobrar.");
    expect(screen.getByRole("alert")).toHaveAttribute("data-tono", "error");
    expect(screen.queryByRole("status")).toBeNull();
  });
});
