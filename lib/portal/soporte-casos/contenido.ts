/**
 * SDD-0719 §4.3 · Lo que el servidor mira DENTRO de un archivo antes de aceptarlo.
 *
 *   1. El tipo real, por el contenido (`file-type`). Nunca por la extensión ni por el tipo
 *      que dijo el navegador.
 *   2. En JPEG, PNG y WebP, la imagen se vuelve a escribir con `sharp`, que por defecto no
 *      copia ningún metadato: se van el EXIF (ubicación GPS, modelo del teléfono, fecha), el
 *      XMP y el IPTC. Antes de quitar el EXIF se aplica su orientación, para que la foto no
 *      quede acostada.
 *
 * HEIC y HEIF NO se reescriben (NV-4 de la spec, medido en `__tests__/contenido.test.ts`): el
 * `sharp` de este build trae libheif solo con AV1, así que lee AVIF y no HEVC, que es lo que
 * graba un iPhone. Esas fotos se guardan como llegaron, con sus metadatos. PDF y video
 * tampoco se tocan.
 *
 * Solo servidor.
 */
import { fileTypeFromBuffer } from "file-type";
import sharp from "sharp";
import { TIPOS_QUE_SE_REESCRIBEN } from "./archivos";

/** Bytes del principio que hacen falta para reconocer cualquiera de los nueve tipos. */
export const BYTES_DE_CABECERA = 4100;

/** El tipo real del contenido, o null si no se reconoce. */
export async function tipoReal(bytes: Uint8Array): Promise<string | null> {
  try {
    const detectado = await fileTypeFromBuffer(bytes);
    return detectado?.mime ?? null;
  } catch {
    return null;
  }
}

/**
 * La misma imagen sin metadatos. null si el tipo no es de los que se reescriben o si
 * `sharp` no pudo leerla: lo que no se pudo revisar no se guarda.
 */
export async function quitarMetadatos(bytes: Uint8Array, tipo: string): Promise<Uint8Array | null> {
  if (!TIPOS_QUE_SE_REESCRIBEN.has(tipo)) return null;
  try {
    const imagen = sharp(Buffer.from(bytes), { failOn: "error", animated: tipo === "image/webp" }).rotate();
    const salida =
      tipo === "image/jpeg"
        ? await imagen.jpeg({ quality: 90 }).toBuffer()
        : tipo === "image/png"
          ? await imagen.png().toBuffer()
          : await imagen.webp({ quality: 90 }).toBuffer();
    return salida.length > 0 ? new Uint8Array(salida) : null;
  } catch {
    return null;
  }
}
