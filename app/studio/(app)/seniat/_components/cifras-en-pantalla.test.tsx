/**
 * SDD-0687 fase 4 (grupo B): las cifras de SENIAT pasan por el formateador
 * único. KPI compacto `$1,2K` (decisión 7 A), montos `$1.234,50` y
 * porcentajes `36,4%`. Datos inventados.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CustomsKpis } from "./CustomsKpis";
import { CustomsTaxTab } from "./CustomsTaxTab";

afterEach(cleanup);

describe("SENIAT · cifras en pantalla (SDD-0687)", () => {
  it.each([
    [850, "$850"],
    [1234.5, "$1,2K"],
    [1_250_000, "$1,25M"],
  ])("el KPI de impuestos pagados con %s se ve %s", (totalPaidUsd, esperado) => {
    render(<CustomsKpis kpis={{ inProcess: 1, clearedYtd: 2, totalPaidUsd, withAlert: 0 }} />);
    expect(screen.getByText(esperado)).toBeInTheDocument();
  });

  it("el resumen de impuestos muestra montos y porcentajes con coma decimal", () => {
    render(
      <CustomsTaxTab
        breakdown={{ duty: 1234.5, igtf: 100, iva: 1000, agentFee: 1055.5, total: 3390 }}
      />,
    );
    expect(screen.getByText("$1.234,50")).toBeInTheDocument();
    expect(screen.getByText("$1.055,50")).toBeInTheDocument();
    expect(screen.getByText("$3.390,00")).toBeInTheDocument();
    // 1234,5 / 3390 = 36,415…%
    expect(screen.getByText("36,4% del total")).toBeInTheDocument();
    expect(screen.queryByText("$1,234.50")).toBeNull();
  });
});
