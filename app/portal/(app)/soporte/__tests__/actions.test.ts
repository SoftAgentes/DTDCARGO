// @vitest-environment node
/**
 * SDD-0719 · Las acciones de Soporte por casos: el recorrido con el interruptor encendido,
 * que apagado no hacen nada, el reintento, el plazo de 7 días, el aislamiento entre clientes
 * y el invariante del mensaje vacío.
 *
 * La base y el depósito son los dobles de `lib/portal/soporte-casos/__tests__/dobles.ts`,
 * que siguen la 0574; el contenido de los archivos es real.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CLIENTE_A,
  SESION_A,
  SESION_A2,
  SESION_B,
  TENANT_A,
  TENANT_B,
  baseFalsa,
  depositoFalso,
  type BaseFalsa,
  type DepositoFalso,
  type Sesion,
} from "@/lib/portal/soporte-casos/__tests__/dobles";
import { ejecutable, jpegConGps, mp4, pdf, tieneMetadatos } from "@/lib/portal/soporte-casos/__tests__/muestras";
import { COPY } from "@/lib/portal/soporte-casos/copy";

const h = vi.hoisted(() => ({
  base: null as unknown,
  deposito: null as unknown,
  sesion: null as unknown,
  aviso: vi.fn(),
  pedirEnvio: vi.fn(),
  revalidar: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: h.revalidar }));
vi.mock("@/lib/db/server", () => ({
  createClient: async () => (h.base as BaseFalsa).sesion(h.sesion as Sesion),
}));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => (h.base as BaseFalsa).admin }));
vi.mock("@/lib/portal/portal-queries", () => ({
  getPortalClientPrincipal: async () => {
    const s = h.sesion as Sesion | null;
    return s ? { userId: "usuario-sintetico", tenantId: s.tenantId, client: { id: s.clienteId, markbox: s.markbox, name: s.nombre } } : null;
  },
}));
vi.mock("@/lib/studio/conversation-inbound-notify", () => ({ notifyConversationInbound: h.aviso }));
vi.mock("@/lib/studio/chatwoot/portal", () => ({ pedirEnvioPortal: h.pedirEnvio }));
vi.mock("@/lib/portal/soporte-casos/deposito", async (original) => ({
  ...(await original<typeof import("@/lib/portal/soporte-casos/deposito")>()),
  depositoDeSupabase: () => h.deposito,
}));

import { crearCasoAction, pedirPermisoDeSubidaAction, quitarArchivoAction, responderCasoAction } from "../actions";

const INTENTO = "11111111-2222-4333-8444-555555555555";
const OTRO = "11111111-2222-4333-8444-666666666666";
const TERCERO = "11111111-2222-4333-8444-777777777777";

let base: BaseFalsa;
let deposito: DepositoFalso;

function entrar(sesion: Sesion | null) {
  h.sesion = sesion;
}

function form(campos: Record<string, string>): FormData {
  const datos = new FormData();
  for (const [clave, valor] of Object.entries(campos)) datos.set(clave, valor);
  return datos;
}

const casoNuevo = (extra: Record<string, string> = {}) =>
  form({
    claim_type: "faltante",
    title: "Llegaron dos cajas menos",
    description: "Del envío esperaba 30 cajas y llegaron 28.",
    shipment_id: "",
    request_id: INTENTO,
    ...extra,
  });

/** Pide el permiso por la acción y sube como el navegador. Devuelve lo que manda el formulario. */
async function adjuntar(intento: string, bytes: Uint8Array, tipo: string, nombre: string, declarado = bytes.length) {
  const permiso = await pedirPermisoDeSubidaAction({ intento, tipo, peso: declarado });
  if (!permiso.ok) throw new Error(`sin permiso: ${permiso.motivo}`);
  deposito.subirComoNavegador(permiso.url, bytes, tipo);
  return { id: permiso.archivoId, nombre };
}

async function crearUno(intento = OTRO) {
  const r = await crearCasoAction({}, casoNuevo({ request_id: intento }));
  if (!r.ok || !r.casoId) throw new Error("no se creó el caso de partida");
  const hilo = base.filas("conversations").find((c) => c.case_claim_id === r.casoId)!;
  h.aviso.mockClear();
  h.pedirEnvio.mockClear();
  return { casoId: r.casoId, codigo: r.codigo!, hiloId: String(hilo.id), hilo };
}

const mensajesDe = (hiloId: string) => base.filas("conversation_messages").filter((m) => m.conversation_id === hiloId);
const archivos = () => base.filas("conversation_message_attachments");

