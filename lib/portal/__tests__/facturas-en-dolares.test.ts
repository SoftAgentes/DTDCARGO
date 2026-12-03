/**
 * SDD-0687 §23 · las facturas del cliente en dólares, con la tasa de cada una
 * (decisión de Sam, 2026-12-01, noche). Montos inventados.
 */
import { describe, expect, it } from "vitest";
import {
  facturaEnDolares,
  facturasEnDolares,
  formatoDeFila,
  formatoEnDolares,
  haySinTasa,
  formatoSaldoDeLectura,
  tieneSaldoDeLectura,
} from "../facturas-en-dolares";
import type { PortalInvoiceRow } from "../portal-types";
import { resumenDeCuenta } from "../saldo-de-cuenta";
import { buildStatementLedger } from "../statement-ledger";

function fila(over: Partial<PortalInvoiceRow>): PortalInvoiceRow {
  return {
    id: String(over.code ?? "i"),
    code: "F-2026-0001",
    status: "emitida",
    currency: "USD",
    total: 1000,
    paid: 0,
    issuedAt: "2026-09-01",
    dueDate: "2026-09-30",
    shipmentCode: null,
    ...over,
  };
}

describe("facturaEnDolares", () => {
  it("una VES con tasa pasa a USD con SU tasa", () => {
    const f = facturaEnDolares(
      fila({ currency: "VES", fxRate: 36.5, total: 5220, paid: 1570 }),
    );
    expect(f).toMatchObject({
      currency: "USD",
      total: 143.01,
      paid: 43.01,
      monedaOriginal: "VES",
      sinTasa: false,
    });
  });

  it("una VES sin tasa queda en bolívares, marcada; nunca con la tasa del día", () => {
    const f = facturaEnDolares(fila({ currency: "VES", fxRate: null, total: 5220 }));
    expect(f).toMatchObject({ currency: "VES", total: 5220, sinTasa: true });
  });

  it("USDT vale 1:1 y pasa a USD; USD queda igual", () => {
    expect(facturaEnDolares(fila({ currency: "USDT", total: 80 }))).toMatchObject({
      currency: "USD",
      total: 80,
    });
    const usd = fila({ total: 80 });
    expect(facturaEnDolares(usd)).toMatchObject(usd);
  });
});

describe("formatos", () => {
  it("la fila sin tasa lleva su símbolo y «Sin tasa»; la convertida, USD", () => {
    expect(formatoDeFila(5220, { currency: "VES", sinTasa: true })).toBe("Bs. 5.220,00 · Sin tasa");
    expect(formatoDeFila(143.01, { currency: "USD" })).toBe("USD 143,01");
  });

  it("el detalle convierte cada cifra con la tasa de la factura", () => {
    expect(formatoEnDolares(3650, { currency: "VES", fxRate: 36.5 })).toBe("USD 100,00");
    expect(formatoEnDolares(3650, { currency: "VES", fxRate: null })).toBe("Bs. 3.650,00 · Sin tasa");
  });
});

