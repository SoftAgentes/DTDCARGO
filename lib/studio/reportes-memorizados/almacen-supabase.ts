/**
 * Adaptador Supabase del puerto `PuenteMemoriasServidor` (SDD-0762).
 *
 * Traduce las operaciones del almacén a las cuatro tablas de la migración 0606
 * (`reportes_memorizados`, `reportes_memorizados_carpetas`,
 * `reportes_memorizados_accesos`, `reportes_memorizados_historial`). Usa el
 * cliente de sesión (respeta RLS); el `tenantId` recibido siempre viene del
 * actor y se repite como filtro explícito en cada consulta.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  FilaAccesoServidor,
  FilaCarpetaServidor,
  FilaHistorialServidor,
  FilaMemoriaServidor,
  PuenteMemoriasServidor,
} from "./almacen-servidor";

function falla(contexto: string, error: { message?: string } | null): never {
  throw new Error(`${contexto}: ${error?.message ?? "error desconocido"}`);
}

export function crearPuenteSupabase(supabase: SupabaseClient): PuenteMemoriasServidor {
  return {
    async listarMemorias(tenantId) {
      const { data, error } = await supabase
        .from("reportes_memorizados")
        .select("*")
        .eq("tenant_id", tenantId)
        .is("eliminada_en", null);
      if (error) falla("No se pudieron leer los reportes memorizados", error);
      return (data ?? []) as unknown as FilaMemoriaServidor[];
    },

    async listarCarpetas(tenantId) {
      const { data, error } = await supabase
        .from("reportes_memorizados_carpetas")
        .select("*")
        .eq("tenant_id", tenantId);
      if (error) falla("No se pudieron leer las carpetas de memorizados", error);
      return (data ?? []) as unknown as FilaCarpetaServidor[];
    },

    async listarHistorial(tenantId) {
      const { data, error } = await supabase
        .from("reportes_memorizados_historial")
        .select("*")
        .eq("tenant_id", tenantId);
      if (error) falla("No se pudo leer el historial de memorizados", error);
      return (data ?? []) as unknown as FilaHistorialServidor[];
    },

    async listarAccesos(tenantId) {
      const { data, error } = await supabase
        .from("reportes_memorizados_accesos")
        .select("*")
        .eq("tenant_id", tenantId);
      if (error) falla("No se pudieron leer las comparticiones de memorizados", error);
      return (data ?? []) as unknown as FilaAccesoServidor[];
    },

    async insertarMemoria(fila) {
      const { error } = await supabase.from("reportes_memorizados").insert(fila);
      if (error) falla("No se pudo guardar el reporte memorizado", error);
    },

    async actualizarMemoria(fila) {
      const cambios = {
        nombre: fila.nombre,
        reporte_id: fila.reporte_id,
        ruta_base: fila.ruta_base,
        periodo: fila.periodo,
        filtros: fila.filtros,
        orden: fila.orden,
        columnas: fila.columnas,
        agrupacion: fila.agrupacion,
        moneda: fila.moneda,
        comparacion: fila.comparacion,
        carpeta_id: fila.carpeta_id,
        visibilidad: fila.visibilidad,
        solo_destinatarios: fila.solo_destinatarios,
        autor: fila.autor,
        actualizado_en: fila.actualizado_en,
        eliminada_en: fila.eliminada_en,
        eliminada_por: fila.eliminada_por,
      };
      const { error } = await supabase
        .from("reportes_memorizados")
        .update(cambios)
        .eq("id", fila.id)
        .eq("tenant_id", fila.tenant_id);
      if (error) falla("No se pudo actualizar el reporte memorizado", error);
    },

    async insertarCarpeta(fila) {
      const { error } = await supabase.from("reportes_memorizados_carpetas").insert(fila);
      if (error) falla("No se pudo guardar la carpeta de memorizados", error);
    },

    async actualizarCarpeta(fila) {
      const cambios = { nombre: fila.nombre, actualizado_en: fila.actualizado_en };
      const { error } = await supabase
        .from("reportes_memorizados_carpetas")
        .update(cambios)
        .eq("id", fila.id)
        .eq("tenant_id", fila.tenant_id);
      if (error) falla("No se pudo actualizar la carpeta de memorizados", error);
    },

    async eliminarCarpeta(id, tenantId) {
      const { error } = await supabase
        .from("reportes_memorizados_carpetas")
        .delete()
        .eq("id", id)
        .eq("tenant_id", tenantId);
      if (error) falla("No se pudo eliminar la carpeta de memorizados", error);
    },

    async insertarHistorial(filas) {
      if (filas.length === 0) return;
      const { error } = await supabase.from("reportes_memorizados_historial").insert(filas);
      if (error) falla("No se pudo registrar el historial del reporte memorizado", error);
    },

    async insertarAcceso(fila) {
      const { error } = await supabase.from("reportes_memorizados_accesos").insert(fila);
      if (error) falla("No se pudo guardar la compartición", error);
    },

    async actualizarAcceso(fila) {
      const cambios = {
        permiso: fila.permiso,
        revocado_en: fila.revocado_en,
        revocado_por: fila.revocado_por,
        motivo_revocacion: fila.motivo_revocacion,
      };
      const { error } = await supabase
        .from("reportes_memorizados_accesos")
        .update(cambios)
        .eq("id", fila.id)
        .eq("tenant_id", fila.tenant_id);
      if (error) falla("No se pudo actualizar la compartición", error);
    },
  };
}
