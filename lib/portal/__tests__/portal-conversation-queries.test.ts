// @vitest-environment node
/**
 * SDD-0719 · Las consultas del chat del portal cuando el cliente además tiene hilos de caso.
 *
 * Desde la 0574 un cliente puede tener, además de su chat, un hilo `portal` por cada caso.
 * «El hilo del portal» de `portal-conversation-queries.ts` es SIEMPRE el chat (el que no
 * tiene caso), con el interruptor encendido o apagado.
 *
 * El escenario que pidió la revisión de la PR B: el interruptor se enciende, se crean casos y
 * se vuelve a APAGAR. Sin el filtro, `.maybeSingle()` encuentra varios hilos y el chat sale
 * vacío, o muestra el hilo de un caso.
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  getPortalChatAnterior,
  getPortalConversationId,
  getPortalLastReplyAt,
  getPortalThread,
} from "../portal-conversation-queries";
import {
  CLIENTE_A,
  CLIENTE_A2,
  SESION_A,
  SESION_A2,
  TENANT_A,
  baseFalsa,
  type BaseFalsa,
} from "../soporte-casos/__tests__/dobles";

const RECIENTE = () => new Date(Date.now() - 60 * 60 * 1000).toISOString();
const MAS_RECIENTE = () => new Date(Date.now() - 30 * 60 * 1000).toISOString();

let base: BaseFalsa;
let intentos = 0;

/** El cliente escribe en el chat (interruptor apagado) y el equipo le responde. */
async function chatConRespuesta(b: BaseFalsa, respuestaEn = RECIENTE()) {
  b.estado.ahora = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const { data } = await b.sesion(SESION_A).rpc("portal_post_message", { p_body: "Hola, ¿cuándo llega mi carga?" });
  const chatId = String(data);
  b.filas("conversation_messages").push({
    id: "respuesta-chat", tenant_id: TENANT_A, conversation_id: chatId, direction: "out", body: "Llega el viernes.",
    author_name: "Ana", sent_at: respuestaEn, external_msg_id: null,
  });
  return chatId;
}

async function crearCaso(b: BaseFalsa, sesion = SESION_A) {
  intentos += 1;
  const { data } = await b.sesion(sesion).rpc("portal_caso_crear", {
    p_title: `Caso ${intentos}`, p_claim_type: "dano", p_description: "Llegó rota una caja.", p_shipment_id: null,
    p_request_id: `11111111-2222-4333-8444-${intentos.toString(16).padStart(12, "0")}`,
  });
  return data as { claim_id: string; conversation_id: string };
}

beforeEach(() => {
  base = baseFalsa();
});

describe("interruptor apagado · cliente con chat y con hilos de caso", () => {
  let chatId: string;

  beforeEach(async () => {
    chatId = await chatConRespuesta(base);
    // Se encendió, el cliente creó dos casos, y se volvió a apagar.
    base.encender(TENANT_A, "soporte_casos");
    base.estado.ahora = new Date(Date.now() - 10 * 60 * 1000);
    await crearCaso(base);
    await crearCaso(base);
    base.encender(TENANT_A, "soporte_casos", false);
  });

  it("de partida hay tres hilos vivos del portal para el mismo cliente", () => {
    const vivos = base.filas("conversations").filter((c) => c.client_id === CLIENTE_A && c.channel === "portal" && !c.deleted_at);
    expect(vivos).toHaveLength(3);
    expect(vivos.filter((c) => c.case_claim_id).length).toBe(2);
  });

  it("el chat se ve como hoy: sus dos mensajes, y ninguno de los casos", async () => {
    const hilo = await getPortalThread(base.admin, CLIENTE_A);
    expect(hilo.map((m) => m.body)).toEqual(["Hola, ¿cuándo llega mi carga?", "Llega el viernes."]);
    expect(hilo.some((m) => m.body.includes("Llegó rota"))).toBe(false);
    expect(hilo.some((m) => m.body.includes("Recibimos tu caso"))).toBe(false);
  });

  it("el hilo en vivo es el del chat, no el de un caso", async () => {
    expect(await getPortalConversationId(base.admin, CLIENTE_A)).toBe(chatId);
  });

  it("el punto de no leídos mira solo el chat: el acuse y los casos no lo encienden con el interruptor apagado", async () => {
    const respuesta = base.filas("conversation_messages").find((m) => m.id === "respuesta-chat")!.sent_at;
    expect(await getPortalLastReplyAt(base.admin, CLIENTE_A)).toBe(respuesta);
  });

  it("ni siquiera una respuesta real del equipo en un caso lo enciende mientras esté apagado", async () => {
    const hiloDeCaso = base.filas("conversations").find((c) => c.case_claim_id)!;
    base.filas("conversation_messages").push({
      id: "respuesta-caso", tenant_id: TENANT_A, conversation_id: hiloDeCaso.id, direction: "out", body: "Ya lo vimos.",
      author_name: "Ana", sent_at: new Date().toISOString(), external_msg_id: null,
    });
    const respuestaDelChat = base.filas("conversation_messages").find((m) => m.id === "respuesta-chat")!.sent_at;
    expect(await getPortalLastReplyAt(base.admin, CLIENTE_A)).toBe(respuestaDelChat);
  });
});

