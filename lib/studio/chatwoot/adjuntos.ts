import "server-only";

import { randomUUID } from "node:crypto";

import { revisarArchivo, nombreSeguro, TIPOS_QUE_SE_REESCRIBEN, TOPE_FOTO_Y_PDF, TOPE_VIDEO, type ClaseArchivo } from "@/lib/portal/soporte-casos/archivos";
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
  | "no_disponible"
  | "rechazado"
  | "reintentos";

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
  rechazado: "Chatwoot no dejó descargarlo",
  reintentos: "Chatwoot no lo entregó después de varios intentos",
};

/** La nota privada que queda en Chatwoot cuando un archivo no se entregó (§4.5). */
export function notaArchivoNoEntregado(motivo: MotivoEquipo): string {
  return `Este archivo no le llegó al cliente: ${MOTIVOS[motivo]}. Los permitidos son fotos, PDF y video de hasta 50 MB.`;
}

/** Los `file_type` de Chatwoot que pueden ser una foto, un PDF o un video. Lo demás no se descarga. */
const TIPOS_CHATWOOT_DESCARGABLES: ReadonlySet<string> = new Set(["image", "video", "file"]);

export const MAX_REDIRECCIONES = 3;
export const TIMEOUT_DESCARGA_MS = 45_000;
/** Cuántos fallos transitorios aguanta un adjunto antes de darlo por no entregado (revisión de la #872). */
export const TOPE_INTENTOS_ADJUNTO = 5;
/** Con menos de esto por delante, una descarga ni empieza: se deja para la próxima corrida. */
const MINIMO_PARA_DESCARGAR_MS = 1_000;

// ─── Un video a la vez, en todo el proceso (revisión de la #872, B1) ─────────
//
// El webhook, el cron y el envío inmediato del portal corren en el mismo proceso de Node (un solo
// contenedor `web`, sin réplicas: infra/dtd-cargo/compose.yml). Un video pesa hasta 50 MB en memoria;
// dos o tres a la vez no caben bien. Esta cola deja pasar de a UNO el trabajo con video (descargar,
// revisar y subir; o leer del depósito y mandar a Chatwoot). Lo demás no espera. Sin dependencias.
let colaDeVideo: Promise<unknown> = Promise.resolve();

export function conTurnoDeVideo<T>(conVideo: boolean, trabajo: () => Promise<T>): Promise<T> {
  if (!conVideo) return trabajo();
  const turno = colaDeVideo.then(trabajo, trabajo);
  // La cola sigue aunque el trabajo falle; el error lo recibe quien lo pidió.
  colaDeVideo = turno.catch(() => undefined);
  return turno;
}

/** ¿Este adjunto puede ser un video (o algo de ese peso)? Decide si espera su turno. */
export function puedeSerVideo(a: AdjuntoChatwoot): boolean {
  return a.tipo === "video" || a.peso === null || a.peso > TOPE_FOTO_Y_PDF;
}

/**
 * Lo que puede pasar al descargar:
 *   · `motivo`: no se va a poder nunca (otro origen, una redirección sin destino, un 4xx, más pesado
 *     que el tope, ya no está). Se informa con la nota y no se reintenta.
 *   · `error`: transitorio (red, 5xx, 408, 429, tiempo agotado). Cuenta un intento.
 *   · `error: "sin_tiempo"`: el plazo de la corrida se acabó; no cuenta como intento.
 */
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

/**
 * Lee el cuerpo sin pasar de `tope` bytes; null si pasó. Con el largo declarado, escribe directo en
 * un solo búfer de ese tamaño; sin él, junta los trozos y los une una vez (o devuelve el único).
 */
