// @vitest-environment node
/**
 * SDD-0687 fase 5 (decisión 4 A de Sam, 2026-12-01): los impresos van en
 * `1.234,50`, como la pantalla. Cada formateador de papel se comprueba con el
 * formato nuevo y contra el viejo (`1,234.50`), para que un retroceso a en-US
 * rompa aquí. Datos inventados.
 */
import { describe, expect, it } from "vitest";
import { montoConMoneda } from "../factura-pdf";
import { usd } from "../pdf-doc";
import { fmtAmount as montoDelRecibo } from "@/lib/studio/receipts/receipt-template";
import { cifrasDelPapel } from "@/lib/studio/document-import/pdf";
import { notaPagosEnAnuladas, notaSobrepagos } from "@/lib/portal/saldo-de-cuenta";

/** `1,234.50` o `250.00`: miles con coma o punto decimal al final. */
const FORMATO_VIEJO = /\d,\d{3}\.\d{2}|\d\.\d{2}$/;

describe("SDD-0687 fase 5: cifras de los impresos", () => {
  it.each(["USD", "VES"])("montoConMoneda en %s: código delante, miles con punto, coma decimal y signo", (moneda) => {
    expect(montoConMoneda(1234.5, moneda)).toBe(`${moneda} 1.234,50`);
    expect(montoConMoneda(1234567.891, moneda)).toBe(`${moneda} 1.234.567,89`);
    expect(montoConMoneda(0, moneda)).toBe(`${moneda} 0,00`);
    expect(montoConMoneda(250, moneda)).toBe(`${moneda} 250,00`);
    expect(montoConMoneda(-1234.5, moneda)).toBe(`${moneda} -1.234,50`);
    // Sin signo si redondea a cero.
    expect(montoConMoneda(-0.001, moneda)).toBe(`${moneda} 0,00`);
    expect(montoConMoneda(1234.5, moneda)).not.toMatch(FORMATO_VIEJO);
    expect(montoConMoneda(250, moneda)).not.toMatch(FORMATO_VIEJO);
  });

  it("montoConMoneda: un número no válido sale «—» (decisión 8 A), no 0", () => {
    expect(montoConMoneda(Number.NaN, "USD")).toBe("USD —");
    expect(montoConMoneda(Number.POSITIVE_INFINITY, "USD")).toBe("USD —");
  });

  it("usd() de los PDF de nómina: `$1.234,50`, sin signo", () => {
    expect(usd(1234.5)).toBe("$1.234,50");
    expect(usd(-1234.5)).toBe("$1.234,50");
    expect(usd(0)).toBe("$0,00");
    expect(usd(Number.NaN)).toBe("—");
    expect(usd(1234.5)).not.toMatch(FORMATO_VIEJO);
  });

  it("monto del recibo de cobranza: `1.234,50`, también si llega como decimal en texto", () => {
    expect(montoDelRecibo(1250)).toBe("1.250,00");
    expect(montoDelRecibo("1234.5" as unknown as number)).toBe("1.234,50");
    expect(montoDelRecibo(Number.NaN)).toBe("—");
    expect(montoDelRecibo(1250)).not.toMatch(FORMATO_VIEJO);
  });

  it("packing list confirmado: cantidades, precios e importes agrupan desde 4 cifras", () => {
    expect(cifrasDelPapel.cantidad(1234)).toBe("1.234");
    expect(cifrasDelPapel.cantidad(0.096)).toBe("0,096");
    expect(cifrasDelPapel.precio(0.123456789)).toBe("0,123456789");
    expect(cifrasDelPapel.precio(1234.5)).toBe("1.234,5");
    expect(cifrasDelPapel.importe(1234.5, "USD")).toBe("USD 1.234,50");
    expect(cifrasDelPapel.importe(1234.5, "CNY")).not.toMatch(FORMATO_VIEJO);
  });

  it("las notas de pagos anulados usan el formateador del papel y conservan códigos y monedas", () => {
    const pagos = [
      { code: "F-A", reference: null, amount: 1234.5, currency: "USD" as const },
      { code: "F-B", reference: null, amount: 2500.25, currency: "VES" as const },
    ];
    const nota = notaPagosEnAnuladas(pagos, montoConMoneda);
    expect(nota).toContain("USD 1.234,50 y VES 2.500,25");
    expect(nota).toContain("(F-A, F-B)");
    expect(nota).not.toContain("1,234.50");
    // Sin formateador propio, la pantalla da las mismas cifras.
    expect(notaPagosEnAnuladas(pagos)).toContain("USD 1.234,50 y VES 2.500,25");
    expect(notaPagosEnAnuladas([], montoConMoneda)).toBeNull();
  });

  it("la nota de sobrepagos formatea ambos importes", () => {
    const lugar = { donde: "libro" as const, porPagar: 2345.75 };
    const nota = notaSobrepagos(1234.5, "USD", lugar, montoConMoneda);
    expect(nota).toContain("USD 1.234,50");
    expect(nota).toContain("USD 2.345,75");
    expect(nota).not.toMatch(/\d,\d{3}\.\d{2}/);
    expect(notaSobrepagos(0, "USD", lugar, montoConMoneda)).toBeNull();
  });
});
