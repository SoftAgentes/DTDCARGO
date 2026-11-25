import type { PackingListRowInput } from "@/lib/studio/prealertas/packlist-form";
import type { PackingListDeCompra, CotejoDeCajas } from "@/lib/portal/packing-list-queries";
import type { GuidedFields } from "@/app/p/[token]/PackingListGuidedForm";
import { computeTotals } from "@/lib/studio/prealertas/packlist-form";

export const rows = [{ zh: "杯子", es: "Vasos", ctns: "2", perctn: "1234.5", unit: "1.2345", wkg: "1234.567", cbm: "0.1234", hs: "0012.30", carton: "A1" }, { zh: "盖子", es: "Tapas", ctns: "1", perctn: "2", unit: "12323,50", wkg: "", cbm: "" }] satisfies PackingListRowInput[];
export const sharedRows = [rows[0], { zh: "盖子", es: "Tapas", same: true, qtyDirect: "2", unit: "12323,50", hs: "0012.30" }] satisfies PackingListRowInput[];
export const fields = { company: "Proveedor ficticio", email: "fixture-0687@example.invalid", wechat: "DEMO-WX-0687", address: "", city: "", folio: "DEMO-0687", docDate: "2026-11-24", currency: "RMB", note: "Documento de prueba local", lang: "en" } satisfies GuidedFields;
export function packingFixture(input: PackingListRowInput[] = rows) {
  const calculated = computeTotals(input);
  return { id: "fixture-0687", folio: fields.folio, version: 1, empresa: fields.company,
    contacto: null, moneda: fields.currency, fechaDocumento: fields.docDate, nota: fields.note,
    enviadoEl: "2026-11-24T12:00:00Z", filas: calculated.rows, totales: calculated.totals,
  } satisfies PackingListDeCompra;
}
export function cotejoFixture(input: PackingListRowInput[] = rows) {
  const total = computeTotals(input).totals.ctns;
  return { anunciadas: total, enPackingList: total, diferencia: 0, estado: "cuadra" } satisfies CotejoDeCajas;
}

/** Empate binario y controles vecinos: dos filas, tambien con caja compartida. */
export function roundingRows(unit: string, same: boolean) {
  return [
    { zh: "杯子", es: "Vasos", ctns: "1", perctn: "1", unit, wkg: "0", cbm: "0" },
    { zh: "盖子", es: "Tapas", ...(same ? { same: true, qtyDirect: "1" } : { ctns: "1", perctn: "1" }), unit, wkg: "0", cbm: "0" },
  ] satisfies PackingListRowInput[];
}
