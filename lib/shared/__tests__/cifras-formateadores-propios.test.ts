// @vitest-environment node
import { describe, expect, it } from "vitest";
import { formatCurrency, formatNumber } from "@/lib/i18n/format";
import { formatCostUsd, formatTokens } from "@/lib/studio/agent-types";
import { formatRate } from "@/lib/studio/rate-types";
import { formatExpenseAmount } from "@/lib/studio/expense-types";
import { fmtUsdFicha } from "@/lib/studio/nomina/ficha-empleado";

/**
 * SDD-0687 fase 3 · Los formateadores propios que pasaron al formateador
 * único. Cada caso fija el símbolo y los decimales: si alguien cambia uno de
 * los dos, la prueba falla.
 */

describe("lib/i18n/format · decisión 3 A: mismas cifras en todos los idiomas", () => {
  it("formatCurrency pone el símbolo de cada moneda y dos decimales, en es-VE y zh-CN", () => {
    for (const locale of ["es-VE", "zh-CN"] as const) {
      expect(formatCurrency(12323.5, "USD", locale)).toBe("$12.323,50");
      expect(formatCurrency(12323.5, "VES", locale)).toBe("Bs. 12.323,50");
      expect(formatCurrency(12323.5, "CNY", locale)).toBe("¥12.323,50");
      expect(formatCurrency(-80, "USD", locale)).toBe("-$80,00");
      expect(formatCurrency(0, "CNY", locale)).toBe("¥0,00");
    }
  });

  it("formatCurrency con un número no válido da «—»", () => {
    expect(formatCurrency(Number.NaN, "USD", "es-VE")).toBe("—");
  });

  it("formatNumber respeta los decimales pedidos y el máximo de 3 por defecto", () => {
    for (const locale of ["es-VE", "zh-CN"] as const) {
      expect(formatNumber(12323.5, locale)).toBe("12.323,5");
      expect(formatNumber(1.23456, locale)).toBe("1,235");
      expect(formatNumber(12323.5, locale, { maximumFractionDigits: 0 })).toBe("12.324");
      expect(formatNumber(5, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })).toBe("5,00");
    }
    expect(formatNumber(Number.POSITIVE_INFINITY, "es-VE")).toBe("—");
  });
});

describe("lib/studio/agent-types", () => {
  it("formatCostUsd: $ delante, entre 2 y 4 decimales", () => {
    expect(formatCostUsd(null)).toBe("—");
    expect(formatCostUsd(0)).toBe("$0,00");
    expect(formatCostUsd(0.004)).toBe("<$0,01");
    expect(formatCostUsd(0.01234)).toBe("$0,0123");
    expect(formatCostUsd(1234.5)).toBe("$1.234,50");
  });

  it("formatTokens: K con un decimal y M con dos", () => {
    expect(formatTokens(null)).toBe("—");
    expect(formatTokens(850)).toBe("850");
    expect(formatTokens(1500)).toBe("1,5K");
    expect(formatTokens(1000)).toBe("1,0K");
    expect(formatTokens(1_250_000)).toBe("1,25M");
  });
});

describe("lib/studio/rate-types · formatRate", () => {
  it("por CBM con dos decimales fijos", () => {
    expect(formatRate({ per_cbm: 85, flat_rate: null })).toBe("$85,00/CBM");
    expect(formatRate({ per_cbm: 1234.5, flat_rate: null })).toBe("$1.234,50/CBM");
  });

  it("tarifa fija sin relleno de decimales", () => {
    expect(formatRate({ per_cbm: null, flat_rate: 1500 })).toBe("$1.500/ctr");
    expect(formatRate({ per_cbm: null, flat_rate: 1500.5 })).toBe("$1.500,5/ctr");
  });

  it("sin tarifa, raya", () => {
    expect(formatRate({ per_cbm: null, flat_rate: null })).toBe("—");
  });
});

describe("lib/studio/expense-types · formatExpenseAmount", () => {
  it("símbolo de la moneda, espacio y sin decimales", () => {
    expect(formatExpenseAmount({ amount: 1234.6, currency: "USD" })).toBe("$ 1.235");
    expect(formatExpenseAmount({ amount: 36500, currency: "VES" })).toBe("Bs. 36.500");
    expect(formatExpenseAmount({ amount: 88.4, currency: "CNY" })).toBe("¥ 88");
  });
});

describe("lib/studio/nomina/ficha-empleado · fmtUsdFicha", () => {
  it("$ delante y dos decimales, ya no «USD …»", () => {
    expect(fmtUsdFicha(1234.5)).toBe("$1.234,50");
    expect(fmtUsdFicha(0)).toBe("$0,00");
    expect(fmtUsdFicha(-80)).toBe("-$80,00");
  });
});
