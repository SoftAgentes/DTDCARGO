/**
 * SDD-0732 · Nota visible en "Modelo de peso": la regla configurable afecta a
 * todo el sistema (calculadora, estimados, recepción en China y consolidados)
 * y solo aplica a montos nuevos, no a históricos ni tarifas ya congeladas.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/studio/(app)/admin/calculator-actions", () => ({
  saveCalculatorSettingsAction: vi.fn(async () => ({})),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }),
}));

import { ParametrosPanel } from "../ParametrosPanel";

afterEach(cleanup);

describe("ParametrosPanel · nota de la regla de sobrepeso (SDD-0732)", () => {
  it("avisa que cambiar peso/precio afecta a China y consolidados, solo en montos nuevos", () => {
    render(<ParametrosPanel settings={null} />);
    const nota = screen.getByRole("status");
    expect(nota).toHaveTextContent("Afecta a todo el sistema");
    expect(nota).toHaveTextContent(/peso incluido y precio por kilo de exceso/);
    expect(nota).toHaveTextContent(/recibir mercancía en China/i);
    expect(nota).toHaveTextContent(/consolidados/i);
    expect(nota).toHaveTextContent(/solo cambian los cálculos y montos nuevos/i);
    expect(nota).toHaveTextContent(/no se modifican montos históricos ni tarifas ya congeladas/i);
  });
});
