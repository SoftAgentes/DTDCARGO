import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { archivosDeMensajes } from "@/lib/portal/soporte-casos/base";
import { depositoDeSupabase, type DepositoAdjuntos } from "@/lib/portal/soporte-casos/deposito";
import { MAX_ARCHIVOS } from "@/lib/portal/soporte-casos/archivos";
import { notifyClientReplyPush } from "@/lib/studio/conversation-reply-push";
import { listFeatureFlags } from "@/lib/studio/feature-flags-queries";
import {
  conTurnoDeVideo,
  interpretarAdjuntos,
  notaArchivoNoEntregado,
  puedeSerVideo,
  rutaDeArchivoDelEquipo,
  TOPE_INTENTOS_ADJUNTO,
  traerDeChatwoot,
  type AdjuntoChatwoot,
  type ArchivoRevisado,
  type MotivoEquipo,
} from "./adjuntos";
import { chatwootPortalConfig, type ChatwootPortalConfig } from "./config";
import { buscarMensajePorSourceId, crearNotaPrivada, leerMensaje } from "./router-api";
import type { ContextoChatwoot, ManejadorEvento } from "./webhook-procesar";

/**
 * La vuelta, de Chatwoot al portal (SDD-0586, paso 10.5, PR 1b: E10-D37 y E10-D38).
 *
 * `responderAlPortal` corre con cada `message_created` del webhook y del reproceso. Solo toma
 * la respuesta del equipo en la bandeja «Conversaciones del portal»: saliente, no privada, ni de
 * actividad ni plantilla, de texto y que no sea el eco de un mensaje nuestro (`source_id` que
 * empieza con `dtd:`). La escribe `chatwoot_portal_respuesta` (0520) en el hilo del cliente, una
 * sola vez por `chatwoot:<id>`, con la hora de Chatwoot y el autor del vínculo del agente.
 *
 *   - Insertó → el push de hoy al cliente (`notifyClientReplyPush`), una sola vez: un reintento
 *     da «duplicado» y no avisa.
 *   - Hilo archivado en Studio → no escribe ni avisa, y deja en Chatwoot una nota privada, una
 *     vez por mensaje (§10.5.10, «Hilos archivados»).
 *   - Con un adjunto → al portal llega el texto, si lo hay, y queda una nota privada, una vez
 *     por mensaje: el chat del portal solo lleva texto (E10-D38).
 *
 * SDD-0719 §4.5 (reemplaza E10-D38 en los casos): en el hilo de un caso con `soporte_casos`
 * encendido, cada adjunto se descarga de Chatwoot, se revisa como un archivo del portal, se guarda en
 * el depósito y se registra, una vez por adjunto. Un mensaje sin texto entra si al menos un archivo
 * sirve; el push dice «Te enviamos un archivo». La nota privada ya no sale por cualquier adjunto: solo
 * por el que no se entregó, con su motivo, una vez por adjunto. Con el interruptor apagado, o en el
 * hilo sin caso, todo sigue como arriba.
 *
 * El texto lo lee solo este manejador: del webhook, lo que la ruta le pasa en
 * `ctx.salientePortal`, solo para esa bandeja; en el reproceso, que no lo guardó, lo relee de
 * Chatwoot con el token del servicio. Cada nota lleva su `source_id` (`dtd:nota:<motivo>:<id>`)
 * y se busca antes de crearla, así que un reintento no la repite. Un fallo de Chatwoot o de la
 * base lanza: el evento queda «fallido» y se reintenta (0504). En los logs, solo códigos.
 *
 * Con el flag `chatwoot_portal` apagado o sin `chatwootPortalConfig()`, no hace nada.
 */

export type TipoMensaje = "incoming" | "outgoing" | "activity" | "template";

