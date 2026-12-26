/**
 * SDD-0760 · Favoritos y recientes del Centro de Reportes, por usuario.
 *
 * Se guardan solo en el navegador, bajo una clave que incluye el id interno
 * del usuario de la sesión: dos personas que compartan el mismo equipo ven sus
 * propios favoritos y recientes. Sin usuario no se persiste (solo memoria).
 * Nunca guarda cifras ni datos de negocio, solo ids estables del catálogo.
 */

export type PreferenciasCentro = {
  favoritos: string[];
  recientes: string[];
};

export const MAX_RECIENTES = 20;

export const PREFERENCIAS_VACIAS: PreferenciasCentro = {
  favoritos: [],
  recientes: [],
};

/** Huella no reversible (FNV-1a 32 bits) para no guardar el id crudo. */
function huellaUsuario(id: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** Clave local por usuario; null si no hay usuario (no persistir). */
export function clavePreferenciasCentro(usuarioId: string | null): string | null {
  const id = (usuarioId ?? "").trim();
  if (!id) return null;
  return `dtd-reportes-centro-v1:${huellaUsuario(id)}`;
}

function listaUnica(valor: unknown, idsValidos: Set<string>, max = Infinity): string[] {
  if (!Array.isArray(valor)) return [];
  const out: string[] = [];
  for (const item of valor) {
    if (typeof item !== "string") continue;
    if (!idsValidos.has(item)) continue;
    if (out.includes(item)) continue;
    out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

/** Descarta ids desconocidos, duplicados y valores corruptos. */
export function sanitizarPreferencias(
  raw: unknown,
  idsValidos: readonly string[],
): PreferenciasCentro {
  const validos = new Set(idsValidos);
  if (typeof raw !== "object" || raw === null) return { ...PREFERENCIAS_VACIAS };
  const obj = raw as { favoritos?: unknown; recientes?: unknown };
  return {
    favoritos: listaUnica(obj.favoritos, validos),
    recientes: listaUnica(obj.recientes, validos, MAX_RECIENTES),
  };
}

export function leerPreferenciasCentro(
  usuarioId: string | null,
  idsValidos: readonly string[],
  storage: Pick<Storage, "getItem"> | null =
    typeof window !== "undefined" ? window.localStorage : null,
): PreferenciasCentro {
  const clave = clavePreferenciasCentro(usuarioId);
  if (!clave || !storage) return { ...PREFERENCIAS_VACIAS };
  try {
    const texto = storage.getItem(clave);
    if (!texto) return { ...PREFERENCIAS_VACIAS };
    return sanitizarPreferencias(JSON.parse(texto), idsValidos);
  } catch {
    return { ...PREFERENCIAS_VACIAS };
  }
}

export function guardarPreferenciasCentro(
  usuarioId: string | null,
  prefs: PreferenciasCentro,
  storage: Pick<Storage, "setItem"> | null =
    typeof window !== "undefined" ? window.localStorage : null,
): void {
  const clave = clavePreferenciasCentro(usuarioId);
  if (!clave || !storage) return;
  try {
    storage.setItem(clave, JSON.stringify(prefs));
  } catch {
    // Almacenamiento lleno o bloqueado: la preferencia queda solo en memoria.
  }
}

export function alternarFavorito(
  prefs: PreferenciasCentro,
  id: string,
): PreferenciasCentro {
  const favoritos = prefs.favoritos.includes(id)
    ? prefs.favoritos.filter((x) => x !== id)
    : [...prefs.favoritos, id];
  return { ...prefs, favoritos };
}

export function registrarReciente(
  prefs: PreferenciasCentro,
  id: string,
): PreferenciasCentro {
  const recientes = [id, ...prefs.recientes.filter((x) => x !== id)].slice(0, MAX_RECIENTES);
  return { ...prefs, recientes };
}

export function quitarReciente(
  prefs: PreferenciasCentro,
  id: string,
): PreferenciasCentro {
  return { ...prefs, recientes: prefs.recientes.filter((x) => x !== id) };
}
