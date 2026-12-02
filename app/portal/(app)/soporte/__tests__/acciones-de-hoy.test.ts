// @vitest-environment node
/**
 * SDD-0719 §4.8 · Las dos acciones que ya existían, con el interruptor apagado y encendido.
 *
 *   · `createPortalClaimAction` (reclamos): apagado hace lo de hoy (correlativo e insert con
 *     la credencial de servicio); encendido, el caso lo crea `portal_caso_crear` con la
 *     sesión del cliente.
 *   · `sendPortalMessageAction` (chat): apagado envía como hoy; encendido, la base rechaza
 *     con SC002 y el cliente lee «Ahora Soporte funciona por casos».
 *
 * Usa el doble del portal de siempre (`portal-tenant-double`), con la resolución real del
 * principal, para que «lo de hoy» se mida con lo mismo que lo miden las pruebas vecinas.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CLIENT_A,
  MARKBOX,
  TENANT_A,
  TENANT_B,
  portalDouble,
  portalMembership,
  type PortalDouble,
  type Row,
} from "@/lib/portal/__tests__/portal-tenant-double";
import { COPY } from "@/lib/portal/soporte-casos/copy";

const h = vi.hoisted(() => ({
  db: null as unknown,
  avisoMensaje: vi.fn(),
  pedirEnvio: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => h.db }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => h.db }));
vi.mock("@/lib/studio/conversation-inbound-notify", () => ({ notifyConversationInbound: h.avisoMensaje }));
vi.mock("@/lib/studio/chatwoot/portal", () => ({ pedirEnvioPortal: h.pedirEnvio }));

import { createPortalClaimAction } from "../../reclamos/actions";
import { sendPortalMessageAction } from "../../mensajes/actions";

const INTENTO = "11111111-2222-4333-8444-555555555555";
const CASO = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const HILO = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const MENSAJE = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

type Opciones = {
  /** Filas de `feature_flags`. Sin ninguna: una base donde la 0574 todavía no se aplicó. */
  flags?: Row[];
  /** Lo que responde `portal_post_message`, si no es lo normal. */
  errorDelChat?: { code: string; message: string };
};

function montar(opciones: Opciones = {}): PortalDouble {
  let reclamo = 0;
  const double = portalDouble({
    tables: { client_users: [portalMembership()], feature_flags: opciones.flags ?? [] },
    rpc: {
      next_claim_code_service: () => `RC-2026-00${++reclamo}`,
      portal_caso_crear: () => ({
        claim_id: CASO,
        claim_code: "RC-2026-041",
        conversation_id: HILO,
        message_id: MENSAJE,
        replayed: false,
      }),
      portal_post_message: (args: Row) => ("p_request_id" in args ? { conversation_id: HILO, replayed: false } : HILO),
    },
  });
  const base = double.db as unknown as { rpc(nombre: string, args: Row): Promise<unknown> };
  h.db = {
    ...(double.db as object),
    rpc: async (nombre: string, args: Row) => {
      if (nombre === "portal_post_message" && opciones.errorDelChat) {
        double.rpcCalls.push({ name: nombre, args });
        return { data: null, error: opciones.errorDelChat };
      }
      return base.rpc(nombre, args);
    },
  } as unknown as SupabaseClient;
  return double;
}

function form(campos: Record<string, string>): FormData {
  const datos = new FormData();
  for (const [clave, valor] of Object.entries(campos)) datos.set(clave, valor);
  return datos;
}

const reclamoDeHoy = (extra: Record<string, string> = {}) =>
  form({ claim_type: "otro", description: "Llegó una caja abierta", request_id: INTENTO, ...extra });
const llamadas = (double: PortalDouble, nombre: string) => double.rpcCalls.filter((c) => c.name === nombre);
const ENCENDIDO = [{ tenant_id: TENANT_A, key: "soporte_casos", enabled: true }];

