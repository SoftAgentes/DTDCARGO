// @vitest-environment node
/**
 * DTD-AGT-036 · Contrato de identidad y permiso con dos usuarios de simulación
 * (Jose y el vendedor principal) en el mismo hilo demo del portal.
 *
 * No toca red, Chatwoot real ni base real: el doble de la base imita lo que hace
 * `chatwoot_portal_respuesta` (0520/0576): mapea el agente de Chatwoot al usuario
 * de Studio por `chatwoot_agent_links`, guarda el `external_msg_id = chatwoot:<id>`
 * y deduplica por ese id. Nada sale a un cliente real.
 *
 * Cubre:
 *  - autor correcto de cada envío (usuario ERP vinculado y agente de Chatwoot real);
 *  - fecha de Chatwoot, conversación y message id;
 *  - dos personas en el mismo hilo, sin doble mensaje ante un reintento;
 *  - una nota interna (private: true) nunca llega al portal;
 *  - un envío con credencial de servicio no se firma como Jose ni como el vendedor;
 *  - candados del servidor por tenant y por bandeja del portal.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const flags = vi.hoisted(() => ({ chatwoot_portal: true }));
const push = vi.hoisted(() => ({ notifyClientReplyPush: vi.fn(async () => undefined) }));

vi.mock("@/lib/studio/feature-flags-queries", () => ({ listFeatureFlags: vi.fn(async () => ({ ...flags })) }));
vi.mock("@/lib/studio/conversation-reply-push", () => push);
vi.mock("server-only", () => ({}));

import type { ContextoChatwoot } from "../webhook-procesar";
import type { EventoChatwoot } from "../webhook-events";
import {
  esRespuestaDelEquipo,
  interpretarMensajePortal,
  responderAlPortal,
  salientePortalDelPayload,
  type MensajePortal,
} from "../portal-manejadores";
import { destinosDe, rolChatwootDe } from "../matriz";

const T1 = "10000000-0000-4000-8000-000000000001";
const T2 = "10000000-0000-4000-8000-000000000002";
const JOSE_ERP = "20000000-0000-4000-8000-0000000000a1";
const VENDEDOR_ERP = "20000000-0000-4000-8000-0000000000b2";
const CLIENTE = "50000000-0000-4000-8000-0000000000cc";
const HILO = "60000000-0000-4000-8000-000000000001";
const INBOX_PORTAL = 9;
const INBOX_CLIENTES = 2;
const CONV = 9001;
const AGENTE_JOSE = 21;
const AGENTE_VENDEDOR = 22;
const SERVICIO = 1;
const ENV = {
  CHATWOOT_URL: "https://chat.ejemplo.test",
  CHATWOOT_ROUTER_TOKEN: "tok-router-sintetico",
  CHATWOOT_ACCOUNT_ID: "1",
  CHATWOOT_TENANT_ID: T1,
  CHATWOOT_INBOX_PORTAL_ID: String(INBOX_PORTAL),
};

const NOMBRE_JOSE = "Jose Simulación";
const NOMBRE_VENDEDOR = "Vendedor Principal Simulación";
const T_JOSE = "2026-12-26T15:00:00.000Z";
const T_VENDEDOR = "2026-12-26T15:01:00.000Z";

interface FilaHilo {
  tenant_id: string;
  conversation_id: string;
  direction: "out";
  author_user_id: string | null;
  author_name: string | null;
  body: string;
  external_msg_id: string;
  sent_at: string;
}

/** Base de Studio en memoria con la semántica de `chatwoot_portal_respuesta` (0520/0576). */
function baseDemo() {
  const filas: FilaHilo[] = [];
  const vinculos = new Map<number, { usuario: string; nombre: string }>([
    [AGENTE_JOSE, { usuario: JOSE_ERP, nombre: NOMBRE_JOSE }],
    [AGENTE_VENDEDOR, { usuario: VENDEDOR_ERP, nombre: NOMBRE_VENDEDOR }],
  ]);
  let unread = 3;
  let last: string | null = null;

  const rpc = vi.fn(async (nombre: string, args: Record<string, unknown>) => {
    if (nombre !== "chatwoot_portal_respuesta") throw new Error(`RPC inesperada ${nombre}`);
    if (args.p_tenant_id !== T1 || args.p_chatwoot_conversation_id !== CONV) {
      return { data: [{ resultado: "sin_hilo", cliente_id: null }], error: null };
    }
    if (filas.some((f) => f.tenant_id === T1 && f.external_msg_id === `chatwoot:${String(args.p_chatwoot_message_id)}`)) {
      return { data: [{ resultado: "duplicado", cliente_id: null }], error: null };
    }
    const cuerpo = typeof args.p_cuerpo === "string" ? args.p_cuerpo : "";
    if (cuerpo.trim() === "") return { data: [{ resultado: "sin_texto", cliente_id: null }], error: null };
    const agente = typeof args.p_chatwoot_user_id === "number" ? vinculos.get(args.p_chatwoot_user_id) : undefined;
    const cuando = new Date(Math.min(Date.parse(String(args.p_enviado_at ?? new Date().toISOString())), Date.now())).toISOString();
    filas.push({
      tenant_id: T1,
      conversation_id: HILO,
      direction: "out",
      author_user_id: agente?.usuario ?? null,
      author_name: agente?.nombre ?? null,
      body: cuerpo,
      external_msg_id: `chatwoot:${String(args.p_chatwoot_message_id)}`,
      sent_at: cuando,
    });
    unread = 0;
    last = cuando;
    return { data: [{ resultado: "insertado", cliente_id: CLIENTE }], error: null };
  });

  const admin = {
    rpc,
    from: () => {
      throw new Error("en vivo no se consulta la base: el contexto trae el saliente");
    },
  } as unknown as ContextoChatwoot["admin"];
  return { admin, filas, rpc, estado: () => ({ unread, last }) };
}

