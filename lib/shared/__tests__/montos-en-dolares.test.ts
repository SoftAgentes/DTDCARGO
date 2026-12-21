/**
 * SDD-0687 §23 · montos de documentos en dólares, con la tasa guardada en cada
 * documento (decisión de Sam, 2026-12-01, noche). Montos inventados.
 */
import { describe, expect, it } from "vitest";
import {
  avisoSinTasa,
  enDolares,
  fmtDocEnDolares,
  fmtEnDolares,
  fmtEnMonedaOriginal,
  lineaReferenciaEnMonedaOriginal,
  pieDeMontosEnDolares,
  sumarEnDolares,
} from "../montos-en-dolares";

describe("enDolares", () => {
  it("USD y USDT 1:1; VES y CNY divididos por la tasa del documento", () => {
    expect(enDolares({ amount: 1000, currency: "USD" })).toBe(1000);
    expect(enDolares({ amount: 1000, currency: "USDT" })).toBe(1000);
    expect(enDolares({ amount: 5220, currency: "VES", fxRate: 36.5 })).toBe(143.01);
    expect(enDolares({ amount: "720", currency: "CNY", fxRate: "7.2" })).toBe(100);
  });

  it("sin tasa no inventa: null, nunca 0 ni los bolívares tal cual", () => {
    expect(enDolares({ amount: 5220, currency: "VES", fxRate: null })).toBeNull();
    expect(enDolares({ amount: 5220, currency: "VES", fxRate: 0 })).toBeNull();
    expect(enDolares({ amount: 5220, currency: "VES" })).toBeNull();
  });

  it("una moneda vacía es USD (el default de la columna)", () => {
    expect(enDolares({ amount: 80, currency: null })).toBe(80);
  });
});

describe("fmtEnDolares / fmtDocEnDolares", () => {
  it("una VES con tasa se ve en dólares, nunca en bolívares", () => {
    const txt = fmtDocEnDolares(5220, { currency: "VES", fx_rate: 36.5 });
    expect(txt).toBe("$143,01");
    expect(txt).not.toContain("5.220");
  });

  it("sin tasa: su moneda original con su símbolo y «Sin tasa», nunca con $", () => {
    const txt = fmtDocEnDolares(5220, { currency: "VES", fx_rate: null });
    expect(txt).toBe("Bs. 5.220,00 · Sin tasa");
    expect(txt).not.toContain("$");
  });

  it("acepta el formato del Portal para el USD", () => {
    expect(
      fmtEnDolares(
        { amount: 3650, currency: "VES", fxRate: 36.5 },
        { formatoUsd: (n) => `USD ${n}` },
      ),
    ).toBe("USD 100");
  });

  it("el monto original lleva el símbolo de su moneda (con el código en mayúsculas)", () => {
    expect(fmtEnMonedaOriginal(300, "cny")).toBe("¥300,00");
  });
});

describe("sumarEnDolares", () => {
  it("suma en USD con la tasa de CADA documento; nunca suma bolívares como dólares", () => {
    const t = sumarEnDolares([
      { amount: 1000, currency: "USD" },
      { amount: 5220, currency: "VES", fxRate: 36.5 }, // 143,01
      { amount: 4000, currency: "VES", fxRate: 40 }, // 100,00 (otra tasa)
    ]);
    expect(t.usd).toBe(1243.01);
    expect(t.sinTasa).toBe(0);
    expect(t.sinTasaPorMoneda).toEqual([]);
  });

  it("lo sin tasa no suma: se agrupa en su moneda para el aviso", () => {
    const t = sumarEnDolares([
      { amount: 1000, currency: "USD" },
      { amount: 730, currency: "VES", fxRate: null },
      { amount: 270, currency: "VES" },
      { amount: 300, currency: "CNY", fxRate: null },
    ]);
    expect(t.usd).toBe(1000);
    expect(t.sinTasa).toBe(3);
    expect(t.sinTasaPorMoneda).toEqual([
      { currency: "VES", amount: 1000, documentos: 2 },
      { currency: "CNY", amount: 300, documentos: 1 },
    ]);
  });
});

describe("lineaReferenciaEnMonedaOriginal (§24)", () => {
  it("con tasa: total en Bs, la tasa, la fuente y la fecha", () => {
    expect(
      lineaReferenciaEnMonedaOriginal({ total: 5220, currency: "VES", fxRate: 36.5, fuente: "bcv", fecha: "01/08/2026" }),
    ).toBe("Referencia: total Bs. 5.220,00 a tasa 36,5000 Bs./USD (BCV, 01/08/2026)");
    expect(
      lineaReferenciaEnMonedaOriginal({ total: 720, currency: "CNY", fxRate: 7.2, fuente: "manual" }),
    ).toBe("Referencia: total ¥720,00 a tasa 7,2000 ¥/USD (manual)");
  });

  it("el pie de los impresos: USD, USDT 1:1, convertida con la regla del redondeo, sin tasa", () => {
    expect(pieDeMontosEnDolares({ currency: "USD", total: 10 })).toBe("Los montos se expresan en USD.");
    expect(pieDeMontosEnDolares({ currency: "USDT", total: 10 })).toBe(
      "Los montos se expresan en USD (factura emitida en USDT, 1:1).",
    );
    expect(pieDeMontosEnDolares({ currency: "VES", fxRate: 36.5, total: 10 })).toBe(
      "Los montos se expresan en USD, convertidos con la tasa de esta factura (emitida en VES). Las cifras en USD se redondean por renglón; prevalece el total.",
    );
    expect(pieDeMontosEnDolares({ currency: "VES", fxRate: null, total: 10 })).toBe(
      "Factura emitida en VES sin tasa de cambio registrada: los montos se expresan en VES.",
    );
  });

  it("sin tasa: «Bs. X · Sin tasa», nunca con $", () => {
    expect(lineaReferenciaEnMonedaOriginal({ total: 5220, currency: "VES", fxRate: null })).toBe(
      "Referencia: total Bs. 5.220,00 · Sin tasa",
    );
  });

  it("USD y USDT no llevan línea", () => {
    expect(lineaReferenciaEnMonedaOriginal({ total: 80, currency: "USD" })).toBeNull();
    expect(lineaReferenciaEnMonedaOriginal({ total: 80, currency: "USDT" })).toBeNull();
  });
});

describe("avisoSinTasa", () => {
  it("dice qué quedó fuera, en su moneda y cuántos documentos", () => {
    expect(
      avisoSinTasa([
        { currency: "VES", amount: 1000, documentos: 2 },
        { currency: "CNY", amount: 300, documentos: 1 },
      ]),
    ).toBe("Sin tasa, fuera del total: Bs. 1.000,00 (2 facturas) · ¥300,00 (1 factura)");
  });

  it("null si todo convirtió", () => {
    expect(avisoSinTasa([])).toBeNull();
  });
});