beforeEach(() => {
  h.avisoMensaje.mockReset();
  h.pedirEnvio.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("reportar un reclamo · interruptor APAGADO = como hoy", () => {
  const apagados: [string, Row[]][] = [
    ["sin fila (la 0574 no está aplicada)", []],
    ["con la fila apagada", [{ tenant_id: TENANT_A, key: "soporte_casos", enabled: false }]],
    ["encendido solo en OTRO tenant", [{ tenant_id: TENANT_B, key: "soporte_casos", enabled: true }]],
  ];

  it.each(apagados)("%s: pide el correlativo e inserta con los campos que controla el servidor", async (_nombre, flags) => {
    const double = montar({ flags });
    const r = await createPortalClaimAction({}, reclamoDeHoy());

    expect(r).toEqual({ ok: true, createdCode: "RC-2026-001", evidenceSkipped: false });
    expect(llamadas(double, "next_claim_code_service")).toHaveLength(1);
    expect(llamadas(double, "portal_caso_crear")).toEqual([]);
    expect(double.store.client_claims).toMatchObject([
      {
        tenant_id: TENANT_A,
        client_id: CLIENT_A,
        client_markbox: MARKBOX,
        claim_code: "RC-2026-001",
        claim_type: "otro",
        description: "Llegó una caja abierta",
        amount_usd: 0,
        insured: false,
        status: "reportado",
        source: "portal",
        client_request_id: INTENTO,
      },
    ]);
    // No nace ningún hilo ni mensaje, ni se avisa ni se pide envío: el reclamo de hoy no tiene hilo.
    expect(double.store.conversations ?? []).toEqual([]);
    expect(double.store.conversation_messages ?? []).toEqual([]);
    expect(h.avisoMensaje).not.toHaveBeenCalled();
    expect(h.pedirEnvio).not.toHaveBeenCalled();
  });

  it("las validaciones y sus textos son los de hoy", async () => {
    montar();
    expect(await createPortalClaimAction({}, form({ claim_type: "", description: "" }))).toEqual({
      fieldErrors: { claim_type: "Elige el tipo de problema.", description: "Cuéntanos qué pasó con tu carga." },
    });
  });

  it("el reintento sigue respondiendo lo mismo y no crea otro", async () => {
    const double = montar();
    await createPortalClaimAction({}, reclamoDeHoy());
    const segundo = await createPortalClaimAction({}, reclamoDeHoy());
    expect(segundo).toMatchObject({ ok: true, createdCode: "RC-2026-001", replayed: true });
    expect(double.store.client_claims).toHaveLength(1);
  });

  it("un título en el formulario no cambia nada mientras esté apagado", async () => {
    const double = montar();
    await createPortalClaimAction({}, reclamoDeHoy({ title: "No debería usarse" }));
    expect(llamadas(double, "portal_caso_crear")).toEqual([]);
    expect(double.store.client_claims[0]).not.toHaveProperty("case_title");
  });
});

describe("reportar un reclamo · interruptor ENCENDIDO = lo crea la base con la sesión", () => {
  it("llama a portal_caso_crear y no inserta nada con la credencial de servicio", async () => {
    const double = montar({ flags: ENCENDIDO });
    const r = await createPortalClaimAction({}, reclamoDeHoy({ title: "Caja abierta al recibir" }));

    expect(r).toEqual({ ok: true, createdCode: "RC-2026-041" });
    expect(llamadas(double, "portal_caso_crear")).toEqual([
      {
        name: "portal_caso_crear",
        args: {
          p_title: "Caja abierta al recibir",
          p_claim_type: "otro",
          p_description: "Llegó una caja abierta",
          p_shipment_id: null,
          p_request_id: INTENTO,
        },
      },
    ]);
    expect(llamadas(double, "next_claim_code_service")).toEqual([]);
    expect(double.store.client_claims ?? []).toEqual([]);
    expect(h.pedirEnvio).toHaveBeenCalledWith(HILO);
  });

  it("una pestaña que quedó abierta desde antes (formulario sin título) no crea nada y pide recargar", async () => {
    const double = montar({ flags: ENCENDIDO });
    const r = await createPortalClaimAction({}, reclamoDeHoy());
    expect(r).toEqual({ error: COPY.errores.porCasosRecarga });
    expect(double.rpcCalls.filter((c) => c.name !== "portal_post_message")).toEqual([]);
    expect(double.store.client_claims ?? []).toEqual([]);
  });

  it("con título inválido responde con el error del campo, sin crear", async () => {
    const double = montar({ flags: ENCENDIDO });
    const r = await createPortalClaimAction({}, reclamoDeHoy({ title: "ab" }));
    expect(r).toEqual({ fieldErrors: { title: COPY.camposInvalidos.tituloCorto } });
    expect(llamadas(double, "portal_caso_crear")).toEqual([]);
  });
});

describe("el chat de antes", () => {
  it("apagado: el mensaje se envía como hoy", async () => {
    const double = montar();
    const r = await sendPortalMessageAction({}, form({ body: "Hola, ¿cuándo llega?", request_id: INTENTO }));
    expect(r).toEqual({ ok: true });
    expect(llamadas(double, "portal_post_message")).toEqual([
      { name: "portal_post_message", args: { p_body: "Hola, ¿cuándo llega?", p_request_id: INTENTO } },
    ]);
    expect(h.avisoMensaje).toHaveBeenCalledTimes(1);
    expect(h.pedirEnvio).toHaveBeenCalledWith(HILO);
  });

  it("apagado: un fallo cualquiera sigue diciendo lo de hoy", async () => {
    montar({ errorDelChat: { code: "XX000", message: "algo" } });
    expect(await sendPortalMessageAction({}, form({ body: "Hola", request_id: INTENTO }))).toEqual({
      error: "No pudimos enviar tu mensaje. Prueba de nuevo.",
    });
  });

  it("encendido: la base responde SC002 y el cliente lee «Ahora Soporte funciona por casos»", async () => {
    montar({ flags: ENCENDIDO, errorDelChat: { code: "SC002", message: "SOPORTE_POR_CASOS" } });
    const r = await sendPortalMessageAction({}, form({ body: "Hola", request_id: INTENTO }));
    expect(r.error).toContain("Ahora Soporte funciona por casos");
    expect(r.error).not.toMatch(/SC002|SOPORTE_POR_CASOS/);
    expect(r.ok).toBeUndefined();
    expect(h.avisoMensaje).not.toHaveBeenCalled();
    expect(h.pedirEnvio).not.toHaveBeenCalled();
  });

  it("SC002 también por la firma sin intento (un envío sin JavaScript)", async () => {
    montar({ flags: ENCENDIDO, errorDelChat: { code: "SC002", message: "SOPORTE_POR_CASOS" } });
    const r = await sendPortalMessageAction({}, form({ body: "Hola" }));
    expect(r.error).toContain("Ahora Soporte funciona por casos");
  });
});
