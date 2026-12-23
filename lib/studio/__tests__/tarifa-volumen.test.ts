import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tramoAplicado, validarTramos } from "../tarifa-volumen";
import { validarItemsVenta } from "../validar-items-venta";
import { validarAlta, type AltaItem } from "../catalogo-venta";
import { calcInvoiceTotals, draftToLines } from "../invoice-types";

const tramos = [{ desde: 3, precio: 35 }, { desde: 5.25, precio: 30 }];
const tarifa = { base: 40, tramos };
const id = "00000000-0000-4000-8000-000000000001";
const item: AltaItem = { code: "F1", name: "Flete", kind: "Flete", unit: "m³", price: 40, tramos, currency: "USD", account_id: id };

describe("tarifa única por volumen de la línea", () => {
  it.each([[0.0001, 40], [2.9999, 40], [3, 35], [3.0001, 35], [5.2499, 35], [5.25, 30], [100, 30]])(
    "%s m³ usa %s por m³", (qty, precio) => expect(tramoAplicado(tarifa, qty)?.precio).toBe(precio));
  it("sin tramos conserva el precio y sin carga no inventa una tarifa", () => {
    expect(tramoAplicado({ base: 40, tramos: [] }, 100)?.precio).toBe(40);
    for (const qty of [0, -1, NaN, Infinity]) expect(tramoAplicado(tarifa, qty)).toBeNull();
    expect(validarAlta(item)).toBeNull();
    expect(validarAlta({ ...item, unit: "kg" })).toBeTruthy();
  });
  it.each([
    [0, 10], [-1, 10], [1.00001, 10], [1, 0], [1, -5], [1, 0.123], [Infinity, 20], [1, NaN],
  ])("rechaza el mínimo %s o precio %s inválido", (desde, precio) => {
    expect(validarTramos("m³", [{ desde, precio }])).toBeTruthy();
  });
  it("no admite mínimos repetidos ni desordenados", () => {
    expect(validarTramos("m³", [tramos[0], tramos[0]])).toBeTruthy();
    expect(validarTramos("m³", [...tramos].reverse())).toBeTruthy();
  });
  it("el servidor verifica la tarifa aplicable y el documento guarda solo el precio utilizado", async () => {
    const consulta = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({ data: [{ ...item, id }] }) };
    const db = { from: () => consulta } as unknown as SupabaseClient;
    const lines = draftToLines([{ desc: "Flete", qty: "3", unitPrice: "35", itemId: id, unit: "m³",
      tarifaVolumen: tarifa, cierre: { tipo: "porcentaje", valor: 10 } }]);
    expect(lines[0]).not.toHaveProperty("tarifaVolumen");
    expect(await validarItemsVenta(db, "empresa", "USD", lines)).toBeNull();
    for (const cambio of [{ unitPrice: 40 }, { unitPrice: 30 }, { qty: 5.25 }, { qty: 3.00001 }]) {
      expect(await validarItemsVenta(db, "empresa", "USD", [{ ...lines[0], ...cambio }])).toBeTruthy();
    }
    expect(calcInvoiceTotals({ lines, ivaRate: 16, ivaOn: true })).toEqual({ base: 94.5, iva: 15.12, total: 109.62 });
  });

  it("SDD-0726 · con precioManual acepta el ajuste; sin él sigue exigiendo la tarifa", async () => {
    const consulta = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({ data: [{ ...item, id }] }) };
    const db = { from: () => consulta } as unknown as SupabaseClient;
    const [ajustada] = draftToLines([{ desc: "Flete", qty: "3", unitPrice: "42", itemId: id, unit: "m³",
      tarifaVolumen: tarifa, precioManual: true }]);
    expect(ajustada.precioManual).toBe(true);
    expect(await validarItemsVenta(db, "empresa", "USD", [ajustada])).toBeNull();
    expect(await validarItemsVenta(db, "empresa", "USD", [{ ...ajustada, precioManual: false }])).toBeTruthy();
  });

  it("SDD-0740 · con precioManual exige precio positivo, finito y con máximo dos decimales", async () => {
    const consulta = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({ data: [{ ...item, id }] }) };
    const db = { from: () => consulta } as unknown as SupabaseClient;
    const [base] = draftToLines([{ desc: "Flete", qty: "3", unitPrice: "42", itemId: id, unit: "m³",
      tarifaVolumen: tarifa, precioManual: true }]);
    for (const unitPrice of [-1, 0, NaN, Infinity, -Infinity, 1.234, 0.001, 42.555]) {
      expect(
        await validarItemsVenta(db, "empresa", "USD", [{ ...base, unitPrice }]),
        String(unitPrice),
      ).toBeTruthy();
    }
    expect(await validarItemsVenta(db, "empresa", "USD", [{ ...base, unitPrice: 42.55 }])).toBeNull();
    // La línea libre también lleva precioManual y se valida aunque no haya catálogo.
    expect(await validarItemsVenta(db, "empresa", "USD", [
      { desc: "Libre", qty: 1, unitPrice: 0, precioManual: true },
    ])).toBeTruthy();
    expect(await validarItemsVenta(db, "empresa", "USD", [
      { desc: "Libre", qty: 1, unitPrice: 12.34, precioManual: true },
    ])).toBeNull();
    expect(calcInvoiceTotals({
      lines: [{ qty: 3, unitPrice: 42.55 }, { qty: 1, unitPrice: 12.34 }],
      ivaRate: 16,
      ivaOn: true,
    })).toEqual({ base: 139.99, iva: 22.4, total: 162.39 });
  });
});
