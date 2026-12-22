/**
 * SDD-0732 · El helper de estimados del Studio aplica la regla única de
 * sobrepeso: 1.000 kg por CBM incluidos y $2 por cada kilo extra.
 */
import { describe, expect, it } from "vitest";
import { calcQuoteTotal } from "../quote-types";
import { excesoPesoKg, recargoExcesoUsd } from "@/lib/shared/sobrepeso";

const base = {
  service: "puerta_a_puerta_DDP" as const,
  cbm: 2.5,
  ratePerCbm: 850,
  flatRate: null,
  packaging: "carton",
};

describe("SDD-0732 · sobrepeso en calcQuoteTotal", () => {
  it("cobra $2 por cada kilo que excede 1.000 kg/CBM", () => {
    // 2,5 m³ × 850 = 2.125; incluidos 2.500 kg; 2.900 − 2.500 = 400 kg × $2 = 800.
    expect(calcQuoteTotal({ ...base, weightKg: 2900 })).toEqual({
      subtotal: 2925, packagingCost: 0, total: 2925,
    });
  });

  it("sin exceso (peso igual o menor a 1.000 kg/CBM) cobra solo CBM × tarifa", () => {
    expect(calcQuoteTotal({ ...base, weightKg: 2500 }).subtotal).toBe(2125);
    expect(calcQuoteTotal({ ...base, weightKg: 1000 }).subtotal).toBe(2125);
  });

  it("sin peso declarado no estima exceso", () => {
    expect(calcQuoteTotal({ ...base, weightKg: null }).subtotal).toBe(2125);
    expect(calcQuoteTotal(base).subtotal).toBe(2125);
  });

  it("mantiene el costo de embalaje aparte del sobrepeso", () => {
    expect(calcQuoteTotal({ ...base, packaging: "paleta", weightKg: 2900 })).toEqual({
      subtotal: 2925, packagingCost: 60, total: 2985,
    });
  });

  it("los servicios por tarifa fija no aplican la regla por CBM", () => {
    expect(calcQuoteTotal({
      service: "fcl_directo", cbm: 2, ratePerCbm: null, flatRate: 3000,
      packaging: "carton", weightKg: 5000,
    }).subtotal).toBe(3000);
  });

  it("usa la regla configurada en Ajustes (kg/CBM y $/kg editados)", () => {
    const regla = { pesoIncluidoKg: 800, recargoExcedenteKg: 3 };
    // 2,5 m³ × 850 = 2125; incluidos 2000 kg; 2900 − 2000 = 900 kg × $3 = 2700.
    expect(calcQuoteTotal({ ...base, weightKg: 2900, regla }).subtotal).toBe(4825);
    expect(calcQuoteTotal({ ...base, weightKg: 2000, regla }).subtotal).toBe(2125);
  });

  it("helpers puros: exceso y recargo redondeados a centavos", () => {
    const regla = { pesoIncluidoKg: 1000, recargoExcedenteKg: 2 };
    expect(excesoPesoKg(2.5, 2900, 1000)).toBe(400);
    expect(excesoPesoKg(2.5, 2400, 1000)).toBe(0);
    expect(recargoExcesoUsd(2.5, 2900, regla)).toBe(800);
    expect(recargoExcesoUsd(2.5, 2900.25, regla)).toBe(800.5);
    expect(recargoExcesoUsd(2.5, null, regla)).toBe(0);
    expect(recargoExcesoUsd(2.5, 2900, { pesoIncluidoKg: 800, recargoExcedenteKg: 3 })).toBe(2700);
  });

  it("CBM/kg fraccionarios redondean igual que SQL (base y recargo por separado)", () => {
    // Mismos números que el caso PGlite de SDD-0732: regla 333,33 kg/m³ y
    // $1,25/kg; 0,123 m³; 123,45 kg. SQL: round(123,45 − round(0,123×333,2),2)
    // = 82,49; round(0,123×133,33,2) = 16,40; round(82,49×1,25,2) = 103,11.
    const regla = { pesoIncluidoKg: 333.33, recargoExcedenteKg: 1.25 };
    expect(excesoPesoKg(0.123, 123.45, regla.pesoIncluidoKg)).toBe(82.49);
    expect(recargoExcesoUsd(0.123, 123.45, regla)).toBe(103.11);
    expect(calcQuoteTotal({
      service: "puerta_a_puerta_DDP", cbm: 0.123, ratePerCbm: 133.33, flatRate: null,
      packaging: "carton", weightKg: 123.45, regla,
    }).subtotal).toBe(119.51);
  });
});