beforeEach(() => {
  base = baseFalsa();
  deposito = depositoFalso();
  h.base = base;
  h.deposito = deposito;
  base.encender(TENANT_A, "soporte_casos");
  entrar(SESION_A);
  h.aviso.mockReset();
  h.pedirEnvio.mockReset();
  h.revalidar.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("con el interruptor APAGADO ninguna acción hace nada", () => {
  beforeEach(() => base.encender(TENANT_A, "soporte_casos", false));

  it("crear un caso responde que no está disponible y no llama a la base ni toca el depósito", async () => {
    const r = await crearCasoAction({}, casoNuevo());
    expect(r).toEqual({ error: COPY.errores.apagado });
    expect(base.llamadas).toEqual([]);
    expect(base.filas("client_claims")).toEqual([]);
    expect(deposito.permisos).toEqual([]);
    expect(h.aviso).not.toHaveBeenCalled();
    expect(h.pedirEnvio).not.toHaveBeenCalled();
  });

  it("responder, pedir un permiso y quitar un archivo, tampoco", async () => {
    expect(await responderCasoAction({}, form({ claim_id: OTRO, body: "Hola", request_id: INTENTO }))).toEqual({
      error: COPY.errores.apagado,
    });
    expect(await pedirPermisoDeSubidaAction({ intento: INTENTO, tipo: "image/jpeg", peso: 100 })).toEqual({ ok: false, motivo: "permiso" });
    await quitarArchivoAction({ intento: INTENTO, archivoId: OTRO });
    expect(base.llamadas).toEqual([]);
    expect(deposito.permisos).toEqual([]);
  });

  it("una base sin la 0574 no tiene el interruptor: es apagado", async () => {
    base.tablas.feature_flags = [];
    expect(await crearCasoAction({}, casoNuevo())).toEqual({ error: COPY.errores.apagado });
  });

  it("el interruptor de OTRO tenant no enciende este", async () => {
    base.encender(TENANT_B, "soporte_casos");
    expect(await crearCasoAction({}, casoNuevo())).toEqual({ error: COPY.errores.apagado });
  });
});

describe("sin sesión de cliente del portal", () => {
  it("ninguna acción pasa de la puerta", async () => {
    entrar(null);
    expect(await crearCasoAction({}, casoNuevo())).toEqual({ error: COPY.errores.sesion });
    expect(await responderCasoAction({}, form({ claim_id: OTRO, body: "Hola", request_id: INTENTO }))).toEqual({ error: COPY.errores.sesion });
    expect(await pedirPermisoDeSubidaAction({ intento: INTENTO, tipo: "image/jpeg", peso: 100 })).toEqual({ ok: false, motivo: "permiso" });
    expect(base.llamadas).toEqual([]);
  });
});

describe("crear un caso (encendido)", () => {
  it("lo crea la base con la sesión del cliente y devuelve el número", async () => {
    const r = await crearCasoAction({}, casoNuevo());
    expect(r).toEqual({ ok: true, casoId: expect.any(String), codigo: "RC-2026-001" });

    expect(base.llamadasA("portal_caso_crear")).toEqual([
      {
        nombre: "portal_caso_crear",
        args: {
          p_title: "Llegaron dos cajas menos",
          p_claim_type: "faltante",
          p_description: "Del envío esperaba 30 cajas y llegaron 28.",
          p_shipment_id: null,
          p_request_id: INTENTO,
        },
      },
    ]);
    // El tenant y el cliente no viajan en la llamada: los pone la base desde la sesión.
    expect(base.filas("client_claims")[0]).toMatchObject({ tenant_id: TENANT_A, client_id: CLIENTE_A, case_title: "Llegaron dos cajas menos" });
    expect(h.revalidar).toHaveBeenCalledWith("/portal/soporte");
  });

  it("avisa al equipo y pide el envío a Chatwoot una vez, con el hilo del caso", async () => {
    const r = await crearCasoAction({}, casoNuevo());
    const hilo = base.filas("conversations").find((c) => c.case_claim_id === r.casoId)!;
    expect(h.aviso).toHaveBeenCalledTimes(1);
    expect(h.aviso.mock.calls[0][1]).toEqual({ conversationId: hilo.id, body: "RC-2026-001 · Llegaron dos cajas menos" });
    expect(h.pedirEnvio).toHaveBeenCalledWith(hilo.id);
  });

  it("valida en el servidor antes de llamar a la base (FRM-01)", async () => {
    const r = await crearCasoAction({}, casoNuevo({ claim_type: "", title: "ab", description: " " }));
    expect(r.fieldErrors).toEqual({
      claim_type: COPY.camposInvalidos.tipo,
      title: COPY.camposInvalidos.tituloCorto,
      description: COPY.camposInvalidos.descripcionVacia,
    });
    expect((await crearCasoAction({}, casoNuevo({ title: "a".repeat(121) }))).fieldErrors).toEqual({ title: COPY.camposInvalidos.tituloLargo });
    expect((await crearCasoAction({}, casoNuevo({ description: "a".repeat(2001) }))).fieldErrors).toEqual({
      description: COPY.camposInvalidos.descripcionLarga,
    });
    expect(base.llamadas).toEqual([]);
  });

  it("sin identificador del intento no crea nada: en los casos es obligatorio", async () => {
    expect(await crearCasoAction({}, casoNuevo({ request_id: "" }))).toEqual({ error: COPY.errores.sinIntento });
    expect(await crearCasoAction({}, casoNuevo({ request_id: "no-es-un-uuid" }))).toEqual({ error: COPY.errores.sinIntento });
    expect(base.filas("client_claims")).toEqual([]);
  });

  it("un envío que no es un uuid se manda como «sin envío»", async () => {
    await crearCasoAction({}, casoNuevo({ shipment_id: "'; drop table" }));
    expect(base.llamadasA("portal_caso_crear")[0].args.p_shipment_id).toBeNull();
  });

  it("SC001 de la base (se apagó entre la lectura y la llamada) se traduce, sin texto crudo", async () => {
    // El portal lo leyó encendido y, al llamar, la base ya lo tiene apagado.
    vi.spyOn(base, "sesion").mockReturnValue({
      rpc: async () => ({ data: null, error: { code: "SC001", message: "SOPORTE_CASOS_APAGADO" } }),
    } as never);
    const r = await crearCasoAction({}, casoNuevo());
    expect(r).toEqual({ error: COPY.errores.apagado });
    expect(JSON.stringify(r)).not.toMatch(/SC001|SOPORTE_CASOS_APAGADO/);
  });
});

describe("crear un caso con archivos", () => {
  it("5 fotos entran, quedan sin GPS, en la ruta del hilo y del mensaje, y registradas", async () => {
    const pedidos = [];
    for (let i = 0; i < 5; i += 1) pedidos.push(await adjuntar(INTENTO, await jpegConGps(), "image/jpeg", `foto-${i}.jpg`));
    const r = await crearCasoAction({}, casoNuevo({ adjuntos: JSON.stringify(pedidos) }));
    expect(r).toEqual({ ok: true, casoId: expect.any(String), codigo: "RC-2026-001" });

    const hilo = base.filas("conversations").find((c) => c.case_claim_id === r.casoId)!;
    const primero = mensajesDe(String(hilo.id)).find((m) => m.direction === "in")!;
    expect(archivos()).toHaveLength(5);
    for (const fila of archivos()) {
      expect(fila).toMatchObject({ tenant_id: TENANT_A, message_id: primero.id, kind: "foto", content_type: "image/jpeg", origin: "portal" });
      expect(String(fila.storage_path).startsWith(`${TENANT_A}/${hilo.id}/${primero.id}/`)).toBe(true);
      expect(await tieneMetadatos(deposito.objetos.get(String(fila.storage_path))!.bytes)).toBe(false);
    }
    // Nada queda en la carpeta pendiente.
    expect([...deposito.objetos.keys()].some((ruta) => ruta.includes("/pendientes/"))).toBe(false);
  });

  it("el envío a Chatwoot se pide DESPUÉS de registrar los archivos", async () => {
    let filasAlPedir = -1;
    h.pedirEnvio.mockImplementation(() => {
      filasAlPedir = archivos().length;
    });
    const pedido = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    await crearCasoAction({}, casoNuevo({ adjuntos: JSON.stringify([pedido]) }));
    expect(filasAlPedir).toBe(1);
  });

  it("si un archivo no pasa la revisión, el caso NO se crea, se dice cuál y por qué, y lo escrito se conserva", async () => {
    const buena = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const mala = await adjuntar(INTENTO, ejecutable(), "image/jpeg", "foto.jpg");
    const r = await crearCasoAction({}, casoNuevo({ adjuntos: JSON.stringify([buena, mala]) }));
    expect(r).toEqual({ error: COPY.archivos.noEntraron, archivosRechazados: [{ id: mala.id, nombre: "foto.jpg", motivo: "tipo" }] });
    expect(base.llamadasA("portal_caso_crear")).toEqual([]);
    expect(base.filas("client_claims")).toEqual([]);
    // El archivo malo se borró; el bueno sigue subido para el reintento.
    expect([...deposito.objetos.keys()]).toHaveLength(1);
    expect([...deposito.objetos.keys()][0]).toContain(buena.id);

    // El cliente lo quita y reenvía con el MISMO intento: entra.
    const otra = await crearCasoAction({}, casoNuevo({ adjuntos: JSON.stringify([buena]) }));
    expect(otra.ok).toBe(true);
    expect(archivos()).toHaveLength(1);
  });

  it("un video de más de 50 MB no entra aunque el navegador haya dicho otro peso", async () => {
    const video = await adjuntar(INTENTO, mp4(50 * 1024 * 1024 + 1), "video/mp4", "largo.mp4", 1000);
    const r = await crearCasoAction({}, casoNuevo({ adjuntos: JSON.stringify([video]) }));
    expect(r.archivosRechazados).toEqual([{ id: video.id, nombre: "largo.mp4", motivo: "peso_video" }]);
    expect(base.filas("client_claims")).toEqual([]);
  });
});

describe("reintento (SDD-0599): el mismo envío no duplica el caso, el mensaje ni los archivos", () => {
  it("dos veces el mismo intento: un caso, un mensaje, un archivo, un aviso", async () => {
    const pedido = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const campos = { adjuntos: JSON.stringify([pedido]) };
    const primero = await crearCasoAction({}, casoNuevo(campos));
    const segundo = await crearCasoAction({}, casoNuevo(campos));

    expect(segundo).toEqual({ ...primero, replayed: true });
    expect(base.filas("client_claims")).toHaveLength(1);
    expect(base.filas("conversations")).toHaveLength(1);
    expect(base.filas("conversation_messages").filter((m) => m.direction === "in")).toHaveLength(1);
    expect(archivos()).toHaveLength(1);
    expect(deposito.objetos.size).toBe(1);
    expect(h.aviso).toHaveBeenCalledTimes(1);
  });

  it("si el caso se creó pero un archivo no llegó a guardarse, el caso queda (tiene su descripción) y se dice cuál faltó", async () => {
    const pedido = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const campos = { adjuntos: JSON.stringify([pedido]) };
    deposito.fallar.mover = true;
    const primero = await crearCasoAction({}, casoNuevo(campos));
    expect(primero).toMatchObject({ ok: true, archivosSinGuardar: [{ id: pedido.id, nombre: "guia.pdf", motivo: "no_guardado" }] });
    expect(archivos()).toHaveLength(0);
    expect(base.filas("client_claims")).toHaveLength(1);
    // Lo que no se guardó no queda ocupando la carpeta pendiente.
    expect(deposito.objetos.size).toBe(0);
  });

  it("otro intento es otro caso", async () => {
    await crearCasoAction({}, casoNuevo());
    await crearCasoAction({}, casoNuevo({ request_id: OTRO }));
    expect(base.filas("client_claims").map((k) => k.claim_code)).toEqual(["RC-2026-001", "RC-2026-002"]);
  });

  it("la respuesta repetida no duplica el mensaje ni vuelve a avisar", async () => {
    const { casoId, hiloId } = await crearUno();
    const pedido = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const campos = { claim_id: casoId, body: "Adjunto la guía.", request_id: INTENTO, adjuntos: JSON.stringify([pedido]) };
    const primero = await responderCasoAction({}, form(campos));
    const segundo = await responderCasoAction({}, form(campos));
    expect(primero).toEqual({ ok: true });
    expect(segundo).toEqual({ ok: true, replayed: true });
    expect(mensajesDe(hiloId).filter((m) => m.body === "Adjunto la guía.")).toHaveLength(1);
    expect(archivos()).toHaveLength(1);
    expect(h.aviso).toHaveBeenCalledTimes(1);
  });
});

describe("revisión de la PR #871 · reintento con un mensaje que quedó vacío", () => {
  /** Lo que deja un envío que se cortó entre la función de la base y el registro de sus archivos. */
  async function envioCortado(casoId: string) {
    const { data } = await base.sesion(SESION_A).rpc("portal_caso_responder", {
      p_claim_id: casoId, p_body: "", p_request_id: INTENTO, p_con_archivos: true,
    });
    return (data as { message_id: string }).message_id;
  }
  const vacios = (hiloId: string) => mensajesDe(hiloId).filter((m) => m.direction === "in" && m.body === "");

  it("el reintento trae texto nuevo y ningún archivo: el mensaje que quedó vacío recibe el texto (no «ya estaba»)", async () => {
    const { casoId, hiloId } = await crearUno();
    const cortado = await envioCortado(casoId);
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "Ahora sí: faltan dos cajas.", request_id: INTENTO, adjuntos: "[]" }));
    expect(r).toEqual({ ok: true });
    expect(mensajesDe(hiloId).find((m) => m.id === cortado)?.body).toBe("Ahora sí: faltan dos cajas.");
    expect(vacios(hiloId)).toEqual([]);
    expect(mensajesDe(hiloId).filter((m) => m.body === "Ahora sí: faltan dos cajas.")).toHaveLength(1);
    expect(h.aviso).toHaveBeenCalledTimes(1);
  });

  it("el reintento trae texto y un archivo: el mensaje que quedó termina con los dos", async () => {
    const { casoId, hiloId } = await crearUno();
    const cortado = await envioCortado(casoId);
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "Va la guía.", request_id: INTENTO, adjuntos: JSON.stringify([guia]) }));
    expect(r).toEqual({ ok: true });
    expect(archivos().map((a) => a.message_id)).toEqual([cortado]);
    expect(mensajesDe(hiloId).filter((m) => m.body === "Va la guía.").map((m) => m.id)).toEqual([cortado]);
    expect(vacios(hiloId)).toEqual([]);
  });

  it("otro reintento con el mismo texto no lo duplica", async () => {
    const { casoId, hiloId } = await crearUno();
    await envioCortado(casoId);
    const campos = { claim_id: casoId, body: "Ahora sí.", request_id: INTENTO, adjuntos: "[]" };
    await responderCasoAction({}, form(campos));
    const otra = await responderCasoAction({}, form(campos));
    expect(otra).toEqual({ ok: true, replayed: true });
    expect(mensajesDe(hiloId).filter((m) => m.body === "Ahora sí.")).toHaveLength(1);
    expect(vacios(hiloId)).toEqual([]);
  });

  it("el reintento sin texto ni archivos confirmados conserva la reserva sin responder «ok»", async () => {
    const { casoId, hiloId } = await crearUno();
    await envioCortado(casoId);
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    base.estado.fallarArchivos = 1;
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "", request_id: INTENTO, adjuntos: JSON.stringify([guia]) }));
    expect(r.ok).toBeUndefined();
    expect(r.error).toBe(COPY.archivos.noSeGuardaron);
    expect(vacios(hiloId)).toHaveLength(1);
    expect(archivos()).toHaveLength(0);
  });

  it("si el texto ya estaba guardado, el reintento es «ya estaba» y no se repite", async () => {
    const { casoId, hiloId } = await crearUno();
    const campos = { claim_id: casoId, body: "Uno.", request_id: INTENTO, adjuntos: "[]" };
    await responderCasoAction({}, form(campos));
    expect(await responderCasoAction({}, form(campos))).toEqual({ ok: true, replayed: true });
    // Y si el reintento trae otro texto, ese también entra.
    expect(await responderCasoAction({}, form({ ...campos, body: "Uno, corregido." }))).toEqual({ ok: true });
    expect(mensajesDe(hiloId).filter((m) => m.direction === "in").map((m) => m.body)).toEqual(
      expect.arrayContaining(["Uno.", "Uno, corregido."]),
    );
  });
});

