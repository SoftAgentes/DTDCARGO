import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";

import { createAdminClient } from "@/lib/db/admin";
import { archivosDeMensajes } from "@/lib/portal/soporte-casos/base";
import { depositoDeSupabase } from "@/lib/portal/soporte-casos/deposito";
import { listFeatureFlags } from "@/lib/studio/feature-flags-queries";
import { drainOperarioPushOutbox, enqueueUserPush } from "@/lib/studio/notify/operario-push-outbox";
import type { ChatwootError } from "./chatwoot-types";
import { conTurnoDeVideo } from "./adjuntos";
import { chatwootPortalConfig, type ChatwootPortalConfig } from "./config";
import {
  buscarContactoPortal,
  buscarMensajePorSourceId,
  crearContactoPortal,
  crearConversacionPortal,
  crearMensajeEntrante,
  crearMensajeEntranteConArchivos,
  envioIncierto,
  listarConversacionesContacto,
  type ArchivoSaliente,
  type ContactoPortal,
} from "./router-api";

/**
 * La ida del chat del portal a Chatwoot (SDD-0586, paso 10.5, PR 1a: E10-D34, E10-D35 y
 * el aviso de E10-D40).
 *
 * El mensaje ya está guardado en Studio (`portal_post_message`) antes de llegar aquí: el
 * portal nunca falla por Chatwoot (E10-D24). La migración de la 10.5 decide qué sale y
 * cuándo: `chatwoot_portal_tomar` da, por hilo, el mensaje que le toca, el más viejo primero
 * y uno por hilo, y `chatwoot_portal_marcar` fija el próximo intento. Aquí se hace la
 * llamada a Chatwoot con el token del usuario de servicio de E10:
 *
 *   1. El contacto, con el identificador al azar que la base ya guardó
 *      (`dtd-portal:<uuid>`) y el nombre del mensaje. Un 422 (ya existe) o un intento
 *      anterior incierto lo buscan en vez de crear otro.
 *   2. La conversación del hilo. Después de un incierto se reusa la de la bandeja que no
 *      esté vinculada a otro hilo.
 *   3. El mensaje, `incoming`, con `source_id = dtd:<id del mensaje>`. Después de un
 *      incierto, antes de reenviar se busca ese source_id en la conversación, página por
 *      página hacia atrás hasta pasar la hora del mensaje (`buscarMensajePorSourceId`).
 *
 * Cada vínculo se guarda apenas existe, antes del paso siguiente. A Chatwoot solo van el
 * nombre, el identificador y el texto: ni teléfono, ni correo, ni cédula o RIF, ni Shipping
 * Mark, ni el client_id, que este archivo nunca recibe. En los logs, solo códigos.
 *
 * Con el flag `chatwoot_portal` apagado o sin `chatwootPortalConfig()`, no hace nada.
 *
 * SDD-0719 §4.4, los casos del portal (con la 0576; sin ella, las columnas nuevas no vienen y todo
 * sigue como arriba):
 *
 *   · La conversación de un caso nace con los atributos `caso` (el código) y `titulo`, y su primer
 *     mensaje va encabezado con «Caso <código> · <título>». Después de un incierto se reusa solo la
 *     conversación de SU caso (atributo `caso`), no la de otro caso del mismo cliente.
 *   · Un mensaje con archivos sale por multipart, con los bytes del depósito `soporte-adjuntos` leídos
 *     con la credencial de servicio. Un archivo ya purgado por la conservación no va: el texto lleva
 *     la línea «(archivo vencido)».
 *   · La cola reclama a lo sumo `VIDEOS_POR_CORRIDA` mensajes con video por corrida (memoria y tiempo).
 *   · Un hilo nuevo cuyo cliente ya tiene contacto (lo creó otro hilo de la misma tanda) lo lee de la
 *     base antes de crear otro.
 *
 * Al contacto siguen sin ir teléfono, correo, cédula o RIF ni Shipping Mark (E10-D35): el título y la
 * descripción los escribe el cliente para el equipo.
 */

