/**
 * Portal · canal Conversaciones (SDD-0056 · Fase 1).
 *
 * El cliente del portal NO tiene RLS de lectura sobre `conversations` /
 * `conversation_messages` (esas tablas son del EQUIPO del tenant). Para mostrarle
 * SU propio hilo del canal `portal` usamos el admin client, scopeado EXPLÍCITO
 * por el client_id ya resuelto por sesión (mismo patrón que loadPendingAcceptance
 * del dashboard). El cliente escribe vía la RPC SECURITY DEFINER
 * `portal_post_message` (no toca estas tablas directo).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { soporteCasosEncendido } from "./soporte-casos/interruptor";

/**
 * Ventana rodante del hilo del lado del CLIENTE (SDD-0148 · retención): el cliente
 * ve solo los últimos N días en el portal. NO se borra nada — el registro completo
 * vive para siempre del lado del ERP (buena práctica: data-minimization para el
 * cliente + la empresa conserva el activo). Buena práctica de la industria = 60-90
 * días; founder eligió 90 (3 meses). El resumen mensual (Fase 2) cubre el histórico.
 */
export const PORTAL_CLIENT_WINDOW_DAYS = 90;

/**
 * SDD-0719: desde la 0574 un cliente puede tener, además de su chat, un hilo `portal` por
 * cada caso. «El hilo del portal» de este archivo es SIEMPRE el chat: el que no tiene caso.
 * El filtro va con el interruptor encendido o apagado: si se encendió, se crearon casos y se
 * volvió a apagar, sin el filtro `.maybeSingle()` encontraría varios hilos y el chat saldría
 * vacío, o mostraría el hilo de un caso.
 */
const COLUMNA_DEL_CASO = "case_claim_id";

/** Marca del acuse que el sistema deja en cada caso: no es una respuesta del equipo. */
const PREFIJO_ACUSE = "acuse:";

function hilosVivosDelPortal(admin: SupabaseClient, clientId: string, columnas: string) {
  return admin
    .from("conversations")
    .select(columnas)
    .eq("client_id", clientId)
    .eq("channel", "portal")
    .is("deleted_at", null);
}

/**
 * El hilo del chat del cliente (el `portal` vivo sin caso), o null.
 *
 * Una base sin la 0574 no tiene la columna del caso y responde 42703: ahí no puede haber
 * hilos de caso, así que se consulta como siempre.
 */
async function hiloDelChat(admin: SupabaseClient, clientId: string): Promise<string | null> {
  const sinCaso = await hilosVivosDelPortal(admin, clientId, "id")
    .is(COLUMNA_DEL_CASO, null)
    .maybeSingle<{ id: string }>();
  if (!sinCaso.error) return sinCaso.data?.id ?? null;
  if (sinCaso.error.code !== "42703") return null;
  const { data } = await hilosVivosDelPortal(admin, clientId, "id").maybeSingle<{ id: string }>();
  return data?.id ?? null;
}

/**
 * La última respuesta del equipo en los casos del cliente, sin contar el acuse. Solo con
 * `soporte_casos` encendido: apagado, los casos no se ven en el portal y no encienden el
 * punto. Sin la 0574 la consulta falla y devuelve null.
 */
async function ultimaRespuestaEnCasos(admin: SupabaseClient, clientId: string): Promise<string | null> {
  const { data: hilos, error } = await hilosVivosDelPortal(admin, clientId, "id, tenant_id").not(
    COLUMNA_DEL_CASO,
    "is",
    null,
  );
  const deCaso = (error ? [] : ((hilos ?? []) as unknown as Array<{ id: string; tenant_id: string }>));
  if (deCaso.length === 0) return null;
  if (!(await soporteCasosEncendido(admin, deCaso[0].tenant_id))) return null;

  const { data } = await admin
    .from("conversation_messages")
    .select("sent_at, external_msg_id")
    .in(
      "conversation_id",
      deCaso.map((h) => h.id),
    )
    .eq("direction", "out")
    .order("sent_at", { ascending: false })
    .limit(50);
  const respuestas = ((data ?? []) as Array<{ sent_at: string; external_msg_id: string | null }>)
    .filter((m) => !(m.external_msg_id ?? "").startsWith(PREFIJO_ACUSE))
    .map((m) => m.sent_at)
    .sort((a, b) => (Date.parse(b) || 0) - (Date.parse(a) || 0));
  return respuestas[0] ?? null;
}

export type PortalThreadMessage = {
  id: string;
  direction: "in" | "out";
  body: string;
  authorName: string | null;
  sentAt: string;
};

/**
 * Timestamp del ÚLTIMO mensaje del equipo (direction='out') en el chat `portal`
 * del cliente y, con `soporte_casos` encendido, en sus casos (sin contar el acuse
 * del sistema, SDD-0719), o null si no hay respuestas. Sirve para el badge de no-leídos del
 * nav del portal (SDD-0148 #4): el client compara este ISO con lo que guardó en
 * localStorage la última vez que abrió Soporte → punto si hay algo más nuevo.
 * Best-effort (admin, scope por client_id); null ante cualquier problema.
 */
