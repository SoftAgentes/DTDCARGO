/**
 * SDD-0719 · Dobles en memoria para probar el portal de casos sin base ni depósito.
 *
 * `baseFalsa` no es más permisiva que la base de verdad en lo que estas pruebas miran:
 *  - APLICA los filtros (`eq`, `is null`, `not is null`, `in`, `gte`), el orden y el límite.
 *    Quitar un `.eq("tenant_id", …)` del código cambia lo que la consulta devuelve.
 *  - Las tres funciones de casos y `portal_post_message` siguen la 0574: el cliente y el
 *    tenant salen de la SESIÓN (nunca de un parámetro), con sus códigos SC001 a SC004, el
 *    reintento por intento, el acuse y la regla de los 7 días.
 *  - La tabla de archivos repite el único de la ruta (23505) y los topes del trigger y del
 *    check (23514): 5 archivos, 1 video, clase ↔ tipo ↔ peso, ruta bajo el tenant.
 *  - `sin0574` responde 42703 a toda consulta que nombre `case_claim_id`, como una base donde
 *    la migración todavía no se aplicó.
 *
 * Lo que NO modela: RLS, transacciones ni concurrencia. Eso lo prueba el contrato SQL de la
 * 0574 (`soporte-casos.migration.test.ts`).
 *
 * `depositoFalso` guarda los objetos en un mapa y deja provocar fallos por operación.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DepositoAdjuntos } from "../deposito";

export type Fila = Record<string, unknown>;
export type Sesion = { clienteId: string; tenantId: string; nombre: string; markbox: string };

export const TENANT_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const TENANT_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
export const CLIENTE_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
export const CLIENTE_A2 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
export const CLIENTE_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
export const SESION_A: Sesion = { clienteId: CLIENTE_A, tenantId: TENANT_A, nombre: "Cliente sintético A", markbox: "DTD-0001" };
export const SESION_A2: Sesion = { clienteId: CLIENTE_A2, tenantId: TENANT_A, nombre: "Cliente sintético A2", markbox: "DTD-0002" };
export const SESION_B: Sesion = { clienteId: CLIENTE_B, tenantId: TENANT_B, nombre: "Cliente sintético B", markbox: "DTD-0001" };

type ErrorFalso = { code: string; message: string };
type Respuesta = { data: unknown; error: ErrorFalso | null };

const TABLAS = [
  "conversations",
  "conversation_messages",
  "conversation_message_attachments",
  "feature_flags",
  "client_claims",
] as const;

const TOPE = { foto: 10485760, documento: 10485760, video: 52428800 } as const;
const TIPOS_POR_CLASE: Record<string, string[]> = {
  foto: ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"],
  documento: ["application/pdf"],
  video: ["video/mp4", "video/quicktime", "video/webm"],
};

let contador = 0;
/** Un uuid determinista y válido para las filas que crea el doble. */
export function uuidFalso(): string {
  contador += 1;
  return `00000000-0000-4000-8000-${contador.toString(16).padStart(12, "0")}`;
}