/** Carga del webhook de Chatwoot para un mensaje del hilo demo. */
function carga(args: {
  id: number;
  agenteId: number;
  nombre: string;
  texto: string;
  creado: string;
  privado?: boolean;
  tipo?: "user" | "agent_bot";
  inboxId?: number;
}) {
  return {
    event: "message_created",
    id: args.id,
    content: args.texto,
    content_type: "text",
    message_type: "outgoing",
    private: args.privado === true,
    source_id: null,
    created_at: args.creado,
    sender: { id: args.agenteId, name: args.nombre, type: args.tipo ?? "user" },
    inbox: { id: args.inboxId ?? INBOX_PORTAL, name: "Conversaciones del portal" },
    account: { id: 1 },
    conversation: {
      id: CONV,
      inbox_id: args.inboxId ?? INBOX_PORTAL,
      status: "open",
      unread_count: 0,
      meta: { sender: { phone_number: "+584125550101" } },
    },
  };
}

function evento(id: number, inboxId = INBOX_PORTAL): EventoChatwoot {
  return {
    evento: "message_created",
    clave: `message_created:${id}`,
    accountId: 1,
    mensajeId: id,
    avisar: false,
    conversacion: {
      id: CONV,
      inboxId,
      estado: "open",
      noLeidos: 0,
      asignadoId: null,
      ultimaActividad: null,
      fuenteActualizada: 0,
      telefonoUltimos10: "4125550101",
    },
  };
}

function contexto(admin: ReturnType<typeof baseDemo>["admin"], saliente: MensajePortal | null, tenantId = T1): ContextoChatwoot {
  return { admin, tenantId, salientePortal: saliente };
}

async function responder(
  admin: ReturnType<typeof baseDemo>["admin"],
  id: number,
  agenteId: number,
  nombre: string,
  texto: string,
  creado: string,
  extra: { privado?: boolean; tipo?: "user" | "agent_bot"; tenantId?: string } = {},
) {
  const payload = carga({ id, agenteId, nombre, texto, creado, privado: extra.privado, tipo: extra.tipo });
  const saliente = salientePortalDelPayload(payload, INBOX_PORTAL);
  await responderAlPortal(contexto(admin, saliente, extra.tenantId ?? T1), evento(id), {
    nuevo: true,
    aplicado: true,
    clientId: null,
  });
  return saliente;
}

