/**
 * SDD-0719 · Archivos de muestra para las pruebas, armados en memoria: ninguno sale de una
 * persona ni se guarda en el repo.
 */
import sharp from "sharp";
import { crc32 } from "node:zlib";

function ftyp(marca: string, compatibles: string[]): Uint8Array {
  const b = Buffer.alloc(16 + compatibles.length * 4 + 64);
  b.writeUInt32BE(16 + compatibles.length * 4, 0);
  b.write("ftyp", 4, "latin1");
  b.write(marca, 8, "latin1");
  compatibles.forEach((c, i) => b.write(c, 16 + i * 4, "latin1"));
  return new Uint8Array(b);
}

const rellenar = (cabeza: Uint8Array, peso?: number): Uint8Array => {
  if (!peso || peso <= cabeza.length) return cabeza;
  const salida = new Uint8Array(peso);
  salida.set(cabeza, 0);
  return salida;
};

/** Marca que solo existe en los metadatos de las fotos de muestra. */
export const MODELO_DEL_TELEFONO = "TelefonoSintetico";

const EXIF_CON_GPS = {
  IFD0: { Model: MODELO_DEL_TELEFONO },
  IFD3: { GPSLatitudeRef: "N", GPSLatitude: "10/1 30/1 0/1", GPSLongitudeRef: "W", GPSLongitude: "66/1 54/1 0/1" },
};

const lienzo = () => sharp({ create: { width: 40, height: 20, channels: 3, background: { r: 200, g: 30, b: 30 } } });

/** Un JPEG con ubicación GPS y modelo de teléfono en su EXIF, como el de una cámara. */
export async function jpegConGps(): Promise<Uint8Array> {
  return new Uint8Array(await lienzo().jpeg().withExif(EXIF_CON_GPS).toBuffer());
}
export async function pngConGps(): Promise<Uint8Array> {
  return new Uint8Array(await lienzo().png().withExif(EXIF_CON_GPS).toBuffer());
}
export async function webpConGps(): Promise<Uint8Array> {
  return new Uint8Array(await lienzo().webp().withExif(EXIF_CON_GPS).toBuffer());
}

/**
 * Un PNG cuya cabecera dice `ancho × alto` píxeles. Solo la cabecera es coherente (el CRC
 * del IHDR se recalcula): sirve para probar el tope de píxeles sin armar una imagen enorme
 * en memoria, que es justo lo que el tope evita.
 */
export async function pngQueDice(ancho: number, alto: number): Promise<Uint8Array> {
  const b = Buffer.from(await lienzo().png().toBuffer());
  // Firma (8) · largo (4) · «IHDR» (4) · ancho (4) · alto (4) · … · CRC al final del bloque.
  b.writeUInt32BE(ancho, 16);
  b.writeUInt32BE(alto, 20);
  const largo = b.readUInt32BE(8);
  b.writeUInt32BE(crc32(b.subarray(12, 16 + largo)) >>> 0, 16 + largo);
  return new Uint8Array(b);
}

/** ¿Los bytes llevan EXIF o el modelo del teléfono? */
export async function tieneMetadatos(bytes: Uint8Array): Promise<boolean> {
  const meta = await sharp(Buffer.from(bytes)).metadata();
  return !!meta.exif || Buffer.from(bytes).includes(MODELO_DEL_TELEFONO);
}

export const pdf = (peso?: number) => rellenar(new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n"), peso);
export const mp4 = (peso?: number) => rellenar(ftyp("isom", ["isom", "mp42"]), peso);
export const mov = (peso?: number) => rellenar(ftyp("qt  ", ["qt  "]), peso);
export const webm = (peso?: number) =>
  rellenar(new Uint8Array(Buffer.concat([Buffer.from("1A45DFA3874282847765626D", "hex"), Buffer.alloc(64)])), peso);
/** La cabecera de un HEIC (lo que graba un iPhone). No es una foto completa: sirve para reconocer el tipo. */
export const heic = (peso?: number) => rellenar(ftyp("heic", ["mif1", "heic"]), peso);
/** Un ejecutable de Windows: lo que alguien subiría renombrado a `.jpg`. */
export const ejecutable = (peso?: number) => rellenar(new Uint8Array(Buffer.concat([Buffer.from("MZ"), Buffer.alloc(200)])), peso);
export const html = () => new TextEncoder().encode("<html><script>alert(1)</script></html>");