/** Lo que la vuelta necesita de un mensaje de Chatwoot, del webhook o de la API de cuenta. */
export interface MensajePortal {
  id: number;
  conversacionId: number | null;
  inboxId: number | null;
  tipo: TipoMensaje | null;
  privado: boolean;
  sourceId: string | null;
  /** El texto tal como vino; "" si no hay. */
  texto: string;
  tipoContenido: string | null;
  adjuntos: number;
  /** SDD-0719: los adjuntos, con id, tipo de Chatwoot, URL y peso. */
  archivos: AdjuntoChatwoot[];
  /** ISO, o null si no vino. */
  creado: string | null;
  /** El usuario de Chatwoot que lo escribió. Null si fue un bot, un contacto, el sistema o no se sabe. */
  agenteId: number | null;
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const entero = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) && v > 0 && v <= 2_147_483_647 ? v : null;

/** `message_type`: el webhook lo da como texto y la API de cuenta como número (enum de `Message`). */
const TIPOS: readonly TipoMensaje[] = ["incoming", "outgoing", "activity", "template"];
function tipoDe(v: unknown): TipoMensaje | null {
  if (typeof v === "string") return (TIPOS as readonly string[]).includes(v) ? (v as TipoMensaje) : null;
  if (typeof v === "number" && Number.isInteger(v)) return TIPOS[v] ?? null;
  return null;
}

/** `created_at`: ISO en el webhook, segundos Unix en la API de cuenta. */
function fechaDe(v: unknown): string | null {
  if (typeof v === "number" && Number.isFinite(v) && v > 0) return new Date(v * 1000).toISOString();
  if (typeof v === "string") {
    const ms = Date.parse(v);
    return Number.isNaN(ms) ? null : new Date(ms).toISOString();
  }
  return null;
}

/**
 * El agente: solo un usuario (`type: "user"` en el remitente, o `sender_type: "User"` en la API
 * de cuenta). Un bot tiene otra secuencia de ids y un contacto no es del equipo: nunca firman.
 */
function agenteDe(m: Obj): number | null {
  const remitente = obj(m.sender);
  const tipo = typeof remitente?.type === "string" ? remitente.type.toLowerCase() : null;
  const esUsuario = tipo === "user" || (tipo === null && m.sender_type === "User");
  if (!esUsuario) return null;
  return entero(remitente?.id) ?? (m.sender_type === "User" ? entero(m.sender_id) : null);
}

/** Un mensaje de Chatwoot (carga del webhook o fila de la API de cuenta) → lo mínimo para la vuelta. */
export function interpretarMensajePortal(raw: unknown): MensajePortal | null {
  const m = obj(raw);
  const id = entero(m?.id);
  if (!m || !id) return null;
  const conversacion = obj(m.conversation);
  return {
    id,
    conversacionId: entero(m.conversation_id) ?? entero(conversacion?.id),
    inboxId: entero(m.inbox_id) ?? entero(obj(m.inbox)?.id) ?? entero(conversacion?.inbox_id),
    tipo: tipoDe(m.message_type),
    privado: m.private === true,
    sourceId: typeof m.source_id === "string" && m.source_id !== "" ? m.source_id : null,
    texto: typeof m.content === "string" ? m.content : "",
    tipoContenido: typeof m.content_type === "string" ? m.content_type : null,
    adjuntos: Array.isArray(m.attachments) ? m.attachments.length : 0,
    archivos: interpretarAdjuntos(m.attachments),
    creado: fechaDe(m.created_at),
    agenteId: agenteDe(m),
  };
}

/**
 * Lo que la ruta del webhook le pasa a la vuelta (`ctx.salientePortal`). El texto se lee solo si
 * el mensaje es de la bandeja del portal y saliente; si no, `null`: la ruta ya miró y no hay nada
 * que hacer (así el manejador no relee de Chatwoot cada entrante).
 */
export function salientePortalDelPayload(payload: unknown, inboxPortalId: number): MensajePortal | null {
  const p = obj(payload);
  if (!p || p.event !== "message_created") return null;
  const inbox = entero(obj(p.inbox)?.id) ?? entero(obj(p.conversation)?.inbox_id);
  if (inbox !== inboxPortalId || tipoDe(p.message_type) !== "outgoing") return null;
  return interpretarMensajePortal(p);
}

/**
 * La respuesta del equipo que va al portal (E10-D37). No exige texto: un saliente que solo trae
 * adjuntos también lo es (SDD-0719 §4.5). Chatwoot le pone `content_type = text` aunque no tenga
 * contenido; lo que decide si hay algo que escribir es `chatwoot_portal_respuesta`.
 */
