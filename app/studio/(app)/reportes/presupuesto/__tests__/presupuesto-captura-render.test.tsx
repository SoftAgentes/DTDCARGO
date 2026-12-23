/**
 * SDD-0753 · Render de la pantalla de captura: las líneas cargadas muestran
 * el nominal en su moneda original (VES/CNY/USD), incluso sin tasa de
 * conversión para mostrarlo; no «-».
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../actions", () => ({
  guardarPresupuestoLineaAction: vi.fn(async () => ({})),
  importarPresupuestoCsvAction: vi.fn(async () => ({})),
  eliminarPresupuestoLineaAction: vi.fn(async () => ({})),
}));

import { PresupuestoCapturaClient } from "../_components/PresupuestoCapturaClient";
import type { PresupuestoLineaInput } from "@/lib/studio/reports/contables/presupuesto";

afterEach(cleanup);

const CUENTAS = [{ id: "g61", code: "6.1", name: "Sueldos", type: "G" as const }];

function pintar(lineas: PresupuestoLineaInput[]) {
  render(
    <PresupuestoCapturaClient
      cuentas={CUENTAS}
      lineas={lineas}
      versiones={[
        { version: "2026-v1", responsable: "Ana", actualizadoEl: null, lineas: lineas.length },
      ]}
      migracionPendiente={false}
      versionInicial="2026-v1"
      mesInicial="2026-01"
      hoy="2026-01-15"
    />,
  );
}

describe("SDD-0753 · PresupuestoCapturaClient muestra el nominal por moneda", () => {
  it("muestra el monto y el símbolo de líneas VES, CNY y USD sin guiones", () => {
    pintar([
      {
        accountId: "g61",
        periodMonth: "2026-01-01",
        amount: 3650,
        currency: "VES",
        fxRate: 36.5,
        responsible: "Ana",
        version: "2026-v1",
      },
      {
        accountId: "g61",
        periodMonth: "2026-02-01",
        amount: 500,
        currency: "CNY",
        fxRate: 7.2,
        responsible: "Ana",
        version: "2026-v1",
      },
      {
        accountId: "g61",
        periodMonth: "2026-03-01",
        amount: 1200,
        currency: "USD",
        fxRate: null,
        responsible: "Ana",
        version: "2026-v1",
      },
    ]);

    const ves = screen.getByText(/Bs\./);
    expect(ves.textContent).toContain("3.650,00");
    expect(ves.textContent).not.toBe("-");

    const cny = screen.getByText(/¥/);
    expect(cny.textContent).toContain("500,00");
    expect(cny.textContent).not.toBe("-");

    const usd = screen.getByText(/\$/);
    expect(usd.textContent).toContain("1.200,00");
    expect(usd.textContent).not.toBe("-");
  });

  it("muestra el nominal VES aunque falte la tasa de conversión en la línea", () => {
    pintar([
      {
        accountId: "g61",
        periodMonth: "2026-01-01",
        amount: 999.99,
        currency: "VES",
        fxRate: null,
        responsible: "Ana",
        version: "2026-v1",
      },
    ]);

    const ves = screen.getByText(/Bs\./);
    expect(ves.textContent).toContain("999,99");
    expect(ves.textContent).not.toBe("-");
  });
});
