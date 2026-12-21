import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { conceptosPermitidos, validarAlta, type AltaItem } from "../catalogo-venta";
import { validarItemsVenta } from "../validar-items-venta";
import { draftToLines, linesToDraft, normalizeLines } from "../invoice-types";

const id = "00000000-0000-4000-8000-000000000001";
const alta: AltaItem = { code: "MAR-1", name: "Flete", currency: "USD", kind: "Flete", unit: "m³", price: 15, account_id: id };
const linea = { itemId: id, desc: "Flete", unit: "m³", unitPrice: 15, qty: 1.25, shipmentCode: "ENV-1" };

describe("contrato del catálogo", () => {
  it("preserva la referencia, la unidad y el embarque en cada conversión", () => {
    expect(normalizeLines(draftToLines(linesToDraft([linea])))).toEqual([linea]);
  });

  it("exige código, cuenta y tarifa válida", () => {
    expect(validarAlta(alta)).toBeNull();
    for (const cambio of [{ price: 0 }, { price: NaN }, { price: 0.001 }, { code: " A" }, { account_id: "" }]) {
      expect(validarAlta({ ...alta, ...cambio })).toBeTruthy();
    }
  });

  it("permite conservar una descripción histórica una sola vez, sin reasignarla", () => {
    const anterior = { desc: "Texto anterior", qty: 1, unitPrice: 1, shipmentCode: "ENV-1" };
    expect(conceptosPermitidos([anterior, linea], [anterior])).toBe(true);
    expect(conceptosPermitidos([anterior, anterior], [anterior])).toBe(false);
    expect(conceptosPermitidos([{ ...anterior, shipmentCode: "ENV-2" }], [anterior])).toBe(false);
  });

  it("contrasta cada ítem con empresa, moneda, unidad, cantidad y tarifa al guardar", async () => {
    const consulta = {
      select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({ data: [{ ...alta, id }] }),
    };
    const db = { from: vi.fn(() => consulta) } as unknown as SupabaseClient;
    expect(await validarItemsVenta(db, "empresa", "USD", [linea])).toBeNull();
    expect(consulta.eq).toHaveBeenCalledWith("tenant_id", "empresa");
    expect(consulta.eq).toHaveBeenCalledWith("currency", "USD");
    for (const cambio of [{ desc: "Libre" }, { unitPrice: 99 }, { unit: "kg" }, { qty: 0 }, { itemId: "otro" }]) {
      expect(await validarItemsVenta(db, "empresa", "USD", [{ ...linea, ...cambio }])).toBeTruthy();
    }
    consulta.in.mockResolvedValue({ data: [] });
    expect(await validarItemsVenta(db, "empresa", "USD", [linea])).toBeTruthy();
  });

  it("no rompe una línea histórica si su ítem está inactivo o ya no se vende", async () => {
    const consulta = {
      select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({
        data: [{ ...alta, id, sells: false, deactivated_at: "2026-12-20T00:00:00Z" }],
      }),
    };
    const db = { from: vi.fn(() => consulta) } as unknown as SupabaseClient;
    expect(await validarItemsVenta(db, "empresa", "USD", [linea])).toBeNull();
  });
});
