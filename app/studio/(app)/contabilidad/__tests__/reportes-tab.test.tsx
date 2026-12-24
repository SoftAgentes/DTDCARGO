/**
 * SDD-0557 · Contabilidad › Reportes con período explícito.
 *
 *  - DAT-01: con un rango al revés no se calcula nada y el error queda junto
 *    al formulario, sin caer en silencio al mes en curso. Aunque llegaran
 *    reportes junto con el error, la pestaña no los pinta.
 *  - El enlace al diario que va junto a la comprobación NO lleva `desde`: es
 *    «hasta el corte», así suma lo mismo que la tabla.
 *  - La tarjeta «Ingreso del período» (la misma de Reportes › Estado de
 *    resultados): «no comparable» con bolívares o yuanes y asientos de
 *    factura en 4.5, y «sin movimiento» con 0 contra 0, los dos sin el ícono
 *    de éxito (se mira el SVG que se pinta) ni el enlace a Por contabilizar.
 *    Con «no comparable», el saldo de 4.5 no se pinta como dólares. Con 4.5
 *    vacía y facturas en VES, el mayor tiene menos y sí hay enlace (B3).
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { resumirIngreso as resumirIngresoSinContexto } from "@/lib/studio/accounting/ingreso-periodo";
import {
  FACTURAS_EN_USD,
  RANGO_MES,
  control,
  resumirIngresoConContexto as resumirIngreso,
  datosReversoGo1, lectorReversoGo1, controlReversoGo1, RANGOS_REVERSO_GO1,
} from "@/lib/studio/accounting/__tests__/ingreso-fixture";
import { ingresoDelPeriodo } from "@/lib/studio/accounting/libro-control-queries";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/studio/contabilidad",
  useSearchParams: () => new URLSearchParams("tab=reportes"),
}));

import { IngresoDelPeriodoCard } from "../_components/IngresoDelPeriodoCard";

/** El trazo del check de éxito de `StatusIcon` (components/StatusIcon.tsx). */
const CHECK_DE_EXITO = 'path[d="m7 12 3 3 7-7"]';

describe("0572 · tarjeta compartida de ingreso incompleto", () => {
  it("retiene subtotal conocido sin éxito ni diferencia total y explica la tasa faltante", () => {
    const usd = { id: "u1", status: "emitida", issued_at: "2025-03-04", currency: "USD", fx_rate: null, base_amount: 1000 };
    const cny = { ...usd, id: "c1", currency: "CNY", base_amount: 700 };
    const ingreso = resumirIngreso([usd, cny], RANGO_MES, control(1000, 1000, true, ["u1"]));
    const { container } = render(<IngresoDelPeriodoCard ingreso={ingreso} />);
    expect(screen.getByTestId("ingreso-facturado")).toHaveTextContent("$1.000,00");
    expect(screen.getByText(/subtotal convertido/i)).toBeInTheDocument();
    expect(screen.getByTestId("ingreso-control")).toHaveAttribute("data-estado", "conversion_incompleta");
    expect(screen.getByTestId("ingreso-control")).toHaveAttribute("data-tono", "neutral");
    expect(screen.getByText(/1 factura no suma/)).toBeInTheDocument();
    expect(screen.queryByText(/Cuadra/)).not.toBeInTheDocument();
    expect(container.querySelector(CHECK_DE_EXITO)).toBeNull();
  });
});

