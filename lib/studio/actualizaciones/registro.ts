/**
 * Registro de los archivos diarios de actualizaciones (SDD-0738).
 *
 * Cada archivo nuevo en `docs/actualizaciones/AAAA-MM-DD.json` se importa acá
 * para que viaje en el bundle del servidor (el layout del Studio lee el registro
 * y pasa los días ya agrupados al ProfileModal). La prueba del módulo verifica
 * que no falte ningún archivo del directorio ni sobre ninguna entrada.
 */

import dia20261222 from "@/docs/actualizaciones/2026-12-22.json";
import dia20261223 from "@/docs/actualizaciones/2026-12-23.json";
import dia20261226 from "@/docs/actualizaciones/2026-12-26.json";
import { agruparActualizaciones } from "./agrupar";
import { cargarActualizacionesDe } from "./parse";
import type { DiaActualizacionesAgrupado, FuenteActualizaciones } from "./types";

export const ARCHIVOS_ACTUALIZACIONES: readonly FuenteActualizaciones[] = [
  { archivo: "2026-12-22.json", datos: dia20261222 },
  { archivo: "2026-12-23.json", datos: dia20261223 },
  { archivo: "2026-12-26.json", datos: dia20261226 },
];

/**
 * Devuelve los días ya agrupados por día y por tipo, listos para la vista.
 * Un archivo con errores se ignora (se avisa por consola) sin tumbar el perfil.
 */
export function leerActualizaciones(): DiaActualizacionesAgrupado[] {
  const { dias, errores } = cargarActualizacionesDe(ARCHIVOS_ACTUALIZACIONES);
  if (errores.length > 0) {
    console.error("[actualizaciones] archivos ignorados:", errores.join(" | "));
  }
  return agruparActualizaciones(dias);
}
