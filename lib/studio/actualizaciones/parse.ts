/**
 * Validación del archivo diario de actualizaciones (SDD-0738).
 *
 * Reglas:
 *  - `fecha` es una fecha real `AAAA-MM-DD` y coincide con el nombre del archivo.
 *  - El nombre del archivo debe ser exactamente `AAAA-MM-DD.json`.
 *  - Cada `version` es `AAAA.MM.DD.N` con la fecha del día y N entero positivo;
 *    no se repite dentro del archivo.
 *  - Cada cambio tiene título, descripción, módulo y un tipo del catálogo.
 *  - `enlace` solo acepta rutas internas (`/algo`), normalizadas para que no
 *    quede doble barra al inicio (ni `/\host`, que el navegador vuelve `//host`).
 *  - `pr` solo acepta `https://github.com/SoftAgentes/DTDCARGO/pull/<número>`.
 *
 * Un archivo inválido no tumba la vista: se ignora y se reporta el error.
 */

import {
  TIPOS_CAMBIO,
  type CambioActualizacion,
  type DiaActualizaciones,
  type FuenteActualizaciones,
  type TipoCambio,
  type VersionActualizacion,
} from "./types";

const RE_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
const RE_ARCHIVO_FECHA = /^(\d{4}-\d{2}-\d{2})\.json$/;
const RE_PR = /^https:\/\/github\.com\/SoftAgentes\/DTDCARGO\/pull\/(\d+)$/;

/**
 * Normaliza un enlace interno y devuelve `null` si no es seguro.
 * En URLs http(s) el navegador trata `\` como `/`: `/\host` termina siendo
 * `//host` (otro origen). Por eso se convierten las barras invertidas y se
 * rechaza cualquier resultado con doble barra al inicio.
 */
function normalizarEnlaceInterno(valor: string): string | null {
  if (/\s/.test(valor)) return null;
  const normalizado = valor.replaceAll("\\", "/");
  if (!normalizado.startsWith("/") || normalizado.startsWith("//")) return null;
  return normalizado;
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function textoNoVacio(valor: unknown): valor is string {
  return typeof valor === "string" && valor.trim().length > 0;
}

/** Comprueba que `AAAA-MM-DD` exista de verdad en el calendario. */
export function esFechaISOValida(fecha: string): boolean {
  const m = RE_FECHA.exec(fecha);
  if (!m) return false;
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  const d = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    d.getUTCFullYear() === anio &&
    d.getUTCMonth() === mes - 1 &&
    d.getUTCDate() === dia
  );
}

/** Patrón de versión diaria para una fecha `AAAA-MM-DD`. */
export function patronVersionDelDia(fecha: string): RegExp {
  const [anio, mes, dia] = fecha.split("-");
  return new RegExp(`^${anio}\\.${mes}\\.${dia}\\.([1-9]\\d*)$`);
}

export interface ResultadoParseoDia {
  dia: DiaActualizaciones | null;
  errores: string[];
}

/**
 * Valida y normaliza un archivo diario. Si hay un error devuelve `dia: null`
 * (no se muestran entradas a medias) junto con la lista de errores.
 */
