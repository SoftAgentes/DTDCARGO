import { describe, expect, it } from "vitest";
import { formatoImportePantalla, leerImportePantalla, saldoDisponiblePantalla, IMPORTE_NO_DISPONIBLE, validezImportesPantalla } from "../importe-pantalla";

describe("presentación de importes sin coerción de ausencias", () => {
  it.each([null, undefined, "", " ", "error", NaN, Infinity, -Infinity, {}, false])("rechaza %s sin inventar cero", valor => {
    expect(leerImportePantalla(valor)).toBeNull();
    for (const moneda of ["USD", "CNY", "VES", "USDT"]) expect(formatoImportePantalla(valor, moneda)).toBe(IMPORTE_NO_DISPONIBLE);
    expect(saldoDisponiblePantalla({total_amount: 1234.5, paid_amount: valor})).toBe(false);
  });
  it.each([[0,"$0,00"],[-19.75,"-$19,75"],[1234.5,"$1.234,50"],[1234567890.12,"$1.234.567.890,12"],["1234.50","$1.234,50"]])("mantiene USD %s", (valor,texto) => expect(formatoImportePantalla(valor)).toBe(texto));
  it.each(["VES","CNY","USDT"])("declara %s sin dólar ni conversión", moneda => {
    expect(formatoImportePantalla(-1234.5,moneda)).toBe(`-1,234.50 ${moneda}`);
    expect(formatoImportePantalla(0,moneda)).toBe(`0.00 ${moneda}`);
  });
  it("conserva KPI válidos enteros y separa cero real de ausente", () => {
    expect(formatoImportePantalla(1234.5,"USD",true)).toBe("$1,235");
    expect(formatoImportePantalla(0,"USD",true)).toBe("$0,00");
    expect(formatoImportePantalla(null,"USD",true)).toBe(IMPORTE_NO_DISPONIBLE);
    expect(saldoDisponiblePantalla({total_amount:0,paid_amount:0,validezImportesPantalla:{total:false,pagado:true}})).toBe(false);
  });
});


it("distingue cero normalizado, cero genuino y DTO anterior", () => {
  for (const original of [null, "", "error"]) {
    const flags = validezImportesPantalla({total_amount: original, paid_amount: 0, base_amount: original, iva_amount: original});
    expect(flags).toMatchObject({total: false, pagado: true, base: false, iva: false});
    expect(saldoDisponiblePantalla({total_amount: 0, paid_amount: 0, validezImportesPantalla: flags})).toBe(false);
  }
  expect(saldoDisponiblePantalla({total_amount: 0, paid_amount: 0})).toBe(true);
  expect(saldoDisponiblePantalla({total_amount: 0, paid_amount: 0, validezImportesPantalla: {total:true,pagado:true}})).toBe(true);
});
