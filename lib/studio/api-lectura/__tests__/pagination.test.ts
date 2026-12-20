// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  decodeCursor,
  encodeCursor,
  filtroCursor,
  limpiarTextoBusqueda,
  paginarFilas,
  parsePaginacion,
} from "../pagination";

const ID = "11111111-1111-4111-8111-111111111111";
const OTRO = "22222222-2222-4222-8222-222222222222";
const ISO = "2026-12-20T12:34:56.789Z";

describe("SDD-0720 · paginación por cursor", () => {
  it("codifica y decodifica el cursor sin perder la tupla", () => {
    const cursor = encodeCursor({ created_at: ISO, id: ID });
    expect(decodeCursor(cursor)).toEqual({ c: ISO, i: ID });
  });

  it("rechaza cursores con formato, fecha o uuid inválidos", () => {
    const malo = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString("base64url");
    expect(decodeCursor("")).toBeNull();
    expect(decodeCursor("***")).toBeNull();
    expect(decodeCursor(malo({ c: "no-es-fecha", i: ID }))).toBeNull();
    expect(decodeCursor(malo({ c: ISO, i: "no-uuid" }))).toBeNull();
    expect(decodeCursor(malo(["x"]))).toBeNull();
  });

  it("parsea limit por defecto, acepta 1..100 y rechaza el resto", () => {
    expect(parsePaginacion(new URL("https://x.test/api"))).toEqual({
      ok: true,
      limit: 50,
      cursor: null,
    });
    expect(parsePaginacion(new URL("https://x.test/api?limit=1"))).toMatchObject({ ok: true, limit: 1 });
    expect(parsePaginacion(new URL("https://x.test/api?limit=100"))).toMatchObject({ ok: true, limit: 100 });
    for (const raw of ["0", "101", "-1", "1.5", "abc", ""]) {
      expect(parsePaginacion(new URL(`https://x.test/api?limit=${raw}`)).ok, raw).toBe(false);
    }
  });

  it("rechaza un cursor inválido en la URL", () => {
    expect(parsePaginacion(new URL("https://x.test/api?cursor=basura")).ok).toBe(false);
  });

  it("el filtro PostgREST usa la tupla created_at + id", () => {
    expect(filtroCursor({ c: ISO, i: ID })).toBe(
      `created_at.lt.${ISO},and(created_at.eq.${ISO},id.lt.${ID})`,
    );
  });

  it("corta en limit y arma el next_cursor solo cuando hay más", () => {
    const filas = [
      { id: ID, created_at: ISO, code: "A" },
      { id: OTRO, created_at: "2026-12-19T00:00:00.000Z", code: "B" },
    ];
    const primera = paginarFilas(filas, 1);
    expect(primera.data).toEqual([filas[0]]);
    expect(primera.pagination.has_more).toBe(true);
    expect(decodeCursor(primera.pagination.next_cursor!)).toEqual({ c: ISO, i: ID });

    const ultima = paginarFilas(filas, 2);
    expect(ultima.data).toHaveLength(2);
    expect(ultima.pagination).toEqual({ limit: 2, has_more: false, next_cursor: null });
  });

  it("limpia comas, paréntesis y comodines de la búsqueda", () => {
    expect(limpiarTextoBusqueda("  DTD-1001,(x)%*  ")).toBe("DTD-1001 x");
    expect(limpiarTextoBusqueda(null)).toBe("");
    expect(limpiarTextoBusqueda("a".repeat(200))).toHaveLength(80);
  });
});
