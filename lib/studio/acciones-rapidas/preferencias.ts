/**
 * Preferencias del menú de acciones rápidas (SDD-0735, fase 1).
 *
 * Se guardan en `user_metadata.studio_shortcuts` de la propia persona con un
 * payload compacto: sólo ids del catálogo (`acciones` y `favoritos`). Como
 * `user_metadata` lo puede escribir la persona, NADA de esto decide acceso:
 * al pintar se cruza siempre contra lo que el servidor resolvió como
 * disponible con rol, overrides, grants, scope y feature flags.
 */

import {
  ACCION_RAPIDA_POR_ID,
  PANTALLA_FAVORITA_POR_ID,
  type AccionRapidaDef,
  type PantallaFavoritaDef,
} from "./catalogo";

export const ACCIONES_RAPIDAS_METADATA_KEY = "studio_shortcuts";

/** Tope defensivo del payload compacto. */
export const MAX_ACCIONES_GUARDADAS = 20;
export const MAX_FAVORITOS_GUARDADOS = 20;

export interface PreferenciasAccionesRapidas {
  acciones: string[];
  favoritos: string[];
}

/** Lo que el servidor entrega ya filtrado por rol, módulos, flags y scope. */
export interface AccionesRapidasServidor {
  acciones: AccionRapidaDef[];
  favoritos: PantallaFavoritaDef[];
  /** Ids de las acciones que arrancan visibles para el rol. */
  porDefecto: string[];
}

function esArrayDeStrings(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === "string");
}

function dedupe(ids: readonly string[]): string[] {
  const vistos = new Set<string>();
  const salida: string[] = [];
  for (const id of ids) {
    if (vistos.has(id)) continue;
    vistos.add(id);
    salida.push(id);
  }
  return salida;
}

/**
 * Validación ESTRICTA para lo que llega a la acción de guardado: cualquier id
 * fuera del catálogo o duplicado se rechaza sin escribir; los campos de más se
 * descartan (sólo se devuelven `acciones` y `favoritos`).
 */
export function validarPreferenciasAccionesRapidas(
  entrada: unknown,
): PreferenciasAccionesRapidas | null {
  if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) return null;
  const obj = entrada as Record<string, unknown>;
  if (!esArrayDeStrings(obj.acciones) || !esArrayDeStrings(obj.favoritos)) return null;
  if (obj.acciones.length > MAX_ACCIONES_GUARDADAS) return null;
  if (obj.favoritos.length > MAX_FAVORITOS_GUARDADOS) return null;
  if (new Set(obj.acciones).size !== obj.acciones.length) return null;
  if (new Set(obj.favoritos).size !== obj.favoritos.length) return null;
  if (obj.acciones.some((id) => !ACCION_RAPIDA_POR_ID.has(id))) return null;
  if (obj.favoritos.some((id) => !PANTALLA_FAVORITA_POR_ID.has(id))) return null;
  return { acciones: [...obj.acciones], favoritos: [...obj.favoritos] };
}

/**
 * Lectura defensiva del metadata: descarta ids que ya no existan en el catálogo
 * (catálogo viejo o metadata editada a mano). Si la clave no existe o no tiene
 * la forma mínima, devuelve null para que el llamador use los valores por
 * defecto del rol.
 */
export function leerPreferenciasAccionesRapidas(metadata: unknown): PreferenciasAccionesRapidas | null {
  if (!metadata || typeof metadata !== "object") return null;
  const raw = (metadata as Record<string, unknown>)[ACCIONES_RAPIDAS_METADATA_KEY];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!esArrayDeStrings(obj.acciones) || !esArrayDeStrings(obj.favoritos)) return null;
  const acciones = dedupe(obj.acciones)
    .filter((id) => ACCION_RAPIDA_POR_ID.has(id))
    .slice(0, MAX_ACCIONES_GUARDADAS);
  const favoritos = dedupe(obj.favoritos)
    .filter((id) => PANTALLA_FAVORITA_POR_ID.has(id))
    .slice(0, MAX_FAVORITOS_GUARDADOS);
  return { acciones, favoritos };
}

/**
 * Preferencias efectivas para pintar: si no hay guardadas, usa el default del
 * rol; en todos los casos se cruza contra lo disponible que calculó el
 * servidor. Una acción o favorito guardado sin permiso simplemente no sale.
 */
export function resolverPreferenciasAccionesRapidas(
  servidor: AccionesRapidasServidor,
  guardadas: PreferenciasAccionesRapidas | null,
): PreferenciasAccionesRapidas {
  const accionesPermitidas = new Set(servidor.acciones.map((a) => a.id));
  const favoritosPermitidos = new Set(servidor.favoritos.map((f) => f.id));
  if (!guardadas) {
    return {
      acciones: servidor.porDefecto.filter((id) => accionesPermitidas.has(id)),
      favoritos: [],
    };
  }
  return {
    acciones: guardadas.acciones.filter((id) => accionesPermitidas.has(id)),
    favoritos: guardadas.favoritos.filter((id) => favoritosPermitidos.has(id)),
  };
}

/** Acciones visibles agrupadas por sección, en el orden guardado por la persona. */
export function accionesVisibles(
  servidor: AccionesRapidasServidor,
  preferencias: PreferenciasAccionesRapidas,
): AccionRapidaDef[] {
  const porId = new Map(servidor.acciones.map((a) => [a.id, a]));
  return preferencias.acciones
    .map((id) => porId.get(id))
    .filter((a): a is AccionRapidaDef => Boolean(a));
}

/** Favoritos visibles en el orden guardado por la persona. */
export function favoritosVisibles(
  servidor: AccionesRapidasServidor,
  preferencias: PreferenciasAccionesRapidas,
): PantallaFavoritaDef[] {
  const porId = new Map(servidor.favoritos.map((f) => [f.id, f]));
  return preferencias.favoritos
    .map((id) => porId.get(id))
    .filter((f): f is PantallaFavoritaDef => Boolean(f));
}
