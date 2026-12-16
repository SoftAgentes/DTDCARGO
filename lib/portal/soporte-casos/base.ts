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
 *   · `admin`: la credencial de servicio. El servidor accede a los archivos por el
 *     tenant y el hilo que la sesión demostró que son suyos. No borra mensajes al reintentar.
 *
 * Ninguna función lanza: devuelven el error o null, y quien llama decide.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export type ErrorBase = { code?: string | null; message?: string | null };

/** Marca del mensaje de acuse que escribe `portal_caso_crear`: `acuse:<caso>`. */
export const PREFIJO_ACUSE = "acuse:";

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

/**
 * El mensaje que ya dejó este intento, si lo hay. Las funciones de casos marcan cada mensaje
 * del cliente con `portal:<cliente>:<intento>`; como el cliente va en la marca y sale de la
 * sesión, un intento ajeno no se puede nombrar.
 */
export async function mensajeDelIntento(
  admin: SupabaseClient,
  de: { tenantId: string; clienteId: string; intento: string },
): Promise<{ mensajeId: string; hiloId: string; cuerpo: string } | null | "incierto"> {
  try {
    const { data, error } = await admin
      .from("conversation_messages")
      .select("id, conversation_id, body")
      .eq("tenant_id", de.tenantId)
      .eq("external_msg_id", `portal:${de.clienteId}:${de.intento}`)
      .maybeSingle<{ id: string; conversation_id: string; body: string | null }>();
    if (error) return "incierto";
    if (data === null) return null;
    if (!data?.id || !data.conversation_id || (data.body !== null && typeof data.body !== "string")) return "incierto";
    return { mensajeId: data.id, hiloId: data.conversation_id, cuerpo: (data.body ?? "").trim() };
  } catch {
    return "incierto";
  }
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
  de: { tenantId: string; mensajeIds: string[]; activosDelPortal?: boolean },
): Promise<FilaArchivo[] | null> {
  if (de.mensajeIds.length === 0) return [];
  try {
    let consulta = admin
      .from(TABLA_DE_ARCHIVOS)
      .select("id, message_id, storage_path, file_name, content_type, size_bytes, kind, purged_at, created_at")
      .eq("tenant_id", de.tenantId)
      .in("message_id", de.mensajeIds);
    if (de.activosDelPortal) consulta = consulta.eq("origin", "portal").is("purged_at", null);
    const { data, error } = await consulta.order("created_at", { ascending: true });
    if (error || !Array.isArray(data)) return null;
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
  } catch {
    return null;
  }
}

export type ResultadoDeRegistro = "registrado" | "ya_estaba" | "tope" | "error" | "incierto";

/**
 * El alta puede haberse confirmado aunque PostgREST pierda la respuesta. Una colisión de
 * unicidad tampoco prueba por sí sola que el adjunto pertenezca a este mensaje. Incluso el
 * tope puede dispararse antes del índice único en un reintento del quinto archivo.
 */
export async function registrarArchivo(
  admin: SupabaseClient,
  archivo: { tenantId: string; mensajeId: string; ruta: string; nombre: string; tipo: string; peso: number; clase: string },
): Promise<ResultadoDeRegistro> {
  let codigo = "";
  try {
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
    codigo = error.code;
  } catch {
    // Una desconexión no permite inferir si la transacción se confirmó.
  }

  try {
    const { data, error } = await admin
      .from(TABLA_DE_ARCHIVOS)
      .select("id")
      .eq("tenant_id", archivo.tenantId)
      .eq("message_id", archivo.mensajeId)
      .eq("storage_path", archivo.ruta)
      .eq("origin", "portal")
      .is("purged_at", null)
      .maybeSingle();
    if (error) return "incierto";
    if (data?.id) return "ya_estaba";
  } catch {
    return "incierto";
  }
  if (codigo === "23514") return "tope";
  // Los errores de transporte, duplicados sin vínculo y respuestas desconocidas se
  // reintentan con los mismos identificadores. Un rechazo SQL conserva también el objeto.
  return /^(23|XX)[A-Z0-9]{3}$/.test(codigo) && codigo !== "23505" ? "error" : "incierto";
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