describe("responder en un caso (encendido)", () => {
  it("el mensaje entra en el hilo de SU caso, con sus archivos", async () => {
    const { casoId, hiloId } = await crearUno();
    const foto = await adjuntar(INTENTO, await jpegConGps(), "image/jpeg", "caja.jpg");
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "Aquí va la foto.", request_id: INTENTO, adjuntos: JSON.stringify([foto]) }));
    expect(r).toEqual({ ok: true });
    const mensaje = mensajesDe(hiloId).find((m) => m.body === "Aquí va la foto.")!;
    expect(archivos()).toMatchObject([{ message_id: mensaje.id, kind: "foto", file_name: "caja.jpg" }]);
    expect(base.llamadasA("portal_caso_responder")[0].args).toEqual({
      p_claim_id: casoId, p_body: "Aquí va la foto.", p_request_id: INTENTO, p_con_archivos: true,
    });
    expect(h.revalidar).toHaveBeenCalledWith(`/portal/soporte/caso/${casoId}`);
  });

  it("solo archivos, sin texto, es un mensaje válido", async () => {
    const { casoId, hiloId } = await crearUno();
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "  ", request_id: INTENTO, adjuntos: JSON.stringify([guia]) }));
    expect(r).toEqual({ ok: true });
    const vacio = mensajesDe(hiloId).find((m) => m.body === "" && m.direction === "in")!;
    expect(archivos()).toMatchObject([{ message_id: vacio.id }]);
  });

  it("sin texto y sin archivos no llama a la base", async () => {
    const { casoId } = await crearUno();
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "   ", request_id: INTENTO }));
    expect(r).toEqual({ fieldErrors: { body: COPY.camposInvalidos.mensajeVacio } });
    expect(base.llamadasA("portal_caso_responder")).toEqual([]);
  });

  it("más de 4.000 caracteres no entra", async () => {
    const { casoId } = await crearUno();
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "a".repeat(4001), request_id: INTENTO }));
    expect(r).toEqual({ fieldErrors: { body: COPY.camposInvalidos.mensajeLargo } });
  });

  it("día 6 de cerrado: la respuesta entra y reabre el caso (aceptación 11)", async () => {
    const { casoId, hilo } = await crearUno();
    Object.assign(hilo, { status: "resuelto", last_resolved_at: new Date(base.estado.ahora.getTime() - 6 * 86_400_000).toISOString() });
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "Sigue igual.", request_id: INTENTO }));
    expect(r).toEqual({ ok: true, reabierto: true });
    expect(hilo.status).toBe("abierto");
  });

  it("día 8 de cerrado: SC003, no entra y se ofrece un caso nuevo", async () => {
    const { casoId, hiloId, hilo } = await crearUno();
    Object.assign(hilo, { status: "resuelto", last_resolved_at: new Date(base.estado.ahora.getTime() - 8 * 86_400_000).toISOString() });
    const antes = mensajesDe(hiloId).length;
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "Sigue igual.", request_id: INTENTO, adjuntos: JSON.stringify([guia]) }));
    expect(r).toEqual({ error: COPY.errores.fueraDePlazo, fueraDePlazo: true });
    expect(mensajesDe(hiloId)).toHaveLength(antes);
    expect(hilo.status).toBe("resuelto");
    expect(archivos()).toEqual([]);
    expect(h.aviso).not.toHaveBeenCalled();
  });

  it("un id que no es un uuid no llega a la base", async () => {
    const r = await responderCasoAction({}, form({ claim_id: "../otro", body: "Hola", request_id: INTENTO }));
    expect(r).toEqual({ error: COPY.errores.noEncontrado });
    expect(base.llamadas).toEqual([]);
  });
});

