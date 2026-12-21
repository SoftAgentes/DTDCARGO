import { describe, expect, it } from "vitest";
import { isValidElement, type ReactNode } from "react";
import { FacturaDocument, type FacturaPdfInput } from "../factura-pdf";
import { EstadoDeCuentaDocument } from "../estado-de-cuenta-pdf";
import { Membrete, PDF } from "../pdf-doc";
import { buildStatementLedger } from "@/lib/portal/statement-ledger";

function nodos(node: ReactNode): Array<{ type: unknown; props: Record<string, unknown> }> {
  if (Array.isArray(node)) return node.flatMap(nodos);
  if (!isValidElement<{ children?: ReactNode }>(node)) return [];
  return [node as unknown as { type: unknown; props: Record<string, unknown> }, ...nodos(node.props.children)];
}

describe("BD-076: papel de factura y estado", () => {
  it("activa la opción solo en los documentos asignados", () => {
    const invoice: FacturaPdfInput = {
      code: "F-DEMO", clientName: "Cliente ficticio", clientMarkbox: null,
      shipmentCode: null, currency: "USD", fxRate: null, ivaRate: 0,
      base: 1234.5, ivaAmount: 0, total: 1234.5, paid: 250.25,
      status: "emitida", issuedAt: "2026-01-15", dueDate: "2026-01-30",
      lines: [], notes: null,
    };
    const estado = EstadoDeCuentaDocument({
      input: { clientName: invoice.clientName, markbox: "DTD-DEMO", ledger: buildStatementLedger([]), emitidoEl: "2026-02-15" },
    });
    expect(nodos(estado).find(n => n.type === Membrete)?.props.papelBd076).toBe(true);
    const factura = FacturaDocument({ invoice });
    expect(
      nodos(factura).some((n) => String(n.props.src ?? "").includes("dtdcargo-isologo-primary.png")),
    ).toBe(true);
    const textos = nodos(factura);
    const saldo = textos.find(n => n.props.children === "USD 984,25");
    expect(saldo?.props.style).toMatchObject({ color: PDF.INK });
    expect(textos.some(n => n.props.children === "Saldo pendiente")).toBe(true);
  });
  it("mantiene el membrete anterior para consumidores sin opción", () => {
    const previo = Membrete({ docTitle: "Documento", metaLines: [] });
    const papel = Membrete({ docTitle: "Documento", metaLines: [], papelBd076: true });
    expect(previo.props.style[1]).toEqual({});
    expect(papel.props.style[1]).toEqual({ borderBottomColor: PDF.WINE });
    expect(PDF.DANGER).toBe("#B42318");
  });
});
