/**
 * SDD-0719 · Todo lo que el portal le pide a la base para los casos, en un solo archivo.
 *
 * Aquí, y solo aquí, se nombran las funciones, la tabla y las columnas que nacen en la
 * migración 0574, que sigue pendiente de aplicar. Lo que llama a este archivo corre detrás
 * del interruptor `soporte_casos`, que no existe (y por lo tanto está apagado) en una base
 * sin la 0574: ver `interruptor.ts` y la declaración en
 * `supabase/pending-migration-symbol-declarations.json`.
 *
 * Dos clientes, y no se mezclan:
 *   · `sesion`: el del cliente del portal. Con él se llaman las tres funciones de casos, que
 *     sacan el tenant y el cliente de la sesión. Es la frontera: lo que ellas no devuelven,
 *     no es de este cliente.
 *   · `admin`: la credencial de servicio. El cliente del portal no lee los archivos ni borra
 *     mensajes; el servidor lo hace por él, SIEMPRE acotando por el tenant y el hilo que la
 *     sesión ya demostró que son suyos.
 *
 * Ninguna función lanza: devuelven el error o null, y quien llama decide.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export type ErrorBase = { code?: string | null; message?: string | null };

/** Marca del mensaje de acuse que escribe `portal_caso_crear`: `acuse:<caso>`. */
export const PREFIJO_ACUSE = "acuse:";
/** Marca del mensaje de cierre que escribe el sistema (0576): `cierre:<caso>:<n>`. */
export const PREFIJO_CIERRE = "cierre:";

// ─── Las tres funciones de casos (con la sesión del cliente) ─────────────────

export type CasoCreado = {
  casoId: string;
  codigo: string;
  hiloId: string;
  mensajeId: string;
  repetido: boolean;
};

export async function crearCaso(
  sesion: SupabaseClient,
  datos: { titulo: string; tipo: string; descripcion: string; envioId: string | null; intento: string },
): Promise<{ caso: CasoCreado | null; error: ErrorBase | null }> {
  const { data, error } = await sesion.rpc("portal_caso_crear", {
    p_title: datos.titulo,
    p_claim_type: datos.tipo,
    p_description: datos.descripcion,
    p_shipment_id: datos.envioId,
    p_request_id: datos.intento,
  });
  if (error) return { caso: null, error };
  const fila = data as Record<string, unknown> | null;
  if (
    typeof fila?.claim_id !== "string" ||
    typeof fila.claim_code !== "string" ||
    typeof fila.conversation_id !== "string" ||
    typeof fila.message_id !== "string"
  ) {
    return { caso: null, error: { code: "respuesta_incompleta" } };
  }
  return {
    caso: {
      casoId: fila.claim_id,
      codigo: fila.claim_code,
      hiloId: fila.conversation_id,
      mensajeId: fila.message_id,
      repetido: fila.replayed === true,
    },
    error: null,
  };
}

export type RespuestaCreada = { hiloId: string; mensajeId: string; repetido: boolean; reabierto: boolean };

export async function responderCaso(
  sesion: SupabaseClient,
  datos: { casoId: string; cuerpo: string; intento: string; conArchivos: boolean },
): Promise<{ respuesta: RespuestaCreada | null; error: ErrorBase | null }> {
  const { data, error } = await sesion.rpc("portal_caso_responder", {
    p_claim_id: datos.casoId,
    p_body: datos.cuerpo,
    p_request_id: datos.intento,
    p_con_archivos: datos.conArchivos,
  });
  if (error) return { respuesta: null, error };
  const fila = data as Record<string, unknown> | null;
  if (typeof fila?.conversation_id !== "string" || typeof fila.message_id !== "string") {
    return { respuesta: null, error: { code: "respuesta_incompleta" } };
  }
  return {
    respuesta: {
      hiloId: fila.conversation_id,
      mensajeId: fila.message_id,
      repetido: fila.replayed === true,
      reabierto: fila.reabierto === true,
    },
    error: null,
  };
}

/** Una fila de `portal_casos_listar`, tal como sale. */
export type FilaCaso = {
  claim_id: string;
  claim_code: string;
  title: string | null;
  claim_type: string;
  claim_status: string;
  created_at: string;
  conversation_id: string | null;
  hilo_estado: string | null;
  resolved_at: string | null;
  ultimo_mensaje_at: string | null;
  ultimo_mensaje_dir: string | null;
  equipo_respondio: boolean | null;
};

