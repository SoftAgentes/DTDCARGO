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

/**
 * Tope de píxeles de una foto que se reescribe: 50 millones. Cubre los sensores de 48 y 50 MP
 * de los teléfonos de hoy (8.160 × 6.120 = 49,9 millones), que es lo más grande que entrega
 * una cámara en su modo normal. Lo que pasa de ahí no es una foto de teléfono corriente y,
 * decodificada, ocupa más de 150 MB de memoria por imagen: se rechaza antes de decodificar.
 * (El valor por defecto de `sharp` es 268 millones.)
 */
export const MAX_PIXELES = 50_000_000;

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
 * ¿La imagen dice tener más de `MAX_PIXELES` por cuadro? Lee solo la cabecera (no decodifica).
 * Si no se puede leer, responde false: esa imagen la rechaza `quitarMetadatos` como ilegible.
 */
export async function excedePixeles(bytes: Uint8Array): Promise<boolean> {
  try {
    const { width, height } = await sharp(Buffer.from(bytes), { limitInputPixels: false }).metadata();
    return !!width && !!height && width * height > MAX_PIXELES;
  } catch {
    return false;
  }
}

/**
 * La misma imagen sin metadatos. null si el tipo no es de los que se reescriben o si
 * `sharp` no pudo leerla: lo que no se pudo revisar no se guarda.
 *
 * `failOn: "error"`: una imagen con errores de decodificación o cortada no se guarda; una
 * advertencia (por ejemplo, un EXIF mal formado, que es justo lo que se va a quitar) no la
 * tumba. `limitInputPixels`: el tope de arriba, también aquí por si alguien llama sin mirar
 * `excedePixeles` antes.
 */
export async function quitarMetadatos(bytes: Uint8Array, tipo: string): Promise<Uint8Array | null> {
  if (!TIPOS_QUE_SE_REESCRIBEN.has(tipo)) return null;
  try {
    const imagen = sharp(Buffer.from(bytes), {
      failOn: "error",
      limitInputPixels: MAX_PIXELES,
      animated: tipo === "image/webp",
    }).rotate();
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