export function esRespuestaDelEquipo(m: MensajePortal, inboxPortalId: number): boolean {
  return (
    m.tipo === "outgoing" &&
    !m.privado &&
    !(m.sourceId ?? "").startsWith("dtd:") &&
    (m.inboxId === null || m.inboxId === inboxPortalId) &&
    (m.tipoContenido === null || m.tipoContenido === "text")
  );
}

export const NOTA_ARCHIVADO =
  "Este hilo está archivado en el Studio: el cliente no ve esta respuesta. Si tiene otra conversación del portal abierta, escríbele allí; si no, por WhatsApp o por correo.";
export const NOTA_ADJUNTO =
  "Este archivo no le llegó al cliente: el chat del portal solo lleva texto. Mándalo por WhatsApp o por correo.";

/** El push al cliente cuando la respuesta solo trae archivos (SDD-0719 §4.5). */
export const PUSH_SOLO_ARCHIVO = "Te enviamos un archivo";

type MotivoNota = "archivado" | "adjunto";
const sourceIdNota = (motivo: MotivoNota, mensajeId: number) => `dtd:nota:${motivo}:${mensajeId}`;
/** SDD-0719: la nota de UN adjunto que no se entregó, una vez por adjunto. */
const sourceIdNotaAdjunto = (mensajeId: number, adjuntoId: number) => `dtd:nota:adjunto:${mensajeId}:${adjuntoId}`;

export type ResultadoRespuesta = "insertado" | "duplicado" | "archivado" | "sin_texto" | "ficha_borrada" | "sin_hilo" | "apagado";

/** Una nota privada, una sola vez por `source_id`: se busca antes de crearla. */
async function dejarNotaUnaVez(
  cfg: ChatwootPortalConfig,
  conversacionId: number,
  m: MensajePortal,
  sourceId: string,
  texto: string,
): Promise<void> {
  const desde = m.creado ? new Date(m.creado) : new Date();
  const b = await buscarMensajePorSourceId(cfg, conversacionId, sourceId, desde);
  if (!b.ok) throw new Error(`nota_buscar_${b.error}`);
  if (b.data !== null) return;
  const n = await crearNotaPrivada(cfg, conversacionId, { texto, sourceId });
  if (!n.ok) throw new Error(`nota_${n.error}`);
}

/** La nota privada de E10-D38 y del hilo archivado, una sola vez por mensaje. */
async function dejarNota(cfg: ChatwootPortalConfig, conversacionId: number, m: MensajePortal, motivo: MotivoNota): Promise<void> {
  await dejarNotaUnaVez(cfg, conversacionId, m, sourceIdNota(motivo, m.id), motivo === "archivado" ? NOTA_ARCHIVADO : NOTA_ADJUNTO);
}

/** ¿La conversación de Chatwoot es de un hilo del portal? Antes de releer nada de Chatwoot. */
async function esDelPortal(ctx: ContextoChatwoot, cfg: ChatwootPortalConfig, conversacionId: number): Promise<boolean> {
  const { data, error } = await ctx.admin
    .from("chatwoot_portal_hilos")
    .select("conversation_id")
    .eq("tenant_id", cfg.tenantId)
    .eq("chatwoot_conversation_id", conversacionId)
    .limit(1);
  if (error) throw new Error(`chatwoot_portal_hilos: ${error.code ?? "sin código"}`);
  return (data ?? []).length > 0;
}