/** Fila de `chatwoot_portal_tomar`. Las cinco últimas, desde la 0576 (SDD-0719). */
interface Tomado {
  mensaje_id: string;
  hilo_id: string;
  autor: string | null;
  cuerpo: string;
  enviado_at: string;
  intento: number;
  verificar: boolean;
  identificador: string;
  contacto_id: number | null;
  contacto_source_id: string | null;
  conversacion_id: number | null;
  con_archivos?: boolean | null;
  con_video?: boolean | null;
  primero?: boolean | null;
  caso_codigo?: string | null;
  caso_titulo?: string | null;
}

/** SDD-0719: cuántos mensajes con video toma una corrida. Un video pesa hasta 50 MB en memoria. */
export const VIDEOS_POR_CORRIDA = 1;
export const LINEA_ARCHIVO_VENCIDO = "(archivo vencido)";

/** «Caso RC-2026-001 · Título»: el encabezado del primer mensaje de un caso en Chatwoot. */
export function encabezadoDelCaso(codigo: string, titulo: string | null | undefined): string {
  const t = titulo?.trim();
  return t ? `Caso ${codigo} · ${t}` : `Caso ${codigo}`;
}

export interface ResultadoEnvioPortal {
  tomados: number;
  enviados: number;
  fallidos: number;
  omitido?: "sin_configurar" | "apagado" | "base";
}

type Intento = { ok: true; chatwootMessageId: number } | { ok: false; codigo: string; incierto: boolean };

const NOMBRE_SIN_AUTOR = "Cliente del portal";
const PRESUPUESTO_MS = 25_000;

const sourceIdDe = (mensajeId: string) => `dtd:${mensajeId}`;
const identificadorDe = (uuid: string) => `dtd-portal:${uuid}`;

/** Un código para `chatwoot_portal_salida.error` (`^[a-z0-9_]{1,40}$`). */
function codigo(paso: "contacto" | "conversacion" | "mensaje", error: ChatwootError | "busqueda_incompleta"): string {
  return `${paso}_${error}`.toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 40);
}

/** Después de un POST, una respuesta que no se entiende también es incierta: pudo haberse creado. */
function falloPost(paso: "contacto" | "conversacion" | "mensaje", error: ChatwootError): Intento {
  return { ok: false, codigo: codigo(paso, error), incierto: envioIncierto(error) || error === "respuesta_invalida" };
}

/** Un GET que falla no crea nada, pero no deja saber si el intento anterior entró. */
function falloLectura(paso: "contacto" | "conversacion" | "mensaje", error: ChatwootError | "busqueda_incompleta"): Intento {
  return { ok: false, codigo: codigo(paso, error), incierto: true };
}

async function vincular(
  admin: SupabaseClient,
  cfg: ChatwootPortalConfig,
  hiloId: string,
  contacto: ContactoPortal,
  conversacionId: number | null,
): Promise<void> {
  const { error } = await admin.rpc("chatwoot_portal_vincular", {
    p_tenant_id: cfg.tenantId,
    p_hilo_id: hiloId,
    p_contacto_id: contacto.contactoId,
    p_contacto_source_id: contacto.sourceId,
    p_inbox_id: conversacionId === null ? null : cfg.inboxPortalId,
    p_conversacion_id: conversacionId,
  });
  if (error) throw new Error(`chatwoot_portal_vincular: ${error.code ?? "sin código"}`);
}

/**
 * La conversación de la bandeja que un intento incierto ya creó: la más nueva que no tiene hilo. Con
 * casos (SDD-0719), solo la que lleva el atributo `caso` de este hilo; para el hilo sin caso, solo la
 * que no lo lleva: un cliente con dos casos no se queda con la conversación del otro.
 */
async function conversacionSinHilo(
  admin: SupabaseClient,
  cfg: ChatwootPortalConfig,
  contactoId: number,
  caso: string | null,
): Promise<{ ok: true; id: number | null } | { ok: false; error: ChatwootError }> {
  const r = await listarConversacionesContacto(cfg, contactoId);
  if (!r.ok) return r;
  const candidatas = r.data
    .filter((c) => c.inboxId === cfg.inboxPortalId && (c.caso ?? null) === caso)
    .map((c) => c.id);
  if (candidatas.length === 0) return { ok: true, id: null };
  const { data, error } = await admin
    .from("chatwoot_portal_hilos")
    .select("chatwoot_conversation_id")
    .eq("tenant_id", cfg.tenantId)
    .in("chatwoot_conversation_id", candidatas);
  if (error) throw new Error(`chatwoot_portal_hilos: ${error.code ?? "sin código"}`);
  const ocupadas = new Set(((data ?? []) as { chatwoot_conversation_id: number }[]).map((f) => Number(f.chatwoot_conversation_id)));
  const libres = candidatas.filter((id) => !ocupadas.has(id)).sort((a, b) => b - a);
  return { ok: true, id: libres[0] ?? null };
}