export function baseFalsa(opciones: { sin0574?: boolean } = {}) {
  const tablas: Record<string, Fila[]> = Object.fromEntries(TABLAS.map((t) => [t, []]));
  const llamadas: { nombre: string; args: Fila }[] = [];
  const estado = {
    ahora: new Date("2026-12-01T15:00:00.000Z"),
    /** La próxima alta en la tabla de archivos falla con este código (una vez por unidad). */
    fallarArchivos: 0,
    perderRespuestaAlta: null as null | "transporte" | "excepcion",
    fallarLecturaArchivos: false as boolean | "excepcion",
    lecturasIntento: [] as ("ok" | "error" | "excepcion" | "ausente" | "otro_hilo" | "otro_mensaje")[],
    perderRespuestaCompletar: false,
    /** El borrado de mensajes falla. */
    fallarBorrado: false,
    sin0574: opciones.sin0574 ?? false,
  };
  const filas = (tabla: string): Fila[] => (tablas[tabla] ??= []);
  const iso = (desfaseMs = 0) => new Date(estado.ahora.getTime() + desfaseMs).toISOString();

  function encender(tenantId: string, clave: string, encendido = true): void {
    const fila = filas("feature_flags").find((f) => f.tenant_id === tenantId && f.key === clave);
    if (fila) fila.enabled = encendido;
    else filas("feature_flags").push({ tenant_id: tenantId, key: clave, enabled: encendido });
  }
  const encendidoEn = (tenantId: string) =>
    filas("feature_flags").some((f) => f.tenant_id === tenantId && f.key === "soporte_casos" && f.enabled === true);

  function consulta(tabla: string, tipo: "select" | "update" | "delete", cambios?: Fila) {
    const filtros: ((fila: Fila) => boolean)[] = [];
    const orden: { columna: string; ascendente: boolean }[] = [];
    let limite: number | null = null;
    let devuelve = tipo === "select";
    let falta = false;
    const columna = (nombre: string) => {
      if (estado.sin0574 && nombre === "case_claim_id") falta = true;
    };
    const valor = (fila: Fila, nombre: string) => (fila[nombre] === undefined ? null : fila[nombre]);

    const correr = (): Respuesta => {
      if (falta) return { data: null, error: { code: "42703", message: `column ${tabla}.case_claim_id does not exist` } };
      if (tipo === "delete" && tabla === "conversation_messages" && estado.fallarBorrado) {
        return { data: null, error: { code: "XX000", message: "doble: el borrado falla" } };
      }
      let acierto = filas(tabla).filter((fila) => filtros.every((f) => f(fila)));
      if (tipo === "select") {
        if (tabla === "conversation_message_attachments" && estado.fallarLecturaArchivos) {
          if (estado.fallarLecturaArchivos === "excepcion") throw new Error("doble: sin conexión");
          return { data: null, error: { code: "", message: "doble: sin lectura" } };
        }
        if (orden.length) {
          acierto = [...acierto].sort((a, b) => {
            for (const {columna: col, ascendente} of orden) {
            const x = String(valor(a, col) ?? "");
            const y = String(valor(b, col) ?? "");
            const comparacion = ascendente ? x.localeCompare(y) : y.localeCompare(x);
            if (comparacion) return comparacion;
            }
            return 0;
          });
        }
        if (limite !== null) acierto = acierto.slice(0, limite);
        return { data: structuredClone(acierto), error: null };
      }
      if (tipo === "update") {
        for (const fila of acierto) {
          const antes = fila.status;
          Object.assign(fila, structuredClone(cambios ?? {}));
          // El trigger `conversations_sello_cierre` de la 0574: un update que pone `status` en
          // un hilo de caso que pasa a `resuelto` desde otro estado sella `last_resolved_at` con
          // la hora, pise lo que pise el mismo update.
          if (
            tabla === "conversations" &&
            cambios && "status" in cambios &&
            fila.case_claim_id != null &&
            fila.status === "resuelto" &&
            antes !== "resuelto"
          ) {
            fila.last_resolved_at = iso();
          }
        }
      } else {
        tablas[tabla] = filas(tabla).filter((fila) => !acierto.includes(fila));
        if (tabla === "conversation_messages") {
          const borrados = new Set(acierto.map((f) => f.id));
          tablas.conversation_message_attachments = filas("conversation_message_attachments").filter(
            (a) => !borrados.has(a.message_id),
          );
        }
      }
      if (tipo === "update" && tabla === "conversation_messages" && estado.perderRespuestaCompletar) {
        estado.perderRespuestaCompletar = false;
        return { data: null, error: { code: "", message: "doble: sin respuesta tras completar" } };
      }
      return { data: devuelve ? structuredClone(acierto) : null, error: null };
    };

    const api = {
      eq(nombre: string, esperado: unknown) {
        columna(nombre);
        filtros.push((fila) => valor(fila, nombre) !== null && valor(fila, nombre) === esperado);
        return api;
      },
      is(nombre: string, esperado: null) {
        columna(nombre);
        filtros.push((fila) => valor(fila, nombre) === esperado);
        return api;
      },
      not(nombre: string, operador: string, esperado: unknown) {
        if (operador !== "is" || esperado !== null) throw new Error("doble: solo not(col, 'is', null)");
        columna(nombre);
        filtros.push((fila) => valor(fila, nombre) !== null);
        return api;
      },
      in(nombre: string, lista: unknown[]) {
        columna(nombre);
        filtros.push((fila) => valor(fila, nombre) !== null && lista.includes(valor(fila, nombre)));
        return api;
      },
      gte(nombre: string, minimo: string) {
        filtros.push((fila) => valor(fila, nombre) !== null && String(valor(fila, nombre)) >= minimo);
        return api;
      },
      or(expresion: string) {
        const partes = /^sent_at.lt.(.+),and\(sent_at.eq.(.+),id.lt.([^,)]+)\)$/.exec(expresion);
        if (!partes || partes[1] !== partes[2]) throw new Error("doble: cursor inesperado");
        filtros.push((fila) => String(fila.sent_at) < partes[1] || (fila.sent_at === partes[1] && String(fila.id) < partes[3]));
        return api;
      },
      order(nombre: string, opciones?: { ascending?: boolean }) {
        orden.push({ columna: nombre, ascendente: opciones?.ascending !== false });
        return api;
      },
      limit(n: number) {
        limite = n;
        return api;
      },
      select() {
        devuelve = true;
        return api;
      },
      async maybeSingle(): Promise<Respuesta> {
        const r = correr();
        if (r.error) return r;
        const lista = (r.data as Fila[] | null) ?? [];
        if (lista.length > 1) return { data: null, error: { code: "PGRST116", message: "doble: varias filas" } };
        if (tabla === "conversation_messages") {
          const modo = estado.lecturasIntento.shift();
          if (modo === "error") return { data: null, error: { code: "", message: "doble: sin respuesta" } };
          if (modo === "excepcion") throw new Error("doble: sin conexión");
          if (modo === "ausente") return { data: null, error: null };
          if (modo === "otro_hilo") return { data: { ...lista[0], conversation_id: uuidFalso() }, error: null };
          if (modo === "otro_mensaje") return { data: { ...lista[0], id: uuidFalso() }, error: null };
        }
        return { data: lista[0] ?? null, error: null };
      },
      then<T>(resolver: (r: Respuesta) => T, rechazar?: (motivo: unknown) => T) {
        return Promise.resolve().then(correr).then(resolver, rechazar);
      },
    };
    return api;
  }

  function insertar(tabla: string, nueva: Fila) {
    const correr = (): Respuesta => {
      const fila: Fila = { id: uuidFalso(), created_at: iso(), ...structuredClone(nueva) };
      if (tabla === "conversation_message_attachments") {
        if (estado.fallarArchivos > 0) {
          estado.fallarArchivos -= 1;
          return { data: null, error: { code: "XX000", message: "doble: el alta falla" } };
        }
        const existentes = filas(tabla);
        if (existentes.some((a) => a.storage_path === fila.storage_path)) {
          return { data: null, error: { code: "23505", message: "conversation_message_attachments_storage_path_key" } };
        }
        const mensaje = filas("conversation_messages").find((m) => m.id === fila.message_id && m.tenant_id === fila.tenant_id);
        const delMensaje = existentes.filter((a) => a.message_id === fila.message_id);
        const clase = String(fila.kind);
        const coherente =
          !!mensaje &&
          String(fila.storage_path).startsWith(`${fila.tenant_id}/`) &&
          (TIPOS_POR_CLASE[clase] ?? []).includes(String(fila.content_type)) &&
          Number(fila.size_bytes) > 0 &&
          Number(fila.size_bytes) <= TOPE[clase as keyof typeof TOPE] &&
          delMensaje.length < 5 &&
          !(clase === "video" && delMensaje.some((a) => a.kind === "video"));
        if (!coherente) return { data: null, error: { code: "23514", message: "doble: tope o coherencia" } };
        fila.purged_at ??= null;
      }
      filas(tabla).push(fila);
      if (tabla === "conversation_message_attachments" && estado.perderRespuestaAlta) {
        const modo = estado.perderRespuestaAlta;
        estado.perderRespuestaAlta = null;
        if (modo === "excepcion") throw new Error("doble: se perdió la respuesta");
        return { data: null, error: { code: "", message: "doble: se perdió la respuesta" } };
      }
      return { data: null, error: null };
    };
    return {
      then<T>(resolver: (r: Respuesta) => T, rechazar?: (motivo: unknown) => T) {
        return Promise.resolve().then(correr).then(resolver, rechazar);
      },
    };
  }

  const fallo = (code: string, message: string): Respuesta => ({ data: null, error: { code, message } });

  function hiloDeCaso(sesion: Sesion, casoId: unknown): Fila | undefined {
    const caso = filas("client_claims").find(
      (k) => k.id === casoId && k.tenant_id === sesion.tenantId && k.client_id === sesion.clienteId && !k.deleted_at,
    );
    if (!caso) return undefined;
    return filas("conversations").find(
      (c) =>
        c.case_claim_id === caso.id &&
        c.tenant_id === sesion.tenantId &&
        c.client_id === sesion.clienteId &&
        c.channel === "portal" &&
        !c.deleted_at,
    );
  }

  function rpc(sesion: Sesion | null, nombre: string, args: Fila): Respuesta {
    llamadas.push({ nombre, args: structuredClone(args) });
    if (!sesion) return fallo("42501", "No autorizado: la sesión no es un cliente válido del portal");
    const externo = `portal:${sesion.clienteId}:${String(args.p_request_id)}`;

    if (nombre === "portal_post_message") {
      const cuerpo = String(args.p_body ?? "").trim();
      const conIntento = "p_request_id" in args;
      const previo = conIntento
        ? filas("conversation_messages").find((m) => m.tenant_id === sesion.tenantId && m.external_msg_id === externo)
        : undefined;
      if (previo) return { data: { conversation_id: previo.conversation_id, message_id: previo.id, replayed: true }, error: null };
      if (encendidoEn(sesion.tenantId)) return fallo("SC002", "SOPORTE_POR_CASOS");
      let chat = filas("conversations").find(
        (c) => c.client_id === sesion.clienteId && c.channel === "portal" && !c.deleted_at && (c.case_claim_id ?? null) === null,
      );
      if (!chat) {
        chat = {
          id: uuidFalso(), tenant_id: sesion.tenantId, client_id: sesion.clienteId, channel: "portal", status: "abierto",
          deleted_at: null, case_claim_id: null, unread_count: 0, last_message_at: null,
        };
        filas("conversations").push(chat);
      }
      const mensaje = {
        id: uuidFalso(), tenant_id: sesion.tenantId, conversation_id: chat.id, direction: "in", body: cuerpo,
        author_name: sesion.nombre, sent_at: iso(), external_msg_id: conIntento ? externo : null,
      };
      filas("conversation_messages").push(mensaje);
      chat.unread_count = Number(chat.unread_count) + 1;
      chat.last_message_at = mensaje.sent_at;
      return { data: conIntento ? { conversation_id: chat.id, message_id: mensaje.id, replayed: false } : chat.id, error: null };
    }

    if (!encendidoEn(sesion.tenantId)) return fallo("SC001", "SOPORTE_CASOS_APAGADO");

    if (nombre === "portal_casos_listar") {
      const casos = filas("client_claims").filter(
        (k) =>
          k.tenant_id === sesion.tenantId &&
          k.client_markbox === sesion.markbox &&
          (k.client_id === null || k.client_id === sesion.clienteId) &&
          !k.deleted_at,
      );
      return {
        data: casos.map((k) => {
          const hilo = filas("conversations").find(
            (c) => c.case_claim_id === k.id && c.tenant_id === k.tenant_id && c.client_id === sesion.clienteId && !c.deleted_at,
          );
          const mensajes = filas("conversation_messages")
            .filter((m) => hilo && m.conversation_id === hilo.id && m.external_msg_id !== `acuse:${String(k.id)}`)
            .sort((a, b) => String(b.sent_at).localeCompare(String(a.sent_at)));
          // Como la 0576: el cierre del sistema no es respuesta ni dirección, pero su fecha sí es movimiento.
          const esCierre = (m: Fila) => String(m.external_msg_id ?? "").startsWith("cierre:");
          const reales = mensajes.filter((m) => !esCierre(m));
          const cierre = mensajes.find(esCierre);
          const fechas = [reales[0]?.sent_at, cierre?.sent_at].filter((x): x is string => typeof x === "string").sort();
          return {
            claim_id: k.id, claim_code: k.claim_code, title: k.case_title ?? null, claim_type: k.claim_type,
            claim_status: k.status, created_at: k.created_at,
            conversation_id: hilo?.id ?? null, hilo_estado: hilo?.status ?? null, resolved_at: hilo?.last_resolved_at ?? null,
            ultimo_mensaje_at: fechas[fechas.length - 1] ?? null, ultimo_mensaje_dir: reales[0]?.direction ?? null,
            equipo_respondio: reales.some((m) => m.direction === "out"),
          };
        }),
        error: null,
      };
    }

    if (nombre === "portal_caso_crear") {
      if (!args.p_request_id) return fallo("22023", "CASO_SIN_INTENTO");
      const titulo = String(args.p_title ?? "").trim().replace(/\s+/g, " ");
      const descripcion = String(args.p_description ?? "").trim();
      if (titulo.length < 3 || titulo.length > 120) return fallo("22023", "CASO_TITULO_INVALIDO");
      if (!["dano", "faltante", "retraso", "otro"].includes(String(args.p_claim_type))) return fallo("22023", "CASO_TIPO_INVALIDO");
      if (!descripcion || descripcion.length > 2000) return fallo("22023", "CASO_DESCRIPCION_INVALIDA");
      const previo = filas("client_claims").find(
        (k) => k.tenant_id === sesion.tenantId && k.client_markbox === sesion.markbox && k.client_request_id === args.p_request_id,
      );
      if (previo) {
        const hilo = filas("conversations").find((c) => c.case_claim_id === previo.id);
        const mensaje = filas("conversation_messages").find((m) => m.external_msg_id === externo && m.conversation_id === hilo?.id);
        return {
          data: { claim_id: previo.id, claim_code: previo.claim_code, conversation_id: hilo?.id, message_id: mensaje?.id, replayed: true },
          error: null,
        };
      }
      const numero = filas("client_claims").filter((k) => k.tenant_id === sesion.tenantId).length + 1;
      const caso = {
        id: uuidFalso(), tenant_id: sesion.tenantId, claim_code: `RC-2026-${String(numero).padStart(3, "0")}`,
        client_id: sesion.clienteId, client_markbox: sesion.markbox, claim_type: args.p_claim_type, description: descripcion,
        status: "reportado", source: "portal", client_request_id: args.p_request_id, case_title: titulo,
        shipment_id: args.p_shipment_id ?? null, created_at: iso(), deleted_at: null,
      };
      filas("client_claims").push(caso);
      const hilo = {
        id: uuidFalso(), tenant_id: sesion.tenantId, client_id: sesion.clienteId, channel: "portal", status: "abierto",
        is_case: true, case_claim_id: caso.id, last_message_at: iso(), last_resolved_at: null, unread_count: 1, deleted_at: null,
      };
      filas("conversations").push(hilo);
      const mensaje = {
        id: uuidFalso(), tenant_id: sesion.tenantId, conversation_id: hilo.id, direction: "in", body: descripcion,
        author_name: sesion.nombre, sent_at: iso(), external_msg_id: externo,
      };
      filas("conversation_messages").push(mensaje);
      if (args.p_acuse !== false) {
        filas("conversation_messages").push({
          id: uuidFalso(), tenant_id: sesion.tenantId, conversation_id: hilo.id, direction: "out", author_name: "DTD Cargo",
          body: `Recibimos tu caso. Este es tu número de caso: ${caso.claim_code}.`, sent_at: iso(1), external_msg_id: `acuse:${caso.id}`,
        });
      }
      return {
        data: { claim_id: caso.id, claim_code: caso.claim_code, conversation_id: hilo.id, message_id: mensaje.id, replayed: false },
        error: null,
      };
    }

    if (nombre === "portal_caso_responder") {
      if (!args.p_request_id) return fallo("22023", "CASO_SIN_INTENTO");
      const cuerpo = String(args.p_body ?? "").trim();
      if (cuerpo === "" && args.p_con_archivos !== true) return fallo("22023", "CASO_MENSAJE_VACIO");
      if (cuerpo.length > 4000) return fallo("22023", "CASO_MENSAJE_LARGO");
      const hilo = hiloDeCaso(sesion, args.p_claim_id);
      if (!hilo) return fallo("SC004", "CASO_NO_ENCONTRADO");
      const previo = filas("conversation_messages").find((m) => m.tenant_id === sesion.tenantId && m.external_msg_id === externo);
      if (previo) {
        return { data: { conversation_id: previo.conversation_id, message_id: previo.id, replayed: true, reabierto: false }, error: null };
      }
      let reabierto = false;
      if (hilo.status === "resuelto") {
        const cierre = hilo.last_resolved_at ? new Date(String(hilo.last_resolved_at)).getTime() : null;
        if (cierre !== null && estado.ahora.getTime() - cierre > 7 * 24 * 60 * 60 * 1000) {
          return fallo("SC003", "CASO_CERRADO_FUERA_DE_PLAZO");
        }
        reabierto = true;
      }
      const mensaje = {
        id: uuidFalso(), tenant_id: sesion.tenantId, conversation_id: hilo.id, direction: "in", body: cuerpo,
        author_name: sesion.nombre, sent_at: iso(), external_msg_id: externo,
      };
      filas("conversation_messages").push(mensaje);
      hilo.last_message_at = mensaje.sent_at;
      hilo.unread_count = Number(hilo.unread_count ?? 0) + 1;
      if (reabierto) hilo.status = "abierto";
      return { data: { conversation_id: hilo.id, message_id: mensaje.id, replayed: false, reabierto }, error: null };
    }

    return { data: null, error: null };
  }

  /** Un cliente de supabase-js de mentira. Con sesión: el del cliente del portal. Sin ella: la credencial de servicio. */
  function cliente(sesion: Sesion | null): SupabaseClient {
    return {
      from(tabla: string) {
        return {
          select: () => consulta(tabla, "select"),
          update: (cambios: Fila) => consulta(tabla, "update", cambios),
          delete: () => consulta(tabla, "delete"),
          insert: (nueva: Fila) => insertar(tabla, nueva),
        };
      },
      rpc: async (nombre: string, args: Fila = {}) => rpc(sesion, nombre, args),
    } as unknown as SupabaseClient;
  }

  return {
    tablas,
    filas,
    llamadas,
    estado,
    encender,
    /** El cliente con la sesión de un cliente del portal. */
    sesion: (de: Sesion) => cliente(de),
    /** El cliente con la credencial de servicio: sin sesión de portal. */
    admin: cliente(null),
    /** Atajo: las llamadas a una función. */
    llamadasA: (nombre: string) => llamadas.filter((l) => l.nombre === nombre),
  };
}

