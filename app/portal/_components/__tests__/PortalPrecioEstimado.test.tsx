import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PortalPrecioEstimado } from "../PortalPrecioEstimado";

afterEach(cleanup);

describe("SDD-0734 · PortalPrecioEstimado", () => {
  it("rotula «Estimado» y aclara que no es un cargo ni un saldo", () => {
    render(
      <PortalPrecioEstimado
        precio={{
          estado: "estimado",
          montoUsd: 1234.5,
          origen: "publico",
          congelado: true,
        }}
      />,
    );
    const caja = screen.getByTestId("portal-precio-estimado");
    expect(caja).toHaveTextContent("Estimado");
    expect(caja).toHaveTextContent("USD 1.234,50");
    expect(caja).toHaveTextContent(/no un cargo ni un saldo/i);
    expect(caja).toHaveTextContent(/precio público vigente/i);
  });

  it("un snapshot congelado de tarifa del cliente no promete un cargo ni un saldo", () => {
    render(
      <PortalPrecioEstimado
        precio={{
          estado: "estimado",
          montoUsd: 321.45,
          origen: "cliente",
          congelado: true,
        }}
      />,
    );
    const caja = screen.getByTestId("portal-precio-estimado");
    expect(caja).toHaveTextContent(/tarifa aplicada al recibir/i);
    expect(caja).toHaveTextContent(/no un cargo ni un saldo/i);
  });

  it("sin medida dice «Pendiente de medida» y no muestra monto", () => {
    render(<PortalPrecioEstimado precio={{ estado: "pendiente_medida" }} />);
    const caja = screen.getByTestId("portal-precio-pendiente-medida");
    expect(caja).toHaveTextContent("Pendiente de medida");
    expect(screen.queryByTestId("portal-precio-monto")).toBeNull();
  });

  it("con factura emitida muestra el monto real y enlaza la factura, no un estimado", () => {
    render(
      <PortalPrecioEstimado
        precio={{
          estado: "facturado",
          facturas: [
            {
              id: "f1",
              code: "F-2026-0001",
              status: "emitida",
              total: 1234.5,
              currency: "USD",
              fxRate: null,
              shipmentCode: "ENV-0001",
            },
          ],
        }}
      />,
    );
    const caja = screen.getByTestId("portal-precio-facturado");
    expect(caja).toHaveTextContent("F-2026-0001");
    expect(caja).toHaveTextContent("USD 1.234,50");
    expect(screen.queryByTestId("portal-precio-estimado")).toBeNull();
    expect(caja.querySelector("a")?.getAttribute("href")).toBe("/portal/facturas/F-2026-0001");
  });

  it("sin precio no pinta nada", () => {
    const { container } = render(<PortalPrecioEstimado precio={{ estado: "sin_precio" }} />);
    expect(container).toBeEmptyDOMElement();
  });
});
