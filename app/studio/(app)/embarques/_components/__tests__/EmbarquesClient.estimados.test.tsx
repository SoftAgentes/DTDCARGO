/**
 * SDD-0729 · Render del precio público ESTIMADO en Embarques.
 *
 * - Sin factura ni pre-orden: el total dice «Estimado» y el saldo queda oculto.
 * - Con factura (o pre-orden) manda el monto real; el estimado no se muestra.
 * - Sin la prop `estimados` (rol sin Facturación) no se pinta ningún estimado.
 * Datos inventados.
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ShipmentListRow } from "@/lib/studio/shipment-queries";
import type {
  ContenedoresDeEmbarques,
  EstimadosDeContenedores,
  MontosDeContenedores,
} from "@/lib/studio/embarques-contenedores";

vi.mock("../ShipmentDetailDrawer", () => ({
  ShipmentDetailDrawer: () => null,
}));

import { EmbarquesClient } from "../EmbarquesClient";

function envio(id: string, over: Partial<ShipmentListRow> = {}): ShipmentListRow {
  return {
    id,
    code: `S-${id}`,
    client_name: "Cliente Uno",
    client_markbox: "DTD-1001",
    origin: "Yiwu",
    destination: "La Guaira",
    shipment_service: "puerta_a_puerta_DDP",
    status: "in_transit",
    weight_kg: null,
    volume_m3: 1,
    created_at: "2026-10-02T10:00:00Z",
    ...over,
  };
}

const ENVIOS = [
  envio("a1"),
  envio("b1", { client_name: "Cliente Tres", client_markbox: "DTD-1003" }),
];

const DATOS: ContenedoresDeEmbarques = {
  contenedores: [
    {
      id: "c64",
      ref: "DTD-CONSOL-0002",
      containerNo: null,
      numeroDtd: 64,
      status: "zarpado",
      naviera: null,
      eta: null,
      createdAt: "2026-09-29T00:00:00Z",
    },
    {
      id: "c65",
      ref: "DTD-CONSOL-0003",
      containerNo: null,
      numeroDtd: 65,
      status: "consolidando",
      naviera: null,
      eta: null,
      createdAt: "2026-11-10T00:00:00Z",
    },
  ],
  porEmbarque: { a1: "c64", b1: "c65" },
  cajasPorEmbarque: { a1: 10, b1: 8 },
};

const MONTOS_CON_FACTURA: MontosDeContenedores = {
  estado: "lista",
  porEmbarque: {
    a1: {
      facturas: 1,
      totalUsd: 100,
      pagadoUsd: 25,
      otraMoneda: 0,
      borradores: 0,
      sinFacturarUsd: 0,
      documentos: [],
    },
  },
};

const MONTOS_VACIOS: MontosDeContenedores = { estado: "lista", porEmbarque: {} };

const ESTIMADO_PUBLICO: EstimadosDeContenedores = {
  estado: "lista",
  porEmbarque: { b1: { montoUsd: 1234.5, origen: "publico" } },
};

afterEach(cleanup);

function region(nombre: string): HTMLElement {
  return screen.getByRole("region", { name: nombre });
}

function cabecera(nombre: string): HTMLElement {
  return within(region(nombre)).getAllByRole("button")[0];
}

function fila(tabla: HTMLElement, rotulo: RegExp): string[] {
  const th = within(tabla).getByRole("rowheader", { name: rotulo });
  const tr = th.closest("tr")!;
  return within(tr)
    .getAllByRole("cell")
    .map((c) => c.textContent ?? "");
}

describe("EmbarquesClient · precio estimado (SDD-0729)", () => {
  it("sin factura muestra el estimado público etiquetado y mantiene el saldo oculto", async () => {
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        montos={MONTOS_VACIOS}
        estimados={ESTIMADO_PUBLICO}
      />,
    );
    const headerEstimado = within(region("DDP 65")).getByTestId("estimado-contenedor");
    expect(headerEstimado.textContent).toContain("Estimado");
    await userEvent.click(
      within(headerEstimado).getByRole("button", { name: /precio estimado/i }),
    );
    expect(headerEstimado.textContent).toContain("$1.234,50");

    await userEvent.click(cabecera("DDP 65"));
    const franja = within(region("DDP 65")).getByLabelText("Totales de DDP 65");
    expect(franja.textContent).toContain("Total del embarqueEstimado $1.234,50");
    expect(franja.textContent).toContain("Precio estimado, no facturado");
    expect(franja.textContent).toContain("Pagado—");
    expect(franja.textContent).toContain("Saldo—");
    expect(franja.textContent).not.toContain("$0,00");

    const tabla = within(region("DDP 65")).getByRole("table", { name: /^Detalle por cliente$/ });
    expect(fila(tabla, /Cliente Tres/).slice(5)).toEqual([
      "Estimado $1.234,50",
      "—",
      "—",
    ]);
  });

  it("sin la prop estimados (rol sin Facturación) no se pinta ningún estimado", async () => {
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        montos={MONTOS_VACIOS}
      />,
    );
    expect(within(region("DDP 65")).queryByTestId("estimado-contenedor")).toBeNull();
    await userEvent.click(cabecera("DDP 65"));
    const franja = within(region("DDP 65")).getByLabelText("Totales de DDP 65");
    expect(franja.textContent).not.toContain("Estimado");
    expect(franja.textContent).toContain("Total del embarqueSin precio");
    const tabla = within(region("DDP 65")).getByRole("table", { name: /^Detalle por cliente$/ });
    expect(fila(tabla, /Cliente Tres/).slice(5)).toEqual(["Sin precio", "Sin precio", "Sin precio"]);
  });

  it("con factura manda el monto real y no el estimado", async () => {
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        montos={MONTOS_CON_FACTURA}
        estimados={{ estado: "lista", porEmbarque: { a1: { montoUsd: 999, origen: "publico" } } }}
      />,
    );
    expect(within(region("DDP 64")).queryByTestId("estimado-contenedor")).toBeNull();
    await userEvent.click(cabecera("DDP 64"));
    const franja = within(region("DDP 64")).getByLabelText("Totales de DDP 64");
    expect(franja.textContent).toContain("Total del embarque$100,00");
    expect(franja.textContent).not.toContain("999");
    expect(franja.textContent).not.toContain("Estimado");
    const tabla = within(region("DDP 64")).getByRole("table", { name: /^Detalle por cliente$/ });
    expect(fila(tabla, /Cliente Uno/).slice(5)).toEqual(["$100,00", "$25,00", "$75,00"]);
  });

  it("el estimado con tarifa del cliente también se etiqueta como Estimado", async () => {
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={ENVIOS}
        adjuntos={undefined}
        contenedores={DATOS}
        montos={MONTOS_VACIOS}
        estimados={{ estado: "lista", porEmbarque: { b1: { montoUsd: 500, origen: "cliente" } } }}
      />,
    );
    await userEvent.click(cabecera("DDP 65"));
    const franja = within(region("DDP 65")).getByLabelText("Totales de DDP 65");
    expect(franja.textContent).toContain("Total del embarqueEstimado $500,00");
    const tabla = within(region("DDP 65")).getByRole("table", { name: /^Detalle por cliente$/ });
    expect(fila(tabla, /Cliente Tres/).slice(5)).toEqual(["Estimado $500,00", "—", "—"]);
  });

  it("contenedor mixto: el facturado muestra su monto real y el que no tiene factura su estimado aparte", async () => {
    const envios = [
      envio("a1"),
      envio("a3", { client_name: "Cliente Tres", client_markbox: "DTD-1003" }),
    ];
    const datos: ContenedoresDeEmbarques = {
      contenedores: [DATOS.contenedores[0]],
      porEmbarque: { a1: "c64", a3: "c64" },
      cajasPorEmbarque: { a1: 10, a3: 5 },
    };
    const montos: MontosDeContenedores = {
      estado: "lista",
      porEmbarque: {
        a1: {
          facturas: 1,
          totalUsd: 100,
          pagadoUsd: 25,
          otraMoneda: 0,
          borradores: 0,
          sinFacturarUsd: 0,
          documentos: [],
        },
      },
    };
    const estimados: EstimadosDeContenedores = {
      estado: "lista",
      porEmbarque: { a3: { montoUsd: 200, origen: "publico" } },
    };
    render(
      <EmbarquesClient
        pestanaInicial="all"
        shipments={envios}
        adjuntos={undefined}
        contenedores={datos}
        montos={montos}
        estimados={estimados}
      />,
    );
    // Con un solo contenedor, la vista lo abre por defecto (no hace falta clic).
    const franja = within(region("DDP 64")).getByLabelText("Totales de DDP 64");
    expect(franja.textContent).toContain("Total del embarque$100,00Estimado $200,00");
    expect(franja.textContent).toContain("Pagado$25,00");
    expect(franja.textContent).toContain("Saldo$75,00");
    expect(franja.textContent).not.toContain("$300,00");

    const tabla = within(region("DDP 64")).getByRole("table", { name: /^Detalle por cliente$/ });
    expect(fila(tabla, /Cliente Uno/).slice(5)).toEqual(["$100,00", "$25,00", "$75,00"]);
    expect(fila(tabla, /Cliente Tres/).slice(5)).toEqual(["Estimado $200,00", "—", "—"]);
    expect(fila(tabla, /Total del contenedor/).slice(5)).toEqual([
      "$100,00 · Estimado $200,00",
      "$25,00",
      "$75,00",
    ]);
  });
});
