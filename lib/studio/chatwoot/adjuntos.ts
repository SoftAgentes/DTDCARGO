import "server-only";

import { randomUUID } from "node:crypto";

import { revisarArchivo, nombreSeguro, TIPOS_QUE_SE_REESCRIBEN, TOPE_VIDEO, type ClaseArchivo } from "@/lib/portal/soporte-casos/archivos";
import { excedePixeles, quitarMetadatos, tipoReal } from "@/lib/portal/soporte-casos/contenido";
import type { DepositoAdjuntos } from "@/lib/portal/soporte-casos/deposito";

/**
 * Los archivos de un caso entre el portal y Chatwoot (SDD-0719 §4.4 y §4.5).
 *
 *   · Vuelta: un adjunto que el equipo manda desde Chatwoot se descarga SOLO del origen de Chatwoot
 *     configurado (`cfg.origin`), sin seguir redirecciones a otro origen y con un tope de bytes
 *     mientras se lee (50 MB). Después pasa por la misma revisión que un archivo del portal (PR C):
 *     tipo real por el contenido, tipos y topes de `archivos.ts`, y las fotos que `sharp` puede
 *     reescribir quedan sin metadatos.
 *   · Lo que no entra no se entrega: queda una nota privada en Chatwoot con el motivo (§4.5).
 *
 * Lo que dice Chatwoot 4.20.1 de un adjunto (leído en su código, `Attachment#push_event_data` y
 * `#file_metadata`; NV-3 se confirma en el smoke): `id`, `file_type` (`image`, `audio`, `video`,
 * `file`, …), `data_url` (la URL de ActiveStorage, que responde con una redirección al archivo en el
 * mismo host), `file_size` y `extension`. El nombre del archivo no viene: sale del final de la URL.
 *
 * En los logs, solo códigos: ni nombres, ni rutas, ni URL.
 */

/** Un adjunto de un mensaje de Chatwoot, reducido a lo que la vuelta necesita. */
export interface AdjuntoChatwoot {
  id: number;
  /** `file_type` de Chatwoot: image, audio, video, file, location, … */
  tipo: string | null;
  url: string | null;
  /** `file_size` en bytes, si vino. Solo sirve para no descargar lo que de entrada no cabe. */
  peso: number | null;
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const entero = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) && v > 0 && v <= Number.MAX_SAFE_INTEGER ? v : null;

/** `attachments` de un mensaje (webhook o API de cuenta) → los adjuntos con id. */
export function interpretarAdjuntos(raw: unknown): AdjuntoChatwoot[] {
  if (!Array.isArray(raw)) return [];
  const out: AdjuntoChatwoot[] = [];
  for (const item of raw) {
    const a = obj(item);
    const id = entero(a?.id);
    if (!a || id === null) continue;
    out.push({
      id,
      tipo: typeof a.file_type === "string" ? a.file_type : null,
      url: typeof a.data_url === "string" && a.data_url !== "" ? a.data_url : null,
      peso: typeof a.file_size === "number" && Number.isFinite(a.file_size) && a.file_size >= 0 ? a.file_size : null,
    });
  }
  return out;
}

/** Por qué un archivo del equipo no le llegó al cliente. */
export type MotivoEquipo =
  | "tipo"
  | "peso_foto"
  | "peso_video"
  | "vacio"
  | "demasiados"
  | "videos"
  | "ilegible"
  | "pixeles"
  | "origen"
  | "no_disponible";

const MOTIVOS: Readonly<Record<MotivoEquipo, string>> = {
  tipo: "su tipo no se admite",
  peso_foto: "pesa más de 10 MB",
  peso_video: "pesa más de 50 MB",
  vacio: "está vacío",
  demasiados: "un mensaje lleva hasta 5 archivos",
  videos: "un mensaje lleva un solo video",
  ilegible: "no se pudo leer la imagen",
  pixeles: "la imagen pasa de 50 megapíxeles",
  origen: "no se pudo descargar de Chatwoot",
  no_disponible: "ya no está en Chatwoot",
};