export type BaseFalsa = ReturnType<typeof baseFalsa>;

export type DepositoFalso = DepositoAdjuntos & {
  objetos: Map<string, { bytes: Uint8Array; tipo: string }>;
  /** Rutas para las que se firmó una subida, en orden. */
  permisos: string[];
  /** Enlaces de lectura pedidos: rutas y segundos. */
  lecturas: { rutas: string[]; segundos: number }[];
  /** Lo que hace el navegador con un permiso: dejar el objeto en la ruta firmada. */
  subirComoNavegador(url: string, bytes: Uint8Array, tipo: string): void;
  /**
   * `mover`: falla el paso a la carpeta definitiva. `moverARevision`: falla el primer paso, de
   * la carpeta del navegador a la de revisión.
   */
  fallar: { listar: boolean; mover: boolean; moverARevision: boolean; subir: boolean; firmar: boolean; cabecera: boolean };
  /**
   * Un Storage que NO respeta `upsert: false`: el navegador puede volver a escribir en la ruta
   * de su permiso aunque ya haya un objeto (revisión de la PR #871).
   */
  reemplazable: boolean;
  /** Se llama en cada lectura de cabecera: deja simular al navegador actuando en medio de la revisión. */
  alLeerCabecera: ((ruta: string) => void) | null;
};

