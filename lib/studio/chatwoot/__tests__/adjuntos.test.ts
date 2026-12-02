// @vitest-environment node
/**
 * SDD-0719 (PR D) · `adjuntos.ts`: lo que se lee de un adjunto de Chatwoot, la descarga acotada al
 * origen de Chatwoot y por tope de bytes, la revisión por tipo real y el texto de la nota.
 */
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  descargarDeChatwoot,
  descarteSinDescargar,
  interpretarAdjuntos,
  MAX_REDIRECCIONES,
  notaArchivoNoEntregado,
  revisarDescargado,
} from "../adjuntos";

const ORIGEN = "https://chat.ejemplo.test";

afterEach(() => vi.unstubAllGlobals());

function servir(rutas: Record<string, () => Response>) {
  const espia = vi.fn(async (u: unknown) => {
    const r = rutas[u instanceof URL ? u.href : String(u)];
    if (!r) throw new TypeError("red");
    return r();
  });
  vi.stubGlobal("fetch", espia);
  return espia;
}

describe("interpretarAdjuntos", () => {
  it("toma id, file_type, data_url y file_size; descarta lo que no tiene id", () => {
    expect(
      interpretarAdjuntos([
        { id: 5, file_type: "image", data_url: `${ORIGEN}/x`, file_size: 10, extension: "jpg" },
        { id: "x" },
        { id: 6, file_type: "location", data_url: "" },
      ]),
    ).toEqual([
      { id: 5, tipo: "image", url: `${ORIGEN}/x`, peso: 10 },
      { id: 6, tipo: "location", url: null, peso: null },
    ]);
    expect(interpretarAdjuntos(undefined)).toEqual([]);
  });
});

describe("notaArchivoNoEntregado", () => {
  it("dice el motivo y lo permitido", () => {
    expect(notaArchivoNoEntregado("tipo")).toBe(
      "Este archivo no le llegó al cliente: su tipo no se admite. Los permitidos son fotos, PDF y video de hasta 50 MB.",
    );
  });
});

describe("descarteSinDescargar", () => {
  it("audio, ubicación o sin URL: tipo; más de 50 MB declarados: peso", () => {
    expect(descarteSinDescargar({ id: 1, tipo: "audio", url: `${ORIGEN}/a`, peso: 1 })).toBe("tipo");
    expect(descarteSinDescargar({ id: 1, tipo: "image", url: null, peso: 1 })).toBe("tipo");
    expect(descarteSinDescargar({ id: 1, tipo: "video", url: `${ORIGEN}/v`, peso: 52_428_801 })).toBe("peso_video");
    expect(descarteSinDescargar({ id: 1, tipo: "file", url: `${ORIGEN}/f`, peso: null })).toBeNull();
  });
});

describe("descargarDeChatwoot", () => {
  it("lee del origen y saca el nombre del final de la URL", async () => {
    servir({ [`${ORIGEN}/b/caja%20rota.png`]: () => new Response(new Uint8Array([1, 2, 3])) });
    expect(await descargarDeChatwoot(ORIGEN, `${ORIGEN}/b/caja%20rota.png`)).toEqual({ ok: true, bytes: new Uint8Array([1, 2, 3]), nombre: "caja rota.png" });
  });

  it("otro origen, http en vez de https o credenciales en la URL: no se pide nada", async () => {
    const espia = servir({});
    for (const url of ["https://otro.test/x", "http://chat.ejemplo.test/x", "https://u:p@chat.ejemplo.test/x", "no es una url"]) {
      expect(await descargarDeChatwoot(ORIGEN, url)).toEqual({ ok: false, motivo: "origen" });
    }
    expect(espia).not.toHaveBeenCalled();
  });

  it(`sigue hasta ${MAX_REDIRECCIONES} redirecciones del mismo origen y no más`, async () => {
    const rutas: Record<string, () => Response> = {};
    for (let i = 0; i <= MAX_REDIRECCIONES + 1; i += 1) {
      rutas[`${ORIGEN}/r${i}`] = () => new Response(null, { status: 302, headers: { location: `/r${i + 1}` } });
    }
    servir(rutas);
    expect(await descargarDeChatwoot(ORIGEN, `${ORIGEN}/r0`)).toEqual({ ok: false, motivo: "origen" });
  });

  it("corta mientras lee si pasa del tope, aunque no diga el largo", async () => {
    const cuerpo = new ReadableStream<Uint8Array>({
      start(c) {
        for (let i = 0; i < 4; i += 1) c.enqueue(new Uint8Array(400));
        c.close();
      },
    });
    servir({ [`${ORIGEN}/v`]: () => new Response(cuerpo) });
    expect(await descargarDeChatwoot(ORIGEN, `${ORIGEN}/v`, 1000)).toEqual({ ok: false, motivo: "peso_video" });
  });

  it("un 5xx es transitorio; un 404, definitivo", async () => {
    servir({ [`${ORIGEN}/a`]: () => new Response("x", { status: 502 }), [`${ORIGEN}/b`]: () => new Response("x", { status: 404 }) });
    expect(await descargarDeChatwoot(ORIGEN, `${ORIGEN}/a`)).toEqual({ ok: false, error: "http_502" });
    expect(await descargarDeChatwoot(ORIGEN, `${ORIGEN}/b`)).toEqual({ ok: false, motivo: "no_disponible" });
  });
});

describe("revisarDescargado", () => {
  it("una foto JPEG queda sin EXIF y con su clase", async () => {
    const jpeg = new Uint8Array(
      await sharp({ create: { width: 3, height: 3, channels: 3, background: "#abcdef" } })
        .jpeg()
        .withExif({ IFD0: { Make: "TelefonoSintetico" } })
        .toBuffer(),
    );
    expect((await sharp(Buffer.from(jpeg)).metadata()).exif).toBeDefined();
    const r = await revisarDescargado(jpeg, "foto.jpeg");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.archivo).toMatchObject({ tipo: "image/jpeg", clase: "foto", ext: "jpg", nombre: "foto.jpeg" });
    expect((await sharp(Buffer.from(r.archivo.bytes)).metadata()).exif).toBeUndefined();
  });

  it("por el contenido, no por el nombre: un texto llamado .png no entra", async () => {
    expect(await revisarDescargado(new TextEncoder().encode("hola, no soy una imagen"), "x.png")).toEqual({ ok: false, motivo: "tipo" });
  });

  it("vacío, ilegible y nombre por defecto", async () => {
    expect(await revisarDescargado(new Uint8Array(0), "x")).toEqual({ ok: false, motivo: "vacio" });
    // Un PNG cortado: la cabecera dice PNG, pero `sharp` no lo puede leer entero.
    const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#102030" } }).png().toBuffer();
    const pngRoto = new Uint8Array(png.subarray(0, 60));
    expect(await revisarDescargado(pngRoto, null)).toEqual({ ok: false, motivo: "ilegible" });
    const pdf = new TextEncoder().encode("%PDF-1.4\n%%EOF\n");
    const r = await revisarDescargado(pdf, null);
    expect(r.ok && r.archivo.nombre).toBe("archivo.pdf");
  });
});
