// @vitest-environment node
/**
 * SDD-0719 (PR D) · `adjuntos.ts`: lo que se lee de un adjunto de Chatwoot, la descarga acotada al
 * origen de Chatwoot y por tope de bytes, la revisión por tipo real y el texto de la nota.
 */
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  conTurnoDeVideo,
  descargarDeChatwoot,
  TIMEOUT_DESCARGA_MS,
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

describe("descargarDeChatwoot (revisión de la #872)", () => {
  it("otro puerto es otro origen, y una redirección al mismo host por otro puerto no se sigue", async () => {
    const espia = servir({ [`${ORIGEN}/r`]: () => new Response(null, { status: 302, headers: { location: "https://chat.ejemplo.test:8443/x" } }) });
    expect(await descargarDeChatwoot(ORIGEN, "https://chat.ejemplo.test:8443/x")).toEqual({ ok: false, motivo: "origen" });
    expect(espia).not.toHaveBeenCalled();
    expect(await descargarDeChatwoot(ORIGEN, `${ORIGEN}/r`)).toEqual({ ok: false, motivo: "origen" });
    expect(espia).toHaveBeenCalledTimes(1);
  });

  it("3xx sin Location y 4xx son definitivos; 408, 429 y 5xx, transitorios", async () => {
    servir({
      [`${ORIGEN}/a`]: () => new Response(null, { status: 302 }),
      [`${ORIGEN}/b`]: () => new Response("x", { status: 403 }),
      [`${ORIGEN}/c`]: () => new Response("x", { status: 429 }),
      [`${ORIGEN}/d`]: () => new Response("x", { status: 408 }),
    });
    expect(await descargarDeChatwoot(ORIGEN, `${ORIGEN}/a`)).toEqual({ ok: false, motivo: "origen" });
    expect(await descargarDeChatwoot(ORIGEN, `${ORIGEN}/b`)).toEqual({ ok: false, motivo: "rechazado" });
    expect(await descargarDeChatwoot(ORIGEN, `${ORIGEN}/c`)).toEqual({ ok: false, error: "http_429" });
    expect(await descargarDeChatwoot(ORIGEN, `${ORIGEN}/d`)).toEqual({ ok: false, error: "http_408" });
  });

  it(`corta a los ${TIMEOUT_DESCARGA_MS / 1000} s con la señal del fetch: «tiempo», que cuenta como intento`, async () => {
    vi.useFakeTimers();
    try {
      let senal: AbortSignal | undefined;
      vi.stubGlobal("fetch", vi.fn((_u: unknown, init?: RequestInit) => {
        senal = init?.signal ?? undefined;
        return new Promise<Response>((_r, rechazar) => senal?.addEventListener("abort", () => rechazar(new DOMException("abortado", "AbortError"))));
      }));
      const p = descargarDeChatwoot(ORIGEN, `${ORIGEN}/lento`);
      await vi.advanceTimersByTimeAsync(TIMEOUT_DESCARGA_MS - 1);
      expect(senal?.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(senal?.aborted).toBe(true);
      expect(await p).toEqual({ ok: false, error: "tiempo" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("con un plazo más corto que el tiempo de descarga, el corte es «sin_tiempo» (no cuenta)", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal("fetch", vi.fn((_u: unknown, init?: RequestInit) =>
        new Promise<Response>((_r, rechazar) => init?.signal?.addEventListener("abort", () => rechazar(new DOMException("abortado", "AbortError")))),
      ));
      const p = descargarDeChatwoot(ORIGEN, `${ORIGEN}/lento`, 1000, { hasta: Date.now() + 5_000 });
      await vi.advanceTimersByTimeAsync(5_000);
      expect(await p).toEqual({ ok: false, error: "sin_tiempo" });
      // Sin plazo por delante, ni empieza.
      expect(await descargarDeChatwoot(ORIGEN, `${ORIGEN}/x`, 1000, { hasta: Date.now() })).toEqual({ ok: false, error: "sin_tiempo" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("un largo declarado que miente no rompe la lectura (de más y de menos)", async () => {
    const cuerpo = (n: number) =>
      new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(new Uint8Array(n).fill(1));
          c.enqueue(new Uint8Array(n).fill(2));
          c.close();
        },
      });
    servir({
      [`${ORIGEN}/menos`]: () => new Response(cuerpo(10), { headers: { "content-length": "15" } }),
      [`${ORIGEN}/mas`]: () => new Response(cuerpo(10), { headers: { "content-length": "50" } }),
    });
    const menos = await descargarDeChatwoot(ORIGEN, `${ORIGEN}/menos`);
    const mas = await descargarDeChatwoot(ORIGEN, `${ORIGEN}/mas`);
    const esperado = new Uint8Array([...new Array(10).fill(1), ...new Array(10).fill(2)]);
    expect(menos.ok && menos.bytes).toEqual(esperado);
    expect(mas.ok && mas.bytes).toEqual(esperado);
  });
});

describe("conTurnoDeVideo", () => {
  it("lo que trae video va de a uno, aunque falle; lo demás no espera", async () => {
    const orden: string[] = [];
    let soltar!: () => void;
    const espera = new Promise<void>((r) => (soltar = r));
    const a = conTurnoDeVideo(true, async () => {
      orden.push("a");
      await espera;
      throw new Error("falla a");
    });
    const b = conTurnoDeVideo(true, async () => orden.push("b"));
    const c = conTurnoDeVideo(false, async () => orden.push("c"));
    await c;
    await new Promise((r) => setTimeout(r, 0));
    // b espera a que termine a; c no esperó a nadie.
    expect([...orden].sort()).toEqual(["a", "c"]);
    soltar();
    await expect(a).rejects.toThrow("falla a");
    await b;
    expect(orden.at(-1)).toBe("b");
  });
});