export const responderAlPortal: ManejadorEvento = async (ctx, evento) => {
  if (evento.evento !== "message_created" || evento.mensajeId === null) return;
  // La ruta ya leyó la carga y no es una respuesta en la bandeja del portal.
  if (ctx.salientePortal === null) return;
  // Un entrante público (el que avisa): no es del equipo.
  if (evento.avisar) return;
  const cfg = chatwootPortalConfig();
  if (!cfg || cfg.tenantId !== ctx.tenantId) return;
  if (evento.conversacion.inboxId !== null && evento.conversacion.inboxId !== cfg.inboxPortalId) return;
  const flags = await listFeatureFlags(ctx.admin, ctx.tenantId);
  if (!flags.chatwoot_portal) return;

  const conversacionId = evento.conversacion.id;
  let m = ctx.salientePortal?.id === evento.mensajeId ? ctx.salientePortal : null;
  if (!m) {
    // Reproceso: el evento no guardó el texto. Solo se relee si la conversación es del portal.
    if (!(await esDelPortal(ctx, cfg, conversacionId))) return;
    const r = await leerMensaje(cfg, conversacionId, evento.mensajeId);
    if (!r.ok) throw new Error(`leer_mensaje_${r.error}`);
    m = interpretarMensajePortal(r.data);
    // Ya no está en Chatwoot: no hay nada que llevar.
    if (!m) return;
  }
  if (!esRespuestaDelEquipo(m, cfg.inboxPortalId)) return;
  await escribirRespuestaPortal(ctx.admin, cfg, conversacionId, m);
};

/** Fila de `chatwoot_portal_respuesta`. Las cuatro últimas, desde la 0576 (SDD-0719). */
interface FilaRespuesta {
  resultado?: ResultadoRespuesta;
  cliente_id?: string | null;
  mensaje_id?: string | null;
  hilo_id?: string | null;
  acepta_archivos?: boolean | null;
  adjuntos_ya?: (number | string)[] | null;
}

async function llamarRespuesta(
  admin: SupabaseClient,
  cfg: ChatwootPortalConfig,
  conversacionId: number,
  m: MensajePortal,
  texto: string | null,
  archivos: number,
): Promise<FilaRespuesta | null> {
  const { data, error } = await admin.rpc("chatwoot_portal_respuesta", {
    p_tenant_id: cfg.tenantId,
    p_chatwoot_conversation_id: conversacionId,
    p_chatwoot_message_id: m.id,
    p_cuerpo: texto,
    p_enviado_at: m.creado,
    p_chatwoot_user_id: m.agenteId,
    // Solo cuando la 0576 ya dijo que el hilo acepta archivos: sin ella, la función de la 0520 no
    // conoce el parámetro y la llamada de siempre tiene que seguir siendo la misma.
    ...(archivos > 0 ? { p_archivos: archivos } : {}),
  });
  if (error) throw new Error(`chatwoot_portal_respuesta: ${error.code ?? "sin código"}`);
  return (Array.isArray(data) ? data[0] : data) as FilaRespuesta | null;
}

/** Un adjunto que no se entregó y por qué. */
type Fallo = { adjunto: AdjuntoChatwoot; motivo: MotivoEquipo };

/**
 * Guarda un archivo revisado y lo registra. Si se pierde la respuesta, el alta pudo confirmarse.
 * Solo se descartan los rechazos explícitos y las copias sobrantes que se pueden distinguir.
 * Un fallo incierto conserva la ruta para el reintento y la limpieza diferida de huérfanos.
 */
async function guardarArchivo(
  admin: SupabaseClient,
  deposito: DepositoAdjuntos,
  cfg: ChatwootPortalConfig,
  destino: { hiloId: string; mensajeId: string; chatwootMessageId: number },
  adjunto: AdjuntoChatwoot,
  archivo: ArchivoRevisado,
): Promise<MotivoEquipo | null> {
  const ruta = rutaDeArchivoDelEquipo({ tenantId: cfg.tenantId, hiloId: destino.hiloId, mensajeId: destino.mensajeId, ext: archivo.ext });
  if (!(await deposito.subir(ruta, archivo.bytes, archivo.tipo))) throw new Error("adjunto_deposito");
  const { data, error } = await admin.rpc("chatwoot_portal_adjunto_registrar", {
    p_tenant_id: cfg.tenantId,
    p_chatwoot_message_id: destino.chatwootMessageId,
    p_chatwoot_attachment_id: adjunto.id,
    p_storage_path: ruta,
    p_file_name: archivo.nombre,
    p_content_type: archivo.tipo,
    p_size_bytes: archivo.bytes.length,
    p_kind: archivo.clase,
  });
  const r: unknown = Array.isArray(data) ? (data.length === 1 ? data[0] : null) : data;
  if (error || (r !== "registrado" && r !== "demasiados" && r !== "videos" && r !== "sin_mensaje")) {
    const fallo = `chatwoot_portal_adjunto_registrar: ${error?.code || "incierto"}`;
    return recuperarRegistro(admin, deposito, cfg.tenantId, destino.mensajeId, ruta, !error && r === "ya_estaba", fallo);
  }
  if (r === "registrado") return null;
  // La base rechazó el archivo antes de crear el vínculo.
  await deposito.borrar([ruta]);
  if (r === "sin_mensaje") throw new Error("adjunto_sin_mensaje");
  return r;
}

