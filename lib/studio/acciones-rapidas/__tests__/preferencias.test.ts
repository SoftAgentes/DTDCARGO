import { describe, expect, it } from "vitest";
import {
  ACCIONES_RAPIDAS_METADATA_KEY,
  MAX_ACCIONES_GUARDADAS,
  accionesVisibles,
  favoritosVisibles,
  leerPreferenciasAccionesRapidas,
  resolverPreferenciasAccionesRapidas,
  validarPreferenciasAccionesRapidas,
  type AccionesRapidasServidor,
} from "../preferencias";
import {
  ACCIONES_RAPIDAS,
  PANTALLAS_FAVORITAS,
  type AccionRapidaDef,
  type PantallaFavoritaDef,
} from "../catalogo";

const SERVIDOR: AccionesRapidasServidor = {
  acciones: ACCIONES_RAPIDAS as AccionRapidaDef[],
  favoritos: PANTALLAS_FAVORITAS as PantallaFavoritaDef[],
  porDefecto: ["cliente-nuevo", "recepcion-cn", "consolidado"],
};

describe("validarPreferenciasAccionesRapidas · validación estricta del payload", () => {
  it("acepta un payload compacto con ids del catálogo", () => {
    const entrada = { acciones: ["cliente-nuevo", "recepcion-cn"], favoritos: ["cartera-por-vencer"] };
    expect(validarPreferenciasAccionesRapidas(entrada)).toEqual(entrada);
  });

  it("acepta listas vacías", () => {
    expect(validarPreferenciasAccionesRapidas({ acciones: [], favoritos: [] })).toEqual({
      acciones: [],
      favoritos: [],
    });
  });

  it("descarta campos de más y devuelve sólo el payload compacto", () => {
    expect(
      validarPreferenciasAccionesRapidas({
        acciones: ["cliente-nuevo"],
        favoritos: [],
        role: "admin",
      }),
    ).toEqual({ acciones: ["cliente-nuevo"], favoritos: [] });
  });

  it.each([
    ["id de acción desconocido", { acciones: ["inventada"], favoritos: [] }],
    ["id de favorito desconocido", { acciones: [], favoritos: ["inventada"] }],
    ["duplicados en acciones", { acciones: ["cliente-nuevo", "cliente-nuevo"], favoritos: [] }],
    ["duplicados en favoritos", { acciones: [], favoritos: ["estimados", "estimados"] }],
    ["acciones no es arreglo", { acciones: "cliente-nuevo", favoritos: [] }],
    ["favoritos con número", { acciones: [], favoritos: [1] }],
    ["null", null],
    ["string", "cliente-nuevo"],
    ["arreglo", []],
  ])("rechaza %s", (_nombre, entrada) => {
    expect(validarPreferenciasAccionesRapidas(entrada)).toBeNull();
  });

  it("rechaza más acciones que el tope", () => {
    const muchas = Array.from({ length: MAX_ACCIONES_GUARDADAS + 1 }, () => "nuevo-gasto");
    expect(validarPreferenciasAccionesRapidas({ acciones: muchas, favoritos: [] })).toBeNull();
  });
});

describe("leerPreferenciasAccionesRapidas · lectura defensiva del metadata", () => {
  it("lee studio_shortcuts y descarta ids que ya no existen", () => {
    const metadata = {
      [ACCIONES_RAPIDAS_METADATA_KEY]: {
        acciones: ["cliente-nuevo", "ya-no-existe", "cliente-nuevo"],
        favoritos: ["estimados", "favorito-viejo"],
      },
    };
    expect(leerPreferenciasAccionesRapidas(metadata)).toEqual({
      acciones: ["cliente-nuevo"],
      favoritos: ["estimados"],
    });
  });

  it("devuelve null si falta la clave o la forma es inválida", () => {
    expect(leerPreferenciasAccionesRapidas({})).toBeNull();
    expect(leerPreferenciasAccionesRapidas(null)).toBeNull();
    expect(leerPreferenciasAccionesRapidas({ studio_shortcuts: "x" })).toBeNull();
    expect(leerPreferenciasAccionesRapidas({ studio_shortcuts: { acciones: ["cliente-nuevo"] } })).toBeNull();
  });

  it("conserva una lista vacía guardada a propósito", () => {
    expect(leerPreferenciasAccionesRapidas({ studio_shortcuts: { acciones: [], favoritos: [] } })).toEqual({
      acciones: [],
      favoritos: [],
    });
  });
});

describe("resolverPreferenciasAccionesRapidas · nunca concede acceso", () => {
  const soloCliente: AccionesRapidasServidor = {
    acciones: [ACCIONES_RAPIDAS.find((a) => a.id === "cliente-nuevo")!],
    favoritos: [PANTALLAS_FAVORITAS.find((f) => f.id === "estimados")!],
    porDefecto: ["cliente-nuevo", "recepcion-cn"],
  };

  it("sin preferencias guardadas usa el default del rol filtrado por disponibles", () => {
    expect(resolverPreferenciasAccionesRapidas(soloCliente, null)).toEqual({
      acciones: ["cliente-nuevo"],
      favoritos: [],
    });
  });

  it("una preferencia guardada con una acción sin permiso no la muestra", () => {
    const guardadas = {
      acciones: ["pago-proveedor", "cliente-nuevo"],
      favoritos: ["cartera-por-vencer", "estimados"],
    };
    expect(resolverPreferenciasAccionesRapidas(soloCliente, guardadas)).toEqual({
      acciones: ["cliente-nuevo"],
      favoritos: ["estimados"],
    });
  });

  it("una lista guardada vacía se respeta (no vuelve al default)", () => {
    expect(resolverPreferenciasAccionesRapidas(soloCliente, { acciones: [], favoritos: [] })).toEqual({
      acciones: [],
      favoritos: [],
    });
  });

  it("accionesVisibles y favoritosVisibles conservan el orden guardado", () => {
    const prefs = { acciones: ["consolidado", "cliente-nuevo"], favoritos: ["embarques-sin-facturar", "estimados"] };
    expect(accionesVisibles(SERVIDOR, prefs).map((a) => a.id)).toEqual(["consolidado", "cliente-nuevo"]);
    expect(favoritosVisibles(SERVIDOR, prefs).map((f) => f.id)).toEqual([
      "embarques-sin-facturar", "estimados",
    ]);
  });
});