/**
 * El contacto que otro hilo del mismo cliente ya guardó después de que esta fila se tomó (dos hilos
 * nuevos de un cliente en la misma tanda: los dos llegan con el contacto nulo). Por el identificador,
 * que es único: este archivo nunca recibe el client_id.
 */
async function contactoGuardado(
  admin: SupabaseClient,
  cfg: ChatwootPortalConfig,
  identificador: string,
): Promise<ContactoPortal | null> {
  const { data, error } = await admin
    .from("chatwoot_portal_contactos")
    .select("chatwoot_contact_id, chatwoot_source_id")
    .eq("tenant_id", cfg.tenantId)
    .eq("identificador", identificador)
    .limit(1);
  if (error) throw new Error(`chatwoot_portal_contactos: ${error.code ?? "sin código"}`);
  const fila = ((data ?? []) as { chatwoot_contact_id: number | null; chatwoot_source_id: string | null }[])[0];
  return fila && fila.chatwoot_contact_id !== null && fila.chatwoot_source_id
    ? { contactoId: Number(fila.chatwoot_contact_id), sourceId: fila.chatwoot_source_id }
    : null;
}

/**
 * Lo que sale a Chatwoot de un mensaje: el texto (con el encabezado del caso si es el primero) y los
 * archivos del depósito. Un archivo purgado agrega «(archivo vencido)» al texto. `null`: un archivo
 * que debería estar no se pudo leer (se reintenta).
 */
async function contenidoDelMensaje(
  admin: SupabaseClient,
  cfg: ChatwootPortalConfig,
  fila: Tomado,
): Promise<{ texto: string; archivos: ArchivoSaliente[] } | null> {
  const partes: string[] = [];
  if (fila.caso_codigo && fila.primero) partes.push(encabezadoDelCaso(fila.caso_codigo, fila.caso_titulo));
  if (fila.cuerpo.trim() !== "") partes.push(fila.cuerpo);
  const archivos: ArchivoSaliente[] = [];
  if (fila.con_archivos) {
    const filas = await archivosDeMensajes(admin, { tenantId: cfg.tenantId, mensajeIds: [fila.mensaje_id] });
    if (filas === null) throw new Error("archivos_de_mensaje");
    const deposito = depositoDeSupabase(admin);
    const vencidos: string[] = [];
    for (const a of filas) {
      if (a.vencido) {
        vencidos.push(LINEA_ARCHIVO_VENCIDO);
        continue;
      }
      const bytes = await deposito.descargar(a.ruta);
      if (!bytes) return null;
      archivos.push({ nombre: a.nombre, tipo: a.tipo, bytes });
    }
    if (vencidos.length > 0) partes.push(vencidos.join("\n"));
  }
  return { texto: partes.join("\n\n"), archivos };
}