/** Opciones de la vuelta. `hasta`: el plazo (epoch ms) para las descargas de esta corrida. */
export interface OpcionesRespuesta {
  hasta?: number;
}

/**
 * Escribe una respuesta del equipo en el hilo del portal (`chatwoot_portal_respuesta`, 0520 y 0576),
 * avisa al cliente una sola vez y deja las notas del archivado y del adjunto. La usan
 * `responderAlPortal` y la conciliación (SDD-0586 1c-2). Es idempotente: un reintento da «duplicado»
 * y no avisa. El que llama ya comprobó `esRespuestaDelEquipo`. Lanza si falla Chatwoot o la base.
 *
 * SDD-0719 §4.5, en el hilo de un caso con `soporte_casos` encendido (`acepta_archivos`):
 *   1. La primera llamada es la de siempre. Dice si el hilo acepta archivos y, en un reintento, qué
 *      adjuntos ya quedaron registrados.
 *   2. Sin texto, el mensaje se escribe cuando el primer archivo pasó la revisión (`p_archivos`); si
 *      ninguno pasa, no hay mensaje y quedan solo las notas.
 *   3. Cada adjunto pendiente se descarga, se revisa, se guarda y se registra. Más de 5 no se bajan.
 *      Un fallo transitorio de la descarga lanza (el evento se reintenta) y suma un intento al
 *      adjunto; al llegar a `TOPE_INTENTOS_ADJUNTO` se da por no entregado. Si se acaba el plazo de la
 *      corrida (`hasta`), lanza sin sumar intento.
 *   4. El push: con texto, apenas se escribe el mensaje; sin texto, solo cuando quedó guardado el
 *      primer archivo («Te enviamos un archivo»), en este intento o en un reintento. Si ninguno se
 *      guarda, no avisa (revisión de la #872).
 *   5. Una nota privada por cada adjunto que no se entregó, con su motivo.
 * Todo el trabajo con archivos de un mensaje que puede traer video espera su turno en el proceso
 * (`conTurnoDeVideo`).
 */
export async function escribirRespuestaPortal(
  admin: SupabaseClient,
  cfg: ChatwootPortalConfig,
  conversacionId: number,
  m: MensajePortal,
  opciones: OpcionesRespuesta = {},
): Promise<ResultadoRespuesta | undefined> {
  const texto = m.texto.trim() === "" ? null : m.texto;
  const fila = await llamarRespuesta(admin, cfg, conversacionId, m, texto, 0);
  const conArchivos = fila?.acepta_archivos === true && m.archivos.length > 0;

  // Hoy (sin caso, con el interruptor apagado o sin la 0576): el texto, el push y la nota de E10-D38.
  if (!conArchivos) {
    const resultado = fila?.resultado;
    // El push primero: si la nota falla y el evento se reintenta, la respuesta ya está y no se avisa dos veces.
    if (resultado === "insertado" && fila?.cliente_id && texto) {
      await notifyClientReplyPush(admin, { clientId: fila.cliente_id, body: texto });
    }
    if (resultado === "archivado") {
      await dejarNota(cfg, conversacionId, m, "archivado");
    } else if (m.adjuntos > 0 && (resultado === "insertado" || resultado === "duplicado" || resultado === "sin_texto")) {
      await dejarNota(cfg, conversacionId, m, "adjunto");
    }
    return resultado;
  }

  return conTurnoDeVideo(m.archivos.some(puedeSerVideo), () =>
    escribirConArchivos(admin, cfg, conversacionId, m, texto, fila!, opciones),
  );
}

