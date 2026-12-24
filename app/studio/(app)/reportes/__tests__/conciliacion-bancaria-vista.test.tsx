/**
 * SDD-0755 · Pruebas de la vista del reporte de conciliación bancaria:
 * diferencia contra el extracto en voz alta, drill-down al movimiento y al
 * asiento, exclusión por moneda y estado vacío honesto.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConciliacionBancariaView } from "../conciliacion-bancaria/_components/ConciliacionBancariaView";
import {
  calcularConciliacionBancaria,
  type ConciliacionInput,
  type FiltrosConciliacion,
} from "@/lib/studio/reports/contables/conciliacion";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const FILTROS: FiltrosConciliacion = {
  desde: "2026-03-01",
  hasta: "2026-03-31",
  cuenta: null,
  moneda: "USD",
  tasa: null,
};

const CUENTAS = [{ id: "a1", code: "1.1.1.1", name: "Banco Operativo USD" }];

function reporteConDiferencia() {
  const input: ConciliacionInput = {
    filtros: FILTROS,
    cuentas: CUENTAS,
    extractos: [
      {
        id: "s1",
        accountId: "a1",
        periodLabel: "2026-03",
        periodStart: null,
        periodEnd: null,
        bankName: "Banco sintético",
        statementRef: "EXT-1",
        openingBalance: 1000,
        closingBalance: 1550,
        currency: "USD",
        status: "open",
        lines: [
          {
            id: "l1",
            statementId: "s1",
            lineDate: "2026-03-02",
            description: "Depósito sintético",
            reference: "R-1",
            direction: "credit",
            amount: 500,
            status: "matched",
            matchedEntryId: "e1",
            matchedEntryCode: "A-2026-001",
          },
          {
            id: "l2",
            statementId: "s1",
            lineDate: "2026-03-05",
            description: "Comisión sintética",
            reference: null,
            direction: "debit",
            amount: 200,
            status: "manual",
          },
          {
            id: "l3",
            statementId: "s1",
            lineDate: "2026-03-10",
            description: "Pendiente sintética",
            reference: null,
            direction: "credit",
            amount: 300,
            status: "pending",
          },
        ],
      },
    ],
  };
  return calcularConciliacionBancaria(input);
}

afterEach(() => cleanup());

describe("SDD-0755 · vista de conciliación bancaria", () => {
  it("muestra la diferencia contra el extracto en voz alta y los drill-down al movimiento y al asiento", () => {
    const reporte = reporteConDiferencia();
    render(
      <ConciliacionBancariaView
        resultado={reporte}
        opciones={{ cuentas: [{ value: "a1", label: "1.1.1.1 · Banco Operativo USD" }] }}
        filtros={FILTROS}
      />,
    );
    const alertas = screen.getAllByRole("alert");
    expect(alertas.some((a) => /diferencia contra el extracto/i.test(a.textContent ?? ""))).toBe(true);
    expect(screen.getAllByText("Diferencia contra el extracto").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Banco Operativo USD/).length).toBeGreaterThan(0);

    const abrir = screen.getAllByRole("link", { name: "Abrir movimiento" });
    expect(abrir[0].getAttribute("href")).toBe(
      "/studio/contabilidad?tab=conciliacion&extracto=s1",
    );
    const verAsiento = screen.getAllByRole("link", { name: "Ver asiento" });
    expect(verAsiento[0].getAttribute("href")).toContain("/studio/reportes/asiento/e1?volver=");
    expect(verAsiento).toHaveLength(1);
  });

  it("no muestra el total como conciliado cuando diferencias entre extractos se compensan", () => {
    const reporte = calcularConciliacionBancaria({
      filtros: FILTROS,
      cuentas: [
        ...CUENTAS,
        { id: "a2", code: "1.1.1.2", name: "Banco Nómina USD" },
      ],
      extractos: [
        {
          id: "sc1",
          accountId: "a1",
          periodLabel: "2026-03",
          openingBalance: 0,
          closingBalance: 1100,
          currency: "USD",
          status: "open",
          lines: [
            {
              id: "lc1",
              statementId: "sc1",
              lineDate: "2026-03-02",
              description: "Cargo conciliado sintético",
              reference: null,
              direction: "credit",
              amount: 1000,
              status: "matched",
              matchedEntryId: "e1",
              matchedEntryCode: "A-2026-001",
            },
            {
              id: "lc2",
              statementId: "sc1",
              lineDate: "2026-03-03",
              description: "Pendiente sintética",
              reference: null,
              direction: "credit",
              amount: 100,
              status: "pending",
            },
          ],
        },
        {
          id: "sc2",
          accountId: "a2",
          periodLabel: "2026-03",
          openingBalance: 0,
          closingBalance: 900,
          currency: "USD",
          status: "open",
          lines: [
            {
              id: "lc3",
              statementId: "sc2",
              lineDate: "2026-03-04",
              description: "Cargo conciliado sintético 2",
              reference: null,
              direction: "credit",
              amount: 1000,
              status: "matched",
              matchedEntryId: "e2",
              matchedEntryCode: "A-2026-002",
            },
            {
              id: "lc4",
              statementId: "sc2",
              lineDate: "2026-03-05",
              description: "Pendiente sintética 2",
              reference: null,
              direction: "debit",
              amount: 100,
              status: "pending",
            },
          ],
        },
      ],
    });
    render(
      <ConciliacionBancariaView
        resultado={reporte}
        opciones={{ cuentas: [] }}
        filtros={FILTROS}
      />,
    );
    expect(screen.getByText("Extractos sin conciliar")).toBeInTheDocument();
    expect(screen.getByText("2 extracto(s) sin conciliar")).toBeInTheDocument();
    expect(
      screen.getByText(/se compensan en la suma neta/),
    ).toBeInTheDocument();
  });

  it("muestra la tira de saldos descuadrada aunque la diferencia neta sea 0", () => {
    const reporte = calcularConciliacionBancaria({
      filtros: FILTROS,
      cuentas: CUENTAS,
      extractos: [
        {
          id: "st1",
          accountId: "a1",
          periodLabel: "2026-03",
          openingBalance: 1000,
          closingBalance: 1500,
          currency: "USD",
          status: "reconciled",
          lines: [
            {
              id: "lt1",
              statementId: "st1",
              lineDate: "2026-03-02",
              description: "Cargo conciliado sintético",
              reference: null,
              direction: "credit",
              amount: 500,
              status: "matched",
              matchedEntryId: "e1",
              matchedEntryCode: "A-2026-001",
            },
            {
              id: "lt2",
              statementId: "st1",
              lineDate: "2026-03-03",
              description: "Pendiente sintética",
              reference: null,
              direction: "credit",
              amount: 100,
              status: "pending",
            },
          ],
        },
      ],
    });
    render(
      <ConciliacionBancariaView
        resultado={reporte}
        opciones={{ cuentas: [] }}
        filtros={FILTROS}
      />,
    );
    expect(screen.getByText("Extractos sin conciliar")).toBeInTheDocument();
    expect(
      screen.getAllByText(/Tira de saldos descuadrada/).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/mantiene la tira de saldos descuadrada/).length,
    ).toBeGreaterThan(0);
  });

  it("muestra estado vacío honesto sin extractos en el período", () => {
    const reporte = calcularConciliacionBancaria({
      filtros: { ...FILTROS, desde: "2026-06-01", hasta: "2026-06-30" },
      cuentas: CUENTAS,
      extractos: [],
    });
    render(
      <ConciliacionBancariaView
        resultado={reporte}
        opciones={{ cuentas: [] }}
        filtros={FILTROS}
      />,
    );
    expect(
      screen.getByText("No hay extractos bancarios en el período seleccionado"),
    ).toBeInTheDocument();
    expect(screen.getByText("Contabilidad › Conciliación")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("muestra estado honesto si el módulo de conciliación no está disponible", () => {
    const reporte = calcularConciliacionBancaria({
      filtros: FILTROS,
      cuentas: [],
      extractos: [],
      moduloNoDisponible: true,
    });
    render(
      <ConciliacionBancariaView
        resultado={reporte}
        opciones={{ cuentas: [] }}
        filtros={FILTROS}
      />,
    );
    expect(
      screen.getByText("El módulo de conciliación no está disponible"),
    ).toBeInTheDocument();
  });

  it("lista aparte los extractos en moneda distinta de USD", () => {
    const reporte = calcularConciliacionBancaria({
      filtros: FILTROS,
      cuentas: [
        ...CUENTAS,
        { id: "a3", code: "1.1.1.3", name: "Cuenta VES" },
      ],
      extractos: [
        {
          id: "s4",
          accountId: "a3",
          periodLabel: "2026-03",
          openingBalance: 0,
          closingBalance: 50000,
          currency: "VES",
          status: "open",
          lines: [],
        },
      ],
    });
    render(
      <ConciliacionBancariaView
        resultado={reporte}
        opciones={{ cuentas: [] }}
        filtros={FILTROS}
      />,
    );
    expect(
      screen.getByText("Extractos excluidos (moneda distinta de USD)"),
    ).toBeInTheDocument();
    expect(screen.getByText("Sin extractos en USD")).toBeInTheDocument();
    expect(screen.getByText(/Cuenta VES/)).toBeInTheDocument();
    expect(screen.getByText("50000")).toBeInTheDocument();
  });
});