describe("aislamiento (aceptación 4 y 8)", () => {
  it("otro cliente del mismo tenant no responde en el caso: SC004, la misma respuesta que «no existe»", async () => {
    const { casoId, hiloId } = await crearUno();
    const antes = mensajesDe(hiloId).length;
    entrar(SESION_A2);
    const ajeno = await responderCasoAction({}, form({ claim_id: casoId, body: "Me cuelo.", request_id: INTENTO }));
    const inexistente = await responderCasoAction({}, form({ claim_id: TERCERO, body: "Nada.", request_id: OTRO }));
    expect(ajeno).toEqual({ error: COPY.errores.noEncontrado });
    expect(inexistente).toEqual(ajeno);
    expect(mensajesDe(hiloId)).toHaveLength(antes);
  });

  it("ni el de otro tenant con el mismo Shipping Mark", async () => {
    const { casoId, hiloId } = await crearUno();
    const antes = mensajesDe(hiloId).length;
    base.encender(TENANT_B, "soporte_casos");
    entrar(SESION_B);
    expect(await responderCasoAction({}, form({ claim_id: casoId, body: "Me cuelo.", request_id: INTENTO }))).toEqual({
      error: COPY.errores.noEncontrado,
    });
    expect(mensajesDe(hiloId)).toHaveLength(antes);
  });

  it("un cliente no adjunta el archivo que subió otro, aunque mande su identificador y su intento", async () => {
    entrar(SESION_A2);
    const ajeno = await adjuntar(INTENTO, pdf(), "application/pdf", "contrato-ajeno.pdf");
    entrar(SESION_A);
    const r = await crearCasoAction({}, casoNuevo({ adjuntos: JSON.stringify([ajeno]) }));
    expect(r).toEqual({ error: COPY.archivos.noEntraron, archivosRechazados: [{ id: ajeno.id, nombre: "contrato-ajeno.pdf", motivo: "no_subido" }] });
    expect(base.filas("client_claims")).toEqual([]);
    expect(archivos()).toEqual([]);
    // El archivo del otro sigue en SU carpeta.
    expect([...deposito.objetos.keys()]).toEqual([expect.stringContaining(`/pendientes/${SESION_A2.clienteId}/`)]);
  });

  it("el formulario no puede mandar una ruta: solo identificadores", async () => {
    entrar(SESION_A2);
    await adjuntar(INTENTO, pdf(), "application/pdf", "contrato-ajeno.pdf");
    const rutaAjena = [...deposito.objetos.keys()][0];
    entrar(SESION_A);
    const r = await crearCasoAction({}, casoNuevo({ adjuntos: JSON.stringify([{ id: rutaAjena, nombre: "x.pdf" }, { ruta: rutaAjena, nombre: "y.pdf" }]) }));
    // Lo que no es un identificador se descarta: el caso entra sin archivos.
    expect(r.ok).toBe(true);
    expect(archivos()).toEqual([]);
    expect(deposito.objetos.has(rutaAjena)).toBe(true);
  });

  it("el permiso de subida es para la carpeta de la sesión, mande lo que mande el navegador", async () => {
    await pedirPermisoDeSubidaAction({ intento: INTENTO, tipo: "image/jpeg", peso: 100, clienteId: SESION_A2.clienteId, tenantId: TENANT_B } as never);
    expect(deposito.permisos[0].startsWith(`${TENANT_A}/pendientes/${CLIENTE_A}/${INTENTO}/`)).toBe(true);
    expect(await pedirPermisoDeSubidaAction({ intento: "../../x", tipo: "image/jpeg", peso: 100 })).toEqual({ ok: false, motivo: "permiso" });
  });

  it("dos casos del mismo cliente: cada respuesta queda en su hilo", async () => {
    const uno = await crearUno(OTRO);
    const dos = await crearUno(TERCERO);
    await responderCasoAction({}, form({ claim_id: dos.casoId, body: "Para el segundo.", request_id: INTENTO }));
    expect(mensajesDe(dos.hiloId).some((m) => m.body === "Para el segundo.")).toBe(true);
    expect(mensajesDe(uno.hiloId).some((m) => m.body === "Para el segundo.")).toBe(false);
  });
});