export function parsearDiaActualizaciones(
  datos: unknown,
  archivo: string,
): ResultadoParseoDia {
  const errores: string[] = [];

  if (!esObjeto(datos)) {
    return { dia: null, errores: [`${archivo}: el archivo debe ser un objeto JSON.`] };
  }

  const fecha = datos.fecha;
  if (typeof fecha !== "string" || !esFechaISOValida(fecha)) {
    errores.push(`${archivo}: "fecha" debe ser una fecha válida AAAA-MM-DD.`);
    return { dia: null, errores };
  }

  const nombreFecha = RE_ARCHIVO_FECHA.exec(archivo)?.[1];
  if (!nombreFecha) {
    errores.push(
      `${archivo}: el nombre del archivo debe tener exactamente el formato AAAA-MM-DD.json.`,
    );
  } else if (nombreFecha !== fecha) {
    errores.push(
      `${archivo}: el nombre del archivo dice ${nombreFecha} pero "fecha" dice ${fecha}.`,
    );
  }

  const versionesRaw = datos.versiones;
  if (!Array.isArray(versionesRaw) || versionesRaw.length === 0) {
    errores.push(`${archivo}: "versiones" debe ser una lista con al menos una versión.`);
    return { dia: null, errores };
  }

  const patronVersion = patronVersionDelDia(fecha);
  const versionesVistas = new Set<string>();
  const versiones: VersionActualizacion[] = [];

  versionesRaw.forEach((versionRaw, iVersion) => {
    const rutaVersion = `versiones[${iVersion}]`;
    if (!esObjeto(versionRaw)) {
      errores.push(`${archivo}: ${rutaVersion} debe ser un objeto.`);
      return;
    }

    const version = versionRaw.version;
    if (typeof version !== "string" || !patronVersion.test(version)) {
      errores.push(
        `${archivo}: ${rutaVersion}.version debe tener el formato de la fecha (${fecha.replaceAll("-", ".")}.N).`,
      );
    } else if (versionesVistas.has(version)) {
      errores.push(`${archivo}: ${rutaVersion}.version repite ${version}.`);
    } else {
      versionesVistas.add(version);
    }

    if (versionRaw.fecha !== fecha) {
      errores.push(`${archivo}: ${rutaVersion}.fecha debe ser igual a la fecha del día (${fecha}).`);
    }

    const cambiosRaw = versionRaw.cambios;
    if (!Array.isArray(cambiosRaw) || cambiosRaw.length === 0) {
      errores.push(`${archivo}: ${rutaVersion}.cambios debe tener al menos un cambio.`);
      return;
    }

    const cambios: CambioActualizacion[] = [];
    cambiosRaw.forEach((cambioRaw, iCambio) => {
      const rutaCambio = `${rutaVersion}.cambios[${iCambio}]`;
      if (!esObjeto(cambioRaw)) {
        errores.push(`${archivo}: ${rutaCambio} debe ser un objeto.`);
        return;
      }

      if (!textoNoVacio(cambioRaw.titulo)) {
        errores.push(`${archivo}: ${rutaCambio}.titulo es obligatorio.`);
      }
      if (!textoNoVacio(cambioRaw.descripcion)) {
        errores.push(`${archivo}: ${rutaCambio}.descripcion es obligatoria.`);
      }
      if (!textoNoVacio(cambioRaw.modulo)) {
        errores.push(`${archivo}: ${rutaCambio}.modulo es obligatorio.`);
      }
      if (
        typeof cambioRaw.tipo !== "string" ||
        !(TIPOS_CAMBIO as readonly string[]).includes(cambioRaw.tipo)
      ) {
        errores.push(
          `${archivo}: ${rutaCambio}.tipo debe ser uno de: ${TIPOS_CAMBIO.join(", ")}.`,
        );
      }

      let enlace: string | null = null;
      if (cambioRaw.enlace !== undefined && cambioRaw.enlace !== null) {
        if (typeof cambioRaw.enlace !== "string") {
          errores.push(
            `${archivo}: ${rutaCambio}.enlace debe ser una ruta interna del Studio (empieza con /) o null.`,
          );
        } else {
          enlace = normalizarEnlaceInterno(cambioRaw.enlace);
          if (enlace === null) {
            errores.push(
              `${archivo}: ${rutaCambio}.enlace debe ser una ruta interna del Studio sin doble barra al inicio o null.`,
            );
          }
        }
      }

      let pr: string | null = null;
      if (cambioRaw.pr !== undefined && cambioRaw.pr !== null) {
        if (typeof cambioRaw.pr !== "string" || !RE_PR.test(cambioRaw.pr)) {
          errores.push(
            `${archivo}: ${rutaCambio}.pr debe ser una URL de PR de SoftAgentes/DTDCARGO o null.`,
          );
        } else {
          pr = cambioRaw.pr;
        }
      }

      if (
        textoNoVacio(cambioRaw.titulo) &&
        textoNoVacio(cambioRaw.descripcion) &&
        textoNoVacio(cambioRaw.modulo) &&
        typeof cambioRaw.tipo === "string" &&
        (TIPOS_CAMBIO as readonly string[]).includes(cambioRaw.tipo) &&
        (cambioRaw.enlace === undefined ||
          cambioRaw.enlace === null ||
          enlace !== null) &&
        (cambioRaw.pr === undefined || cambioRaw.pr === null || pr !== null)
      ) {
        cambios.push({
          titulo: cambioRaw.titulo.trim(),
          descripcion: cambioRaw.descripcion.trim(),
          tipo: cambioRaw.tipo as TipoCambio,
          modulo: cambioRaw.modulo.trim(),
          enlace,
          pr,
        });
      }
    });

    if (typeof version === "string" && patronVersion.test(version)) {
      versiones.push({ version, fecha, cambios });
    }
  });

  if (errores.length > 0) return { dia: null, errores };
  return { dia: { fecha, versiones }, errores: [] };
}

export interface ResultadoCargaActualizaciones {
  dias: DiaActualizaciones[];
  errores: string[];
}

/** Valida una lista de archivos diarios; ignora los inválidos y las fechas repetidas. */
export function cargarActualizacionesDe(
  fuentes: readonly FuenteActualizaciones[],
): ResultadoCargaActualizaciones {
  const dias: DiaActualizaciones[] = [];
  const errores: string[] = [];
  const fechas = new Set<string>();

  for (const fuente of fuentes) {
    const resultado = parsearDiaActualizaciones(fuente.datos, fuente.archivo);
    errores.push(...resultado.errores);
    if (!resultado.dia) continue;
    if (fechas.has(resultado.dia.fecha)) {
      errores.push(`${fuente.archivo}: hay más de un archivo para la fecha ${resultado.dia.fecha}.`);
      continue;
    }
    fechas.add(resultado.dia.fecha);
    dias.push(resultado.dia);
  }

  return { dias, errores };
}