export async function getPortalLastReplyAt(
  admin: SupabaseClient,
  clientId: string,
): Promise<string | null> {
  const [enChat, enCasos] = await Promise.all([
    ultimaRespuestaEnChat(admin, clientId),
    ultimaRespuestaEnCasos(admin, clientId).catch(() => null),
  ]);
  if (!enChat || !enCasos) return enChat ?? enCasos;
  return Date.parse(enCasos) > Date.parse(enChat) ? enCasos : enChat;
}

async function ultimaRespuestaEnChat(admin: SupabaseClient, clientId: string): Promise<string | null> {
  const chatId = await hiloDelChat(admin, clientId);
  if (!chatId) return null;

  const { data } = await admin
    .from("conversation_messages")
    .select("sent_at")
    .eq("conversation_id", chatId)
    .eq("direction", "out")
    .order("sent_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ sent_at: string }>();
  return data?.sent_at ?? null;
}

/**
 * Id del hilo `portal` del chat del cliente, el que no es de un caso (o null si aún no escribió). Lo usa la pantalla
 * de Soporte para el subscribe de realtime (SDD-0148 #3): el componente client se
 * suscribe a `conversation_messages` filtrando por este id. Best-effort.
 */
export async function getPortalConversationId(
  admin: SupabaseClient,
  clientId: string,
): Promise<string | null> {
  return hiloDelChat(admin, clientId);
}

/**
 * Un resumen mensual client-facing (SDD-0149 F3). `period` = primer día del mes (date).
 */
export type PortalConversationDigest = {
  id: string;
  period: string;
  clientSummary: string;
};

/**
 * Los resúmenes mensuales que el cliente PUEDE ver en el portal (SDD-0149 F3). Solo
 * los que tienen `client_summary` (el `summary` interno del asesor NUNCA sale de acá).
 * Admin client scopeado EXPLÍCITO por client_id (mismo patrón que el hilo). Reciente
 * primero. Best-effort: [] ante cualquier problema.
 */
export async function listPortalConversationDigests(
  admin: SupabaseClient,
  clientId: string,
): Promise<PortalConversationDigest[]> {
  const { data, error } = await admin
    .from("conversation_monthly_digests")
    .select("id, period, client_summary")
    .eq("client_id", clientId)
    .not("client_summary", "is", null)
    .order("period", { ascending: false })
    .limit(24);

  if (error || !data) return [];

  return (
    data as Array<{ id: string; period: string; client_summary: string | null }>
  )
    .filter((d) => (d.client_summary ?? "").trim().length > 0)
    .map((d) => ({
      id: d.id,
      period: d.period,
      clientSummary: (d.client_summary ?? "").trim(),
    }));
}

/**
 * El hilo del chat del canal `portal` del cliente, nunca el de un caso (mensajes cronológicos). Recibe el
 * ADMIN client + el client_id resuelto por sesión. Devuelve [] si no hay hilo
 * todavía. Scope EXPLÍCITO por client_id + channel='portal'.
 */
export async function getPortalThread(
  admin: SupabaseClient,
  clientId: string,
): Promise<PortalThreadMessage[]> {
  const chatId = await hiloDelChat(admin, clientId);
  if (!chatId) return [];

  // Ventana rodante del cliente (retención · SDD-0148): solo los últimos N días.
  // Filtro de LECTURA, no borra — el registro completo sigue en la DB para el ERP.
  const cutoff = new Date(
    Date.now() - PORTAL_CLIENT_WINDOW_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  return mensajesDelChat(admin, chatId, { desde: cutoff });
}

type FilaDelChat = { id: string; direction: "in" | "out"; body: string; author_name: string | null; sent_at: string };

/**
 * Los mensajes del chat, en orden cronológico. Con `desde`, los primeros 200 desde esa fecha
 * (lo de siempre); sin `desde`, los 200 más recientes de toda la historia.
 */
async function mensajesDelChat(
  admin: SupabaseClient,
  chatId: string,
  de: { desde: string | null },
): Promise<PortalThreadMessage[]> {
  let consulta = admin
    .from("conversation_messages")
    .select("id, direction, body, author_name, sent_at")
    .eq("conversation_id", chatId);
  if (de.desde) consulta = consulta.gte("sent_at", de.desde);
  const { data, error } = await consulta.order("sent_at", { ascending: de.desde !== null }).limit(200);
  if (error || !data) return [];
  const filas = data as FilaDelChat[];
  const cronologico = de.desde ? filas : [...filas].reverse();
  return cronologico.map((m) => ({
    id: m.id,
    direction: m.direction,
    body: m.body,
    authorName: m.author_name,
    sentAt: m.sent_at,
  }));
}

/**
 * «Conversaciones anteriores» (SDD-0719 §4.7, S-8): el chat de antes, de solo lectura, con
 * `soporte_casos` encendido. La spec la muestra siempre que el cliente haya escrito alguna vez,
 * así que NO lleva la ventana de 90 días del chat de hoy (revisión de la PR #871): trae los 200
 * mensajes más recientes de toda la historia. Con el interruptor apagado no se usa.
 */
export async function getPortalChatAnterior(
  admin: SupabaseClient,
  clientId: string,
): Promise<PortalThreadMessage[]> {
  const chatId = await hiloDelChat(admin, clientId);
  if (!chatId) return [];
  return mensajesDelChat(admin, chatId, { desde: null });
}