describe("una reserva sin texto ni adjuntos no se presenta como enviada", () => {
  it("si el archivo no pasa la revisión, el mensaje ni se crea", async () => {
    const { casoId, hiloId } = await crearUno();
    const antes = mensajesDe(hiloId).length;
    const mala = await adjuntar(INTENTO, ejecutable(), "image/jpeg", "foto.jpg");
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "", request_id: INTENTO, adjuntos: JSON.stringify([mala]) }));
    expect(r).toEqual({ error: COPY.archivos.noEntraron, archivosRechazados: [{ id: mala.id, nombre: "foto.jpg", motivo: "tipo" }] });
    expect(base.llamadasA("portal_caso_responder")).toEqual([]);
    expect(mensajesDe(hiloId)).toHaveLength(antes);
  });

  it("si el registro falla conserva la reserva y el sello de cierre para recuperar el mismo intento", async () => {
    const { casoId, hiloId, hilo } = await crearUno();
    const cerradoEn = new Date(base.estado.ahora.getTime() - 86_400_000).toISOString();
    Object.assign(hilo, { status: "resuelto", last_resolved_at: cerradoEn, unread_count: 0 });
    const fechaAntes = hilo.last_message_at;
    const antes = mensajesDe(hiloId).map((m) => m.id);
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    base.estado.ahora = new Date(base.estado.ahora.getTime() + 60_000);
    base.estado.fallarArchivos = 1;

    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "", request_id: INTENTO, adjuntos: JSON.stringify([guia]) }));

    expect(r).toEqual({ error: COPY.archivos.noSeGuardaron, archivosRechazados: [{ id: guia.id, nombre: "guia.pdf", motivo: "no_guardado" }] });
    expect(base.llamadasA("portal_caso_responder")).toHaveLength(1);
    const reserva = mensajesDe(hiloId).find((m) => !antes.includes(m.id))!;
    expect(reserva.body).toBe("");
    expect(hilo).toMatchObject({ status: "abierto", unread_count: 1, last_resolved_at: cerradoEn });
    expect(hilo.last_message_at).not.toBe(fechaAntes);
    expect(archivos()).toEqual([]);
    expect(deposito.objetos.size).toBe(1);
    expect(h.aviso).not.toHaveBeenCalled();
    expect(h.pedirEnvio).not.toHaveBeenCalled();
  });

  it("lo mismo si el objeto no se pudo mover", async () => {
    const { casoId, hiloId } = await crearUno();
    const antes = mensajesDe(hiloId).length;
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    deposito.fallar.mover = true;
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "", request_id: INTENTO, adjuntos: JSON.stringify([guia]) }));
    expect(r.error).toBe(COPY.archivos.noSeGuardaron);
    expect(mensajesDe(hiloId)).toHaveLength(antes + 1);
    expect(archivos()).toHaveLength(0);
    expect(h.aviso).not.toHaveBeenCalled();
  });

  it("después de fallar, el cliente vuelve a adjuntar y el MISMO intento entra", async () => {
    const { casoId, hiloId } = await crearUno();
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    base.estado.fallarArchivos = 1;
    await responderCasoAction({}, form({ claim_id: casoId, body: "", request_id: INTENTO, adjuntos: JSON.stringify([guia]) }));

    const otra = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "", request_id: INTENTO, adjuntos: JSON.stringify([otra]) }));
    expect(r).toEqual({ ok: true });
    expect(mensajesDe(hiloId).filter((m) => m.body === "" && m.direction === "in")).toHaveLength(1);
    expect(archivos()).toHaveLength(1);
  });

  it("un mensaje CON texto no se borra aunque sus archivos fallen: se avisa cuáles no quedaron", async () => {
    const { casoId, hiloId } = await crearUno();
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    base.estado.fallarArchivos = 1;
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "Va la guía.", request_id: INTENTO, adjuntos: JSON.stringify([guia]) }));
    expect(r).toEqual({ ok: true, archivosSinGuardar: [{ id: guia.id, nombre: "guia.pdf", motivo: "no_guardado" }] });
    expect(mensajesDe(hiloId).some((m) => m.body === "Va la guía.")).toBe(true);
  });

  it("con dos archivos y uno que falla al registrar, el mensaje sin texto se queda con el otro", async () => {
    const { casoId, hiloId } = await crearUno();
    const uno = await adjuntar(INTENTO, pdf(), "application/pdf", "uno.pdf");
    const dos = await adjuntar(INTENTO, pdf(), "application/pdf", "dos.pdf");
    base.estado.fallarArchivos = 1;
    const r = await responderCasoAction({}, form({ claim_id: casoId, body: "", request_id: INTENTO, adjuntos: JSON.stringify([uno, dos]) }));
    expect(r).toMatchObject({ ok: true, archivosSinGuardar: [{ id: uno.id }] });
    expect(mensajesDe(hiloId).filter((m) => m.body === "" && m.direction === "in")).toHaveLength(1);
    expect(archivos()).toHaveLength(1);
  });
});

