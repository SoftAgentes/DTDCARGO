/**
 * SDD-0720 · Paginación por cursor de la API de lectura.
 *
 * Cursor opaco base64url con `{ c: created_at, i: id }`. El orden de todas
 * las listas es `created_at desc, id desc`; el filtro del cursor usa la
 * tupla `(created_at, id)` para no saltear ni repetir filas empatadas.
 * Nada de esto confía en el cliente: el cursor se valida antes de usarlo.
 */

import { LIMITE_MAXIMO, LIMITE_POR_DEFECTO } from "./types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;

export interface Cursor {
  c: string;
  i: string;
}

export type ResultadoPaginacion =
  | { ok: true; limit: number; cursor: Cursor | null }
  | { ok: false; error: string };

export function parsePaginacion(url: URL): ResultadoPaginacion {
  const rawLimit = url.searchParams.get("limit");
  let limit = LIMITE_POR_DEFECTO;
  if (rawLimit !== null) {
    if (!/^\d+$/.test(rawLimit)) {
      return { ok: false, error: "`limit` debe ser un entero entre 1 y 100." };
    }
    limit = Number.parseInt(rawLimit, 10);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > LIMITE_MAXIMO) {
      return { ok: false, error: "`limit` debe ser un entero entre 1 y 100." };
    }
  }

  const rawCursor = url.searchParams.get("cursor");
  if (rawCursor === null || rawCursor === "") {
    return { ok: true, limit, cursor: null };
  }
  const cursor = decodeCursor(rawCursor);
  if (!cursor) {
    return { ok: false, error: "`cursor` inválido." };
  }
  return { ok: true, limit, cursor };
}

export function encodeCursor(row: { created_at: unknown; id: unknown }): string {
  const c = String(row.created_at ?? "");
  const i = String(row.id ?? "");
  return Buffer.from(JSON.stringify({ c, i }), "utf8").toString("base64url");
}

export function decodeCursor(raw: string): Cursor | null {
  if (raw.length === 0 || raw.length > 400 || !BASE64URL_RE.test(raw)) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const { c, i } = parsed as { c?: unknown; i?: unknown };
  if (typeof c !== "string" || typeof i !== "string") return null;
  if (!ISO_RE.test(c) || !Number.isFinite(Date.parse(c))) return null;
  if (!UUID_RE.test(i)) return null;
  return { c, i };
}

/** Filtro PostgREST para continuar después de `(created_at, id)`. */
export function filtroCursor(cursor: Cursor): string {
  return `created_at.lt.${cursor.c},and(created_at.eq.${cursor.c},id.lt.${cursor.i})`;
}

/**
 * Corta la página y decide si hay más. Recibe hasta `limit + 1` filas.
 * Cada fila debe traer `created_at` e `id` reales de la tabla.
 */
export function paginarFilas<T extends { id: string; created_at: string }>(
  rows: readonly T[],
  limit: number,
): {
  data: T[];
  pagination: { limit: number; has_more: boolean; next_cursor: string | null };
} {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : [...rows];
  const last = data[data.length - 1];
  return {
    data,
    pagination: {
      limit,
      has_more: hasMore,
      next_cursor: hasMore && last ? encodeCursor(last) : null,
    },
  };
}

export function esFechaDia(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [y, m, d] = valor.split("-").map((n) => Number.parseInt(n, 10));
  const fecha = new Date(Date.UTC(y, m - 1, d));
  return (
    fecha.getUTCFullYear() === y &&
    fecha.getUTCMonth() === m - 1 &&
    fecha.getUTCDate() === d
  );
}

export function limpiarTextoBusqueda(raw: string | null): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/[,()%*\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}