describe("cuenta del cliente en dólares", () => {
  const filas = facturasEnDolares([
    fila({ code: "F-USD", total: 1000, paid: 0 }),
    fila({ code: "F-VES", currency: "VES", fxRate: 36.5, total: 3650, paid: 0 }), // USD 100
    fila({ code: "F-SIN", currency: "VES", fxRate: null, total: 730, paid: 0 }),
  ]);

  it("los KPI suman en USD con la tasa de cada factura y dejan aparte la sin tasa", () => {
    const r = resumenDeCuenta(filas);
    expect(r.currency).toBe("USD");
    expect(r.porPagar).toBe(1100);
    expect(r.facturado).toBe(1100);
    expect(r.otrasMonedas).toEqual([
      { currency: "VES", facturado: 730, pagado: 0, porPagar: 730, sinTasa: true },
    ]);
    expect(haySinTasa(filas)).toBe(true);
  });

  it("el libro (y su PDF) va en USD, sin la sin tasa, y la cuenta", () => {
    const l = buildStatementLedger(filas);
    expect(l.currency).toBe("USD");
    expect(l.totalCargo).toBe(1100);
    expect(l.balance).toBe(1100);
    expect(l.facturasSinTasa).toBe(1);
  });
});

 describe("saldo de lectura antes de convertir · §25", () => {
  it("un dato inválido no se presenta como saldo numérico confirmado", () => {
    const f = facturaEnDolares(fila({ paid: -1 }));
    expect(f.saldoDeLectura).toEqual({ estado: "no-disponible" });
    expect(formatoSaldoDeLectura(f)).toBe("Saldo no disponible");
  });
  it("conserva el centavo real y concilia sin cambiar movimientos ni totales", () => {
    const f = facturaEnDolares(fila({ currency: "VES", fxRate: 36.5, total: 1, paid: 0.5 }));
    expect(f.total).toBe(0.03);
    expect(f.paid).toBe(0.01);
    expect(formatoSaldoDeLectura(f)).toBe("USD 0,01");
    expect(facturaEnDolares(f)).toBe(f);
    const l = buildStatementLedger([f]);
    expect(l.totalCargo).toBe(0.03);
    expect(l.totalAbono).toBe(0.01);
    expect(l.balance).toBeCloseTo(0.02);
    expect(l.moves.at(-1)?.balance).toBeCloseTo(l.balance);
    expect(resumenDeCuenta([f]).porPagar).toBeCloseTo(l.balance);
    expect(l.saldosPorFactura?.[0]).toContain("Saldo de F-2026-0001: USD 0,01");
    expect(l.saldosPorFactura?.[0]).toContain("USD -0,01");
  });

  it.each(["VES", "CNY"] as const)("%s sin tasa conserva saldo en origen y queda fuera del libro", (currency) => {
    const f = facturaEnDolares(fila({ currency, total: 10, paid: 4 }));
    expect(f.saldoDeLectura).toEqual({ estado: "sin-tasa", neto: 6, currency });
    expect(formatoSaldoDeLectura(f)).toContain("6,00 · Sin tasa");
    expect(tieneSaldoDeLectura(f)).toBe(true);
    const l = buildStatementLedger([f]);
    expect(l.balance).toBe(0);
    expect(l.facturasSinTasa).toBe(1);
    expect(l.saldosPorFactura?.[0]).toContain("Sin tasa");
  });

  it.each(["VES", "CNY"] as const)("%s residual no se oculta como liquidada", (currency) => {
    const f = facturaEnDolares(fila({ currency, fxRate: 36.5, total: 1, paid: 0.99 }));
    expect(f.saldoDeLectura).toEqual({ estado: "residual", neto: 0.01, currency });
    expect(tieneSaldoDeLectura(f)).toBe(true);
    expect(formatoSaldoDeLectura(f)).toContain("0,01 · Saldo residual");
    expect(buildStatementLedger([f]).saldosPorFactura?.[0]).toContain("no es una factura liquidada");
  });

  it.each(["USD", "USDT"] as const)("%s mantiene paridad, anuladas y sobrepagos históricos", (currency) => {
    const f = facturaEnDolares(fila({ currency, total: 10, paid: 4 }));
    expect(formatoSaldoDeLectura(f)).toBe("USD 6,00");
    expect(buildStatementLedger([f]).saldosPorFactura).toEqual([]);
    const anulada = { ...f, status: "anulada" as const };
    expect(tieneSaldoDeLectura(anulada)).toBe(false);
    expect(buildStatementLedger([anulada]).saldosPorFactura).toEqual([]);
    const extra = facturaEnDolares(fila({ currency, total: 10, paid: 11 }));
    expect(tieneSaldoDeLectura(extra)).toBe(false);
    expect(buildStatementLedger([extra]).balance).toBe(-1);
  });
});
