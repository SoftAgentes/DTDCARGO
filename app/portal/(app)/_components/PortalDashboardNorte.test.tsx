/**
 * SDD-0556 · La portada del portal cuando las facturas no se pudieron leer.
 *
 * Antes, un error al leer facturas devolvía una lista vacía y la portada decía
 * «Saldo pendiente USD 0,00 · al día»: un dato falso con cara de verdad. Ahora
 * `getDashboardKpis` marca `invoicesAvailable: false` y la portada dice «No
 * disponible», sin tumbar envíos ni el resto del tablero.
 *
 * Y con algo por pagar, en cualquier moneda, la portada nunca dice «al día».
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
  PortalClient,
  PortalDashboardKpis,
  PortalInvoiceRow,
} from "@/lib/portal/portal-types";
import { resumenDeCuenta } from "@/lib/portal/saldo-de-cuenta";
import { facturasEnDolares } from "@/lib/portal/facturas-en-dolares";
import { PortalDashboardNorte } from "./PortalDashboardNorte";

const cliente: PortalClient = {
  id: "c1",
  markbox: "DTD-TEST",
  name: "Cliente Prueba",
  email: null,
  phone: null,
  address: null,
  docKind: null,
  rif: null,
  city: null,
  state: null,
};

function kpis(over: Partial<PortalDashboardKpis> = {}): PortalDashboardKpis {
  return {
    activeShipments: 2,
    deliveredYtd: 1,
    invoicesAvailable: true,
    invoicedTotal: 1000,
    outstandingBalance: 600,
    currency: "USD",
    mixedCurrencies: false,
    pendingInvoiceCount: 1,
    otherCurrencies: [],
    ...over,
  };
}

/** Una fila como la devuelve `listMyInvoices`. */
function fila(over: Partial<PortalInvoiceRow>): PortalInvoiceRow {
  return {
    id: String(over.code),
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

function montar(k: PortalDashboardKpis) {
  render(
    <PortalDashboardNorte
      client={cliente}
      kpis={k}
      nextArrival={null}
      nextArrivalNaviera={null}
      shipments={[]}
    />,
  );
}

/** La tarjeta KPI de una etiqueta (la etiqueta está en su primera fila). */
function tarjeta(label: string): HTMLElement {
  const etiquetas = screen.getAllByText(label);
  return etiquetas[0].parentElement!.parentElement as HTMLElement;
}

afterEach(cleanup);

describe("PortalDashboardNorte · foco de «Próximo arribo» (SDD-0686 fase 4)", () => {
  it("Tab llega al arribo, con anillo exterior de acción y acento interior separado", async () => {
    render(
      <PortalDashboardNorte
        client={cliente}
        kpis={kpis()}
        nextArrival={{
          id: "ficticio",
          code: "FOCO-TEST",
          service: "consolidado_lcl",
          status: "in_transit",
          origin: "Origen ficticio",
          destination: "Destino ficticio",
          etaIso: null,
        }}
        nextArrivalNaviera={null}
        shipments={[]}
      />,
    );
    const enlace = screen.getByRole("link", { name: "Ver detalle del próximo arribo FOCO-TEST" });
    const teclado = userEvent.setup();
    for (let i = 0; i < 15 && document.activeElement !== enlace; i++) await teclado.tab();
    expect(enlace).toHaveFocus();
    expect(enlace).toHaveAttribute("href", "/portal/envios/FOCO-TEST");
    expect(enlace).toHaveClass(
      "focus-visible:ring-[var(--color-accion)]",
      "focus-visible:ring-offset-[var(--color-paper)]",
    );
    expect(enlace).not.toHaveClass("focus-visible:ring-[var(--hero-accent)]");
    expect(screen.getByText("Próximo arribo")).toHaveStyle({ color: "var(--hero-accent)" });
  });
});

describe("PortalDashboardNorte · facturas no disponibles (SDD-0556)", () => {
  it("con las facturas leídas: montos, «por pagar» y la tarjeta de saldo", () => {
    montar(kpis());
    expect(tarjeta("Facturado")).toHaveTextContent("USD 1.000,00");
    expect(tarjeta("Saldo pendiente")).toHaveTextContent("USD 600,00");
    expect(tarjeta("Saldo pendiente")).toHaveTextContent("por pagar");
    expect(screen.getByText(/2 envíos activos · 1 factura pendiente/)).toBeInTheDocument();
    expect(screen.getByText("1 factura por pagar")).toBeInTheDocument();
  });

  it("sin poder leerlas: «No disponible», ningún monto ni «al día», y los envíos siguen", () => {
    // Con `invoicesAvailable: false` los campos de facturas «no valen nada»
    // (portal-types). Se ponen distintos de cero a propósito: así la prueba
    // falla si alguna parte de la portada los muestra igual, incluida la
    // tarjeta de saldo de la columna derecha. Con ceros, esa guarda quedaba
    // sin probar (un 0 la oculta por sí solo).
    montar(
      kpis({
        invoicesAvailable: false,
        invoicedTotal: 1000,
        outstandingBalance: 600,
        pendingInvoiceCount: 1,
      }),
    );
    expect(tarjeta("Facturado")).toHaveTextContent("No disponible");
    expect(tarjeta("Saldo pendiente")).toHaveTextContent("No disponible");
    expect(screen.queryByText("1 factura por pagar")).toBeNull();
    expect(screen.queryByText(/facturas? por pagar/)).toBeNull();
    expect(screen.queryByText(/USD 600,00/)).toBeNull();
    expect(screen.queryByText(/USD 1\.000,00/)).toBeNull();
    expect(screen.queryByText("al día")).toBeNull();
    expect(screen.queryByRole("link", { name: /Ver facturas/ })).toBeNull();
    expect(screen.getByText(/2 envíos activos · facturas no disponibles por ahora/)).toBeInTheDocument();
    expect(screen.queryByText(/1 factura pendiente/)).toBeNull();
    expect(tarjeta("Envíos activos")).toHaveTextContent("2");
  });
});

describe("PortalDashboardNorte · nunca «al día» con algo por pagar (SDD-0556)", () => {
  it("USD 400/100 más VES 2000/2000: «USD 300,00 · por pagar», sin «al día»", () => {
    // Las cifras salen de `resumenDeCuenta`, como en `getDashboardKpis`. Antes
    // la moneda dominante era VES (2000 > 400) y la portada decía «VES 0,00 ·
    // al día» con una factura pendiente en USD.
    const r = resumenDeCuenta([
      fila({ code: "F-USD", currency: "USD", total: 400, paid: 100 }),
      fila({ code: "F-VES", currency: "VES", total: 2000, paid: 2000 }),
    ]);
    montar(
      kpis({
        invoicedTotal: r.facturado,
        outstandingBalance: r.porPagar,
        currency: r.currency,
        mixedCurrencies: r.mixedCurrencies,
        pendingInvoiceCount: r.facturasPorPagar,
        otherCurrencies: r.otrasMonedas.map((o) => ({
          currency: o.currency,
          invoicedTotal: o.facturado,
          outstandingBalance: o.porPagar,
        })),
      }),
    );
    expect(tarjeta("Saldo pendiente")).toHaveTextContent("USD 300,00");
    expect(tarjeta("Saldo pendiente")).toHaveTextContent("por pagar");
    expect(screen.queryByText("al día")).toBeNull();
    expect(screen.getByText("1 factura por pagar")).toBeInTheDocument();
    // SDD-0687 §20 · con varias monedas, «Facturado» trae cada una en la suya.
    expect(tarjeta("Facturado")).toHaveTextContent("USD 400,00");
    expect(tarjeta("Facturado")).toHaveTextContent("y VES 2.000,00");
    // VES está pagada: el saldo no la nombra.
    expect(tarjeta("Saldo pendiente")).not.toHaveTextContent("VES");
    expect(screen.queryByText("moneda dominante")).toBeNull();
  });

  it("SDD-0687 §21 · VES con tasa en dólares; la sin tasa aparte, en su moneda y marcada", () => {
    const r = resumenDeCuenta(
      facturasEnDolares([
        fila({ code: "F-USD", currency: "USD", total: 1000, paid: 0 }),
        // 3.650 Bs a 36,5 = USD 100.
        fila({ code: "F-VES", currency: "VES", fxRate: 36.5, total: 3650, paid: 0 }),
        fila({ code: "F-VES-2", currency: "VES", fxRate: null, total: 730, paid: 0 }),
      ]),
    );
    montar(
      kpis({
        invoicedTotal: r.facturado,
        outstandingBalance: r.porPagar,
        currency: r.currency,
        mixedCurrencies: r.mixedCurrencies,
        pendingInvoiceCount: r.facturasPorPagar,
        otherCurrencies: r.otrasMonedas.map((o) => ({
          currency: o.currency,
          invoicedTotal: o.facturado,
          outstandingBalance: o.porPagar,
          sinTasa: o.sinTasa,
        })),
      }),
    );
    const saldo = tarjeta("Saldo pendiente");
    expect(saldo).toHaveTextContent("USD 1.100,00");
    expect(saldo).toHaveTextContent("y Bs. 730,00 · Sin tasa");
    expect(saldo).not.toHaveTextContent("3.650");
    expect(screen.getAllByText("3 facturas por pagar").length).toBeGreaterThan(0);
  });

  it("SDD-0687 §20 · deuda en VES y en USD: el saldo muestra las dos, cada una en la suya", () => {
    const r = resumenDeCuenta([
      fila({ code: "F-USD", currency: "USD", total: 1000, paid: 0 }),
      fila({ code: "F-VES", currency: "VES", total: 5220, paid: 0 }),
    ]);
    montar(
      kpis({
        invoicedTotal: r.facturado,
        outstandingBalance: r.porPagar,
        currency: r.currency,
        mixedCurrencies: r.mixedCurrencies,
        pendingInvoiceCount: r.facturasPorPagar,
        otherCurrencies: r.otrasMonedas.map((o) => ({
          currency: o.currency,
          invoicedTotal: o.facturado,
          outstandingBalance: o.porPagar,
        })),
      }),
    );
    const saldo = tarjeta("Saldo pendiente");
    expect(saldo).toHaveTextContent("VES 5.220,00");
    expect(saldo).toHaveTextContent("y USD 1.000,00");
    expect(screen.getAllByText("2 facturas por pagar").length).toBeGreaterThan(0);
    // «Facturado» y la tarjeta de saldo de la columna derecha también traen el USD.
    expect(tarjeta("Facturado")).toHaveTextContent("y USD 1.000,00");
    expect(screen.getAllByText("y USD 1.000,00")).toHaveLength(2);
  });

  it("con una factura pendiente y el monto dominante en 0: ni «al día» ni tono de éxito", () => {
    // La forma que tenían los KPIs antes de que la moneda dominante siguiera a
    // la deuda. La portada no se apoya sólo en el monto: el conteo también manda.
    montar(
      kpis({
        outstandingBalance: 0,
        currency: "VES",
        mixedCurrencies: true,
        pendingInvoiceCount: 1,
      }),
    );
    const saldo = tarjeta("Saldo pendiente");
    expect(saldo).toHaveTextContent("por pagar");
    expect(saldo).not.toHaveTextContent("al día");
    // El tono se ve en el color del ícono: aviso, no éxito.
    expect(saldo.innerHTML).toContain("--color-status-warning");
    expect(saldo.innerHTML).not.toContain("--color-status-success");
  });

  it("sin nada por pagar sí dice «al día», con tono de éxito", () => {
    montar(kpis({ outstandingBalance: 0, pendingInvoiceCount: 0 }));
    const saldo = tarjeta("Saldo pendiente");
    expect(saldo).toHaveTextContent("al día");
    expect(saldo.innerHTML).toContain("--color-status-success");
  });
});