async function enviarUno(admin: SupabaseClient, cfg: ChatwootPortalConfig, fila: Tomado): Promise<Intento> {
  const caso = fila.caso_codigo ?? null;
  // 1. El contacto.
  let contacto: ContactoPortal | null =
    fila.contacto_id !== null && fila.contacto_source_id !== null
      ? { contactoId: Number(fila.contacto_id), sourceId: fila.contacto_source_id }
      : null;
  if (!contacto) contacto = await contactoGuardado(admin, cfg, fila.identificador);
  if (!contacto) {
    const identificador = identificadorDe(fila.identificador);
    if (fila.verificar) {
      const b = await buscarContactoPortal(cfg, identificador, cfg.inboxPortalId);
      if (!b.ok) return falloLectura("contacto", b.error);
      contacto = b.data;
    }
    if (!contacto) {
      const c = await crearContactoPortal(cfg, {
        inboxId: cfg.inboxPortalId,
        nombre: fila.autor?.trim() || NOMBRE_SIN_AUTOR,
        identificador,
      });
      if (c.ok) {
        contacto = c.data;
      } else if (c.error === "http_422") {
        // Ya existe con ese identificador: lo creó un intento anterior.
        const b = await buscarContactoPortal(cfg, identificador, cfg.inboxPortalId);
        if (!b.ok) return falloLectura("contacto", b.error);
        if (!b.data) return falloPost("contacto", c.error);
        contacto = b.data;
      } else {
        return falloPost("contacto", c.error);
      }
    }
    await vincular(admin, cfg, fila.hilo_id, contacto, null);
  }

  // 2. La conversación del hilo.
  let conversacionId = fila.conversacion_id === null ? null : Number(fila.conversacion_id);
  if (conversacionId === null) {
    if (fila.verificar) {
      const libre = await conversacionSinHilo(admin, cfg, contacto.contactoId, caso);
      if (!libre.ok) return falloLectura("conversacion", libre.error);
      conversacionId = libre.id;
    }
    if (conversacionId === null) {
      const c = await crearConversacionPortal(cfg, {
        inboxId: cfg.inboxPortalId,
        contactoId: contacto.contactoId,
        sourceId: contacto.sourceId,
        ...(caso ? { atributos: { caso, titulo: fila.caso_titulo?.trim() || caso } } : {}),
      });
      if (!c.ok) return falloPost("conversacion", c.error);
      conversacionId = c.data;
    }
    await vincular(admin, cfg, fila.hilo_id, contacto, conversacionId);
  }

  // 3. El mensaje, una sola vez aunque se reintente.
  const sourceId = sourceIdDe(fila.mensaje_id);
  if (fila.verificar) {
    const b = await buscarMensajePorSourceId(cfg, conversacionId, sourceId, new Date(fila.enviado_at));
    if (!b.ok) return falloLectura("mensaje", b.error);
    if (b.data !== null) return { ok: true, chatwootMessageId: b.data };
  }
  // Sin la 0576 no vienen las columnas de los casos: el texto sale como hoy.
  if (fila.caso_codigo === undefined && fila.con_archivos === undefined) {
    const m = await crearMensajeEntrante(cfg, conversacionId, { texto: fila.cuerpo, sourceId });
    return m.ok ? { ok: true, chatwootMessageId: m.data } : falloPost("mensaje", m.error);
  }
  const destino = conversacionId;
  // Un mensaje con video espera su turno en el proceso: leerlo del depósito y subirlo, de a uno.
  return conTurnoDeVideo(fila.con_video === true, async (): Promise<Intento> => {
    const contenido = await contenidoDelMensaje(admin, cfg, fila);
    // Un archivo que no está en el depósito: no sale incompleto; se reintenta y, si sigue, queda atascado.
    if (!contenido) return { ok: false, codigo: "mensaje_archivo_no_disponible", incierto: false };
    const m =
      contenido.archivos.length > 0
        ? await crearMensajeEntranteConArchivos(cfg, destino, { texto: contenido.texto, sourceId, archivos: contenido.archivos })
        : await crearMensajeEntrante(cfg, destino, { texto: contenido.texto, sourceId });
    return m.ok ? { ok: true, chatwootMessageId: m.data } : falloPost("mensaje", m.error);
  });
}

async function marcar(admin: SupabaseClient, cfg: ChatwootPortalConfig, fila: Tomado, r: Intento): Promise<void> {
  // Si cerrar falla, la fila queda en «enviando» y a los 5 min se retoma como incierta:
  // busca el source_id antes de reenviar, así que no duplica.
  const { error } = await admin.rpc("chatwoot_portal_marcar", {
    p_tenant_id: cfg.tenantId,
    p_mensaje_id: fila.mensaje_id,
    p_intento: fila.intento,
    p_ok: r.ok,
    p_chatwoot_message_id: r.ok ? r.chatwootMessageId : null,
    p_error: r.ok ? null : r.codigo,
    p_incierto: r.ok ? false : r.incierto,
  });
  if (error) console.warn(`[chatwoot-portal] chatwoot_portal_marcar: ${error.code ?? "sin código"}`);
}

/**
 * Manda lo que la cola tenga listo: del cron, todo el tenant; del portal, solo su hilo.
 * Toma de a `limite` y vuelve a tomar (el siguiente mensaje de cada hilo) hasta que no
 * queda nada, `maxVueltas` o el presupuesto de tiempo. No lanza por lo que responda
 * Chatwoot ni por un error que devuelva la base; quien la llama atrapa el resto.
 */
