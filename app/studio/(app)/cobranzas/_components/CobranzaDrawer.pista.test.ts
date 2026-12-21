/**
 * SDD-0687 fase 4 · La pista del monto de la promesa va en la forma que el
 * campo acepta: coma decimal y sin puntos de miles. Con miles, `NumericInput`
 * la rechazaría («Escribe el número sin puntos de miles»).
 */
import { describe, expect, it, vi } from "vitest";
import { parseDinero } from "@/lib/shared/cifras";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

import { pistaMonto } from "./CobranzaDrawer";

describe("SDD-0687 · pista del monto en Cobranzas", () => {
  it("sin puntos de miles y con coma decimal", () => {
    expect(pistaMonto(1234.5)).toBe("1234,50");
    expect(pistaMonto(1234567.89)).toBe("1234567,89");
    expect(pistaMonto(80)).toBe("80,00");
  });

  it("el campo acepta la pista tal cual y la entiende como el mismo monto", () => {
    for (const n of [1234.5, 1234567.89, 0.5]) {
      const r = parseDinero(pistaMonto(n));
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.valor).toBe(n);
    }
  });
});
