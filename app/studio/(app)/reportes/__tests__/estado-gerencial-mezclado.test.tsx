/**
 * SDD-0557 · El estado de resultados dice cuándo el mayor mezcla monedas.
 *
 * Con facturas en bolívares o yuanes asentadas por su nominal (B2), las cifras
 * del mayor no son todas USD. El Estado de resultados del Módulo Reportes
 * (SDD-0757) lo advierte en `<Aviso>`; sin facturas en otra moneda, no. La
 * unidad sin verificar conserva el diagnóstico y pide revisión.
 */
import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { computeBalances } from "@/lib/studio/account-queries";
import type { Account } from "@/lib/studio/account-types";
import { resumirIngreso, type ContextoControlI2 } from "@/lib/studio/accounting/ingreso-periodo";
import { control, RANGO_MES } from "@/lib/studio/accounting/__tests__/ingreso-fixture";
import {
  calcularEstadoResultados,
  type EstadoResultadosReporte,
  type FiltrosPeriodo,
} from "@/lib/studio/reports/contables/estados";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/studio/reportes/estado-resultados",
  useSearchParams: () => new URLSearchParams(),
}));

import { EstadoResultadosView } from "../estado-resultados/_components/EstadoResultadosView";

const VES = { id: "v1", status: "emitida", issued_at: "2025-03-05", currency: "VES", fx_rate: 36.5, base_amount: 36500, fund_class: "local_revenue" };
const USD = { id: "u1", status: "emitida", issued_at: "2025-03-05", currency: "USD", fx_rate: null, base_amount: 1000, fund_class: "local_revenue" };

/** Contexto crudo del asiento: VES conserva 36500 nominales; USD conserva 1000. */
function contexto(factura: typeof VES | typeof USD): ContextoControlI2 {
  const entry = `asiento-${factura.id}`;
  return {
    completo: true,
    documentos: [{ ...factura, tenant_id: "gerencial-test", deleted_at: null }],
    asientos: [{ id: entry, tenant_id: "gerencial-test", invoice_id: factura.id,
      entry_date: "2025-03-05", status: "asentado", source: "invoice", deleted_at: null, reverses_entry_id: null }],
    lineas: [{ id: `${entry}-ar`, entry_id: entry, account_id: "ar", debit: factura.base_amount, credit: 0 },
      { id: `${entry}-ventas`, entry_id: entry, account_id: "ventas", debit: 0, credit: factura.base_amount }],
    cuentas: [{ id: "ar", tenant_id: "gerencial-test", code: "1.1.2", type: "A", parent_id: null },
      { id: "ventas", tenant_id: "gerencial-test", code: "4.5", type: "I", parent_id: null }],
  };
}

const FILTROS: FiltrosPeriodo = { desde: RANGO_MES.from, hasta: RANGO_MES.to, moneda: "USD", tasa: null };

function cuenta(id: string, code: string, type: Account["type"], name: string): Account {
  return {
    id, code, type, name, tenant_id: "t", parent_id: null, qbo_type: null, subtype: null,
    is_postable: true, notes: null, created_at: "", updated_at: "",
  };
}

function reporte(ingreso: EstadoResultadosReporte["ingreso"]): EstadoResultadosReporte {
  const plan = [cuenta("i4", "4", "I", "Ingresos"), cuenta("i45", "4.5", "I", "Ventas")];
  const saldos = computeBalances(plan, [{ account_id: "i45", debit: 0, credit: 1000 }]);
  return calcularEstadoResultados({
    filtros: FILTROS,
    cuentas: plan,
    saldosActual: saldos,
    saldosAnterior: computeBalances(plan, []),
    ingreso,
    ingresoAnterior: null,
  });
}

afterEach(() => cleanup());

describe("Estado de resultados del módulo · mayor mezclado (SDD-0557)", () => {
  it("con una factura en VES asentada al nominal, avisa que las cifras no son todas USD", () => {
    const r = reporte(resumirIngreso([VES], RANGO_MES, control(36500, 36500, true, ["v1"]), contexto(VES)));
    expect(r.advertencias.some((a) => /mezclan el nominal de facturas en bolívares o yuanes/.test(a))).toBe(true);
    render(createElement(EstadoResultadosView, { resultado: r }));
    expect(screen.getAllByRole("status").some((n) => /mezclan el nominal de facturas en bolívares o yuanes/.test(n.textContent ?? ""))).toBe(true);
  });

  it("sin facturas en otra moneda no hay nota de mezcla", () => {
    const r = reporte(resumirIngreso([USD], RANGO_MES, control(1000, 1000, true, ["u1"]), contexto(USD)));
    expect(r.advertencias.some((a) => /mezclan el nominal/.test(a))).toBe(false);
    render(createElement(EstadoResultadosView, { resultado: r }));
    expect(screen.queryByText(/mezclan el nominal/)).toBeNull();
  });

  it("unidad sin verificar conserva diagnóstico y pide revisión sin decir que cuadra", () => {
    const ingreso = resumirIngreso([USD], RANGO_MES, control(0, 0, false));
    const r = reporte(ingreso);
    expect(r.controlIngreso.estado).toBe("requiere_revision");
    render(createElement(EstadoResultadosView, { resultado: r }));
    expect(screen.getByText(/Control 4\.5: Requiere revisión/)).toBeInTheDocument();
    expect(screen.queryByText(/Control 4\.5: Cuadra/)).toBeNull();
    expect(screen.getAllByRole("status").some((n) => /Control del ingreso oficial|Requiere revisión|no se pudo certificar/.test(n.textContent ?? ""))).toBe(true);
  });
});
