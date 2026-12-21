/**
 * SDD-0719 §4.3 · Qué archivos lleva un mensaje de un caso, y cuánto.
 *
 * Una sola tabla de tipos y topes para el navegador (revisión previa, antes de subir) y
 * para el servidor (revisión que cuenta, sobre el contenido real). Los mismos números
 * están en la base: el check `conversation_message_attachments_clase` y el trigger de
 * 5 archivos y 1 video (0574). Si cambian aquí, cambian allá.
 *
 * PURO: sin red, sin base y sin APIs del navegador.
 */
import type { MotivoArchivo } from "./copy";

export const MB = 1024 * 1024;
export const TOPE_FOTO_Y_PDF = 10 * MB;
export const TOPE_VIDEO = 50 * MB;
export const MAX_ARCHIVOS = 5;
export const MAX_VIDEOS = 1;

export type ClaseArchivo = "foto" | "documento" | "video";

/** Tipo real → clase y extensión con la que se guarda. La extensión nunca sale del nombre que mandó el cliente. */
export const TIPOS_PERMITIDOS: Readonly<Record<string, { clase: ClaseArchivo; ext: string }>> = {
  "image/jpeg": { clase: "foto", ext: "jpg" },
  "image/png": { clase: "foto", ext: "png" },
  "image/webp": { clase: "foto", ext: "webp" },
  "image/heic": { clase: "foto", ext: "heic" },
  "image/heif": { clase: "foto", ext: "heif" },
  "application/pdf": { clase: "documento", ext: "pdf" },
  "video/mp4": { clase: "video", ext: "mp4" },
  "video/quicktime": { clase: "video", ext: "mov" },
  "video/webm": { clase: "video", ext: "webm" },
};

/**
 * Para el `accept` del selector: tipos y extensiones, SIN HEIC ni HEIF (revisión de la PR #871).
 *
 * El `sharp` de este build no lee HEIC (NV-4), así que una foto HEIC se guardaría con su GPS. Si
 * el selector no nombra HEIC, Safari de iOS entrega la foto de la galería o de la cámara
 * convertida a JPEG, y a ese JPEG el servidor sí le quita los metadatos. El servidor sigue
 * aceptando HEIC si llega por otro lado (un archivo elegido desde «Archivos», otro navegador):
 * esos se guardan como llegaron.
 */
export const ACCEPT_ARCHIVOS = [
  ...Object.keys(TIPOS_PERMITIDOS).filter((tipo) => tipo !== "image/heic" && tipo !== "image/heif"),
  ".jpg", ".jpeg", ".png", ".webp", ".pdf", ".mp4", ".mov", ".webm",
].join(",");

/** Las fotos que `sharp` reescribe para quitarles los metadatos. HEIC y HEIF no: ver `contenido.ts`. */
export const TIPOS_QUE_SE_REESCRIBEN: ReadonlySet<string> = new Set(["image/jpeg", "image/png", "image/webp"]);

const TIPO_POR_EXTENSION: Readonly<Record<string, string>> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

export function claseDe(tipo: string): ClaseArchivo | null {
  return TIPOS_PERMITIDOS[tipo]?.clase ?? null;
}

export function topeDe(clase: ClaseArchivo): number {
  return clase === "video" ? TOPE_VIDEO : TOPE_FOTO_Y_PDF;
}

/**
 * El tipo que el navegador DICE que tiene el archivo; si no dice nada (pasa con HEIC), el
 * de su extensión. Solo sirve para la revisión previa y para pedir el permiso de subida:
 * el servidor decide después por el contenido.
 */
export function tipoDeclarado(archivo: { type?: string; name?: string }): string {
  const tipo = (archivo.type ?? "").toLowerCase().trim();
  if (tipo && TIPOS_PERMITIDOS[tipo]) return tipo;
  const ext = (archivo.name ?? "").toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
  return TIPO_POR_EXTENSION[ext] ?? tipo;
}

export type RevisionArchivo =
  | { ok: true; clase: ClaseArchivo; ext: string }
  | { ok: false; motivo: MotivoArchivo };

/** Un archivo solo: tipo permitido, no vacío y dentro del tope de su clase. */
export function revisarArchivo(archivo: { tipo: string; peso: number }): RevisionArchivo {
  const permitido = TIPOS_PERMITIDOS[archivo.tipo];
  if (!permitido) return { ok: false, motivo: "tipo" };
  if (!Number.isFinite(archivo.peso) || archivo.peso <= 0) return { ok: false, motivo: "vacio" };
  if (archivo.peso > topeDe(permitido.clase)) {
    return { ok: false, motivo: permitido.clase === "video" ? "peso_video" : "peso_foto" };
  }
  return { ok: true, clase: permitido.clase, ext: permitido.ext };
}

/**
 * ¿Cabe uno más de esta clase en un mensaje que ya lleva `yaVan`? Hasta 5 archivos y,
 * entre ellos, a lo sumo 1 video.
 */
export function cabeEnElMensaje(yaVan: readonly ClaseArchivo[], clase: ClaseArchivo): MotivoArchivo | null {
  if (yaVan.length >= MAX_ARCHIVOS) return "demasiados";
  if (clase === "video" && yaVan.filter((c) => c === "video").length >= MAX_VIDEOS) return "videos";
  return null;
}

/** El nombre que se guarda y se muestra: sin carpetas ni caracteres de control, de 1 a 200. */
export function nombreSeguro(nombre: unknown, ext: string): string {
  const base = typeof nombre === "string" ? nombre : "";
  const limpio = base
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .split(/[\\/]/)
    .pop()!
    .trim()
    .slice(0, 200);
  return limpio || `archivo.${ext}`;
}

/** «2,4 MB», con coma decimal (decisión de cifras de Sam, 2026-11-20). */
export function pesoLegible(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < MB) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / MB).toFixed(1).replace(".", ",")} MB`;
}