describe("interruptor encendido", () => {
  it("el chat de antes sigue saliendo solo, para «Conversaciones anteriores»", async () => {
    const chatId = await chatConRespuesta(base);
    base.encender(TENANT_A, "soporte_casos");
    base.estado.ahora = new Date(Date.now() - 10 * 60 * 1000);
    await crearCaso(base);

    expect(await getPortalConversationId(base.admin, CLIENTE_A)).toBe(chatId);
    expect((await getPortalThread(base.admin, CLIENTE_A)).map((m) => m.body)).toEqual([
      "Hola, ¿cuándo llega mi carga?",
      "Llega el viernes.",
    ]);
  });

  it("un cliente que solo tiene casos no tiene chat: nada que mostrar ni que escuchar", async () => {
    base.encender(TENANT_A, "soporte_casos");
    await crearCaso(base);
    expect(await getPortalConversationId(base.admin, CLIENTE_A)).toBeNull();
    expect(await getPortalThread(base.admin, CLIENTE_A)).toEqual([]);
  });

  it("el acuse no enciende el punto: un caso recién creado no es una respuesta del equipo", async () => {
    base.encender(TENANT_A, "soporte_casos");
    await crearCaso(base);
    expect(await getPortalLastReplyAt(base.admin, CLIENTE_A)).toBeNull();
  });

  it("una respuesta del equipo en un caso sí lo enciende", async () => {
    base.encender(TENANT_A, "soporte_casos");
    const caso = await crearCaso(base);
    const cuando = MAS_RECIENTE();
    base.filas("conversation_messages").push({
      id: "respuesta-caso", tenant_id: TENANT_A, conversation_id: caso.conversation_id, direction: "out", body: "Ya lo vimos.",
      author_name: "Ana", sent_at: cuando, external_msg_id: null,
    });
    expect(await getPortalLastReplyAt(base.admin, CLIENTE_A)).toBe(cuando);
  });

  it("gana la respuesta más nueva entre el chat y los casos", async () => {
    await chatConRespuesta(base, RECIENTE());
    base.encender(TENANT_A, "soporte_casos");
    const caso = await crearCaso(base);
    const enCaso = MAS_RECIENTE();
    base.filas("conversation_messages").push({
      id: "respuesta-caso", tenant_id: TENANT_A, conversation_id: caso.conversation_id, direction: "out", body: "Listo.",
      author_name: "Ana", sent_at: enCaso, external_msg_id: null,
    });
    expect(await getPortalLastReplyAt(base.admin, CLIENTE_A)).toBe(enCaso);

    // Y al revés: si la del chat es la más nueva, es esa.
    const ahora = new Date().toISOString();
    base.filas("conversation_messages").find((m) => m.id === "respuesta-chat")!.sent_at = ahora;
    expect(await getPortalLastReplyAt(base.admin, CLIENTE_A)).toBe(ahora);
  });

  it("la respuesta en el caso de otro cliente no enciende el punto de este", async () => {
    base.encender(TENANT_A, "soporte_casos");
    const ajeno = await crearCaso(base, SESION_A2);
    base.filas("conversation_messages").push({
      id: "respuesta-ajena", tenant_id: TENANT_A, conversation_id: ajeno.conversation_id, direction: "out", body: "Para otro.",
      author_name: "Ana", sent_at: MAS_RECIENTE(), external_msg_id: null,
    });
    expect(await getPortalLastReplyAt(base.admin, CLIENTE_A)).toBeNull();
    expect(await getPortalLastReplyAt(base.admin, CLIENTE_A2)).not.toBeNull();
  });
});

