/**
 * SDD-0739 · libros: un gasto con supplier_bill_id se considera contabilizado
 * por la CxP y no aparece como «Sin asiento».
 */
import { describe, expect, it } from "vitest";
import {
  cruzarDocumentosConAsientos,
  type AsientoDeDocumento,
  type DocumentoContable,
} from "../libro-control";

const gasto = (extra: Partial<Extract<DocumentoContable, { tipo: "gasto" }>> = {}): DocumentoContable => ({
  tipo: "gasto",
  id: "exp-1",
  tenant_id: "t1",
  codigo: "EXP-2026-0001",
  fecha: "2026-12-22",
  moneda: "USD",
  monto: 100,
  vivo: true,
  scope: "external",
  supplier_bill_id: "bill-1",
  ...extra,
});

type CxpDoc = {
  tipo: "cxp";
  id: string;
  codigo: string;
  fecha: string | null;
  moneda: string;
  monto: number;
  vivo: boolean;
  journal_entry_id: string | null;
};

const cxp = (extra: Partial<CxpDoc> = {}): DocumentoContable => ({
  tipo: "cxp",
  id: "bill-1",
  codigo: "CXP-2026-0001",
  fecha: "2026-12-22",
  moneda: "USD",
  monto: 100,
  vivo: true,
  journal_entry_id: null,
  ...extra,
});

const asiento = (extra: Partial<AsientoDeDocumento> = {}): AsientoDeDocumento => ({
  id: "je-bill",
  tenant_id: "t1",
  status: "asentado",
  source: "supplier_bill",
  deleted_at: null,
  invoice_id: null,
  receipt_id: null,
  bill_id: "bill-1",
  supplier_payment_id: null,
  ...extra,
});

describe("SDD-0739 · cruce de gastos con CxP", () => {
  it("gasto con supplier_bill_id + asiento de CxP vivo no es «Sin asiento»", () => {
    const r = cruzarDocumentosConAsientos([gasto(), cxp()], [asiento()]);
    expect(r.sinAsiento).toEqual([]);
    expect(r.conteo.gasto.vivos).toBe(1);
    expect(r.conteo.gasto.sinAsiento).toBe(0);
    expect(r.conteo.cxp.sinAsiento).toBe(0);
  });

  it("si la CxP no tiene asiento vivo, el gasto vinculado tampoco se esconde", () => {
    const r = cruzarDocumentosConAsientos([gasto(), cxp()], []);
    expect(r.sinAsiento.map((h) => [h.tipo, h.motivo])).toEqual([
      ["cxp", "sin_asiento"],
      ["gasto", "sin_asiento"],
    ]);
  });

  it("gasto con CxP propia sigue siendo «Sin asiento» si no tiene vínculo", () => {
    const r = cruzarDocumentosConAsientos(
      [gasto({ supplier_bill_id: null })],
      [asiento()],
    );
    expect(r.sinAsiento.map((h) => [h.tipo, h.motivo])).toEqual([["gasto", "sin_asiento"]]);
  });

  it("un asiento de CxP anulado no contabiliza al gasto vinculado", () => {
    const r = cruzarDocumentosConAsientos(
      [gasto(), cxp({ journal_entry_id: "je-bill" })],
      [asiento({ status: "anulado" })],
    );
    expect(r.sinAsiento.map((h) => [h.tipo, h.motivo])).toEqual([
      ["cxp", "asiento_anulado"],
      ["gasto", "sin_asiento"],
    ]);
  });
});