/** La nota privada que queda en Chatwoot cuando un archivo no se entregó (§4.5). */
export function notaArchivoNoEntregado(motivo: MotivoEquipo): string {
  return `Este archivo no le llegó al cliente: ${MOTIVOS[motivo]}. Los permitidos son fotos, PDF y video de hasta 50 MB.`;
}

/** Los `file_type` de Chatwoot que pueden ser una foto, un PDF o un video. Lo demás no se descarga. */
const TIPOS_CHATWOOT_DESCARGABLES: ReadonlySet<string> = new Set(["image", "video", "file"]);

export const MAX_REDIRECCIONES = 3;
const TIMEOUT_DESCARGA_MS = 45_000;

export type Descarga =
  | { ok: true; bytes: Uint8Array; nombre: string | null }
  | { ok: false; motivo: MotivoEquipo }
  | { ok: false; error: string };

/** El nombre del archivo, del final de la ruta de la URL (ActiveStorage lo pone ahí). */
function nombreDeUrl(url: URL): string | null {
  const ultimo = url.pathname.split("/").pop() ?? "";
  try {
    const nombre = decodeURIComponent(ultimo);
    return nombre.trim() === "" ? null : nombre;
  } catch {
    return null;
  }
}

/** Lee el cuerpo sin pasar de `tope` bytes. null si pasó. */
async function leerConTope(respuesta: Response, tope: number): Promise<Uint8Array | null> {
  const lector = respuesta.body?.getReader();
  if (!lector) return new Uint8Array(0);
  const partes: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      if (!value) continue;
      total += value.length;
      if (total > tope) return null;
      partes.push(value);
    }
  } finally {
    await lector.cancel().catch(() => {});
  }
  const salida = new Uint8Array(total);
  let puesto = 0;
  for (const parte of partes) {
    salida.set(parte, puesto);
    puesto += parte.length;
  }
  return salida;
}

/**
 * Descarga un adjunto de Chatwoot. Solo de `origen` (el de `cfg.origin`): la URL y cada redirección
 * tienen que quedarse en él; hasta `MAX_REDIRECCIONES`. Sin el token de la cuenta: la URL de
 * ActiveStorage va firmada y no pide sesión (por lectura del código; NV-3, smoke).
 *
 *   · `{ ok: false, motivo }`: no se va a poder nunca (otro origen, más pesado que el tope, ya no
 *     está). Se informa con la nota y no se reintenta.
 *   · `{ ok: false, error }`: la red o Chatwoot fallaron. Quien llama lanza y el evento se reintenta.
 */
export async function descargarDeChatwoot(origen: string, url: string, tope: number = TOPE_VIDEO): Promise<Descarga> {
  let actual: URL;
  try {
    actual = new URL(url);
  } catch {
    return { ok: false, motivo: "origen" };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_DESCARGA_MS);
  try {
    for (let salto = 0; salto <= MAX_REDIRECCIONES; salto += 1) {
      if (actual.origin !== origen || actual.username || actual.password) return { ok: false, motivo: "origen" };
      let respuesta: Response;
      try {
        respuesta = await fetch(actual, { redirect: "manual", cache: "no-store", signal: ctrl.signal });
      } catch {
        return { ok: false, error: "red" };
      }
      if (respuesta.status >= 300 && respuesta.status < 400) {
        const destino = respuesta.headers.get("location");
        await respuesta.body?.cancel().catch(() => {});
        if (!destino) return { ok: false, error: `http_${respuesta.status}` };
        try {
          actual = new URL(destino, actual);
        } catch {
          return { ok: false, motivo: "origen" };
        }
        continue;
      }
      if (respuesta.status === 404 || respuesta.status === 410) {
        await respuesta.body?.cancel().catch(() => {});
        return { ok: false, motivo: "no_disponible" };
      }
      if (!respuesta.ok) {
        await respuesta.body?.cancel().catch(() => {});
        return { ok: false, error: `http_${respuesta.status}` };
      }
      const declarado = Number(respuesta.headers.get("content-length") ?? "");
      if (Number.isFinite(declarado) && declarado > tope) {
        await respuesta.body?.cancel().catch(() => {});
        return { ok: false, motivo: "peso_video" };
      }
      let bytes: Uint8Array | null;
      try {
        bytes = await leerConTope(respuesta, tope);
      } catch {
        return { ok: false, error: "red" };
      }
      if (bytes === null) return { ok: false, motivo: "peso_video" };
      return { ok: true, bytes, nombre: nombreDeUrl(actual) };
    }
    // Demasiadas redirecciones: no es la forma de ActiveStorage.
    return { ok: false, motivo: "origen" };
  } finally {
    clearTimeout(timer);
  }
}