export async function enviarPortalPendientes(
  admin: SupabaseClient,
  opciones: { hiloId?: string; limite?: number; maxVueltas?: number; presupuestoMs?: number } = {},
): Promise<ResultadoEnvioPortal> {
  const resultado: ResultadoEnvioPortal = { tomados: 0, enviados: 0, fallidos: 0 };
  const cfg = chatwootPortalConfig();
  if (!cfg) return { ...resultado, omitido: "sin_configurar" };
  const flags = await listFeatureFlags(admin, cfg.tenantId);
  if (!flags.chatwoot_portal) return { ...resultado, omitido: "apagado" };

  const inicio = Date.now();
  const presupuesto = opciones.presupuestoMs ?? PRESUPUESTO_MS;
  const maxVueltas = opciones.maxVueltas ?? 10;
  // SDD-0719: los mensajes con video que quedan por tomar en esta corrida. Sin la 0576 la cola no
  // conoce `p_max_videos` (PGRST202): se llama como antes y no hay videos que contar.
  let videosLibres = VIDEOS_POR_CORRIDA;
  let conTopeDeVideos = true;
  for (let vuelta = 0; vuelta < maxVueltas && Date.now() - inicio < presupuesto; vuelta += 1) {
    const base = { p_tenant_id: cfg.tenantId, p_limite: opciones.limite ?? 10, p_conversation_id: opciones.hiloId ?? null };
    let { data, error } = await admin.rpc(
      "chatwoot_portal_tomar",
      conTopeDeVideos ? { ...base, p_max_videos: videosLibres } : base,
    );
    if (error?.code === "PGRST202" && conTopeDeVideos) {
      conTopeDeVideos = false;
      ({ data, error } = await admin.rpc("chatwoot_portal_tomar", base));
    }
    if (error) {
      // Sin la migración (o con la base caída) no rompe: lo intenta la próxima corrida.
      console.warn(`[chatwoot-portal] chatwoot_portal_tomar: ${error.code ?? "sin código"}`);
      return resultado.tomados === 0 ? { ...resultado, omitido: "base" } : resultado;
    }
    const filas = (data ?? []) as Tomado[];
    if (filas.length === 0) break;
    for (const fila of filas) {
      resultado.tomados += 1;
      if (fila.con_video) videosLibres = Math.max(0, videosLibres - 1);
      let r: Intento;
      try {
        r = await enviarUno(admin, cfg, fila);
      } catch {
        // La base falló a mitad de camino: pudo quedar algo creado en Chatwoot sin vincular.
        r = { ok: false, codigo: "base", incierto: true };
      }
      await marcar(admin, cfg, fila, r);
      if (r.ok) {
        resultado.enviados += 1;
      } else {
        resultado.fallidos += 1;
        console.warn(`[chatwoot-portal] envío falló: ${r.codigo}`);
      }
    }
  }
  return resultado;
}

/**
 * El portal pide el envío de su hilo después de guardar el mensaje, sin esperarlo: corre
 * con `after()`, cuando el cliente ya tiene su respuesta. Sin configuración no agenda
 * nada. Si falla, lo manda el cron `chatwoot-reintentos`.
 */
export function pedirEnvioPortal(hiloId: string): void {
  if (!chatwootPortalConfig()) return;
  try {
    after(async () => {
      try {
        await enviarPortalPendientes(createAdminClient(), { hiloId, limite: 1, maxVueltas: 5 });
      } catch (e) {
        console.warn(`[chatwoot-portal] envío desde el portal falló: ${e instanceof Error ? e.name : "error"}`);
      }
    });
  } catch {
    // `after()` solo vale dentro de un request; fuera (pruebas, scripts) lo manda el cron.
  }
}

export interface AvisoRezagoPortal {
  avisados: number;
  sinLlegar: number;
  atascados: number;
  omitido?: "sin_configurar" | "apagado" | "base";
}

/**
 * El aviso de E10-D40: si hay mensajes del portal que llevan más de 15 min sin llegar a
 * Chatwoot, o alguno atascado, un push a los admins activos con solo números, una vez por
 * hora (UTC) mientras dure. Nunca lanza.
 */
