import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LlenadoCalculator } from "./LlenadoCalculator";

afterEach(cleanup);

describe("SDD-0687 §18 · cifras de la calculadora de llenado", () => {
  it("el volumen ubicado sale con coma decimal: «12,5 de 68 CBM», no «12.5»", () => {
    render(<LlenadoCalculator />);
    fireEvent.change(screen.getByLabelText("CBM de la carga 1"), { target: { value: "12.5" } });

    const resumen = screen.getByText(/de 68 CBM/);
    expect(resumen.textContent).toBe("12,5 de 68 CBM");
  });
});