beforeEach(() => {
  for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v);
  flags.chatwoot_portal = true;
  push.notifyClientReplyPush.mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("DTD-AGT-036 · Jose y el vendedor principal en el mismo hilo demo", () => {
  it("cada envío identifica su autor real, fecha, conversación y message id; un reintento no duplica", async () => {
    const b = baseDemo();
    await responder(b.admin, 7101, AGENTE_JOSE, NOMBRE_JOSE, "SINT hola, soy Jose", T_JOSE);
    await responder(b.admin, 7102, AGENTE_VENDEDOR, NOMBRE_VENDEDOR, "SINT yo continúo", T_VENDEDOR);
    // Reintento del mismo evento de Jose: el message id de Chatwoot es el mismo.
    const salienteOtraVez = salientePortalDelPayload(
      carga({ id: 7101, agenteId: AGENTE_JOSE, nombre: NOMBRE_JOSE, texto: "SINT hola, soy Jose", creado: T_JOSE }),
      INBOX_PORTAL,
    );
    await responderAlPortal(contexto(b.admin, salienteOtraVez), evento(7101), { nuevo: true, aplicado: true, clientId: null });

    expect(b.filas).toEqual([
      {
        tenant_id: T1,
        conversation_id: HILO,
        direction: "out",
        author_user_id: JOSE_ERP,
        author_name: NOMBRE_JOSE,
        body: "SINT hola, soy Jose",
        external_msg_id: "chatwoot:7101",
        sent_at: T_JOSE,
      },
      {
        tenant_id: T1,
        conversation_id: HILO,
        direction: "out",
        author_user_id: VENDEDOR_ERP,
        author_name: NOMBRE_VENDEDOR,
        body: "SINT yo continúo",
        external_msg_id: "chatwoot:7102",
        sent_at: T_VENDEDOR,
      },
    ]);
    expect(push.notifyClientReplyPush).toHaveBeenCalledTimes(2);
    expect(push.notifyClientReplyPush).toHaveBeenNthCalledWith(1, expect.anything(), { clientId: CLIENTE, body: "SINT hola, soy Jose" });
    expect(push.notifyClientReplyPush).toHaveBeenNthCalledWith(2, expect.anything(), { clientId: CLIENTE, body: "SINT yo continúo" });
    expect(b.estado()).toEqual({ unread: 0, last: T_VENDEDOR });
  });

  it("una nota interna de cualquiera de los dos NUNCA llega al cliente ni dispara push", async () => {
    const b = baseDemo();
    const privada = await responder(b.admin, 7103, AGENTE_JOSE, NOMBRE_JOSE, "SINT nota interna de Jose", T_JOSE, { privado: true });
    expect(privada).toMatchObject({ privado: true, agenteId: AGENTE_JOSE });
    expect(esRespuestaDelEquipo(privada!, INBOX_PORTAL)).toBe(false);
    expect(b.rpc).not.toHaveBeenCalled();
    expect(b.filas).toEqual([]);
    expect(push.notifyClientReplyPush).not.toHaveBeenCalled();
  });

  it("un envío con credencial de servicio no se firma como Jose ni como el vendedor", async () => {
    const b = baseDemo();
    await responder(b.admin, 7104, SERVICIO, "Servicio DTD Studio", "SINT mensaje del servicio", T_JOSE);
    expect(b.filas).toHaveLength(1);
    expect(b.filas[0]).toMatchObject({ author_user_id: null, author_name: null, external_msg_id: "chatwoot:7104" });
    expect(b.filas[0].author_user_id).not.toBe(JOSE_ERP);
    expect(b.filas[0].author_user_id).not.toBe(VENDEDOR_ERP);
  });

  it("un bot de Chatwoot nunca se firma como Jose ni como el vendedor", async () => {
    const b = baseDemo();
    const delBot = await responder(b.admin, 7105, AGENTE_JOSE, "Bot", "SINT del bot", T_JOSE, { tipo: "agent_bot" });
    expect(delBot?.agenteId).toBeNull();
    // Aunque un bot saque un mensaje público por la bandeja del portal, queda sin usuario ERP:
    // autor null (el portal muestra «DTD Cargo»), no una persona.
    expect(b.filas).toHaveLength(1);
    expect(b.filas[0]).toMatchObject({ author_user_id: null, author_name: null, external_msg_id: "chatwoot:7105" });
    expect(interpretarMensajePortal(carga({ id: 7106, agenteId: 5, nombre: "Cliente", texto: "SINT", creado: T_JOSE, tipo: "user" }))?.agenteId).toBe(5);
  });

  it("candado del servidor: otro tenant y otra bandeja no escriben en el hilo demo", async () => {
    const b = baseDemo();
    // Otro tenant: el manejador sale antes de la RPC.
    await responder(b.admin, 7107, AGENTE_JOSE, NOMBRE_JOSE, "SINT de otro tenant", T_JOSE, { tenantId: T2 });
    // Otra bandeja: la ruta no arma saliente del portal y el manejador no corre.
    const enClientes = salientePortalDelPayload(
      carga({ id: 7108, agenteId: AGENTE_JOSE, nombre: NOMBRE_JOSE, texto: "SINT en Clientes", creado: T_JOSE, inboxId: INBOX_CLIENTES }),
      INBOX_PORTAL,
    );
    expect(enClientes).toBeNull();
    await responderAlPortal(contexto(b.admin, enClientes), evento(7108, INBOX_CLIENTES), { nuevo: true, aplicado: true, clientId: null });
    expect(b.rpc).not.toHaveBeenCalled();
    expect(b.filas).toEqual([]);
    expect(push.notifyClientReplyPush).not.toHaveBeenCalled();
  });
});

describe("DTD-AGT-036 · permiso de la persona en la matriz (sin admin ni bandejas de más)", () => {
  const CFG = { bandejaClientes: INBOX_CLIENTES, bandejaLeads: null, equipoClientes: 1, equipoLeads: null };

  it("Jose como commercial con Clientes extra: rol agent, solo Clientes y su equipo; nada de admin", () => {
    expect(rolChatwootDe("commercial")).toBe("agent");
    expect(destinosDe("commercial", CFG, false, ["clientes"])).toEqual({ bandejas: [INBOX_CLIENTES], equipos: [1] });
  });

  it("el vendedor principal conserva lo suyo; Jose no recibe bandejas que no se configuraron", () => {
    expect(destinosDe("admin", CFG)).toEqual({ bandejas: [INBOX_CLIENTES], equipos: [1] });
    expect(destinosDe("commercial", CFG, false, [])).toEqual({ bandejas: [], equipos: [] });
  });
});