describe("registro de adjuntos ante respuesta perdida y concurrencia", () => {
  it.each(["transporte", "excepcion"] as const)("recupera el alta confirmada si falla la respuesta por %s", async (modo) => {
    const { casoId, hiloId } = await crearUno();
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const datos = { claim_id: casoId, body: "", request_id: INTENTO, adjuntos: JSON.stringify([guia]) };
    base.estado.perderRespuestaAlta = modo;
    expect(await responderCasoAction({}, form(datos))).toEqual({ ok: true });
    const mensaje = mensajesDe(hiloId).find((m) => m.body === "");
    expect(mensaje).toBeDefined();
    expect(archivos()).toMatchObject([{ message_id: mensaje!.id, tenant_id: TENANT_A }]);
    expect(deposito.objetos.has(String(archivos()[0].storage_path))).toBe(true);
    expect(await responderCasoAction({}, form(datos))).toEqual({ ok: true, replayed: true });
    expect(archivos()).toHaveLength(1);
    expect(h.aviso).toHaveBeenCalledTimes(1);
  });

  it.each(["origin", "purged_at"])("un reintento no da por vigente la fila incompatible en %s", async (campo) => {
    const { casoId } = await crearUno();
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const datos = { claim_id: casoId, body: "", request_id: INTENTO, adjuntos: JSON.stringify([guia]) };
    expect(await responderCasoAction({}, form(datos))).toEqual({ ok: true });
    archivos()[0][campo] = "otro";
    expect(await responderCasoAction({}, form(datos))).toEqual({ error: COPY.detalle.noSeConfirmo });
    expect(archivos()).toHaveLength(1);
    expect(deposito.objetos.size).toBe(1);
    expect(h.aviso).toHaveBeenCalledTimes(1);
  });

  it("el caso creado con resultado incierto conserva el intento y permite recuperar sin duplicarlo", async () => {
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const datos = { adjuntos: JSON.stringify([guia]) };
    base.estado.perderRespuestaAlta = "transporte";
    base.estado.fallarLecturaArchivos = true;
    expect(await crearCasoAction({}, casoNuevo(datos))).toEqual({ error: COPY.nuevo.noSeConfirmo });
    base.estado.fallarLecturaArchivos = false;
    expect(await crearCasoAction({}, casoNuevo(datos))).toMatchObject({ ok: true, replayed: true });
    expect(base.filas("client_claims")).toHaveLength(1);
    expect(archivos()).toHaveLength(1);
    expect(deposito.objetos.size).toBe(1);
    expect(h.aviso).toHaveBeenCalledTimes(1);
  });

  it("sin respuesta ni lectura conserva el mensaje y el archivo hasta recuperar el mismo intento", async () => {
    const { casoId, hiloId } = await crearUno();
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const datos = { claim_id: casoId, body: "", request_id: INTENTO, adjuntos: JSON.stringify([guia]) };
    base.estado.perderRespuestaAlta = "transporte";
    base.estado.fallarLecturaArchivos = true;
    const r = await responderCasoAction({}, form(datos));
    expect(r.ok).toBeUndefined();
    expect(r.error).toBeTruthy();
    expect(h.aviso).not.toHaveBeenCalled();
    expect(archivos()).toHaveLength(1);
    const id = archivos()[0].message_id;
    expect(deposito.objetos.has(String(archivos()[0].storage_path))).toBe(true);
    base.estado.fallarLecturaArchivos = false;
    expect(await responderCasoAction({}, form(datos))).toEqual({ ok: true, replayed: true });
    expect(archivos()).toMatchObject([{ message_id: id }]);
    expect(mensajesDe(hiloId).filter((m) => m.id === id)).toHaveLength(1);
  });

  it("otro envío registra el archivo en medio del traslado y la lectura falla sin arrastrar su fila por cascada", async () => {
    const { casoId, hiloId } = await crearUno();
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const mover = deposito.mover.bind(deposito);
    deposito.mover = async (de, a) => {
      const movido = await mover(de, a);
      if (!a.startsWith(TENANT_A + "/" + hiloId + "/")) return movido;
      const mensaje = mensajesDe(hiloId).find((m) => m.body === "")!;
      const { error } = await base.admin.from("conversation_message_attachments").insert({
        tenant_id: TENANT_A, message_id: mensaje.id, storage_path: a,
        file_name: "guia.pdf", content_type: "application/pdf", size_bytes: pdf().length,
        kind: "documento", origin: "portal",
      });
      expect(error).toBeNull();
      deposito.fallar.listar = true;
      base.estado.fallarLecturaArchivos = true;
      return false;
    };
    const datos = { claim_id: casoId, body: "", request_id: INTENTO, adjuntos: JSON.stringify([guia]) };
    expect((await responderCasoAction({}, form(datos))).ok).toBeUndefined();
    expect(archivos()).toHaveLength(1);
    expect(deposito.objetos.has(String(archivos()[0].storage_path))).toBe(true);
    expect(mensajesDe(hiloId).some((m) => m.id === archivos()[0].message_id)).toBe(true);
    deposito.fallar.listar = false;
    base.estado.fallarLecturaArchivos = false;
    expect(await responderCasoAction({}, form(datos))).toEqual({ ok: true, replayed: true });
  });
});

