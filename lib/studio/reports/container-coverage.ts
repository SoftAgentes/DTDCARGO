/** SDD-0574 · Consulta documental por embarque; no acredita tarifa ni emisión. */
import { claveMarkbox } from "@/lib/studio/exc0674";
import type { ShipmentService } from "@/lib/studio/shipment-types";
export const COBERTURAS = ["solo_borrador", "otro_vigente", "sin_documento", "conflicto", "no_verificable"] as const;
export type Cobertura = typeof COBERTURAS[number];
export const COBERTURA_LABEL: Record<Cobertura, string> = {
  solo_borrador: "Solo borrador", otro_vigente: "Otro documento vigente",
  sin_documento: "Sin documento", conflicto: "Conflicto", no_verificable: "No verificable",
};
export type Origen = "original" | "adicional" | "sin_cotejar";
export const ORIGEN_LABEL: Record<Origen, string> = {
  original: "Original", adicional: "Adicional", sin_cotejar: "Origen sin cotejar",
};
export type EmbarqueCobertura = {
  id: string; code: string; client_markbox: string | null; client_name: string | null;
  status: string; tenant_id: string; origen?: Origen; provisional?: boolean;
  shipment_service?: ShipmentService | null;
};
export type DocumentoCobertura = {
  id: string; invoice_code: string | null; status: string; tenant_id: string;
  shipment_id?: string | null; lines?: { shipmentCode?: string }[] | null;
  deleted_at?: string | null;
};
export type VinculoCobertura = { invoice_id: string; shipment_id: string; tenant_id: string };
export type FilaCobertura = {
  shipmentId: string; shipmentCode: string; markbox: string | null; client: string | null;
  origen: Origen; provisional: boolean; marca: "con_marca" | "provisional" | "sin_marca"; cobertura: Cobertura;
  documentos: { id: string; code: string; status: string }[];
};
export type FiltrosCobertura = { origen?: string; cobertura?: string; marca?: string; cliente?: string };
export type ResumenCobertura = Record<Cobertura, number> & { total: number; provisionales: number };
export function siguientePasoCobertura(fila: FilaCobertura): string {
  if (fila.cobertura === "conflicto") return "Resolver los vínculos documentales antes de armar el lote";
  if (fila.cobertura === "no_verificable") return "Reintentar con lectura completa y perfil autorizado";
  if (fila.marca !== "con_marca") return "Asignar y verificar el Shipping Mark en el embarque";
  if (fila.cobertura === "solo_borrador") return "Revisar el borrador, tarifa e impuestos antes de emitir";
  if (fila.cobertura === "otro_vigente") return "Confirmar el documento vigente en Facturación";
  return "Verificar tarifa congelada y pertenencia al lote antes de facturar";
}
export function cotejarPadron(filas: readonly FilaCobertura[], texto: string, documentosCompletos = true): {
  filas: FilaCobertura[]; esperados: number; ausentes: number; cubiertos: number | null; adicionales: number;
} {
  if (texto.length > 250_000) throw new Error("El padrón excede 250.000 caracteres.");
  const codigos = texto.split(/\r?\n/).map((c) => c.trim()).filter(Boolean);
  if (!codigos.length) throw new Error("Pega al menos un código de embarque.");
  if (codigos.length > 5000) throw new Error("El máximo es 5.000 códigos por consulta.");
  if (codigos.some((c) => !/^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/.test(c))) throw new Error("Usa un código por línea, de hasta 100 caracteres, sin nombres ni otros datos.");
  if (new Set(codigos).size !== codigos.length) throw new Error("Hay códigos duplicados; corrígelos antes de aplicar el padrón.");
  const esperados = new Set(codigos);
  const encontrados = new Set(filas.map((f) => f.shipmentCode));
  const resultado = filas.map((f) => ({ ...f, origen: (esperados.has(f.shipmentCode) ? "original" : "adicional") as Origen }));
  return { filas: resultado, esperados: esperados.size, ausentes: codigos.filter((c) => !encontrados.has(c)).length,
    cubiertos: documentosCompletos && !resultado.some((f) => f.origen === "original" && f.cobertura === "no_verificable")
      ? resultado.filter((f) => f.origen === "original" && ["solo_borrador", "otro_vigente"].includes(f.cobertura)).length : null,
    adicionales: resultado.filter((f) => f.origen === "adicional").length };
}
export function resumirCobertura(filas: readonly FilaCobertura[]): ResumenCobertura {
  const resumen: ResumenCobertura = { total: filas.length, provisionales: 0, solo_borrador: 0, otro_vigente: 0, sin_documento: 0, conflicto: 0, no_verificable: 0 };
  for (const f of filas) { resumen[f.cobertura]++; if (f.provisional) resumen.provisionales++; }
  return resumen;
}
export function filtrarCobertura(filas: readonly FilaCobertura[], filtros: FiltrosCobertura): FilaCobertura[] {
  return filas.filter((f) => (!filtros.origen || f.origen === filtros.origen)
    && (!filtros.cobertura || f.cobertura === filtros.cobertura)
    && (!filtros.cliente || f.markbox === filtros.cliente)
    && (!filtros.marca || f.marca === filtros.marca));
}
export function clasificarCobertura(input: {
  tenantId: string; embarques: EmbarqueCobertura[]; documentos: DocumentoCobertura[];
  vinculos: VinculoCobertura[]; documentosCompletos: boolean;
}): FilaCobertura[] {
  const embarques = [...new Map(input.embarques.filter((s) => s.tenant_id === input.tenantId && s.status !== "cancelled").map((s) => [s.id, s])).values()];
  const porCodigo = new Map<string, string[]>();
  for (const s of embarques) porCodigo.set(s.code, [...(porCodigo.get(s.code) ?? []), s.id]);
  const documentos = new Map(input.documentos.filter((d) => d.tenant_id === input.tenantId && !d.deleted_at && d.status !== "anulada").map((d) => [d.id, d]));
  const porEmbarque = new Map<string, Set<string>>();
  const ambiguos = new Set<string>();
  const enlazar = (sid: string, did: string) => { const ids = porEmbarque.get(sid) ?? new Set<string>(); ids.add(did); porEmbarque.set(sid, ids); };
  for (const d of documentos.values()) {
    if (d.shipment_id) enlazar(d.shipment_id, d.id);
    for (const l of d.lines ?? []) {
      const ids = l.shipmentCode ? porCodigo.get(l.shipmentCode) ?? [] : [];
      if (ids.length > 1) { ids.forEach((id) => ambiguos.add(id)); continue; }
      if (ids.length === 1) enlazar(ids[0], d.id);
    }
  }
  for (const v of input.vinculos) if (v.tenant_id === input.tenantId && documentos.has(v.invoice_id)) enlazar(v.shipment_id, v.invoice_id);
  return embarques.map((s) => {
    const docs = [...(porEmbarque.get(s.id) ?? [])].map((id) => documentos.get(id)!).sort((a, b) => a.id.localeCompare(b.id));
    const desconocido = docs.some((d) => !["borrador", "emitida", "parcial", "pagada", "vencida"].includes(d.status));
    const cobertura: Cobertura = ambiguos.has(s.id) || docs.length > 1 ? "conflicto"
      : !input.documentosCompletos || desconocido ? "no_verificable"
        : docs.length === 0 ? "sin_documento" : docs[0].status === "borrador" ? "solo_borrador" : "otro_vigente";
    const markbox = claveMarkbox(s.client_markbox) || null;
    const provisional = markbox === "DTD-0000";
    const marca: FilaCobertura["marca"] = !markbox ? "sin_marca" : provisional ? "provisional" : "con_marca";
    return { shipmentId: s.id, shipmentCode: s.code, markbox, client: s.client_name,
      origen: s.origen ?? "sin_cotejar", provisional, marca, cobertura,
      documentos: docs.map((d) => ({ id: d.id, code: d.invoice_code ?? d.id, status: d.status })) };
  }).sort((a, b) => a.shipmentCode.localeCompare(b.shipmentCode) || a.shipmentId.localeCompare(b.shipmentId));
}
