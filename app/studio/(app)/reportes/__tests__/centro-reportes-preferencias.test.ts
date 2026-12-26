/**
 * SDD-0760 · Preferencias del Centro de Reportes: favoritos y recientes
 * separados por usuario. Datos ficticios.
 */
import { describe, expect, it } from "vitest";
import {
  alternarFavorito,
  clavePreferenciasCentro,
  guardarPreferenciasCentro,
  leerPreferenciasCentro,
  MAX_RECIENTES,
  PREFERENCIAS_VACIAS,
  registrarReciente,
  sanitizarPreferencias,
} from "../_components/centro-reportes-preferencias";

function storageFalso() {
  const datos = new Map<string, string>();
  return {
    datos,
    storage: {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => {
        datos.set(k, v);
      },
    },
  };
}

const IDS = ["a", "b", "c", "d"];

describe("SDD-0760 · favoritos y recientes por usuario", () => {
  it("usa una clave distinta por usuario, sin guardar el id crudo, y ninguna sin usuario", () => {
    const k1 = clavePreferenciasCentro("u-1");
    const k2 = clavePreferenciasCentro("u-2");
    expect(k1?.startsWith("dtd-reportes-centro-v1:")).toBe(true);
    expect(k1).not.toContain("u-1");
    expect(k2).not.toContain("u-2");
    expect(k1).not.toBe(k2);
    expect(clavePreferenciasCentro("u-1")).toBe(k1);
    expect(clavePreferenciasCentro(null)).toBeNull();
    expect(clavePreferenciasCentro("")).toBeNull();
  });

  it("dos usuarios en el mismo navegador no comparten favoritos ni recientes", () => {
    const { storage } = storageFalso();
    guardarPreferenciasCentro(
      "u-1",
      { favoritos: ["a"], recientes: ["b", "a"] },
      storage,
    );
    expect(leerPreferenciasCentro("u-1", IDS, storage)).toEqual({
      favoritos: ["a"],
      recientes: ["b", "a"],
    });
    expect(leerPreferenciasCentro("u-2", IDS, storage)).toEqual(PREFERENCIAS_VACIAS);
  });

  it("sin usuario no persiste (solo memoria)", () => {
    const { storage, datos } = storageFalso();
    const prefs = alternarFavorito(PREFERENCIAS_VACIAS, "a");
    guardarPreferenciasCentro(null, prefs, storage);
    expect(datos.size).toBe(0);
    expect(leerPreferenciasCentro(null, IDS, storage)).toEqual(PREFERENCIAS_VACIAS);
  });

  it("descarta ids desconocidos, duplicados y formatos corruptos", () => {
    expect(
      sanitizarPreferencias(
        { favoritos: ["a", "a", "fantasma", 3, "b"], recientes: ["c", "c", null, "x"] },
        IDS,
      ),
    ).toEqual({ favoritos: ["a", "b"], recientes: ["c"] });
    expect(sanitizarPreferencias(null, IDS)).toEqual(PREFERENCIAS_VACIAS);
    expect(sanitizarPreferencias("corrupto", IDS)).toEqual(PREFERENCIAS_VACIAS);
    expect(sanitizarPreferencias({ favoritos: "no-lista" }, IDS)).toEqual(PREFERENCIAS_VACIAS);

    const storage = {
      getItem: () => "{json roto",
      setItem: () => {},
    };
    expect(leerPreferenciasCentro("u-1", IDS, storage)).toEqual(PREFERENCIAS_VACIAS);
  });

  it("alterna favoritos y mueve el reciente al inicio sin duplicarlo ni pasar el tope", () => {
    let p = alternarFavorito(PREFERENCIAS_VACIAS, "a");
    expect(p.favoritos).toEqual(["a"]);
    p = alternarFavorito(p, "b");
    expect(p.favoritos).toEqual(["a", "b"]);
    p = alternarFavorito(p, "a");
    expect(p.favoritos).toEqual(["b"]);

    let r = PREFERENCIAS_VACIAS;
    for (let i = 0; i < MAX_RECIENTES + 3; i++) r = registrarReciente(r, `id-${i}`);
    expect(r.recientes).toHaveLength(MAX_RECIENTES);
    expect(r.recientes[0]).toBe(`id-${MAX_RECIENTES + 2}`);

    r = registrarReciente({ favoritos: [], recientes: ["a", "b", "c"] }, "c");
    expect(r.recientes).toEqual(["c", "a", "b"]);
  });
});
