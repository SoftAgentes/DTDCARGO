/**
 * Apertura de un reporte memorizado con datos actualizados (SDD-0761).
 *
 * Construye la URL real del reporte base con el período recalculado en el
 * momento de abrir y la configuración guardada (filtros, orden, columnas,
 * agrupación, moneda y comparación). No guarda ni transporta cifras: el motor
 * del reporte vuelve a calcular con los datos vigentes.
 */

import { rutaInternaSegura } from "@/lib/studio/busqueda/contrato-catalogo";
import { resolverPeriodo } from "./periodo";
import { puedeVerMemoria } from "./permisos";
import type { AccesoMemoria, ActorMemoria, MemoriaReporte } from "./tipos";

const PARAMETROS_SISTEMA = new Set(["desde", "hasta", "orden", "columnas", "agrupacion", "moneda", "comparacion"]);

/**
 * URL del reporte para el día `hoy`. Los períodos relativos se recalculan en
 * cada llamada; los fijos conservan las fechas elegidas por la persona.
 */
export function construirUrlMemoria(memoria: MemoriaReporte, hoy: string): string {
  const { desde, hasta } = resolverPeriodo(memoria.periodo, hoy);
  const base = memoria.rutaBase;
  if (!rutaInternaSegura(base)) throw new Error("Ruta base inválida");
  const url = new URL(base, "https://dtd.local");
  if (url.origin !== "https://dtd.local") throw new Error("Ruta base inválida");

  for (const [clave, valor] of Object.entries(memoria.filtros)) {
    if (PARAMETROS_SISTEMA.has(clave) || clave === "__proto__") continue;
    if (Array.isArray(valor)) {
      url.searchParams.delete(clave);
      for (const v of valor) url.searchParams.append(clave, v);
    } else {
      url.searchParams.set(clave, valor);
    }
  }
  url.searchParams.set("desde", desde);
  url.searchParams.set("hasta", hasta);
  if (memoria.orden) url.searchParams.set("orden", `${memoria.orden.campo}:${memoria.orden.direccion}`);
  else url.searchParams.delete("orden");
  if (memoria.columnas.length > 0) url.searchParams.set("columnas", memoria.columnas.join(","));
  else url.searchParams.delete("columnas");
  if (memoria.agrupacion) url.searchParams.set("agrupacion", memoria.agrupacion);
  else url.searchParams.delete("agrupacion");
  url.searchParams.set("moneda", memoria.moneda);
  if (memoria.comparacion) url.searchParams.set("comparacion", "1");
  else url.searchParams.delete("comparacion");
  return `${url.pathname}${url.search}`;
}

/** Etiqueta corta del período vigente al abrir (para mostrar en la lista). */
export function etiquetaPeriodoVigente(memoria: MemoriaReporte, hoy: string): string {
  try {
    const { desde, hasta } = resolverPeriodo(memoria.periodo, hoy);
    return `${desde} a ${hasta}`;
  } catch {
    return "Período inválido";
  }
}

/** ¿Este actor puede ver el memorizado? Reexporta la regla pura de permisos. */
export { puedeVerMemoria } from "./permisos";

/** Filtra y ordena para la UI: solo memorizados visibles y no eliminados. */
export function memoriasVisibles(
  estado: { memorias: readonly MemoriaReporte[] },
  actor: ActorMemoria,
  accesos?: readonly AccesoMemoria[],
): MemoriaReporte[] {
  return estado.memorias
    .filter((m) => puedeVerMemoria(m, actor, accesos))
    .sort((a, b) => (a.actualizadoEn < b.actualizadoEn ? 1 : a.actualizadoEn > b.actualizadoEn ? -1 : a.nombre.localeCompare(b.nombre, "es")));
}