export function depositoFalso(): DepositoFalso {
  const objetos = new Map<string, { bytes: Uint8Array; tipo: string }>();
  const permisos: string[] = [];
  const lecturas: { rutas: string[]; segundos: number }[] = [];
  const fallar = { listar: false, mover: false, moverARevision: false, subir: false, firmar: false, cabecera: false };
  const PREFIJO = "https://deposito.sintetico/subir/";
  const doble: DepositoFalso = {
    objetos,
    permisos,
    lecturas,
    fallar,
    reemplazable: false,
    alLeerCabecera: null,
    subirComoNavegador(url, bytes, tipo) {
      if (!url.startsWith(PREFIJO)) throw new Error("doble: no es un permiso de este depósito");
      const ruta = decodeURIComponent(url.slice(PREFIJO.length));
      if (!permisos.includes(ruta)) throw new Error("doble: ruta sin permiso");
      if (objetos.has(ruta) && !doble.reemplazable) throw new Error("doble: el permiso no reemplaza un objeto");
      objetos.set(ruta, { bytes, tipo });
    },
    async firmarSubida(ruta) {
      if (fallar.firmar) return null;
      permisos.push(ruta);
      return PREFIJO + encodeURIComponent(ruta);
    },
    async listar(carpeta) {
      if (fallar.listar) return null;
      const prefijo = `${carpeta}/`;
      const nombres = new Map<string, number>();
      for (const [ruta, objeto] of objetos) {
        if (!ruta.startsWith(prefijo)) continue;
        const resto = ruta.slice(prefijo.length);
        const barra = resto.indexOf("/");
        // Como Storage: lo que hay directamente en la carpeta; una subcarpeta sale una vez, sin peso.
        if (barra === -1) nombres.set(resto, objeto.bytes.length);
        else if (!nombres.has(resto.slice(0, barra))) nombres.set(resto.slice(0, barra), 0);
      }
      return [...nombres].map(([nombre, peso]) => ({ nombre, peso }));
    },
    async cabecera(ruta, bytes) {
      doble.alLeerCabecera?.(ruta);
      if (fallar.cabecera) return null;
      const objeto = objetos.get(ruta);
      return objeto ? objeto.bytes.slice(0, bytes) : null;
    },
    async descargar(ruta) {
      return objetos.get(ruta)?.bytes ?? null;
    },
    async subir(ruta, contenido, tipo) {
      if (fallar.subir) return false;
      objetos.set(ruta, { bytes: contenido, tipo });
      return true;
    },
    async mover(de, a) {
      const objeto = objetos.get(de);
      const aRevision = a.includes("/revision/");
      if ((aRevision ? fallar.moverARevision : fallar.mover) || !objeto || objetos.has(a)) return false;
      objetos.delete(de);
      objetos.set(a, objeto);
      return true;
    },
    async borrar(rutas) {
      for (const ruta of rutas) objetos.delete(ruta);
    },
    async firmarLectura(rutas, segundos) {
      lecturas.push({ rutas: [...rutas], segundos });
      return new Map(rutas.filter((r) => objetos.has(r)).map((r) => [r, `https://deposito.sintetico/leer/${encodeURIComponent(r)}?s=${segundos}`]));
    },
  };
  return doble;
}
