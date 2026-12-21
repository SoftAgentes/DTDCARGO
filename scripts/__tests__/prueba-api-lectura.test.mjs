// @vitest-environment node
import { describe, expect, it } from "vitest";
import { probarApi, sinSecreto } from "../prueba-api-lectura.mjs";

const TOKEN = `dtd_ro_${"a".repeat(48)}`;
const PAGINA = {
  data: [],
  pagination: { limit: 1, has_more: false, next_cursor: null },
};

function fakeFetch(overrides = {}) {
  return async (url, init = {}) => {
    const ruta = new URL(url).pathname.replace(/^\/api\/v1/, "");
    const metodo = init.method ?? "GET";
    const clave = `${metodo} ${ruta}${init.headers?.authorization ? " con-llave" : " sin-llave"}`;
    const respuesta = overrides[clave] ?? (() => ({ status: 200, body: {} }));
    const { status, body } = respuesta();
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  };
}

const base = () => ({
  "GET /me sin-llave": () => ({ status: 401, body: { error: "falta" } }),
  "GET /me con-llave": () => ({ status: 200, body: { ok: true, rol: "viewer" } }),
  "GET /shipments con-llave": () => ({ status: 200, body: PAGINA }),
  "GET /containers con-llave": () => ({ status: 200, body: PAGINA }),
  "GET /clients con-llave": () => ({ status: 200, body: PAGINA }),
  "GET /preorders con-llave": () => ({ status: 200, body: PAGINA }),
  "GET /reports con-llave": () => ({ status: 200, body: { shipments: { total: 0 } } }),
  "POST /shipments con-llave": () => ({ status: 403, body: { error: "solo lectura" } }),
  "GET /admin con-llave": () => ({ status: 403, body: { error: "sin administración" } }),
});

describe("SDD-0720 · prueba viva de la API de lectura", () => {
  it("pasa cuando la API responde lo esperado y nunca devuelve la llave en el resultado", async () => {
    const r = await probarApi({
      baseUrl: "https://dtdcargo.com/api/v1/",
      apiKey: TOKEN,
      fetchImpl: fakeFetch(base()),
    });
    expect(r.ok).toBe(true);
    expect(r.chequeos).toHaveLength(9);
    expect(JSON.stringify(r)).not.toContain(TOKEN);
  });

  it("falla si POST deja de estar denegado o si /admin responde 200", async () => {
    const r1 = await probarApi({
      baseUrl: "https://dtdcargo.com/api/v1",
      apiKey: TOKEN,
      fetchImpl: fakeFetch({
        ...base(),
        "POST /shipments con-llave": () => ({ status: 201, body: { ok: true } }),
      }),
    });
    expect(r1.ok).toBe(false);

    const r2 = await probarApi({
      baseUrl: "https://dtdcargo.com/api/v1",
      apiKey: TOKEN,
      fetchImpl: fakeFetch({
        ...base(),
        "GET /admin con-llave": () => ({ status: 200, body: {} }),
      }),
    });
    expect(r2.ok).toBe(false);
  });

  it("falla si /me sin llave no da 401 o si la lista no trae paginación", async () => {
    const sin401 = await probarApi({
      baseUrl: "https://dtdcargo.com/api/v1",
      apiKey: TOKEN,
      fetchImpl: fakeFetch({
        ...base(),
        "GET /me sin-llave": () => ({ status: 200, body: {} }),
      }),
    });
    expect(sin401.ok).toBe(false);

    const sinPag = await probarApi({
      baseUrl: "https://dtdcargo.com/api/v1",
      apiKey: TOKEN,
      fetchImpl: fakeFetch({
        ...base(),
        "GET /shipments con-llave": () => ({ status: 200, body: { data: [] } }),
      }),
    });
    expect(sinPag.ok).toBe(false);
  });

  it("sin llave devuelve configuración inválida sin hacer llamadas", async () => {
    let llamo = false;
    const r = await probarApi({
      apiKey: "",
      fetchImpl: async () => {
        llamo = true;
        throw new Error("no debe llamar");
      },
    });
    expect(r).toMatchObject({ ok: false, configuracion: true });
    expect(llamo).toBe(false);
  });

  it("oculta la llave si apareciera en un texto", () => {
    expect(sinSecreto(`error con ${TOKEN} dentro`, TOKEN)).toBe("error con [llave oculta] dentro");
  });
});
