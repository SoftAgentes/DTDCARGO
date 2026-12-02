/**
 * SDD-0719 §4.3 · Las rutas del depósito `soporte-adjuntos`. Las decide el servidor.
 *
 * Dos lugares:
 *
 *   Pendiente   {tenant}/pendientes/{cliente}/{intento}/{archivo}.{ext}
 *               Donde sube el navegador, con un permiso por archivo. El tenant y el cliente
 *               salen de la sesión; el intento es el identificador del envío (SDD-0599).
 *
 *   Revisión    {tenant}/revision/{cliente}/{intento}/{archivo}.{ext}
 *               Donde el servidor MUEVE el objeto antes de mirarlo. Para esta carpeta nunca se
 *               emite un permiso de subida: lo que el servidor revisa y reescribe aquí ya no lo
 *               puede reemplazar el navegador, aunque su permiso siga vigente (Storage lo da por
 *               2 horas) y aunque Storage no respetara `upsert: false` (revisión de la PR #871).
 *
 *   Definitivo  {tenant}/{hilo}/{mensaje}/{archivo}.{ext}
 *               Donde queda el archivo ya revisado. Es la ruta de la spec y la única que se
 *               registra en `conversation_message_attachments`.
 *
 * El navegador nunca manda una ruta: manda el identificador del archivo, y el servidor arma
 * la ruta con el tenant y el cliente de la sesión. Como el depósito no tiene policies y solo
 * el servidor firma subidas, todo lo que hay bajo la carpeta pendiente de un cliente lo subió
 * alguien con un permiso emitido para ese cliente. Por eso un cliente no puede confirmar un
 * objeto de otro: no hay forma de nombrarlo.
 *
 * PURO.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EXT = /^[a-z0-9]{1,5}$/;

export const CARPETA_PENDIENTES = "pendientes";
export const CARPETA_REVISION = "revision";

export function esUuid(valor: unknown): valor is string {
  return typeof valor === "string" && UUID.test(valor);
}

function exigir(...ids: string[]): void {
  for (const id of ids) {
    if (!esUuid(id)) throw new Error("ruta_invalida");
  }
}

export type Intento = { tenantId: string; clienteId: string; intento: string };

/** La carpeta donde el navegador sube los archivos de un intento. */
export function carpetaPendiente(de: Intento): string {
  exigir(de.tenantId, de.clienteId, de.intento);
  return `${de.tenantId}/${CARPETA_PENDIENTES}/${de.clienteId}/${de.intento}`;
}

/** La carpeta donde el servidor revisa los archivos de un intento. Sin permisos de subida. */
export function carpetaRevision(de: Intento): string {
  exigir(de.tenantId, de.clienteId, de.intento);
  return `${de.tenantId}/${CARPETA_REVISION}/${de.clienteId}/${de.intento}`;
}

/** La carpeta con todos los intentos sin enviar de un cliente. */
export function carpetaPendientesDelCliente(de: { tenantId: string; clienteId: string }): string {
  exigir(de.tenantId, de.clienteId);
  return `${de.tenantId}/${CARPETA_PENDIENTES}/${de.clienteId}`;
}

export type Destino = { tenantId: string; hiloId: string; mensajeId: string };

/** La carpeta definitiva de los archivos de un mensaje. */
export function carpetaDefinitiva(de: Destino): string {
  exigir(de.tenantId, de.hiloId, de.mensajeId);
  return `${de.tenantId}/${de.hiloId}/${de.mensajeId}`;
}

/** `{archivo}.{ext}`: el identificador lo generó el servidor al emitir el permiso. */
export function nombreDeObjeto(archivoId: string, ext: string): string {
  exigir(archivoId);
  if (!EXT.test(ext)) throw new Error("ruta_invalida");
  return `${archivoId}.${ext}`;
}

/** El identificador del archivo de un objeto `{archivo}.{ext}`; null si el nombre no tiene esa forma. */
export function archivoIdDe(nombre: string): string | null {
  const punto = nombre.lastIndexOf(".");
  if (punto <= 0) return null;
  const id = nombre.slice(0, punto);
  return esUuid(id) && EXT.test(nombre.slice(punto + 1)) ? id : null;
}