async function escribirConArchivos(
  admin: SupabaseClient,
  cfg: ChatwootPortalConfig,
  conversacionId: number,
  m: MensajePortal,
  texto: string | null,
  primeraFila: FilaRespuesta,
  opciones: OpcionesRespuesta,
): Promise<ResultadoRespuesta | undefined> {
  let fila: FilaRespuesta | null = primeraFila;
  let resultado = fila.resultado;
  const deposito = depositoDeSupabase(admin);
  const ya = new Set((fila.adjuntos_ya ?? []).map((id) => Number(id)));
  const pendientes = m.archivos.filter((a) => !ya.has(a.id));
  const fallos: Fallo[] = [];
  let guardados = ya.size;

  const traer = async (a: AdjuntoChatwoot): Promise<ArchivoRevisado | null> => {
    const t = await traerDeChatwoot(cfg.origin, a, { hasta: opciones.hasta });
    if (t.ok) return t.archivo;
    if ("motivo" in t) {
      fallos.push({ adjunto: a, motivo: t.motivo });
      return null;
    }
    // Se acabó el plazo de esta corrida: la próxima lo retoma, sin contarlo como intento.
    if (t.error === "sin_tiempo") throw new Error("adjunto_sin_tiempo");
    const intentos = await sumarIntento(admin, cfg, a, t.error);
    if (intentos >= TOPE_INTENTOS_ADJUNTO) {
      fallos.push({ adjunto: a, motivo: "reintentos" });
      return null;
    }
    throw new Error(`adjunto_descarga_${t.error}`);
  };

  // 2. Sin texto: el mensaje se escribe con el primer archivo que sirve.
  let primero: { adjunto: AdjuntoChatwoot; archivo: ArchivoRevisado } | null = null;
  if (resultado === "sin_texto") {
    while (pendientes.length > 0 && !primero) {
      const a = pendientes.shift()!;
      const archivo = await traer(a);
      if (archivo) primero = { adjunto: a, archivo };
    }
    if (primero) {
      fila = await llamarRespuesta(admin, cfg, conversacionId, m, null, 1);
      resultado = fila?.resultado;
    }
  }

  // 4. Con texto, el push sale apenas se escribió el mensaje (el texto ya se ve).
  if (texto && resultado === "insertado" && fila?.cliente_id) {
    await notifyClientReplyPush(admin, { clientId: fila.cliente_id, body: texto });
  }
  // Sin texto, avisa el intento que guarda el PRIMER archivo del mensaje.
  const avisarAlGuardar = !texto && ya.size === 0 && (resultado === "insertado" || resultado === "duplicado") ? fila?.cliente_id ?? null : null;

  // 3. Los archivos, en la carpeta del mensaje.
  if ((resultado === "insertado" || resultado === "duplicado") && fila?.mensaje_id && fila.hilo_id) {
    const destino = { hiloId: fila.hilo_id, mensajeId: fila.mensaje_id, chatwootMessageId: m.id };
    const guardar = async (a: AdjuntoChatwoot, archivo: ArchivoRevisado) => {
      const motivo = await guardarArchivo(admin, deposito, cfg, destino, a, archivo);
      if (motivo) {
        fallos.push({ adjunto: a, motivo });
        return;
      }
      guardados += 1;
      if (avisarAlGuardar && guardados === 1) {
        await notifyClientReplyPush(admin, { clientId: avisarAlGuardar, body: PUSH_SOLO_ARCHIVO });
      }
    };
    if (primero) {
      const { adjunto, archivo } = primero;
      // Se suelta antes del siguiente: un video no queda en memoria mientras se baja otro.
      primero = null;
      await guardar(adjunto, archivo);
    }
    for (const a of pendientes) {
      if (guardados >= MAX_ARCHIVOS) {
        fallos.push({ adjunto: a, motivo: "demasiados" });
        continue;
      }
      const archivo = await traer(a);
      if (archivo) await guardar(a, archivo);
    }
  }

  // 5. Las notas, una por adjunto que no se entregó.
  for (const f of fallos) {
    await dejarNotaUnaVez(cfg, conversacionId, m, sourceIdNotaAdjunto(m.id, f.adjunto.id), notaArchivoNoEntregado(f.motivo));
  }
  return resultado;
}