export async function listarCasosDeLaSesion(
  sesion: SupabaseClient,
): Promise<{ filas: FilaCaso[] | null; error: ErrorBase | null }> {
  const { data, error } = await sesion.rpc("portal_casos_listar");
  if (error) return { filas: null, error };
  return { filas: Array.isArray(data) ? (data as FilaCaso[]) : [], error: null };
}

// ─── El hilo de un caso (servidor, acotado por tenant y cliente) ─────────────

export type HiloDelCaso = {
  hiloId: string;
  estado: string;
  noLeidos: number;
  ultimoMensajeAt: string | null;
  /** `last_resolved_at`: cuándo se cerró por última vez; es lo que mide el plazo de 7 días. */
  cerradoEn: string | null;
};

/** El hilo vivo de un caso, solo si es de ese tenant y de ese cliente. */
export async function hiloDelCaso(
  admin: SupabaseClient,
  de: { tenantId: string; clienteId: string; casoId: string },
): Promise<HiloDelCaso | null> {
  const { data, error } = await admin
    .from("conversations")
    .select("id, status, unread_count, last_message_at, last_resolved_at")
    .eq("tenant_id", de.tenantId)
    .eq("client_id", de.clienteId)
    .eq("channel", "portal")
    .eq("case_claim_id", de.casoId)
    .is("deleted_at", null)
    .maybeSingle<{
      id: string;
      status: string;
      unread_count: number | null;
      last_message_at: string | null;
      last_resolved_at: string | null;
    }>();
  if (error || !data) return null;
  return {
    hiloId: data.id,
    estado: data.status,
    noLeidos: Number(data.unread_count ?? 0),
    ultimoMensajeAt: data.last_message_at,
    cerradoEn: data.last_resolved_at ?? null,
  };
}

/**
 * El mensaje que ya dejó este intento, si lo hay. Las funciones de casos marcan cada mensaje
 * del cliente con `portal:<cliente>:<intento>`; como el cliente va en la marca y sale de la
 * sesión, un intento ajeno no se puede nombrar.
 */
export async function mensajeDelIntento(
  admin: SupabaseClient,
  de: { tenantId: string; clienteId: string; intento: string },
): Promise<{ mensajeId: string; hiloId: string; cuerpo: string } | null> {
  const { data, error } = await admin
    .from("conversation_messages")
    .select("id, conversation_id, body")
    .eq("tenant_id", de.tenantId)
    .eq("external_msg_id", `portal:${de.clienteId}:${de.intento}`)
    .maybeSingle<{ id: string; conversation_id: string; body: string | null }>();
  if (error || !data) return null;
  return { mensajeId: data.id, hiloId: data.conversation_id, cuerpo: (data.body ?? "").trim() };
}

export type MensajeDelHilo = {
  id: string;
  direccion: "in" | "out";
  cuerpo: string;
  autor: string | null;
  enviadoEn: string;
  esAcuse: boolean;
};

export const MENSAJES_POR_PAGINA = 50;
export type CursorDelHilo = { enviadoEn: string; id: string };

