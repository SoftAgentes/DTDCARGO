/**
 * Permisos de vistas memorizadas (SDD-0761).
 *
 * - Personal: solo su propietario, dentro de su tenant y con permiso de ver
 *   reportes vigente.
 * - Compartida: cualquier persona del mismo tenant con permiso de ver
 *   reportes vigente.
 * - Editar, renombrar, mover, compartir y eliminar: solo el propietario.
 * - Duplicar: quien puede ver la vista (crea una copia personal a su nombre).
 *
 * `puedeVerReportes` lo resuelve el servidor con la matriz RBAC del rol,
 * overrides y grants (módulo `reports`). Si el catálogo está conectado,
 * `reportesPermitidos` acota además a los reportes que esa persona puede ver.
 */

import type { ActorMemoria, MemoriaReporte } from "./tipos";

function reportePermitido(memoria: MemoriaReporte, actor: ActorMemoria): boolean {
  if (!actor.puedeVerReportes) return false;
  if (actor.reportesPermitidos && !actor.reportesPermitidos.includes(memoria.reporteId)) return false;
  return true;
}

export function puedeVerMemoria(memoria: MemoriaReporte, actor: ActorMemoria): boolean {
  if (memoria.eliminadaEn) return false;
  if (memoria.tenantId !== actor.tenantId) return false;
  if (!reportePermitido(memoria, actor)) return false;
  if (memoria.visibilidad === "personal") return memoria.propietarioId === actor.usuarioId;
  return true;
}

export function puedeEditarMemoria(memoria: MemoriaReporte, actor: ActorMemoria): boolean {
  if (memoria.eliminadaEn) return false;
  if (memoria.tenantId !== actor.tenantId) return false;
  if (memoria.propietarioId !== actor.usuarioId) return false;
  return actor.puedeVerReportes;
}

export function puedeEliminarMemoria(memoria: MemoriaReporte, actor: ActorMemoria): boolean {
  return puedeEditarMemoria(memoria, actor);
}

export function puedeCompartirMemoria(memoria: MemoriaReporte, actor: ActorMemoria): boolean {
  return puedeEditarMemoria(memoria, actor);
}

export function puedeDuplicarMemoria(memoria: MemoriaReporte, actor: ActorMemoria): boolean {
  return puedeVerMemoria(memoria, actor);
}