describe("lectura incierta del intento de soporte", () => {
  it.each(["error", "excepcion"] as const)("un %s en la primera lectura conserva el identificador tras el traslado", async (modo) => {
    const { casoId } = await crearUno();
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const datos = { claim_id: casoId, body: "", request_id: INTENTO, adjuntos: JSON.stringify([guia]) };
    base.estado.perderRespuestaAlta = "transporte";
    base.estado.fallarLecturaArchivos = true;
    expect(await responderCasoAction({}, form(datos))).toEqual({ error: COPY.detalle.noSeConfirmo });
    base.estado.fallarLecturaArchivos = false;
    base.estado.lecturasIntento.push(modo);
    expect(await responderCasoAction({}, form(datos))).toEqual({ error: COPY.detalle.noSeConfirmo });
    expect(base.llamadasA("portal_caso_responder")).toHaveLength(1);
    expect(await responderCasoAction({}, form(datos))).toEqual({ ok: true, replayed: true });
    expect(archivos()).toHaveLength(1);
    expect(deposito.objetos.has(String(archivos()[0].storage_path))).toBe(true);
  });

  it.each(["error", "excepcion", "ausente", "otro_hilo", "otro_mensaje"] as const)("segunda lectura con %s no duplica el texto ni declara éxito", async (modo) => {
    const { casoId, hiloId } = await crearUno();
    const datos = { claim_id: casoId, request_id: INTENTO, body: "Llegó el segundo bulto." };
    expect(await responderCasoAction({}, form(datos))).toEqual({ ok: true });
    base.estado.lecturasIntento.push("ok", modo);
    expect(await responderCasoAction({}, form(datos))).toEqual({ error: COPY.detalle.noSeConfirmo });
    expect(base.llamadasA("portal_caso_responder")).toHaveLength(2);
    expect(await responderCasoAction({}, form(datos))).toEqual({ ok: true, replayed: true });
    expect(mensajesDe(hiloId).filter((m) => m.body === datos.body)).toHaveLength(1);
    expect(h.aviso).toHaveBeenCalledTimes(1);
  });

  it("si se pierde la respuesta del texto completado no intenta un segundo mensaje", async () => {
    const { casoId, hiloId } = await crearUno();
    await base.sesion(SESION_A).rpc("portal_caso_responder", {
      p_claim_id: casoId, p_body: "", p_request_id: INTENTO, p_con_archivos: true,
    });
    const datos = { claim_id: casoId, request_id: INTENTO, body: "Texto del reintento." };
    base.estado.perderRespuestaCompletar = true;
    expect(await responderCasoAction({}, form(datos))).toEqual({ error: COPY.detalle.noSeConfirmo });
    expect(await responderCasoAction({}, form(datos))).toEqual({ ok: true, replayed: true });
    expect(mensajesDe(hiloId).filter((m) => m.body === datos.body)).toHaveLength(1);
  });

  it("una excepción al leer los adjuntos de un caso conserva el intento", async () => {
    const guia = await adjuntar(INTENTO, pdf(), "application/pdf", "guia.pdf");
    const datos = { adjuntos: JSON.stringify([guia]) };
    expect((await crearCasoAction({}, casoNuevo(datos))).ok).toBe(true);
    base.estado.fallarLecturaArchivos = "excepcion";
    expect(await crearCasoAction({}, casoNuevo(datos))).toEqual({ error: COPY.nuevo.noSeConfirmo });
    base.estado.fallarLecturaArchivos = false;
    expect((await crearCasoAction({}, casoNuevo(datos))).replayed).toBe(true);
    expect(archivos()).toHaveLength(1);
  });

  it.each(["segunda lista de revisión", "cabecera", "descarga"] as const)("conserva el archivo y el mismo intento si no se lee la %s", async (modo) => {
    const { casoId } = await crearUno();
    const foto = await adjuntar(INTENTO, await jpegConGps(), "image/jpeg", "foto.jpg");
    const datos = { claim_id: casoId, body: "", request_id: INTENTO, adjuntos: JSON.stringify([foto]) };
    if (modo === "segunda lista de revisión") {
      const listar = deposito.listar.bind(deposito);
      let lecturas = 0;
      deposito.listar = async (carpeta) => carpeta.includes("/revision/") && ++lecturas === 2 ? null : listar(carpeta);
    } else if (modo === "cabecera") {
      vi.spyOn(deposito, "cabecera").mockResolvedValueOnce(null);
    } else {
      vi.spyOn(deposito, "descargar").mockResolvedValueOnce(null);
    }
    expect(await responderCasoAction({}, form(datos))).toEqual({ error: COPY.detalle.noSeConfirmo });
    expect(base.llamadasA("portal_caso_responder")).toHaveLength(0);
    expect(deposito.objetos.size).toBe(1);
    expect(await responderCasoAction({}, form(datos))).toEqual({ ok: true });
    expect(archivos()).toHaveLength(1);
    expect(String(archivos()[0].storage_path)).toContain(foto.id);
  });
});
