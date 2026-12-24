import { describe, expect, it } from "vitest";
import {
  destinoCentralContable,
  destinoContabilidadReportes,
  normalizarRepContableLegacy,
} from "../redirects";

const TODAY = new Date("2026-06-15T12:00:00Z");

describe("SDD-0757 · redirecciones heredadas al Módulo Reportes", () => {
  it("cada pestaña contable heredada va a su página del módulo", () => {
    expect(destinoCentralContable({ cat: "con", rep: "income", period: "MES" }, TODAY))
      .toBe("/studio/reportes/estado-resultados?desde=2026-06-01&hasta=2026-06-15");
    expect(destinoCentralContable({ cat: "con", rep: "aging", period: "MES" }, TODAY))
      .toBe("/studio/reportes/aging?desde=2026-06-01&hasta=2026-06-15");
    expect(destinoCentralContable({ cat: "con", rep: "iva", period: "MES" }, TODAY))
      .toBe("/studio/reportes/posicion-iva?desde=2026-06-01&hasta=2026-06-15");
    expect(destinoCentralContable({ cat: "con", rep: "cashflow", period: "MES" }, TODAY))
      .toBe("/studio/reportes/facturado-contra-cobrado?desde=2026-06-01&hasta=2026-06-15");
  });

  it("sin rep (o desconocido) usa income y sin period usa el mismo default 1A de la central", () => {
    expect(normalizarRepContableLegacy(undefined)).toBe("income");
    expect(normalizarRepContableLegacy("otro")).toBe("income");
    expect(destinoCentralContable({ cat: "con" }, TODAY))
      .toBe("/studio/reportes/estado-resultados?desde=2025-06-15&hasta=2026-06-15");
  });

  it("conserva filtros compatibles y fechas explícitas si vinieran", () => {
    expect(
      destinoCentralContable(
        {
          cat: "con",
          rep: "aging",
          period: "3M",
          moneda: "VES",
          tasa: "36,5",
          cliente: "dtd-0001",
          contenedor: "c1",
        },
        TODAY,
      ),
    ).toBe(
      "/studio/reportes/aging?desde=2026-03-15&hasta=2026-06-15&moneda=VES&tasa=36%2C5&cliente=dtd-0001&contenedor=c1",
    );
    expect(
      destinoCentralContable(
        { cat: "con", rep: "iva", desde: "2026-01-01", hasta: "2026-01-31" },
        TODAY,
      ),
    ).toBe("/studio/reportes/posicion-iva?desde=2026-01-01&hasta=2026-01-31");
  });

  it("Contabilidad › Reportes redirige al Estado de resultados conservando el rango", () => {
    expect(
      destinoContabilidadReportes({ tab: "reportes", desde: "2026-03-01", hasta: "2026-03-31" }),
    ).toBe("/studio/reportes/estado-resultados?desde=2026-03-01&hasta=2026-03-31");
    expect(destinoContabilidadReportes({ tab: "reportes" })).toBe(
      "/studio/reportes/estado-resultados",
    );
  });
});
