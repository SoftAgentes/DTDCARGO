/**
 * Agrupación de actualizaciones por día y por tipo (SDD-0738).
 *
 * - Días de más reciente a más antiguo.
 * - Dentro del día, versiones de mayor a menor (`N` más alto primero).
 * - Los cambios se agrupan por tipo en el orden del catálogo:
 *   nueva funcionalidad, mejora y corrección.
 */

import {
  ETIQUETA_TIPO_CAMBIO,
  TIPOS_CAMBIO,
  type CambioAgrupado,
  type DiaActualizaciones,
  type DiaActualizacionesAgrupado,
  type GrupoTipoActualizacion,
} from "./types";

/** Número final de una versión diaria `AAAA.MM.DD.N`. */
export function numeroDeVersion(version: string): number {
  const partes = version.split(".");
  const n = Number(partes[partes.length - 1]);
  return Number.isFinite(n) ? n : 0;
}

/** Número de PR a partir de su URL de GitHub, o `null` si no coincide. */
export function numeroDePr(pr: string | null): string | null {
  if (!pr) return null;
  const m = /\/pull\/(\d+)$/.exec(pr);
  return m ? m[1] : null;
}

export function agruparActualizaciones(
  dias: readonly DiaActualizaciones[],
): DiaActualizacionesAgrupado[] {
  return [...dias]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((dia): DiaActualizacionesAgrupado => {
      const versiones = [...dia.versiones].sort(
        (a, b) => numeroDeVersion(b.version) - numeroDeVersion(a.version),
      );
      const cambios: CambioAgrupado[] = versiones.flatMap((v) =>
        v.cambios.map((cambio) => ({ ...cambio, version: v.version })),
      );
      const grupos = TIPOS_CAMBIO.map(
        (tipo): GrupoTipoActualizacion => ({
          tipo,
          etiqueta: ETIQUETA_TIPO_CAMBIO[tipo],
          cambios: cambios.filter((cambio) => cambio.tipo === tipo),
        }),
      ).filter((grupo) => grupo.cambios.length > 0);

      return {
        fecha: dia.fecha,
        versiones: versiones.map((v) => v.version),
        grupos,
      };
    });
}