async function leerConTope(respuesta: Response, tope: number, declarado: number | null): Promise<Uint8Array | null> {
  const lector = respuesta.body?.getReader();
  if (!lector) return new Uint8Array(0);
  const directo = declarado !== null && declarado > 0 ? new Uint8Array(declarado) : null;
  const partes: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      if (!value) continue;
      if (total + value.length > tope) return null;
      if (directo && total + value.length <= directo.length) directo.set(value, total);
      else partes.push(value);
      total += value.length;
    }
  } finally {
    await lector.cancel().catch(() => {});
  }
  if (directo && partes.length === 0) return total === directo.length ? directo : directo.subarray(0, total);
  if (!directo && partes.length === 1) return partes[0];
  // El largo declarado mintió (o no vino): una sola unión.
  const salida = new Uint8Array(total);
  let puesto = 0;
  if (directo) {
    const hecho = total - partes.reduce((n, p) => n + p.length, 0);
    salida.set(directo.subarray(0, hecho), 0);
    puesto = hecho;
  }
  for (const parte of partes) {
    salida.set(parte, puesto);
    puesto += parte.length;
  }
  return salida;
}

/**
 * Descarga un adjunto de Chatwoot. Solo de `origen` (el de `cfg.origin`, con su esquema, host y
 * puerto): la URL y cada redirección tienen que quedarse en él; hasta `MAX_REDIRECCIONES`. Sin el
 * token de la cuenta: la URL de ActiveStorage va firmada y no pide sesión (por lectura del código;
 * NV-3, smoke). Tiempo: el menor entre `TIMEOUT_DESCARGA_MS` y lo que quede hasta `hasta`.
 */
export async function descargarDeChatwoot(
  origen: string,
  url: string,
  tope: number = TOPE_VIDEO,
  opciones: { hasta?: number } = {},
): Promise<Descarga> {
  let actual: URL;
  try {
    actual = new URL(url);
  } catch {
    return { ok: false, motivo: "origen" };
  }
  const restante = opciones.hasta === undefined ? Infinity : opciones.hasta - Date.now();
  if (restante < MINIMO_PARA_DESCARGAR_MS) return { ok: false, error: "sin_tiempo" };
  const limite = Math.min(TIMEOUT_DESCARGA_MS, restante);
  const porPlazo = limite < TIMEOUT_DESCARGA_MS;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), limite);
  const cortado = (): Descarga => ({ ok: false, error: ctrl.signal.aborted ? (porPlazo ? "sin_tiempo" : "tiempo") : "red" });
  try {
    for (let salto = 0; salto <= MAX_REDIRECCIONES; salto += 1) {
      if (actual.origin !== origen || actual.username || actual.password) return { ok: false, motivo: "origen" };
      let respuesta: Response;
      try {
        respuesta = await fetch(actual, { redirect: "manual", cache: "no-store", signal: ctrl.signal });
      } catch {
        return cortado();
      }
      if (respuesta.status >= 300 && respuesta.status < 400) {
        const destino = respuesta.headers.get("location");
        await respuesta.body?.cancel().catch(() => {});
        // Una redirección sin destino no se arregla reintentando.
        if (!destino) return { ok: false, motivo: "origen" };
        try {
          actual = new URL(destino, actual);
        } catch {
          return { ok: false, motivo: "origen" };
        }
        continue;
      }
      if (!respuesta.ok) {
        await respuesta.body?.cancel().catch(() => {});
        if (respuesta.status === 404 || respuesta.status === 410) return { ok: false, motivo: "no_disponible" };
        // 408 y 429 son de espera; los demás 4xx no se arreglan reintentando.
        if (respuesta.status >= 400 && respuesta.status < 500 && respuesta.status !== 408 && respuesta.status !== 429) {
          return { ok: false, motivo: "rechazado" };
        }
        return { ok: false, error: `http_${respuesta.status}` };
      }
      const cabecera = Number(respuesta.headers.get("content-length") ?? "");
      const declarado = Number.isInteger(cabecera) && cabecera >= 0 ? cabecera : null;
      if (declarado !== null && declarado > tope) {
        await respuesta.body?.cancel().catch(() => {});
        return { ok: false, motivo: "peso_video" };
      }
      let bytes: Uint8Array | null;
      try {
        bytes = await leerConTope(respuesta, tope, declarado);
      } catch {
        return cortado();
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
  opciones: { hasta?: number } = {},
): Promise<{ ok: true; archivo: ArchivoRevisado } | { ok: false; motivo: MotivoEquipo } | { ok: false; error: string }> {
  const descarte = descarteSinDescargar(a);
  if (descarte) return { ok: false, motivo: descarte };
  const d = await descargarDeChatwoot(origen, a.url!, TOPE_VIDEO, opciones);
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
