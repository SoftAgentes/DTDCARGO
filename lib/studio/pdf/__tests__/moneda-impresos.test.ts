import { describe, expect, it } from "vitest";
import { montoConMoneda } from "../factura-pdf";
import { notaPagosEnAnuladas, notaSobrepagos } from "@/lib/portal/saldo-de-cuenta";

describe("SDD-0687: moneda de impresos", () => {
  it.each(["USD", "VES"])("conserva moneda %s, signo, cero y miles", (moneda) => {
    expect(montoConMoneda(1234.5, moneda)).toBe(`${moneda} 1.234,50`);
    expect(montoConMoneda(0, moneda)).toBe(`${moneda} 0,00`);
    expect(montoConMoneda(-1234.5, moneda)).toBe(`${moneda} -1.234,50`);
  });
  it("conserva los códigos y las monedas de pagos anulados", () => {
    const pagos = [
      { code: "F-A", reference: null, amount: 1234.5, currency: "USD" as const },
      { code: "F-B", reference: null, amount: 2500.25, currency: "VES" as const },
    ];
    const nota = notaPagosEnAnuladas(pagos, montoConMoneda);
    expect(nota).toContain("USD 1.234,50 y VES 2.500,25");
    expect(nota).toContain("(F-A, F-B)");
    expect(notaPagosEnAnuladas(pagos)).toContain("USD 1.234,50 y VES 2.500,25");
    expect(notaPagosEnAnuladas([], montoConMoneda)).toBeNull();
  });
  it("formatea ambos importes de sobrepagos en PDF y notas por defecto", () => {
    const lugar = { donde: "libro" as const, porPagar: 2345.75 };
    expect(notaSobrepagos(1234.5, "USD", lugar, montoConMoneda)).toContain("USD 1.234,50");
    expect(notaSobrepagos(1234.5, "USD", lugar, montoConMoneda)).toContain("USD 2.345,75");
    expect(notaSobrepagos(1234.5, "USD", lugar)).toContain("USD 1.234,50");
    expect(notaSobrepagos(0, "USD", lugar, montoConMoneda)).toBeNull();
  });
});
