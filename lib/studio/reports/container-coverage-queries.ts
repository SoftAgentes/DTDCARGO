import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllByIds, fetchAllPaged } from "@/lib/db/paginate";
import { getStudioAccess, moduleViewDenial } from "@/lib/studio/rbac-guard";
import { canAccessModule } from "@/lib/studio/rbac";
import { readCanSeeClientNames } from "@/lib/studio/privacidad-cn";
import { rotuloDeContenedor } from "@/lib/studio/embarques-contenedores";
import { clasificarCobertura, type DocumentoCobertura, type EmbarqueCobertura, type FilaCobertura, type VinculoCobertura } from "./container-coverage";

export type ContenedorCobertura = { id: string; ref: string; container_no: string | null; notes: string | null; nombre: string };
type ContenedorCoberturaRow = Omit<ContenedorCobertura, "nombre">;
export type ConsultaCobertura = {
  contenedores: ContenedorCobertura[]; seleccionado: ContenedorCobertura | null;
  filas: FilaCobertura[]; completo: boolean; documentosCompletos: boolean;
  advertencias: string[]; extraidoEn: string;
};
type Item = { id: string; consolidation_id: string; shipment_id: string; created_at: string };
const DOC_COLUMNS = "id, tenant_id, invoice_code, status, shipment_id, lines, deleted_at";

/**
 * Valor `cs.` para buscar un código dentro de `invoices.lines` (JSONB).
 * supabase-js concatena un Array como `cs.{[object Object]}`; debe ser el JSON literal.
 */
export function filtroLineasPorCodigo(code: string): string {
  return JSON.stringify([{ shipmentCode: code }]);
}