export async function avisarRezagoPortal(admin: SupabaseClient, ahora: Date = new Date()): Promise<AvisoRezagoPortal> {
  const vacio: AvisoRezagoPortal = { avisados: 0, sinLlegar: 0, atascados: 0 };
  const cfg = chatwootPortalConfig();
  if (!cfg) return { ...vacio, omitido: "sin_configurar" };
  const flags = await listFeatureFlags(admin, cfg.tenantId);
  if (!flags.chatwoot_portal) return { ...vacio, omitido: "apagado" };

  const { data, error } = await admin.rpc("chatwoot_portal_rezagados", { p_tenant_id: cfg.tenantId });
  if (error) {
    console.warn(`[chatwoot-portal] chatwoot_portal_rezagados: ${error.code ?? "sin código"}`);
    return { ...vacio, omitido: "base" };
  }
  const fila = (Array.isArray(data) ? data[0] : data) as { sin_llegar?: number; atascados?: number } | null;
  const sinLlegar = Number(fila?.sin_llegar ?? 0);
  const atascados = Number(fila?.atascados ?? 0);
  if (!(sinLlegar > 0)) return { ...vacio, sinLlegar: 0, atascados: 0 };

  const clave = `chatwoot-portal-rezago:${ahora.toISOString().slice(0, 13)}`;
  const [admins, ya] = await Promise.all([
    admin.from("user_tenants").select("user_id").eq("tenant_id", cfg.tenantId).eq("role", "admin").is("disabled_at", null),
    admin.from("outbox_push_events").select("target_id").eq("tenant_id", cfg.tenantId).eq("payload->>clave_evento", clave),
  ]);
  if (admins.error || ya.error) {
    // Sin saber a quién ya se avisó, mejor la próxima corrida que repetir.
    console.warn(`[chatwoot-portal] aviso: ${(admins.error ?? ya.error)?.code ?? "sin código"}`);
    return { ...vacio, sinLlegar, atascados, omitido: "base" };
  }
  const avisados = new Set(((ya.data ?? []) as { target_id: string }[]).map((f) => f.target_id));
  const faltan = ((admins.data ?? []) as { user_id: string }[]).map((f) => f.user_id).filter((u) => !avisados.has(u));

  const cuerpo =
    `Portal → Chatwoot: ${sinLlegar} ${sinLlegar === 1 ? "mensaje" : "mensajes"} sin llegar` +
    (atascados > 0 ? `, ${atascados} ${atascados === 1 ? "atascado" : "atascados"}` : "") +
    ".";
  let encolados = 0;
  for (const userId of faltan) {
    const id = await enqueueUserPush(admin, cfg.tenantId, userId, {
      title: "Portal → Chatwoot",
      body: cuerpo,
      url: "/studio/bandeja",
      tag: "chatwoot-portal-rezago",
      claveEvento: clave,
    });
    if (id) encolados += 1;
  }
  if (encolados > 0) await drainOperarioPushOutbox(admin);
  return { avisados: encolados, sinLlegar, atascados };
}

export interface ResumenPortal {
  encendido: boolean;
  sinLlegar: number;
  atascados: number;
}

/**
 * Los números de la tarjeta «Portal → Chatwoot» de la Bandeja (SDD-0586, 10.5, PR 1b), para el
 * admin: los mismos del aviso de E10-D40. `null` sin configuración o si la base no responde.
 * Apagado, no llama a la cola.
 */
export async function resumenPortal(admin: SupabaseClient, tenantId: string): Promise<ResumenPortal | null> {
  const cfg = chatwootPortalConfig();
  if (!cfg || cfg.tenantId !== tenantId) return null;
  const flags = await listFeatureFlags(admin, cfg.tenantId);
  if (!flags.chatwoot_portal) return { encendido: false, sinLlegar: 0, atascados: 0 };
  const { data, error } = await admin.rpc("chatwoot_portal_rezagados", { p_tenant_id: cfg.tenantId });
  if (error) {
    console.warn(`[chatwoot-portal] resumen: ${error.code ?? "sin código"}`);
    return null;
  }
  const fila = (Array.isArray(data) ? data[0] : data) as { sin_llegar?: number; atascados?: number } | null;
  return { encendido: true, sinLlegar: Number(fila?.sin_llegar ?? 0), atascados: Number(fila?.atascados ?? 0) };
}