/** Un archivo del equipo ya revisado, listo para el depósito. */
export interface ArchivoRevisado {
  bytes: Uint8Array;
  tipo: string;
  clase: ClaseArchivo;
  ext: string;
  nombre: string;
}

/**
 * La revisión de la PR C sobre lo descargado: tipo real, tipo permitido, peso de su clase y, en las
 * fotos JPEG, PNG y WebP, el tope de píxeles y la reescritura sin metadatos.
 */
export async function revisarDescargado(
  bytes: Uint8Array,
  nombre: string | null,
): Promise<{ ok: true; archivo: ArchivoRevisado } | { ok: false; motivo: MotivoEquipo }> {
  if (bytes.length === 0) return { ok: false, motivo: "vacio" };
  const tipo = await tipoReal(bytes);
  if (!tipo) return { ok: false, motivo: "tipo" };
  const revision = revisarArchivo({ tipo, peso: bytes.length });
  if (!revision.ok) {
    const motivo = revision.motivo;
    return { ok: false, motivo: motivo === "peso_foto" || motivo === "peso_video" || motivo === "vacio" ? motivo : "tipo" };
  }
  let contenido = bytes;
  if (TIPOS_QUE_SE_REESCRIBEN.has(tipo)) {
    if (await excedePixeles(bytes)) return { ok: false, motivo: "pixeles" };
    const limpia = await quitarMetadatos(bytes, tipo);
    if (!limpia) return { ok: false, motivo: "ilegible" };
    contenido = limpia;
  }
  return {
    ok: true,
    archivo: { bytes: contenido, tipo, clase: revision.clase, ext: revision.ext, nombre: nombreSeguro(nombre, revision.ext) },
  };
}

/**
 * Lo que se puede decidir sin descargar: un tipo de Chatwoot que no es archivo (audio, ubicación,
 * contacto…), sin URL, o con un peso declarado mayor que el tope del video. null = hay que descargar.
 */
export function descarteSinDescargar(a: AdjuntoChatwoot): MotivoEquipo | null {
  if (!a.tipo || !TIPOS_CHATWOOT_DESCARGABLES.has(a.tipo) || !a.url) return "tipo";
  if (a.peso !== null && a.peso > TOPE_VIDEO) return "peso_video";
  return null;
}

/** Descarga y revisa. `error` = transitorio (lanzar y reintentar). */
export async function traerDeChatwoot(
  origen: string,
  a: AdjuntoChatwoot,
): Promise<{ ok: true; archivo: ArchivoRevisado } | { ok: false; motivo: MotivoEquipo } | { ok: false; error: string }> {
  const descarte = descarteSinDescargar(a);
  if (descarte) return { ok: false, motivo: descarte };
  const d = await descargarDeChatwoot(origen, a.url!);
  if (!d.ok) return d;
  return revisarDescargado(d.bytes, d.nombre);
}

/** La ruta definitiva de un archivo del equipo: `{tenant}/{hilo}/{mensaje}/{uuid}.{ext}`. */
export function rutaDeArchivoDelEquipo(de: { tenantId: string; hiloId: string; mensajeId: string; ext: string }): string {
  return `${de.tenantId}/${de.hiloId}/${de.mensajeId}/${randomUUID()}.${de.ext}`;
}

/** Sube el archivo revisado al depósito. false si no se pudo (transitorio). */
export async function subirAlDeposito(deposito: DepositoAdjuntos, ruta: string, archivo: ArchivoRevisado): Promise<boolean> {
  return deposito.subir(ruta, archivo.bytes, archivo.tipo);
}