/** Cursor externo: conserva los microsegundos de Postgres y rechaza sintaxis PostgREST. */
export function cursorDelHilo(fecha?: string, id?: string): CursorDelHilo | undefined {
  if (typeof fecha !== "string" || typeof id !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(fecha) ||
      !Number.isFinite(Date.parse(fecha)) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return undefined;
  return { enviadoEn: fecha, id };
}

/** Tramo reciente con un testigo adicional; visible en orden cronológico estable. */
export async function mensajesDelHilo(
  admin: SupabaseClient,
  de: { tenantId: string; hiloId: string; antes?: CursorDelHilo },
): Promise<MensajeDelHilo[] | null> {
  let consulta = admin
    .from("conversation_messages")
    .select("id, direction, body, author_name, sent_at, external_msg_id")
    .eq("tenant_id", de.tenantId)
    .eq("conversation_id", de.hiloId)
    .order("sent_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(MENSAJES_POR_PAGINA + 1);
  if (de.antes) {
    const c = cursorDelHilo(de.antes.enviadoEn, de.antes.id);
    if (!c) return null;
    consulta = consulta.or(`sent_at.lt.${c.enviadoEn},and(sent_at.eq.${c.enviadoEn},id.lt.${c.id})`);
  }
  const { data, error } = await consulta;
  if (error || !data) return null;
  return (
    data as Array<{
      id: string;
      direction: "in" | "out";
      body: string | null;
      author_name: string | null;
      sent_at: string;
      external_msg_id: string | null;
    }>
  ).reverse().map((m) => ({
    id: m.id,
    direccion: m.direction,
    cuerpo: m.body ?? "",
    autor: m.author_name,
    enviadoEn: m.sent_at,
    esAcuse: (m.external_msg_id ?? "").startsWith(PREFIJO_ACUSE),
  }));
}

// ─── Los archivos de un mensaje (servidor) ───────────────────────────────────

const TABLA_DE_ARCHIVOS = "conversation_message_attachments";

export type FilaArchivo = {
  id: string;
  mensajeId: string;
  ruta: string;
  nombre: string;
  tipo: string;
  peso: number;
  clase: "foto" | "documento" | "video";
  vencido: boolean;
};

export async function archivosDeMensajes(
  admin: SupabaseClient,
  de: { tenantId: string; mensajeIds: string[] },
): Promise<FilaArchivo[] | null> {
  if (de.mensajeIds.length === 0) return [];
  const { data, error } = await admin
    .from(TABLA_DE_ARCHIVOS)
    .select("id, message_id, storage_path, file_name, content_type, size_bytes, kind, purged_at, created_at")
    .eq("tenant_id", de.tenantId)
    .in("message_id", de.mensajeIds)
    .order("created_at", { ascending: true });
  if (error || !data) return null;
  return (data as Array<Record<string, unknown>>).map((a) => ({
    id: String(a.id),
    mensajeId: String(a.message_id),
    ruta: String(a.storage_path),
    nombre: String(a.file_name),
    tipo: String(a.content_type),
    peso: Number(a.size_bytes ?? 0),
    clase: a.kind as FilaArchivo["clase"],
    vencido: a.purged_at != null,
  }));
}

export type ResultadoDeRegistro = "registrado" | "ya_estaba" | "tope" | "error";

/**
 * Registra un archivo ya revisado. La ruta es única: si un reintento llega a la vez, el
 * segundo recibe 23505 y eso también es «quedó registrado». 23514 es el tope de la base
 * (5 archivos, 1 video, clase y peso).
 */
export async function registrarArchivo(
  admin: SupabaseClient,
  archivo: { tenantId: string; mensajeId: string; ruta: string; nombre: string; tipo: string; peso: number; clase: string },
): Promise<ResultadoDeRegistro> {
  const { error } = await admin.from(TABLA_DE_ARCHIVOS).insert({
    tenant_id: archivo.tenantId,
    message_id: archivo.mensajeId,
    storage_path: archivo.ruta,
    file_name: archivo.nombre,
    content_type: archivo.tipo,
    size_bytes: archivo.peso,
    kind: archivo.clase,
    origin: "portal",
  });
  if (!error) return "registrado";
  if (error.code === "23505") return "ya_estaba";
  return error.code === "23514" ? "tope" : "error";
}

// ─── Deshacer un mensaje que quedó vacío (servidor) ──────────────────────────

/**
 * Borra el mensaje del cliente SOLO si sigue sin texto: es el que dejó
 * `portal_caso_responder` esperando archivos que no llegaron a registrarse. Devuelve la hora
 * del mensaje borrado (`sent_at`), o null si no borró nada.
 */
export async function borrarMensajeVacio(
  admin: SupabaseClient,
  de: { tenantId: string; hiloId: string; mensajeId: string },
): Promise<string | null> {
  const { data, error } = await admin
    .from("conversation_messages")
    .delete()
    .eq("tenant_id", de.tenantId)
    .eq("conversation_id", de.hiloId)
    .eq("id", de.mensajeId)
    .eq("direction", "in")
    .eq("body", "")
    .select("id, sent_at");
  if (error || !Array.isArray(data) || data.length === 0) return null;
  return String((data[0] as { sent_at: unknown }).sent_at);
}

/**
 * Le pone texto a un mensaje del cliente que quedó vacío (un envío que se cortó y cuyo
 * reintento trae el texto). Solo si sigue `in` y sin texto. Devuelve si lo completó.
 */
export async function completarMensajeVacio(
  admin: SupabaseClient,
  de: { tenantId: string; hiloId: string; mensajeId: string; cuerpo: string },
): Promise<boolean> {
  const { data, error } = await admin
    .from("conversation_messages")
    .update({ body: de.cuerpo })
    .eq("tenant_id", de.tenantId)
    .eq("conversation_id", de.hiloId)
    .eq("id", de.mensajeId)
    .eq("direction", "in")
    .eq("body", "")
    .select("id");
  return !error && Array.isArray(data) && data.length > 0;
}

/**
 * El último mensaje que queda en el hilo, sin contar el acuse ni el cierre del sistema (ninguno de los
 * dos mueve `last_message_at`).
 */
async function ultimoMensajeQueQueda(
  admin: SupabaseClient,
  de: { tenantId: string; hiloId: string },
): Promise<string | null> {
  const { data, error } = await admin
    .from("conversation_messages")
    .select("sent_at, external_msg_id")
    .eq("tenant_id", de.tenantId)
    .eq("conversation_id", de.hiloId)
    .order("sent_at", { ascending: false })
    .limit(20);
  if (error || !data) return null;
  const fila = (data as Array<{ sent_at: string; external_msg_id: string | null }>).find(
    (m) => {
      const externo = m.external_msg_id ?? "";
      return !externo.startsWith(PREFIJO_ACUSE) && !externo.startsWith(PREFIJO_CIERRE);
    },
  );
  return fila?.sent_at ?? null;
}

/**
 * Devuelve el hilo a como estaba antes del mensaje que se borró. Devuelve si todo quedó.
 *
 * - **Solo si nadie lo movió después.** Todo se condiciona a que `last_message_at` siga siendo
 *   la hora del mensaje borrado: si el equipo respondió (o entró otro mensaje) en medio, el hilo
 *   ya tiene un último mensaje posterior y no se retrocede nada (revisión de la PR #871).
 * - La fecha nueva sale de los mensajes que quedan (sin el acuse ni el cierre); `antes` solo es respaldo.
 * - Si el mensaje lo había reabierto, vuelve a `resuelto`. Eso dispara el sello de la 0574
 *   (`conversations_sello_cierre`), que pondría `last_resolved_at` en la hora de ahora y
 *   volvería a empezar el plazo de 7 días: la fecha del cierre se devuelve en un segundo update
 *   que no toca `status` (el sello solo corre con `update of status`).
 * - El contador de no leídos baja solo si nadie lo movió (`antes.noLeidos + 1`).
 *
 * Sin `antes` (un reintento: no se sabe cómo estaba) se corrige solo la fecha y devuelve false.
 */
export async function restaurarHilo(
  admin: SupabaseClient,
  de: { tenantId: string; hiloId: string; borradoEn: string; antes: HiloDelCaso | null; reabierto: boolean },
): Promise<boolean> {
  const antes = de.antes;
  const queda = (await ultimoMensajeQueQueda(admin, de)) ?? antes?.ultimoMensajeAt ?? null;
  const cambios: Record<string, unknown> = { last_message_at: queda };
  if (de.reabierto && antes) cambios.status = antes.estado;
  const fecha = await admin
    .from("conversations")
    .update(cambios)
    .eq("tenant_id", de.tenantId)
    .eq("id", de.hiloId)
    .eq("last_message_at", de.borradoEn)
    .select("id");
  const intacto = !fecha.error && Array.isArray(fecha.data) && fecha.data.length > 0;
  const cierre =
    de.reabierto && antes && intacto
      ? await admin
          .from("conversations")
          .update({ last_resolved_at: antes.cerradoEn })
          .eq("tenant_id", de.tenantId)
          .eq("id", de.hiloId)
      : { error: null };
  const contador = antes
    ? await admin
        .from("conversations")
        .update({ unread_count: antes.noLeidos })
        .eq("tenant_id", de.tenantId)
        .eq("id", de.hiloId)
        .eq("unread_count", antes.noLeidos + 1)
    : { error: null };
  return !fecha.error && !cierre.error && !contador.error && antes !== null;
}