/** Suma un fallo transitorio a la descarga de un adjunto (0576) y devuelve cuántos lleva. */
async function sumarIntento(admin: SupabaseClient, cfg: ChatwootPortalConfig, a: AdjuntoChatwoot, error: string): Promise<number> {
  const codigo = error.toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 40) || "error";
  const { data, error: fallo } = await admin.rpc("chatwoot_portal_adjunto_fallo", {
    p_tenant_id: cfg.tenantId,
    p_chatwoot_attachment_id: a.id,
    p_error: codigo,
  });
  if (fallo) throw new Error(`chatwoot_portal_adjunto_fallo: ${fallo.code ?? "sin código"}`);
  return Number(Array.isArray(data) ? data[0] : data);
}

/**
 * El estado del hilo del portal (SDD-0586 1c-2, E10-D39): `chatwoot_portal_estado_hilo` (0521) lo
 * lee del espejo `chatwoot_conversations`, que `chatwoot_registrar_evento` ya ordenó, y lo escribe
 * solo si cambia. Nunca del evento: el reproceso lo rellena con «open». Sin la 0521 (PGRST202)
 * no lanza: la 0521 se aplica antes de fusionar, y esto solo cubre el hueco.
 *
 * SDD-0719 (0576): cuando el hilo de un caso pasa a resuelto, la base escribe el mensaje de cierre
 * y devuelve `cierre_cliente_id` y `cierre_codigo` solo en la llamada que lo escribió; entonces va
 * el push «Cerramos tu caso <código>». Un evento repetido no los trae y no avisa dos veces.
 */
export async function estadoDelHilo(admin: SupabaseClient, tenantId: string, conversacionId: number): Promise<string> {
  const { data, error } = await admin.rpc("chatwoot_portal_estado_hilo", {
    p_tenant_id: tenantId,
    p_chatwoot_conversation_id: conversacionId,
  });
  if (error) {
    if (error.code === "PGRST202") return "sin_migracion";
    throw new Error(`chatwoot_portal_estado_hilo: ${error.code ?? "sin código"}`);
  }
  const fila = (Array.isArray(data) ? data[0] : data) as {
    resultado?: string;
    cierre_cliente_id?: string | null;
    cierre_codigo?: string | null;
  } | null;
  if (fila?.cierre_cliente_id && fila.cierre_codigo) {
    await notifyClientReplyPush(admin, {
      clientId: fila.cierre_cliente_id,
      body: `Cerramos tu caso ${fila.cierre_codigo}`,
    });
  }
  return fila?.resultado ?? "sin_resultado";
}

/**
 * Corre con cada evento, después de que `chatwoot_registrar_evento` aplicó el espejo. Solo en la
 * bandeja del portal (en el reproceso la bandeja no vino: decide el vínculo, en la base), con el
 * flag y la configuración de la 1c-1.
 */
export const estadoAlPortal: ManejadorEvento = async (ctx, evento) => {
  const cfg = chatwootPortalConfig();
  if (!cfg || cfg.tenantId !== ctx.tenantId) return;
  if (evento.conversacion.inboxId !== null && evento.conversacion.inboxId !== cfg.inboxPortalId) return;
  const flags = await listFeatureFlags(ctx.admin, ctx.tenantId);
  if (!flags.chatwoot_portal) return;
  await estadoDelHilo(ctx.admin, cfg.tenantId, evento.conversacion.id);
};

/** Una ruta final se genera por intento. Su presencia activa en este mensaje confirma el alta. */
async function recuperarRegistro(
  admin: SupabaseClient,
  deposito: DepositoAdjuntos,
  tenantId: string,
  mensajeId: string,
  ruta: string,
  duplicado: boolean,
  fallo: string,
): Promise<null> {
  const archivos = await archivosDeMensajes(admin, { tenantId, mensajeIds: [mensajeId] });
  const vigentes = archivos?.filter((a) => a.mensajeId === mensajeId && !a.vencido);
  if (vigentes?.some((a) => a.ruta === ruta)) return null;
  // La RPC confirmó el duplicado. Conservamos la copia si no se puede leer el vínculo.
  if (!duplicado || !vigentes?.length) throw new Error(fallo);
  await deposito.borrar([ruta]);
  return null;
}
