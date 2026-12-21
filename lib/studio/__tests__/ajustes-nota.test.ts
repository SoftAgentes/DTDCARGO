import { describe, expect, it } from "vitest";
import { cantidadPorCarga, elegirConCarga } from "../carga-nota";
import { conceptosPermitidos } from "../catalogo-venta";
import {
  calcInvoiceTotals, descuentoDeGrupo, draftToLines, errorDeDescuentos, linesToDraft,
  normalizeLines, validateInvoiceInput, type DraftInvoiceLine,
} from "../invoice-types";

const carga = {
  envios: [
    { id: "a", code: "ENV-1", volume_m3: 1.1234, weight_kg: 20.15 },
    { id: "b", code: "ENV-2", volume_m3: 2, weight_kg: 2.35 },
  ],
  cajas: { a: 4, b: 6 },
};

describe("cantidad según la carga del cliente", () => {
  it.each([["m³", 3.1234, 1.1234], ["kg", 22.5, 20.15], ["caja", 10, 4]] as const)(
    "%s distingue el cliente completo del envío enlazado", (unit, grupo, individual) => {
      expect(cantidadPorCarga(unit, undefined, carga)).toBe(grupo);
      expect(cantidadPorCarga(unit, "ENV-1", carga)).toBe(individual);
      expect(cantidadPorCarga(unit, "NO-EXISTE", carga)).toBeNull();
    });
  it("no cobra una carga parcial ni usa uno como sustituto", () => {
    const incompleta = { envios: [carga.envios[0], { ...carga.envios[1], volume_m3: null }], cajas: { a: 4 } };
    expect(cantidadPorCarga("m³", undefined, incompleta)).toBeNull();
    expect(cantidadPorCarga("caja", undefined, incompleta)).toBeNull();
    expect(elegirConCarga({ desc: "", qty: "1", unitPrice: "" }, { unit: "m³" }, incompleta).qty).toBe("");
    expect(cantidadPorCarga("servicio", undefined, carga)).toBeUndefined();
  });
});

const id = "00000000-0000-4000-8000-000000000010";
const filas: DraftInvoiceLine[] = [
  { desc: "Despacho", qty: "1", unitPrice: "25", itemId: id, unit: "viaje", cierre: { tipo: "subtotal" } },
  { desc: "Flete", qty: "3", unitPrice: "40", itemId: id, unit: "m³", shipmentCode: "ENV-1",
    cierre: { tipo: "porcentaje", valor: 10 } },
  { desc: "Servicio", qty: "1", unitPrice: "10", itemId: id, unit: "servicio",
    cierre: { tipo: "fijo", valor: 5 } },
];

describe("grupos de la nota de entrega", () => {
  it("evita sumar el subtotal dos veces y descuenta por grupo antes del IVA", () => {
    const lines = draftToLines(filas);
    expect(lines.map(l => l.unitPrice)).toEqual([25, 40, -12, 10, -5]);
    expect(conceptosPermitidos(lines, [])).toBe(true);
    expect(calcInvoiceTotals({ lines, ivaRate: 16, ivaOn: true })).toEqual({ base: 138, iva: 22.08, total: 160.08 });
    expect(calcInvoiceTotals({ lines, ivaRate: 16, ivaOn: false }).total).toBe(138);
    expect(linesToDraft(normalizeLines(JSON.parse(JSON.stringify(lines))))).toEqual(filas);
    const editada = linesToDraft(lines);
    editada[1].qty = "4";
    expect(draftToLines(editada).map(l => l.unitPrice)).toEqual([25, 40, -16, 10, -5]);
  });

  it("recalcula el importe firmado en servidor y conserva los límites del catálogo", () => {
    const raw = draftToLines(filas);
    raw[2] = { ...raw[2], unitPrice: -9999, desc: "Cambio", qty: 2, itemId: "ajeno" };
    const normalizadas = normalizeLines(raw);
    expect(normalizadas[2]).toEqual({ desc: "Descuento 10 %", qty: 1, unitPrice: -12,
      descuento: { tipo: "porcentaje", valor: 10 } });
    expect(normalizeLines(normalizadas)).toEqual(normalizadas);
    expect(normalizeLines([{ desc: "Libre", qty: 1, unitPrice: -99 }])[0].unitPrice).toBe(0);
  });

  it.each([-1, 0, 100.01, Number.NaN, Infinity])("rechaza el porcentaje %s", valor => {
    const lines = draftToLines([{ ...filas[1], cierre: { tipo: "porcentaje", valor } }]);
    expect(errorDeDescuentos(lines)).toBeTruthy();
    expect(validateInvoiceInput({ client_name: "Cliente", client_markbox: "D", lines }).fieldErrors?.lines).toBeTruthy();
  });

  it("no acepta notas en cero, descuentos sin base ni descuentos mayores que el grupo", () => {
    expect(descuentoDeGrupo(1.05, { tipo: "porcentaje", valor: 10 })).toBe(0.11);
    expect(descuentoDeGrupo(50, { tipo: "fijo", valor: 50.01 })).toBe(0);
    expect(errorDeDescuentos(normalizeLines([draftToLines(filas)[2]]))).toBeTruthy();
    expect(errorDeDescuentos(draftToLines([{ ...filas[1], cierre: { tipo: "porcentaje", valor: 100 } }]))).toBeTruthy();
  });
});