describe("IngresoDelPeriodoCard (Contabilidad › Reportes y Reportes › Estado de resultados)", () => {
  it("cuadra: ícono de éxito, sin enlace", () => {
    render(<IngresoDelPeriodoCard ingreso={resumirIngreso(FACTURAS_EN_USD, RANGO_MES, control(1000))} />);
    expect(screen.getByTestId("ingreso-control")).toHaveAttribute("data-tono", "success");
    expect(screen.getByTestId("ingreso-control")).toHaveTextContent(
      "En el mayor (cuenta 4.5, asientos de factura): $1.000,00. Cuadra con el mayor (cuenta 4.5).",
    );
    // El ícono que se pinta es el check de éxito, no solo el atributo espejo.
    expect(screen.getByTestId("ingreso-control").querySelector(CHECK_DE_EXITO)).not.toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("sin movimiento: texto neutro, sin el ícono de éxito y sin «Cuadra»", () => {
    render(<IngresoDelPeriodoCard ingreso={resumirIngreso([], RANGO_MES, control(0, 0, false))} />);
    const linea = screen.getByTestId("ingreso-control");
    expect(linea).toHaveAttribute("data-estado", "sin_movimiento");
    expect(linea).toHaveAttribute("data-tono", "neutral");
    expect(linea).toHaveTextContent("Sin movimiento: no hay facturas del período ni asientos de factura en la cuenta 4.5.");
    expect(linea).not.toHaveTextContent(/Cuadra/);
    expect(linea.querySelector(CHECK_DE_EXITO)).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("no comparable: neutro y sin enlace, aunque el número del mayor sea distinto", () => {
    const una = [{ id: "v1", status: "emitida", issued_at: "2025-03-05", currency: "VES", fx_rate: 36.5, base_amount: 36500 }];
    // La VES con su asiento de factura vivo: mete el nominal en 4.5 (decisión 7).
    render(<IngresoDelPeriodoCard ingreso={resumirIngreso(una, RANGO_MES, control(36500, 36500, true, ["v1"]))} />);
    const linea = screen.getByTestId("ingreso-control");
    expect(linea).toHaveAttribute("data-tono", "neutral");
    expect(linea).toHaveTextContent(/No comparable: 1 factura del período está en bolívares o yuanes/);
    expect(linea).toHaveTextContent("En el mayor (cuenta 4.5, asientos de factura): nominal mixto (no USD).");
    expect(linea.querySelector(CHECK_DE_EXITO)).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("una factura en VES sin ningún asiento (B3): el mayor tiene menos, con la cifra en USD y el enlace a Por contabilizar", () => {
    const una = [{ id: "v1", status: "emitida", issued_at: "2025-03-05", currency: "VES", fx_rate: 36.5, base_amount: 36500 }];
    render(<IngresoDelPeriodoCard ingreso={resumirIngreso(una, RANGO_MES, control(0, 0, false))} />);
    const linea = screen.getByTestId("ingreso-control");
    expect(linea).toHaveAttribute("data-estado", "mayor_menor");
    expect(linea).toHaveTextContent(
      "En el mayor (cuenta 4.5, asientos de factura): $0,00. El mayor (cuenta 4.5) tiene $1.000,00 menos que lo facturado: no tiene ningún asiento de factura en el período.",
    );
    expect(linea).not.toHaveTextContent(/No comparable/);
    expect(screen.getByRole("link", { name: "Revisa qué falta en Por contabilizar" })).toHaveAttribute(
      "href",
      "/studio/contabilidad?tab=subdiario",
    );
  });

  it("otros ingresos: el manual a 4.5 y el 4.6 se ven aparte", () => {
    render(<IngresoDelPeriodoCard ingreso={resumirIngreso(FACTURAS_EN_USD, RANGO_MES, control(1000, 1300))} />);
    expect(
      screen.getByText(/Otros ingresos del mayor que no salen del asiento de una factura \(4\.6 y asientos manuales, también a 4\.5\): \$300,00/),
    ).toBeInTheDocument();
  });
});

describe("I2 · tarjeta del puente documental", () => {
  it("mantiene oficial cero prominente y muestra ajuste/base/diferencia del reverso", async () => {
    const datos = datosReversoGo1(); const rango = RANGOS_REVERSO_GO1.octubre;
    const i = await ingresoDelPeriodo(lectorReversoGo1(datos).client, rango, { mayor: controlReversoGo1(datos, rango) });
    render(<IngresoDelPeriodoCard ingreso={i} />);
    expect(screen.getByTestId("ingreso-facturado")).toHaveTextContent("$0,00");
    expect(screen.getByTestId("ingreso-puente")).toHaveTextContent(/Ajuste documental.*-\$100,00/);
    expect(screen.getByTestId("ingreso-puente")).toHaveTextContent(/Base comparada.*-\$100,00/);
    expect(screen.getByTestId("ingreso-puente")).toHaveTextContent(/Diferencia.*\$0,00/);
    expect(screen.getByTestId("ingreso-control")).toHaveAttribute("data-estado", "cuadra");
  });
  it("sin evidencia distingue null de cero, no muestra éxito ni cifra USD del mayor", () => {
    const i = resumirIngresoSinContexto([], RANGO_MES, control(0, 0, true));
    render(<IngresoDelPeriodoCard ingreso={i} />);
    const controlVisible = screen.getByTestId("ingreso-control");
    expect(controlVisible).toHaveAttribute("data-estado", "requiere_revision");
    expect(controlVisible.querySelector(CHECK_DE_EXITO)).toBeNull();
    expect(screen.getByTestId("ingreso-mayor-ventas")).toHaveTextContent(/^unidad sin verificar$/);
    expect(screen.getByTestId("ingreso-puente")).toHaveTextContent("No disponible");
    expect(screen.getByTestId("ingreso-puente")).toHaveTextContent(/No se leyó el contexto/);
  });
  it("nominal y corrupción muestran advertencia monetaria y causa de integridad a la vez", async () => {
    const datos = datosReversoGo1({ currency: "VES", base: 3650, fxRate: 36.5 });
    datos.journal_lines = datos.journal_lines.filter(l => l.id !== "reverso-ar-go1");
    const rango = RANGOS_REVERSO_GO1.combinado;
    const i = await ingresoDelPeriodo(lectorReversoGo1(datos).client, rango, { mayor: controlReversoGo1(datos, rango) });
    render(<IngresoDelPeriodoCard ingreso={i} />);
    expect(screen.getByTestId("ingreso-mayor-ventas")).toHaveTextContent("nominal mixto (no USD)");
    expect(screen.getByTestId("ingreso-puente")).toHaveTextContent(/líneas|par de anulación/i);
    expect(screen.getByTestId("ingreso-control").querySelector(CHECK_DE_EXITO)).toBeNull();
  });
});
