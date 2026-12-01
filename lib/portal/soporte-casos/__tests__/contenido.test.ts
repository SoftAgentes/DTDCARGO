// @vitest-environment node
/**
 * SDD-0719 §4.3 · El tipo real por contenido y el quitado de metadatos.
 *
 * Aceptación 9: una foto JPEG subida con ubicación GPS queda guardada sin ella.
 * NV-4: si el `sharp` de este build lee HEIC.
 */
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { BYTES_DE_CABECERA, MAX_PIXELES, excedePixeles, quitarMetadatos, tipoReal } from "../contenido";
import {
  MODELO_DEL_TELEFONO,
  ejecutable,
  heic,
  html,
  jpegConGps,
  mov,
  pngQueDice,
  mp4,
  pdf,
  pngConGps,
  tieneMetadatos,
  webm,
  webpConGps,
} from "./muestras";

describe("tipoReal · por el contenido, nunca por el nombre", () => {
  it("reconoce los nueve tipos permitidos", async () => {
    expect(await tipoReal(await jpegConGps())).toBe("image/jpeg");
    expect(await tipoReal(await pngConGps())).toBe("image/png");
    expect(await tipoReal(await webpConGps())).toBe("image/webp");
    expect(await tipoReal(heic())).toBe("image/heic");
    expect(await tipoReal(pdf())).toBe("application/pdf");
    expect(await tipoReal(mp4())).toBe("video/mp4");
    expect(await tipoReal(mov())).toBe("video/quicktime");
    expect(await tipoReal(webm())).toBe("video/webm");
  });

  it("un ejecutable es un ejecutable, se llame como se llame", async () => {
    expect(await tipoReal(ejecutable())).toBe("application/x-msdownload");
  });

  it("lo que no reconoce (texto, HTML, basura, vacío) no tiene tipo", async () => {
    expect(await tipoReal(html())).toBeNull();
    expect(await tipoReal(new Uint8Array(300))).toBeNull();
    expect(await tipoReal(new Uint8Array(0))).toBeNull();
  });

  it("le basta la cabecera: un video de 50 MB no se trae entero para saber qué es", async () => {
    const video = mp4(60_000);
    expect(await tipoReal(video.slice(0, BYTES_DE_CABECERA))).toBe("video/mp4");
  });
});

describe("quitarMetadatos · aceptación 9", () => {
  it("la muestra de partida sí lleva GPS y el modelo del teléfono", async () => {
    const foto = await jpegConGps();
    expect(await tieneMetadatos(foto)).toBe(true);
    expect(Buffer.from(foto).includes(MODELO_DEL_TELEFONO)).toBe(true);
  });

  it("un JPEG con GPS queda sin EXIF, y sigue siendo la misma imagen", async () => {
    const limpio = await quitarMetadatos(await jpegConGps(), "image/jpeg");
    expect(limpio).not.toBeNull();
    expect(await tieneMetadatos(limpio!)).toBe(false);
    const meta = await sharp(Buffer.from(limpio!)).metadata();
    expect(meta.format).toBe("jpeg");
    expect([meta.width, meta.height]).toEqual([40, 20]);
    expect(meta.exif).toBeUndefined();
    expect(meta.xmp).toBeUndefined();
    expect(meta.iptc).toBeUndefined();
  });

  it("también en PNG y en WebP", async () => {
    const png = await quitarMetadatos(await pngConGps(), "image/png");
    const webp = await quitarMetadatos(await webpConGps(), "image/webp");
    expect(await tieneMetadatos(png!)).toBe(false);
    expect(await tieneMetadatos(webp!)).toBe(false);
    expect((await sharp(Buffer.from(png!)).metadata()).format).toBe("png");
    expect((await sharp(Buffer.from(webp!)).metadata()).format).toBe("webp");
  });

  it("aplica la orientación del EXIF antes de quitarlo: la foto no queda acostada", async () => {
    const acostada = await sharp({ create: { width: 40, height: 20, channels: 3, background: { r: 0, g: 0, b: 200 } } })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    expect((await sharp(acostada).metadata()).orientation).toBe(6);
    const limpio = await quitarMetadatos(new Uint8Array(acostada), "image/jpeg");
    const meta = await sharp(Buffer.from(limpio!)).metadata();
    expect([meta.width, meta.height]).toEqual([20, 40]);
    expect(meta.orientation).toBeUndefined();
  });

  it("una imagen que no se puede leer no se guarda: devuelve null", async () => {
    const rota = (await jpegConGps()).slice(0, 60);
    expect(await quitarMetadatos(rota, "image/jpeg")).toBeNull();
    expect(await quitarMetadatos(ejecutable(), "image/jpeg")).toBeNull();
  });

  it("PDF, video y HEIC no se reescriben: se guardan como llegaron", async () => {
    expect(await quitarMetadatos(pdf(), "application/pdf")).toBeNull();
    expect(await quitarMetadatos(mp4(), "video/mp4")).toBeNull();
    expect(await quitarMetadatos(heic(), "image/heic")).toBeNull();
  });
});

describe("tope de píxeles (revisión de la PR #871)", () => {
  it("es de 50 millones: cabe un sensor de 50 MP de teléfono (8.160 × 6.120)", () => {
    expect(MAX_PIXELES).toBe(50_000_000);
    expect(8160 * 6120).toBeLessThanOrEqual(MAX_PIXELES);
  });

  it("se mide en la cabecera, sin decodificar: 10.000 × 6.000 se pasa, 8.000 × 6.000 no", async () => {
    expect(await excedePixeles(await pngQueDice(10_000, 6_000))).toBe(true);
    expect(await excedePixeles(await pngQueDice(8_000, 6_000))).toBe(false);
    expect(await excedePixeles(await jpegConGps())).toBe(false);
    expect(await excedePixeles(ejecutable())).toBe(false);
  });

  it("y quitarMetadatos tampoco decodifica una que se pase: devuelve null", async () => {
    expect(await quitarMetadatos(await pngQueDice(10_000, 6_000), "image/png")).toBeNull();
  });
});

describe("NV-4 · ¿el sharp de este build lee HEIC?", () => {
  // Lo que se mide es la capacidad que declara el build: el libheif que trae sharp ya
  // compilado solo decodifica AV1 (AVIF), no HEVC, que es el códec de un HEIC de iPhone.
  // NO se midió con una foto HEIC real: no hay ninguna en el repo y este build no puede
  // generar una. Si esta prueba cambia de resultado, HEIC puede pasar a reescribirse.
  it("declara AVIF como el único formato de la familia HEIF que lee: HEIC no", () => {
    expect(sharp.format.heif.input.fileSuffix).toEqual([".avif"]);
  });

  it("y con una cabecera HEIC falla en vez de leerla", async () => {
    await expect(sharp(Buffer.from(heic())).metadata()).rejects.toThrow();
  });
});