/** Sesión exclusivamente: ni credenciales admin ni tenant enviado por el navegador. */
export async function consultarCobertura(supabase: SupabaseClient, containerId?: string): Promise<ConsultaCobertura> {
  const r: ConsultaCobertura = { contenedores: [], seleccionado: null, filas: [], completo: false, documentosCompletos: false, advertencias: [], extraidoEn: new Date().toISOString() };
  const access = await getStudioAccess(supabase);
  if (!access.tenantId || !canAccessModule(access.role, "reports", access.overrides, access.grants)) {
    r.advertencias.push("No se pudo verificar el acceso a Reportes de la empresa activa."); return r;
  }
  const tenantId = access.tenantId;
  try {
    const contenedores = await fetchAllPaged<ContenedorCoberturaRow>((from, to) => supabase.from("consolidations")
      .select("id, ref, container_no, notes").eq("tenant_id", tenantId).is("deleted_at", null).order("id").range(from, to));
    r.contenedores = contenedores.rows.map((c) => ({ ...c, nombre: rotuloDeContenedor(c) }));
    r.completo = contenedores.complete;
    if (!contenedores.complete) r.advertencias.push("Lista de contenedores parcial; pueden faltar opciones.");
    r.seleccionado = r.contenedores.find((c) => c.id === containerId) ?? null;
    if (!r.seleccionado) {
      if (containerId) r.advertencias.push("El contenedor seleccionado no está disponible para esta empresa.");
      return r;
    }
    const items = await fetchAllPaged<Item>((from, to) => supabase.from("consolidation_items").select("id, consolidation_id, shipment_id, created_at")
      .eq("tenant_id", tenantId).eq("consolidation_id", r.seleccionado!.id).order("id").range(from, to));
    const ids = [...new Set(items.rows.map((i) => i.shipment_id).filter(Boolean))];
    // La pertenencia vigente usa fecha y PK, igual que la RPC de facturación.
    const historia = await fetchAllByIds<Item>(ids, (lote, from, to) => supabase.from("consolidation_items")
      .select("id, consolidation_id, shipment_id, created_at").eq("tenant_id", tenantId).in("shipment_id", lote)
      .order("id").range(from, to));
    const vigentes = new Map<string, Item>();
    for (const i of historia.rows) {
      const previo = vigentes.get(i.shipment_id);
      if (!previo || i.created_at > previo.created_at || (i.created_at === previo.created_at && i.id > previo.id)) vigentes.set(i.shipment_id, i);
    }
    const propios = ids.filter((id) => vigentes.get(id)?.consolidation_id === r.seleccionado!.id);
    const verNombres = await readCanSeeClientNames(supabase);
    const envios = await fetchAllByIds<EmbarqueCobertura>(propios, (lote, from, to) => supabase.from("shipments")
      .select(`id, tenant_id, code, client_markbox, shipment_service, status${verNombres ? ", client_name" : ""}`).eq("tenant_id", tenantId).in("id", lote)
      .is("deleted_at", null).order("id").range(from, to));
    r.completo = r.completo && items.complete && historia.complete && envios.complete;
    const filasRotulo = envios.rows.flatMap((s) => s.shipment_service ? [{
      shipment_service: s.shipment_service,
      client_markbox: s.client_markbox,
      client_name: s.client_name,
    }] : []);
    const nombreSeleccionado = rotuloDeContenedor(r.seleccionado, filasRotulo);
    r.seleccionado = { ...r.seleccionado, nombre: nombreSeleccionado };
    r.contenedores = r.contenedores.map((c) => c.id === r.seleccionado!.id ? { ...c, nombre: nombreSeleccionado } : c);
    r.advertencias.push("Origen sin cotejar: no hay un padrón original verificable conectado a esta consulta. No se infieren originales ni adicionales.");
    if (!r.completo) r.advertencias.push("Lectura parcial de embarques o asignaciones: los conteos describen solo la parte observada.");
    let documentos: DocumentoCobertura[] = [];
    let vinculos: VinculoCobertura[] = [];
    const puedeFacturas = (access.role === "accounting" || access.role === "admin") && !(await moduleViewDenial(supabase, "invoices"));
    if (!puedeFacturas) {
      r.advertencias.push("Cobertura no verificable: tu perfil no dispone de lectura completa de Facturación. No se consultaron documentos.");
    } else {
      try {
        const shipmentIds = envios.rows.map((s) => s.id);
        const directas = await fetchAllByIds<DocumentoCobertura>(shipmentIds, (lote, from, to) => supabase.from("invoices")
          .select(DOC_COLUMNS).eq("tenant_id", tenantId).in("shipment_id", lote).is("deleted_at", null).neq("status", "anulada").order("id").range(from, to));
        const enlaces = await fetchAllByIds<VinculoCobertura>(shipmentIds, (lote, from, to) => supabase.from("exc0674_envios_cubiertos")
          .select("tenant_id, invoice_id, shipment_id").eq("tenant_id", tenantId).in("shipment_id", lote).order("invoice_id").order("shipment_id").range(from, to));
        const vinculadas = await fetchAllByIds<DocumentoCobertura>([...new Set(enlaces.rows.map((e) => e.invoice_id))], (lote, from, to) => supabase.from("invoices")
          .select(DOC_COLUMNS).eq("tenant_id", tenantId).in("id", lote).is("deleted_at", null).neq("status", "anulada").order("id").range(from, to));
        documentos = [...directas.rows, ...vinculadas.rows]; vinculos = enlaces.rows;
        let lineasCompletas = true;
        const codigos = [...new Set(envios.rows.map((s) => s.code).filter(Boolean))];
        // contains parametriza JSON sin construir filtros PostgREST con texto externo.
        // Cuatro consultas simultáneas como máximo, cada una paginada hasta vacío.
        for (let offset = 0; offset < codigos.length; offset += 4) {
          const resultados = await Promise.all(codigos.slice(offset, offset + 4).map((code) => fetchAllPaged<DocumentoCobertura>((from, to) => supabase.from("invoices")
            .select(DOC_COLUMNS).eq("tenant_id", tenantId).contains("lines", filtroLineasPorCodigo(code))
            .is("deleted_at", null).neq("status", "anulada").order("id").range(from, to))));
          for (const resultado of resultados) { documentos.push(...resultado.rows); lineasCompletas &&= resultado.complete; }
        }
        r.documentosCompletos = directas.complete && enlaces.complete && vinculadas.complete && lineasCompletas;
      } catch {
        r.advertencias.push("No se pudo completar la lectura documental. Reintenta la consulta; no se puede concluir que no haya documentos.");
      }
    }
    if (!r.documentosCompletos && puedeFacturas) r.advertencias.push("Cobertura documental incompleta: los casos sin cobertura concluyente se muestran como no verificables.");
    r.filas = clasificarCobertura({ tenantId, embarques: envios.rows.map((s) => ({ ...s, client_name: verNombres ? s.client_name : null })), documentos, vinculos, documentosCompletos: r.documentosCompletos });
  } catch {
    r.completo = false;
    r.advertencias.push("No se pudo completar la consulta operativa. Reintenta; un resultado vacío no acredita ausencia de embarques.");
  }
  return r;
}
