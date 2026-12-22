// @vitest-environment node
/**
 * SDD-0728 · La plantilla nueva de la nota de entrega se renderiza a PDF de
 * verdad, con el logo oficial leído de `public/brand/`.
 */
import { describe, expect, it } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import { FacturaDocument } from "../factura-pdf";

describe("SDD-0728 · PDF de la nota de entrega", () => {
  it("renderiza sin error con el logo oficial y el historial de Shipping Mark", async () => {
    const doc = FacturaDocument({
      invoice: {
        code: "NT-0016",
        clientName: "Cliente de prueba",
        clientMarkbox: "DTD-8221",
        clientMarkboxActual: "DTD-9001",
        clientMarkboxHistorial: ["DTD-9001", "DTD-8000"],
        shipmentCode: "S-2026-0001",
        currency: "USD",
        fxRate: null,
        ivaRate: 0,
        base: 100,
        ivaAmount: 0,
        total: 100,
        paid: 0,
        status: "emitida",
        issuedAt: "2026-12-21",
        dueDate: "2027-01-20",
        lines: [{ desc: "Flete", qty: 1, unitPrice: 100 }],
        notes: null,
      },
      emisor: {
        tradeName: "DTD Cargo",
        legalName: "INVERSIONES DTD SERVICES, C.A",
        rif: "J-50648869-8",
        email: "hola@dtdcargo.com",
        phone: "",
        website: "",
        cuentas: [],
      },
    });
    const buffer = await renderToBuffer(doc as never);
    expect(buffer.length).toBeGreaterThan(1000);
    expect(Buffer.from(buffer.subarray(0, 4)).toString("latin1")).toBe("%PDF");
  });
});