describe("una base sin la 0574 (la columna del caso no existe)", () => {
  it("las tres consultas responden como hoy: el chat, su id y su última respuesta", async () => {
    const sin = baseFalsa({ sin0574: true });
    const chatId = await chatConRespuesta(sin);
    const respuesta = sin.filas("conversation_messages").find((m) => m.id === "respuesta-chat")!.sent_at;

    expect(await getPortalConversationId(sin.admin, CLIENTE_A)).toBe(chatId);
    expect((await getPortalThread(sin.admin, CLIENTE_A)).map((m) => m.body)).toEqual([
      "Hola, ¿cuándo llega mi carga?",
      "Llega el viernes.",
    ]);
    expect(await getPortalLastReplyAt(sin.admin, CLIENTE_A)).toBe(respuesta);
  });

  it("y un cliente que nunca escribió sigue sin hilo", async () => {
    const sin = baseFalsa({ sin0574: true });
    expect(await getPortalConversationId(sin.admin, CLIENTE_A)).toBeNull();
    expect(await getPortalThread(sin.admin, CLIENTE_A)).toEqual([]);
    expect(await getPortalLastReplyAt(sin.admin, CLIENTE_A)).toBeNull();
  });
});

describe("lo de siempre no cambió", () => {
  it("el chat solo muestra los últimos 90 días", async () => {
    const chatId = await chatConRespuesta(base);
    base.filas("conversation_messages").push({
      id: "viejo", tenant_id: TENANT_A, conversation_id: chatId, direction: "in", body: "De hace medio año.",
      author_name: "A", sent_at: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString(), external_msg_id: null,
    });
    expect((await getPortalThread(base.admin, CLIENTE_A)).some((m) => m.id === "viejo")).toBe(false);
  });

  it("«Conversaciones anteriores» no lleva la ventana de 90 días: el que escribió hace medio año la ve", async () => {
    const chatId = await chatConRespuesta(base);
    const viejo = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString();
    // Un cliente que solo escribió hace medio año: el chat de hoy sale vacío…
    base.filas("conversation_messages").splice(0);
    base.filas("conversation_messages").push({
      id: "viejo", tenant_id: TENANT_A, conversation_id: chatId, direction: "in", body: "De hace medio año.",
      author_name: "A", sent_at: viejo, external_msg_id: null,
    });
    expect(await getPortalThread(base.admin, CLIENTE_A)).toEqual([]);
    // …y «Conversaciones anteriores» sí lo trae.
    expect((await getPortalChatAnterior(base.admin, CLIENTE_A)).map((m) => m.id)).toEqual(["viejo"]);
  });

  it("«Conversaciones anteriores» trae los 200 más recientes, en orden, y nunca un hilo de caso", async () => {
    const chatId = await chatConRespuesta(base);
    const inicio = Date.now() - 400 * 24 * 60 * 60 * 1000;
    for (let i = 0; i < 205; i += 1) {
      base.filas("conversation_messages").push({
        id: `m${i}`, tenant_id: TENANT_A, conversation_id: chatId, direction: "in", body: `Mensaje ${i}`,
        author_name: "A", sent_at: new Date(inicio + i * 60_000).toISOString(), external_msg_id: null,
      });
    }
    base.encender(TENANT_A, "soporte_casos");
    await crearCaso(base);
    const anterior = await getPortalChatAnterior(base.admin, CLIENTE_A);
    expect(anterior).toHaveLength(200);
    expect(anterior.at(-1)?.id).toBe("respuesta-chat");
    expect(anterior.some((m) => m.id === "m0")).toBe(false);
    const fechas = anterior.map((m) => Date.parse(m.sentAt));
    expect([...fechas].sort((x, y) => x - y)).toEqual(fechas);
    expect(anterior.some((m) => m.body === "Llegó rota una caja.")).toBe(false);
  });

  it("un hilo archivado no cuenta", async () => {
    const chatId = await chatConRespuesta(base);
    base.filas("conversations").find((c) => c.id === chatId)!.deleted_at = new Date().toISOString();
    expect(await getPortalConversationId(base.admin, CLIENTE_A)).toBeNull();
    expect(await getPortalLastReplyAt(base.admin, CLIENTE_A)).toBeNull();
  });
});
