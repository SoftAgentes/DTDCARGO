// «Recientes» del buscador universal: lo último que la persona eligió, guardado
// en este navegador. Lógica pura: el almacén se recibe como argumento.
//
// Se guardan solo las claves de los resultados, nunca sus textos: al mostrarlos
// se buscan en el índice del perfil vigente, así que un reciente que ese perfil
// ya no puede ver no aparece.
//
// «Recientes» es distinto de «Reportes memorizados»: aquí solo hay historial de
// navegación del buscador; los memorizados guardan configuración de un reporte.

export interface AlmacenTexto {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

export const CLAVE_RECIENTES = "dtd-studio-buscador-recientes-v1";
export const MAX_RECIENTES = 6;

/** null si el navegador no deja usar su almacén (modo privado, almacenamiento bloqueado). */
export function almacenDeRecientes(): AlmacenTexto | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Lee las claves guardadas. Sin almacén, o con algo ilegible, devuelve una lista vacía. */
export function leerRecientes(almacen: AlmacenTexto | null): string[] {
  try {
    const crudo = almacen?.getItem(CLAVE_RECIENTES);
    if (!crudo) return [];
    const lista: unknown = JSON.parse(crudo);
    if (!Array.isArray(lista)) return [];
    const claves = lista.filter((c): c is string => typeof c === "string" && c.length > 0 && c.length <= 200);
    return [...new Set(claves)].slice(0, MAX_RECIENTES);
  } catch {
    return [];
  }
}

/** La lista con `clave` al principio, sin repetir y sin pasar del máximo. No cambia la original. */
export function conReciente(lista: readonly string[], clave: string): string[] {
  return [clave, ...lista.filter((c) => c !== clave)].slice(0, MAX_RECIENTES);
}

/** Guarda la lista. Devuelve false si el navegador no dejó guardar: vale hasta recargar. */
export function guardarRecientes(lista: readonly string[], almacen: AlmacenTexto | null): boolean {
  try {
    if (!almacen) return false;
    almacen.setItem(CLAVE_RECIENTES, JSON.stringify(lista.slice(0, MAX_RECIENTES)));
    return true;
  } catch {
    return false;
  }
}

/** Los elementos del índice vigente que corresponden a las claves, en el orden de las claves. */
export function resolverRecientes<T extends { clave: string }>(claves: readonly string[], elementos: readonly T[]): T[] {
  const porClave = new Map(elementos.map((e) => [e.clave, e]));
  return claves.flatMap((c) => porClave.get(c) ?? []);
}
