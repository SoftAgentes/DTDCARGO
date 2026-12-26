/**
 * Permisos de vistas memorizadas (SDD-0761 + SDD-0762).
 *
 * - Personal: solo su propietario, dentro de su tenant y con permiso de ver
 *   reportes vigente.
 * - Compartida abierta (`soloDestinatarios` falso): cualquier persona del
 *   mismo tenant con permiso de ver reportes vigente.
 * - Compartida restringida (`soloDestinatarios` verdadero): solo la ven su
 *   propietario y quienes coincidan con una compartición activa (por rol,
 *   equipo o usuario; revocada = no cuenta). Revocar el último acceso la deja
 *   privada al propietario, nunca pública para todo el tenant.
 * - Editar, renombrar, mover, duplicar y eliminar: además de ver el
 *   memorizado, exigen `puedeEditar` (edición del módulo `reports`), la misma
 *   regla que usa la UI para habilitar los controles. Por defecto solo el
 *   propietario edita; una compartición activa con permiso `editar` también
 *   habilita la edición a la persona/rol/equipo que coincide.
 * - Gestionar comparticiones (otorgar y revocar) es exclusivo del propietario
 *   con `puedeEditar`.
 *
 * `puedeVerReportes` se resuelve con la regla del catálogo real
 * (`moduloReports && leeDinero`); si el catálogo está conectado,
 * `reportesPermitidos` acota además a los reportes que esa persona puede ver.
 */

import type { AccesoMemoria, ActorMemoria, MemoriaReporte, PermisoAcceso } from "./tipos";

function reportePermitido(memoria: MemoriaReporte, actor: ActorMemoria): boolean {
  if (!actor.puedeVerReportes) return false;
  if (actor.reportesPermitidos && !actor.reportesPermitidos.includes(memoria.reporteId)) return false;
  return true;
}

/** Accesos activos (no revocados) de una memoria dentro del tenant del actor. */
export function accesosActivosDe(
  memoria: MemoriaReporte,
  accesos: readonly AccesoMemoria[] | undefined,
): AccesoMemoria[] {
  if (!accesos || accesos.length === 0) return [];
  return accesos.filter(
    (a) =>
      a.memoriaId === memoria.id &&
      a.tenantId === memoria.tenantId &&
      a.revocadoEn === null,
  );
}

function coincideConPermiso(
  memoria: MemoriaReporte,
  actor: ActorMemoria,
  accesos: readonly AccesoMemoria[] | undefined,
  permitidos: readonly PermisoAcceso[],
): boolean {
  return accesosActivosDe(memoria, accesos).some(
    (a) => coincideAcceso(a, actor) && permitidos.includes(a.permiso),
  );
}

function coincideAcceso(acceso: AccesoMemoria, actor: ActorMemoria): boolean {
  if (acceso.sujetoTipo === "usuario") return acceso.sujetoId === actor.usuarioId;
  if (acceso.sujetoTipo === "rol") return Boolean(actor.rol) && acceso.sujetoId === actor.rol;
  if (acceso.sujetoTipo === "equipo") {
    return Array.isArray(actor.equipos) && actor.equipos.includes(acceso.sujetoId);
  }
  return false;
}

export function puedeVerMemoria(
  memoria: MemoriaReporte,
  actor: ActorMemoria,
  accesos?: readonly AccesoMemoria[],
): boolean {
  if (memoria.eliminadaEn) return false;
  if (memoria.tenantId !== actor.tenantId) return false;
  if (!reportePermitido(memoria, actor)) return false;
  if (memoria.propietarioId === actor.usuarioId) return true;
  if (memoria.visibilidad === "personal") return false;
  // Compartida: si quedó restringida a destinatarios explícitos, solo la ven
  // quienes tengan un acceso activo. Revocar el último acceso NO la vuelve
  // pública al tenant: queda visible solo para el propietario (fail-closed).
  if (memoria.soloDestinatarios === true) {
    return coincideConPermiso(memoria, actor, accesos, ["ver", "editar"]);
  }
  // Compartida abierta: todo el tenant con permiso de ver reportes vigente.
  return true;
}

export function puedeEditarMemoria(
  memoria: MemoriaReporte,
  actor: ActorMemoria,
  accesos?: readonly AccesoMemoria[],
): boolean {
  if (memoria.eliminadaEn) return false;
  if (memoria.tenantId !== actor.tenantId) return false;
  if (!reportePermitido(memoria, actor)) return false;
  if (!actor.puedeEditar) return false;
  if (memoria.propietarioId === actor.usuarioId) return true;
  if (memoria.visibilidad === "personal") return false;
  // Compartida: solo edita si tiene una compartición activa con permiso editar.
  return coincideConPermiso(memoria, actor, accesos, ["editar"]);
}

export function puedeEliminarMemoria(
  memoria: MemoriaReporte,
  actor: ActorMemoria,
  accesos?: readonly AccesoMemoria[],
): boolean {
  return puedeEditarMemoria(memoria, actor, accesos);
}

export function puedeCompartirMemoria(
  memoria: MemoriaReporte,
  actor: ActorMemoria,
  accesos?: readonly AccesoMemoria[],
): boolean {
  // Otorgar y revocar comparticiones es del propietario.
  return (
    puedeEditarMemoria(memoria, actor, accesos) &&
    memoria.propietarioId === actor.usuarioId
  );
}

export function puedeDuplicarMemoria(
  memoria: MemoriaReporte,
  actor: ActorMemoria,
  accesos?: readonly AccesoMemoria[],
): boolean {
  return puedeVerMemoria(memoria, actor, accesos) && actor.puedeEditar;
}
