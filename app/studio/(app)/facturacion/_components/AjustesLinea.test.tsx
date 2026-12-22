/**
 * SDD-0740 · «Precio ajustado» sigue visible con cierre de grupo y en líneas
 * libres (sin ítem del catálogo).
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { DraftInvoiceLine } from "@/lib/studio/invoice-types";
import { AjustesLinea } from "./AjustesLinea";

afterEach(cleanup);

const BASE: DraftInvoiceLine = { desc: "Flete", qty: "1", unitPrice: "50" };

function montar(filas: DraftInvoiceLine[]) {
  return render(
    <AjustesLinea
      filas={filas}
      indice={0}
      moneda="USD"
      bloqueado={false}
      cambiar={() => {}}
    />,
  );
}

describe("AjustesLinea · SDD-0740", () => {
  it("muestra «Precio ajustado» en una línea libre con precioManual", () => {
    montar([{ ...BASE, precioManual: true }]);
    expect(screen.getByText("Precio ajustado")).toBeInTheDocument();
  });

  it("muestra «Precio ajustado» aunque la línea cierre un grupo", () => {
    montar([{ ...BASE, precioManual: true, cierre: { tipo: "subtotal" } }]);
    expect(screen.getByText("Precio ajustado")).toBeInTheDocument();
    expect(screen.getByText("Subtotal de línea 1")).toBeInTheDocument();
  });
});
