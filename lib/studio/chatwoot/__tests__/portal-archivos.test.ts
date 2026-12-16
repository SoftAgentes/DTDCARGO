// @vitest-environment node
/**
 * SDD-0719 (PR D) · los casos del portal en Chatwoot, con archivos: la ida (§4.4), la vuelta (§4.5)
 * y la conciliación (E10-D40, punto 5).
 *
 * La base, el depósito, la API de cuenta de Chatwoot y las descargas son dobles. Qué toma la cola,
 * qué escribe la vuelta y qué registra la base lo decide la 0576 (su contrato está en
 * lib/portal/soporte-casos/__tests__/soporte-casos-puente.migration.test.ts). Aquí se prueba qué
 * hace el servidor con lo que la base le da: el encabezado y los atributos del caso, el multipart con
 * los bytes del depósito, «(archivo vencido)», el tope de videos, el contacto de dos hilos nuevos, y
 * en la vuelta la descarga solo del origen de Chatwoot, la revisión por tipo real y peso, el registro
 * una vez por adjunto, la nota por motivo y el push. La revisión usa `file-type` y `sharp` de verdad.
 */
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  crearContactoPortal: vi.fn(),
  buscarContactoPortal: vi.fn(),
  listarConversacionesContacto: vi.fn(),
  crearConversacionPortal: vi.fn(),
  buscarMensajePorSourceId: vi.fn(),
  crearMensajeEntrante: vi.fn(),
  crearMensajeEntranteConArchivos: vi.fn(),
  crearNotaPrivada: vi.fn(),
  obtenerConversacion: vi.fn(),
  paginaMensajes: vi.fn(),
}));
const flags = vi.hoisted(() => ({ chatwoot_portal: true }));
const push = vi.hoisted(() => ({ notifyClientReplyPush: vi.fn() }));
const dep = vi.hoisted(() => ({
  objetos: new Map<string, Uint8Array>(),
  subir: vi.fn(),
  borrar: vi.fn(),
  descargar: vi.fn(),
}));
const archivosBase = vi.hoisted(() => ({ archivosDeMensajes: vi.fn() }));

vi.mock("../router-api", async (original) => ({ ...(await original<typeof import("../router-api")>()), ...api }));
vi.mock("@/lib/studio/feature-flags-queries", () => ({ listFeatureFlags: vi.fn(async () => ({ ...flags })) }));
vi.mock("@/lib/studio/conversation-reply-push", () => push);
vi.mock("@/lib/studio/notify/operario-push-outbox", () => ({ enqueueUserPush: vi.fn(), drainOperarioPushOutbox: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => null }));
vi.mock("@/lib/portal/soporte-casos/deposito", async (original) => ({
  ...(await original<typeof import("@/lib/portal/soporte-casos/deposito")>()),
  depositoDeSupabase: () => ({
    subir: dep.subir,
    borrar: dep.borrar,
    descargar: dep.descargar,
    firmarSubida: vi.fn(),
    listar: vi.fn(),
    cabecera: vi.fn(),
    mover: vi.fn(),
    firmarLectura: vi.fn(),
  }),
}));
vi.mock("@/lib/portal/soporte-casos/base", async (original) => ({
  ...(await original<typeof import("@/lib/portal/soporte-casos/base")>()),
  archivosDeMensajes: archivosBase.archivosDeMensajes,
}));

import { conciliarHilo, conciliarPortal } from "../portal-conciliar";
import { TOPE_INTENTOS_ADJUNTO } from "../adjuntos";
import { enviarPortalPendientes, LINEA_ARCHIVO_VENCIDO } from "../portal";
import { escribirRespuestaPortal, interpretarMensajePortal, NOTA_ADJUNTO, PUSH_SOLO_ARCHIVO, responderAlPortal } from "../portal-manejadores";
import { notaArchivoNoEntregado } from "../adjuntos";
import { chatwootPortalConfig } from "../config";
import type { ContextoChatwoot } from "../webhook-procesar";

const T1 = "10000000-0000-4000-8000-000000000001";
const HILO = "20000000-0000-4000-8000-0000000000aa";
const HILO2 = "20000000-0000-4000-8000-0000000000ab";
const MENSAJE_STUDIO = "70000000-0000-4000-8000-0000000000dd";
const IDENT = "30000000-0000-4000-8000-0000000000bb";
const CLIENTE = "50000000-0000-4000-8000-0000000000cc";
const INBOX_PORTAL = 9;
const CONV = 9001;
const MSG = 7001;
const ORIGEN = "https://chat.ejemplo.test";
const ENV = {
  CHATWOOT_URL: ORIGEN,
  CHATWOOT_ROUTER_TOKEN: "tok-router-sintetico",
  CHATWOOT_ACCOUNT_ID: "1",
  CHATWOOT_TENANT_ID: T1,
  CHATWOOT_INBOX_PORTAL_ID: String(INBOX_PORTAL),
};
const CREADO = "2026-12-01T14:00:00.000Z";
const TEXTO = "Aquí va la foto de la caja.";

// ─── Archivos sintéticos ────────────────────────────────────────────────────
let PNG: Uint8Array;
let JPEG_CON_EXIF: Uint8Array;
const PDF = new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");
const TXT = new TextEncoder().encode("esto es texto plano, no un archivo permitido");
function mp4(peso: number): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(peso);
  b.set([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32, 0, 0, 0, 0, 0x6d, 0x70, 0x34, 0x32, 0x69, 0x73, 0x6f, 0x6d]);
  return b;
}

// ─── Chatwoot como servidor de archivos (las URL de ActiveStorage) ───────────
const servidor = new Map<string, () => Response>();
const fetchSpy = vi.fn(async (entrada: unknown, _init?: RequestInit) => {
  void _init;
  const url = entrada instanceof URL ? entrada.href : String(entrada);
  const r = servidor.get(url);
  if (!r) throw new TypeError("red");
  return r();
});
const archivo = (bytes: Uint8Array, cabeceras: Record<string, string> = {}) => () =>
  new Response(bytes.slice(), { status: 200, headers: { "content-length": String(bytes.length), ...cabeceras } });
const redireccion = (destino: string) => () => new Response(null, { status: 302, headers: { location: destino } });
const blobUrl = (n: string) => `${ORIGEN}/rails/active_storage/blobs/redirect/firma-${n}/${n}`;

/** Un adjunto como lo da Chatwoot (`Attachment#push_event_data`). */
const adjunto = (id: number, n: string, extra: Record<string, unknown> = {}) => ({
  id,
  message_id: MSG,
  file_type: "image",
  account_id: 1,
  extension: n.split(".").pop(),
  data_url: blobUrl(n),
  thumb_url: "",
  file_size: 1000,
  ...extra,
});

/** La respuesta del agente en la bandeja del portal, del webhook. */
const respuesta = (extra: Record<string, unknown> = {}) =>
  interpretarMensajePortal({
    id: MSG,
    content: TEXTO,
    content_type: "text",
    message_type: "outgoing",
    private: false,
    source_id: null,
    created_at: CREADO,
    sender: { id: 7, type: "user" },
    inbox: { id: INBOX_PORTAL },
    conversation: { id: CONV, inbox_id: INBOX_PORTAL },
    attachments: [],
    ...extra,
  })!;

// ─── La base ────────────────────────────────────────────────────────────────
type Rpc = (nombre: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { code: string } | null }>;
interface FilaRespuesta {
  resultado: string;
  cliente_id?: string | null;
  mensaje_id?: string | null;
  hilo_id?: string | null;
  acepta_archivos?: boolean;
  adjuntos_ya?: number[] | null;
}

function base(opciones: {
  respuestas?: FilaRespuesta[];
  registrar?: (args: Record<string, unknown>) => string | Awaited<ReturnType<Rpc>>;
  /** Cuántos intentos devuelve `chatwoot_portal_adjunto_fallo` (lo que ya lleva el adjunto + 1). */
  intentos?: number;
  tandas?: Record<string, unknown>[][];
  tomarSinTope?: boolean;
  contactos?: { identificador: string; chatwoot_contact_id: number | null; chatwoot_source_id: string | null }[];
  porConciliar?: Record<string, unknown>[];
} = {}) {
  const respuestas = [...(opciones.respuestas ?? [])];
  const tandas = [...(opciones.tandas ?? [])];
  const contactos = [...(opciones.contactos ?? [])];
  const rpc = vi.fn<Rpc>(async (nombre, args = {}) => {
    switch (nombre) {
      case "chatwoot_portal_respuesta":
        return { data: [respuestas.shift() ?? { resultado: "duplicado" }], error: null };
      case "chatwoot_portal_adjunto_fallo":
        return { data: opciones.intentos ?? 1, error: null };
      case "chatwoot_portal_adjunto_registrar": {
        const resultado = opciones.registrar ? opciones.registrar(args) : "registrado";
        return typeof resultado === "string" ? { data: resultado, error: null } : resultado;
      }
      case "chatwoot_portal_tomar":
        if (opciones.tomarSinTope && "p_max_videos" in args) return { data: null, error: { code: "PGRST202" } };
        return { data: tandas.shift() ?? [], error: null };
      case "chatwoot_portal_marcar":
        return { data: "enviado", error: null };
      case "chatwoot_portal_vincular":
        // Como la 0519: guarda el contacto en la ficha del hilo.
        for (const k of contactos) {
          k.chatwoot_contact_id = Number(args.p_contacto_id);
          k.chatwoot_source_id = String(args.p_contacto_source_id);
        }
        return { data: null, error: null };
      case "chatwoot_registrar_evento":
        return { data: [{ nuevo: false, aplicado: true, client_id: null }], error: null };
      case "chatwoot_portal_estado_hilo":
        return { data: [{ resultado: "sin_cambio" }], error: null };
      case "chatwoot_portal_marcar_conciliado":
        return { data: null, error: null };
      case "chatwoot_portal_por_conciliar":
        return { data: opciones.porConciliar ?? [], error: null };
      default:
        throw new Error(`RPC inesperada ${nombre}`);
    }
  });
  const from = vi.fn((tabla: string) => {
    let filas: Record<string, unknown>[] =
      tabla === "chatwoot_portal_contactos" ? contactos.map((c) => ({ ...c, tenant_id: T1 })) : [];
    const cadena = {
      select: () => cadena,
      eq: (columna: string, valor: unknown) => {
        filas = filas.filter((f) => f[columna] === valor);
        return cadena;
      },
      in: () => cadena,
      is: () => cadena,
      limit: (n: number) => {
        filas = filas.slice(0, n);
        return cadena;
      },
      then: (r: (v: unknown) => void) => r({ data: filas, error: null }),
    };
    return cadena;
  });
  return { rpc, from } as unknown as ContextoChatwoot["admin"] & { rpc: typeof rpc; from: typeof from };
}
const llamadasA = (admin: ReturnType<typeof base>, nombre: string) =>
  admin.rpc.mock.calls.filter(([n]) => n === nombre).map(([, a]) => a as Record<string, unknown>);

beforeEach(async () => {
  vi.clearAllMocks();
  for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v);
  vi.stubGlobal("fetch", fetchSpy);
  flags.chatwoot_portal = true;
  servidor.clear();
  dep.objetos.clear();
  dep.subir.mockImplementation(async (ruta: string, bytes: Uint8Array) => {
    dep.objetos.set(ruta, bytes);
    return true;
  });
  dep.borrar.mockImplementation(async (rutas: string[]) => {
    for (const r of rutas) dep.objetos.delete(r);
  });
  dep.descargar.mockResolvedValue(null);
  api.buscarMensajePorSourceId.mockResolvedValue({ ok: true, data: null });
  api.crearNotaPrivada.mockResolvedValue({ ok: true, data: 8001 });
  api.crearContactoPortal.mockResolvedValue({ ok: true, data: { contactoId: 41, sourceId: "src-41" } });
  api.buscarContactoPortal.mockResolvedValue({ ok: true, data: null });
  api.listarConversacionesContacto.mockResolvedValue({ ok: true, data: [] });
  api.crearConversacionPortal.mockResolvedValue({ ok: true, data: CONV });
  api.crearMensajeEntrante.mockResolvedValue({ ok: true, data: 501 });
  api.crearMensajeEntranteConArchivos.mockResolvedValue({ ok: true, data: 502 });
  archivosBase.archivosDeMensajes.mockReset().mockResolvedValue([]);
  push.notifyClientReplyPush.mockResolvedValue(undefined);
  PNG ??= new Uint8Array(await sharp({ create: { width: 4, height: 4, channels: 3, background: "#123456" } }).png().toBuffer());
  JPEG_CON_EXIF ??= new Uint8Array(
    await sharp({ create: { width: 4, height: 4, channels: 3, background: "#654321" } })
      .jpeg()
      .withExif({ IFD0: { Make: "TelefonoSintetico", Model: "Modelo-Sintetico" } })
      .toBuffer(),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const cfg = () => chatwootPortalConfig()!;
const insertadoCaso = (extra: Partial<FilaRespuesta> = {}): FilaRespuesta => ({
  resultado: "insertado",
  cliente_id: CLIENTE,
  mensaje_id: MENSAJE_STUDIO,
  hilo_id: HILO,
  acepta_archivos: true,
  adjuntos_ya: [],
  ...extra,
});

// ═══ La vuelta ══════════════════════════════════════════════════════════════
describe("la vuelta con archivos (§4.5)", () => {
  it("texto y una foto válida: escribe, avisa con el texto, guarda la foto sin metadatos y la registra una vez", async () => {
    servidor.set(blobUrl("caja.jpg"), archivo(JPEG_CON_EXIF));
    const admin = base({ respuestas: [insertadoCaso()] });
    const m = respuesta({ attachments: [adjunto(77, "caja.jpg")] });

    expect(await escribirRespuestaPortal(admin, cfg(), CONV, m)).toBe("insertado");

    // La primera llamada es la de siempre: sin p_archivos.
    expect(llamadasA(admin, "chatwoot_portal_respuesta")).toHaveLength(1);
    expect(llamadasA(admin, "chatwoot_portal_respuesta")[0]).not.toHaveProperty("p_archivos");
    expect(push.notifyClientReplyPush).toHaveBeenCalledWith(admin, { clientId: CLIENTE, body: TEXTO });
    const [registro] = llamadasA(admin, "chatwoot_portal_adjunto_registrar");
    expect(registro).toMatchObject({
      p_tenant_id: T1,
      p_chatwoot_message_id: MSG,
      p_chatwoot_attachment_id: 77,
      p_file_name: "caja.jpg",
      p_content_type: "image/jpeg",
      p_kind: "foto",
    });
    expect(String(registro.p_storage_path)).toMatch(new RegExp(`^${T1}/${HILO}/${MENSAJE_STUDIO}/[0-9a-f-]{36}\\.jpg$`));
    // Lo guardado no lleva el EXIF del teléfono.
    const guardado = dep.objetos.get(String(registro.p_storage_path))!;
    expect((await sharp(Buffer.from(guardado)).metadata()).exif).toBeUndefined();
    expect(registro.p_size_bytes).toBe(guardado.length);
    expect(api.crearNotaPrivada).not.toHaveBeenCalled();
    // La descarga no lleva el token de la cuenta.
    expect(JSON.stringify(fetchSpy.mock.calls)).not.toContain("tok-router-sintetico");
  });

  it("sin texto: pregunta, revisa el primer archivo, escribe con p_archivos y avisa «Te enviamos un archivo»", async () => {
    servidor.set(blobUrl("factura.pdf"), archivo(PDF));
    const admin = base({
      respuestas: [
        { resultado: "sin_texto", hilo_id: HILO, acepta_archivos: true },
        insertadoCaso(),
      ],
    });
    const m = respuesta({ content: "", attachments: [adjunto(80, "factura.pdf", { file_type: "file" })] });

    expect(await escribirRespuestaPortal(admin, cfg(), CONV, m)).toBe("insertado");
    const llamadas = llamadasA(admin, "chatwoot_portal_respuesta");
    expect(llamadas).toHaveLength(2);
    expect(llamadas[0]).not.toHaveProperty("p_archivos");
    expect(llamadas[1]).toMatchObject({ p_cuerpo: null, p_archivos: 1 });
    expect(push.notifyClientReplyPush).toHaveBeenCalledWith(admin, { clientId: CLIENTE, body: PUSH_SOLO_ARCHIVO });
    expect(llamadasA(admin, "chatwoot_portal_adjunto_registrar")[0]).toMatchObject({ p_content_type: "application/pdf", p_kind: "documento" });
  });

  it("sin texto y ningún archivo sirve: no escribe, no avisa y deja la nota con el motivo", async () => {
    servidor.set(blobUrl("notas.txt"), archivo(TXT));
    const admin = base({ respuestas: [{ resultado: "sin_texto", hilo_id: HILO, acepta_archivos: true }] });
    const m = respuesta({ content: "  ", attachments: [adjunto(81, "notas.txt", { file_type: "file" })] });

    expect(await escribirRespuestaPortal(admin, cfg(), CONV, m)).toBe("sin_texto");
    expect(llamadasA(admin, "chatwoot_portal_respuesta")).toHaveLength(1);
    expect(push.notifyClientReplyPush).not.toHaveBeenCalled();
    expect(llamadasA(admin, "chatwoot_portal_adjunto_registrar")).toHaveLength(0);
    expect(api.crearNotaPrivada).toHaveBeenCalledTimes(1);
    expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, {
      texto: "Este archivo no le llegó al cliente: su tipo no se admite. Los permitidos son fotos, PDF y video de hasta 50 MB.",
      sourceId: `dtd:nota:adjunto:${MSG}:81`,
    });
  });

  it("demasiado pesado: no se descarga entero y la nota dice que pasa de 50 MB", async () => {
    servidor.set(blobUrl("video.mp4"), () => new Response(mp4(1024), { status: 200, headers: { "content-length": String(60 * 1024 * 1024) } }));
    const admin = base({ respuestas: [insertadoCaso()] });
    // Chatwoot no dijo el peso: lo dice la cabecera de la descarga.
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(82, "video.mp4", { file_type: "video", file_size: null })] }));
    expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, {
      texto: notaArchivoNoEntregado("peso_video"),
      sourceId: `dtd:nota:adjunto:${MSG}:82`,
    });
    expect(llamadasA(admin, "chatwoot_portal_adjunto_registrar")).toHaveLength(0);
  });

  it("un peso declarado por Chatwoot mayor que el tope ni se descarga", async () => {
    const admin = base({ respuestas: [insertadoCaso()] });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(83, "grande.mp4", { file_type: "video", file_size: 52_428_801 })] }));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, expect.objectContaining({ texto: notaArchivoNoEntregado("peso_video") }));
  });

  it("una foto de más de 10 MB no entra: «pesa más de 10 MB»", async () => {
    const grande = new Uint8Array(10 * 1024 * 1024 + 1);
    grande.set(PDF);
    servidor.set(blobUrl("grande.pdf"), archivo(grande));
    const admin = base({ respuestas: [insertadoCaso()] });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(84, "grande.pdf", { file_type: "file", file_size: grande.length })] }));
    expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, expect.objectContaining({ texto: notaArchivoNoEntregado("peso_foto") }));
  });

  it("una URL de otro origen no se descarga", async () => {
    const admin = base({ respuestas: [insertadoCaso()] });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(85, "x.png", { data_url: "https://otro.ejemplo.test/x.png" })] }));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, expect.objectContaining({ texto: notaArchivoNoEntregado("origen") }));
  });

  it("sigue la redirección de ActiveStorage dentro del mismo origen", async () => {
    const disco = `${ORIGEN}/rails/active_storage/disk/clave/caja.png`;
    servidor.set(blobUrl("caja.png"), redireccion("/rails/active_storage/disk/clave/caja.png"));
    servidor.set(disco, archivo(PNG));
    const admin = base({ respuestas: [insertadoCaso()] });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(86, "caja.png")] }));
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(fetchSpy.mock.calls.map(([u]) => String(u))).toEqual([blobUrl("caja.png"), disco]);
    expect(fetchSpy.mock.calls.every(([, init]) => (init as RequestInit).redirect === "manual")).toBe(true);
    expect(llamadasA(admin, "chatwoot_portal_adjunto_registrar")[0]).toMatchObject({ p_content_type: "image/png", p_chatwoot_attachment_id: 86 });
  });

  it("una redirección a otro origen no se sigue", async () => {
    servidor.set(blobUrl("caja.png"), redireccion("https://s3.otro.test/caja.png"));
    const admin = base({ respuestas: [insertadoCaso()] });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(87, "caja.png")] }));
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, expect.objectContaining({ texto: notaArchivoNoEntregado("origen") }));
  });

  it("un reintento (duplicado) salta los adjuntos ya registrados y no avisa otra vez", async () => {
    servidor.set(blobUrl("b.png"), archivo(PNG));
    const admin = base({ respuestas: [{ resultado: "duplicado", mensaje_id: MENSAJE_STUDIO, hilo_id: HILO, acepta_archivos: true, adjuntos_ya: [77] }] });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(77, "a.png"), adjunto(78, "b.png")] }));
    expect(fetchSpy.mock.calls.map(([u]) => String(u))).toEqual([blobUrl("b.png")]);
    expect(llamadasA(admin, "chatwoot_portal_adjunto_registrar").map((a) => a.p_chatwoot_attachment_id)).toEqual([78]);
    expect(push.notifyClientReplyPush).not.toHaveBeenCalled();
  });

  it("si otro intento ya lo registró, borra su copia y no deja nota", async () => {
    servidor.set(blobUrl("a.png"), archivo(PNG));
    const admin = base({ respuestas: [insertadoCaso()], registrar: () => "ya_estaba" });
    archivosBase.archivosDeMensajes.mockResolvedValueOnce([
      { mensajeId: MENSAJE_STUDIO, ruta: `${T1}/${HILO}/${MENSAJE_STUDIO}/otro.png`, vencido: false },
    ]);
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(77, "a.png")] }));
    expect(dep.objetos.size).toBe(0);
    expect(api.crearNotaPrivada).not.toHaveBeenCalled();
  });

  it.each([
    ["respuesta perdida", { data: null, error: { code: "INCIERTO" } }],
    ["resultado vacío", { data: null, error: null }],
    ["duplicado de la misma ruta", { data: "ya_estaba", error: null }],
  ] as const)("conserva el archivo confirmado tras %s y avisa solo una vez", async (_caso, resultado) => {
    servidor.set(blobUrl("factura.pdf"), archivo(PDF));
    const m = respuesta({ content: "", attachments: [adjunto(77, "factura.pdf", { file_type: "file" })] });
    const admin = base({
      respuestas: [{ resultado: "sin_texto", hilo_id: HILO, acepta_archivos: true }, insertadoCaso()],
      registrar: ({ p_storage_path }) => {
        archivosBase.archivosDeMensajes.mockResolvedValueOnce([
          { mensajeId: MENSAJE_STUDIO, ruta: p_storage_path, vencido: false },
        ]);
        return resultado;
      },
    });
    await escribirRespuestaPortal(admin, cfg(), CONV, m);
    expect(archivosBase.archivosDeMensajes).toHaveBeenCalledWith(admin, { tenantId: T1, mensajeIds: [MENSAJE_STUDIO] });
    const [registro] = llamadasA(admin, "chatwoot_portal_adjunto_registrar");
    expect(dep.objetos.get(String(registro.p_storage_path))).toEqual(PDF);
    expect(dep.borrar).not.toHaveBeenCalled();
    expect(api.crearNotaPrivada).not.toHaveBeenCalled();
    const siguiente = base({ respuestas: [insertadoCaso({ resultado: "duplicado", adjuntos_ya: [77] })] });
    await escribirRespuestaPortal(siguiente, cfg(), CONV, m);
    expect(llamadasA(siguiente, "chatwoot_portal_adjunto_registrar")).toHaveLength(0);
    expect(dep.subir).toHaveBeenCalledTimes(1);
    expect(push.notifyClientReplyPush).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["error de alta y lectura fallida", { data: null, error: { code: "INCIERTO" } }, null],
    ["respuesta vacía", { data: [], error: null }, []],
    ["resultado desconocido", { data: "otro", error: null }, []],
    ["respuesta contradictoria", { data: ["videos", "registrado"], error: null }, []],
    ["duplicado sin lectura", { data: "ya_estaba", error: null }, null],
  ] as const)("deja el objeto para reintento ante %s", async (_caso, resultado, lectura) => {
    servidor.set(blobUrl("a.png"), archivo(PNG));
    const admin = base({ respuestas: [insertadoCaso()], registrar: () => resultado });
    archivosBase.archivosDeMensajes.mockResolvedValueOnce(lectura);
    await expect(escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(77, "a.png")] })))
      .rejects.toThrow("adjunto");
    expect(dep.objetos.size).toBe(1);
    expect(dep.borrar).not.toHaveBeenCalled();
    expect(api.crearNotaPrivada).not.toHaveBeenCalled();
  });

  it("una lectura con otra ruta, otro mensaje o fila vencida no confirma un alta incierta", async () => {
    servidor.set(blobUrl("a.png"), archivo(PNG));
    const admin = base({
      respuestas: [insertadoCaso()],
      registrar: ({ p_storage_path }) => {
        archivosBase.archivosDeMensajes.mockResolvedValueOnce([
          { mensajeId: MENSAJE_STUDIO, ruta: "otra", vencido: false },
          { mensajeId: "otro", ruta: p_storage_path, vencido: false },
          { mensajeId: MENSAJE_STUDIO, ruta: p_storage_path, vencido: true },
        ]);
        return { data: null, error: { code: "INCIERTO" } };
      },
    });
    await expect(escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(77, "a.png")] })))
      .rejects.toThrow("adjunto");
    expect(dep.borrar).not.toHaveBeenCalled();
    expect(dep.objetos.size).toBe(1);
  });

  it("un rechazo explícito por mensaje ausente retira la copia y solicita reintento", async () => {
    servidor.set(blobUrl("a.png"), archivo(PNG));
    const admin = base({ respuestas: [insertadoCaso()], registrar: () => "sin_mensaje" });
    await expect(escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(77, "a.png")] })))
      .rejects.toThrow("adjunto_sin_mensaje");
    expect(dep.objetos.size).toBe(0);
    expect(archivosBase.archivosDeMensajes).not.toHaveBeenCalled();
  });

  it("el segundo video lo rechaza la base: se borra y queda la nota «un solo video»", async () => {
    servidor.set(blobUrl("v1.mp4"), archivo(mp4(2048)));
    servidor.set(blobUrl("v2.mp4"), archivo(mp4(2048)));
    let n = 0;
    const admin = base({ respuestas: [insertadoCaso()], registrar: () => (++n === 1 ? "registrado" : "videos") });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(90, "v1.mp4", { file_type: "video" }), adjunto(91, "v2.mp4", { file_type: "video" })] }));
    expect(dep.objetos.size).toBe(1);
    expect(api.crearNotaPrivada).toHaveBeenCalledTimes(1);
    expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, {
      texto: notaArchivoNoEntregado("videos"),
      sourceId: `dtd:nota:adjunto:${MSG}:91`,
    });
  });

  it("más de 5 archivos: el sexto ni se descarga y deja su nota", async () => {
    const adjuntos = [1, 2, 3, 4, 5, 6].map((i) => {
      servidor.set(blobUrl(`f${i}.png`), archivo(PNG));
      return adjunto(100 + i, `f${i}.png`);
    });
    const admin = base({ respuestas: [insertadoCaso()] });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: adjuntos }));
    expect(llamadasA(admin, "chatwoot_portal_adjunto_registrar")).toHaveLength(5);
    expect(fetchSpy).toHaveBeenCalledTimes(5);
    expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, {
      texto: notaArchivoNoEntregado("demasiados"),
      sourceId: `dtd:nota:adjunto:${MSG}:106`,
    });
  });

  it("una caída de Chatwoot al descargar lanza (el evento se reintenta) sin dejar notas", async () => {
    // Sin entrada en el servidor: fetch falla por red.
    const admin = base({ respuestas: [insertadoCaso()] });
    await expect(escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(92, "caido.png")] }))).rejects.toThrow("adjunto_descarga_red");
    expect(api.crearNotaPrivada).not.toHaveBeenCalled();
    expect(llamadasA(admin, "chatwoot_portal_adjunto_fallo")).toEqual([{ p_tenant_id: T1, p_chatwoot_attachment_id: 92, p_error: "red" }]);
    // El push ya salió con el mensaje: el reintento da duplicado y no avisa otra vez.
    expect(push.notifyClientReplyPush).toHaveBeenCalledTimes(1);
  });

  it("un 404 de Chatwoot es definitivo: nota «ya no está en Chatwoot»", async () => {
    servidor.set(blobUrl("borrado.png"), () => new Response("no", { status: 404 }));
    const admin = base({ respuestas: [insertadoCaso()] });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(93, "borrado.png")] }));
    expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, expect.objectContaining({ texto: notaArchivoNoEntregado("no_disponible") }));
  });

  it("la nota de un adjunto ya dejada en un intento anterior no se repite", async () => {
    api.buscarMensajePorSourceId.mockResolvedValue({ ok: true, data: 8001 });
    servidor.set(blobUrl("notas.txt"), archivo(TXT));
    const admin = base({ respuestas: [insertadoCaso()] });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(94, "notas.txt", { file_type: "file" })] }));
    expect(api.buscarMensajePorSourceId).toHaveBeenCalledWith(expect.anything(), CONV, `dtd:nota:adjunto:${MSG}:94`, new Date(CREADO));
    expect(api.crearNotaPrivada).not.toHaveBeenCalled();
  });
});

describe("la vuelta con el interruptor apagado o sin caso = hoy (E10-D38)", () => {
  for (const [nombre, fila] of [
    ["soporte_casos apagado (acepta_archivos falso)", { resultado: "insertado", cliente_id: CLIENTE, mensaje_id: MENSAJE_STUDIO, hilo_id: HILO, acepta_archivos: false, adjuntos_ya: [] }],
    ["sin la 0576 (la fila de la 0520)", { resultado: "insertado", cliente_id: CLIENTE }],
  ] as const) {
    it(`${nombre}: una sola llamada sin p_archivos, sin descargas y la nota de siempre`, async () => {
      const admin = base({ respuestas: [fila as FilaRespuesta] });
      await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(77, "caja.png")] }));
      expect(llamadasA(admin, "chatwoot_portal_respuesta")).toEqual([
        { p_tenant_id: T1, p_chatwoot_conversation_id: CONV, p_chatwoot_message_id: MSG, p_cuerpo: TEXTO, p_enviado_at: CREADO, p_chatwoot_user_id: 7 },
      ]);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(dep.subir).not.toHaveBeenCalled();
      expect(push.notifyClientReplyPush).toHaveBeenCalledWith(admin, { clientId: CLIENTE, body: TEXTO });
      expect(api.crearNotaPrivada).toHaveBeenCalledTimes(1);
      expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, { texto: NOTA_ADJUNTO, sourceId: `dtd:nota:adjunto:${MSG}` });
    });
  }

  it("solo un adjunto y apagado: sin_texto, sin push, la nota de siempre", async () => {
    const admin = base({ respuestas: [{ resultado: "sin_texto", hilo_id: HILO, acepta_archivos: false }] });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ content: "", attachments: [adjunto(77, "caja.png")] }));
    expect(llamadasA(admin, "chatwoot_portal_respuesta")).toHaveLength(1);
    expect(push.notifyClientReplyPush).not.toHaveBeenCalled();
    expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, { texto: NOTA_ADJUNTO, sourceId: `dtd:nota:adjunto:${MSG}` });
  });

  it("del webhook: un saliente que solo trae adjuntos es una respuesta del equipo", async () => {
    servidor.set(blobUrl("caja.png"), archivo(PNG));
    const admin = base({ respuestas: [{ resultado: "sin_texto", hilo_id: HILO, acepta_archivos: true }, insertadoCaso()] });
    const m = respuesta({ content: null, attachments: [adjunto(77, "caja.png")] });
    const ctx: ContextoChatwoot = { admin, tenantId: T1, salientePortal: m };
    await responderAlPortal(ctx, {
      evento: "message_created",
      clave: `message_created:${MSG}`,
      accountId: 1,
      mensajeId: MSG,
      avisar: false,
      conversacion: { id: CONV, inboxId: INBOX_PORTAL, estado: "open", noLeidos: 0, asignadoId: null, ultimaActividad: null, fuenteActualizada: 0, telefonoUltimos10: null },
    }, { nuevo: true, aplicado: true, clientId: null });
    expect(llamadasA(admin, "chatwoot_portal_adjunto_registrar")).toHaveLength(1);
    expect(push.notifyClientReplyPush).toHaveBeenCalledWith(admin, { clientId: CLIENTE, body: PUSH_SOLO_ARCHIVO });
  });
});

describe("la conciliación lleva también los adjuntos (E10-D40, punto 5)", () => {
  it("una respuesta con foto que se perdió en el webhook llega con su archivo", async () => {
    servidor.set(blobUrl("perdida.png"), archivo(PNG));
    api.obtenerConversacion.mockResolvedValue({
      ok: true,
      data: { id: CONV, inboxId: INBOX_PORTAL, estado: "open", noLeidos: 0, asignadoId: null, ultimaActividad: null, fuenteActualizada: 1, telefonoUltimos10: null },
    });
    api.paginaMensajes
      .mockResolvedValueOnce({
        ok: true,
        data: [{
          id: MSG, content: "", content_type: "text", message_type: 1, private: false, source_id: null,
          created_at: Date.parse(CREADO) / 1000, conversation_id: CONV, inbox_id: INBOX_PORTAL,
          sender_type: "User", sender_id: 7, sender: { id: 7, type: "user" },
          attachments: [adjunto(95, "perdida.png")],
        }],
      })
      .mockResolvedValueOnce({ ok: true, data: [] });
    const admin = base({ respuestas: [{ resultado: "sin_texto", hilo_id: HILO, acepta_archivos: true }, insertadoCaso()] });
    const r = await conciliarHilo(admin, cfg(), { conversation_id: HILO, chatwoot_conversation_id: CONV, conciliado_hasta: null });
    expect(r).toEqual({ traidas: 1, completo: true });
    expect(llamadasA(admin, "chatwoot_portal_adjunto_registrar")[0]).toMatchObject({ p_chatwoot_attachment_id: 95, p_kind: "foto" });
  });
});

// ═══ La ida ═════════════════════════════════════════════════════════════════
const tomada = (extra: Record<string, unknown> = {}) => ({
  mensaje_id: MENSAJE_STUDIO,
  hilo_id: HILO,
  autor: "Cliente Sintético",
  cuerpo: "La caja llegó abierta.",
  enviado_at: CREADO,
  intento: 1,
  verificar: false,
  identificador: IDENT,
  contacto_id: 41,
  contacto_source_id: "src-41",
  conversacion_id: CONV,
  con_archivos: false,
  con_video: false,
  primero: false,
  caso_codigo: "RC-2026-001",
  caso_titulo: "Caja rota",
  ...extra,
});

describe("la ida de un caso (§4.4)", () => {
  it("el primer mensaje crea la conversación con los atributos caso y titulo y va encabezado", async () => {
    const admin = base({ tandas: [[tomada({ conversacion_id: null, primero: true })]] });
    await enviarPortalPendientes(admin);
    expect(api.crearConversacionPortal).toHaveBeenCalledWith(expect.anything(), {
      inboxId: INBOX_PORTAL,
      contactoId: 41,
      sourceId: "src-41",
      atributos: { caso: "RC-2026-001", titulo: "Caja rota" },
    });
    expect(api.crearMensajeEntrante).toHaveBeenCalledWith(expect.anything(), CONV, {
      texto: "Caso RC-2026-001 · Caja rota\n\nLa caja llegó abierta.",
      sourceId: `dtd:${MENSAJE_STUDIO}`,
    });
  });

  it("un mensaje que no es el primero va sin encabezado; el hilo sin caso, sin atributos", async () => {
    const admin = base({
      tandas: [[tomada(), tomada({ hilo_id: HILO2, conversacion_id: null, caso_codigo: null, caso_titulo: null, primero: true })]],
    });
    await enviarPortalPendientes(admin);
    expect(api.crearMensajeEntrante.mock.calls[0][2]).toEqual({ texto: "La caja llegó abierta.", sourceId: `dtd:${MENSAJE_STUDIO}` });
    expect(api.crearConversacionPortal).toHaveBeenCalledWith(expect.anything(), { inboxId: INBOX_PORTAL, contactoId: 41, sourceId: "src-41" });
  });

  it("con archivos: multipart con los bytes del depósito y «(archivo vencido)» por el purgado", async () => {
    archivosBase.archivosDeMensajes.mockResolvedValue([
      { id: "a1", mensajeId: MENSAJE_STUDIO, ruta: `${T1}/${HILO}/${MENSAJE_STUDIO}/f.jpg`, nombre: "caja.jpg", tipo: "image/jpeg", peso: 3, clase: "foto", vencido: false },
      { id: "a2", mensajeId: MENSAJE_STUDIO, ruta: `${T1}/${HILO}/${MENSAJE_STUDIO}/v.pdf`, nombre: "factura.pdf", tipo: "application/pdf", peso: 3, clase: "documento", vencido: true },
    ]);
    dep.descargar.mockImplementation(async (ruta: string) => (ruta.endsWith("f.jpg") ? new Uint8Array([1, 2, 3]) : null));
    const admin = base({ tandas: [[tomada({ con_archivos: true })]] });
    const r = await enviarPortalPendientes(admin);
    expect(r).toMatchObject({ tomados: 1, enviados: 1 });
    expect(archivosBase.archivosDeMensajes).toHaveBeenCalledWith(admin, { tenantId: T1, mensajeIds: [MENSAJE_STUDIO] });
    expect(dep.descargar).toHaveBeenCalledTimes(1);
    expect(api.crearMensajeEntrante).not.toHaveBeenCalled();
    expect(api.crearMensajeEntranteConArchivos).toHaveBeenCalledWith(expect.anything(), CONV, {
      texto: `La caja llegó abierta.\n\n${LINEA_ARCHIVO_VENCIDO}`,
      sourceId: `dtd:${MENSAJE_STUDIO}`,
      archivos: [{ nombre: "caja.jpg", tipo: "image/jpeg", bytes: new Uint8Array([1, 2, 3]) }],
    });
    expect(llamadasA(admin, "chatwoot_portal_marcar")[0]).toMatchObject({ p_ok: true, p_chatwoot_message_id: 502 });
  });

  it("sin texto y todos los archivos vencidos: sale solo la marca", async () => {
    archivosBase.archivosDeMensajes.mockResolvedValue([
      { id: "a1", mensajeId: MENSAJE_STUDIO, ruta: "x", nombre: "a.jpg", tipo: "image/jpeg", peso: 3, clase: "foto", vencido: true },
    ]);
    const admin = base({ tandas: [[tomada({ cuerpo: "", con_archivos: true })]] });
    await enviarPortalPendientes(admin);
    expect(api.crearMensajeEntrante).toHaveBeenCalledWith(expect.anything(), CONV, { texto: LINEA_ARCHIVO_VENCIDO, sourceId: `dtd:${MENSAJE_STUDIO}` });
  });

  it("un archivo que falta en el depósito no sale incompleto: error no incierto, se reintenta", async () => {
    archivosBase.archivosDeMensajes.mockResolvedValue([
      { id: "a1", mensajeId: MENSAJE_STUDIO, ruta: "falta", nombre: "a.jpg", tipo: "image/jpeg", peso: 3, clase: "foto", vencido: false },
    ]);
    const admin = base({ tandas: [[tomada({ con_archivos: true })]] });
    const r = await enviarPortalPendientes(admin);
    expect(r).toMatchObject({ enviados: 0, fallidos: 1 });
    expect(api.crearMensajeEntranteConArchivos).not.toHaveBeenCalled();
    expect(llamadasA(admin, "chatwoot_portal_marcar")[0]).toMatchObject({ p_ok: false, p_error: "mensaje_archivo_no_disponible", p_incierto: false });
  });

  it("después de un incierto busca el source_id y no reenvía el multipart", async () => {
    archivosBase.archivosDeMensajes.mockResolvedValue([
      { id: "a1", mensajeId: MENSAJE_STUDIO, ruta: "f", nombre: "a.jpg", tipo: "image/jpeg", peso: 3, clase: "foto", vencido: false },
    ]);
    dep.descargar.mockResolvedValue(new Uint8Array([9]));
    api.buscarMensajePorSourceId.mockResolvedValue({ ok: true, data: 777 });
    const admin = base({ tandas: [[tomada({ con_archivos: true, verificar: true, intento: 2 })]] });
    const r = await enviarPortalPendientes(admin);
    expect(r).toMatchObject({ enviados: 1 });
    expect(api.buscarMensajePorSourceId).toHaveBeenCalledWith(expect.anything(), CONV, `dtd:${MENSAJE_STUDIO}`, new Date(CREADO));
    expect(api.crearMensajeEntranteConArchivos).not.toHaveBeenCalled();
    expect(llamadasA(admin, "chatwoot_portal_marcar")[0]).toMatchObject({ p_ok: true, p_chatwoot_message_id: 777 });
  });

  it("un incierto al crear la conversación de un caso reusa solo la de SU caso", async () => {
    api.listarConversacionesContacto.mockResolvedValue({
      ok: true,
      data: [
        { id: 9010, inboxId: INBOX_PORTAL, caso: "RC-2026-002" },
        { id: 9005, inboxId: INBOX_PORTAL, caso: "RC-2026-001" },
        { id: 9020, inboxId: INBOX_PORTAL, caso: null },
      ],
    });
    const admin = base({ tandas: [[tomada({ conversacion_id: null, verificar: true, primero: true })]] });
    await enviarPortalPendientes(admin);
    expect(api.crearConversacionPortal).not.toHaveBeenCalled();
    expect(llamadasA(admin, "chatwoot_portal_vincular").at(-1)).toMatchObject({ p_conversacion_id: 9005 });
  });

  it("dos hilos nuevos del mismo cliente en la misma tanda: un solo contacto", async () => {
    const contactos = [{ identificador: IDENT, chatwoot_contact_id: null, chatwoot_source_id: null }];
    const nueva = { contacto_id: null, contacto_source_id: null, conversacion_id: null, primero: true };
    const admin = base({
      contactos,
      tandas: [[tomada({ ...nueva }), tomada({ ...nueva, hilo_id: HILO2, mensaje_id: "70000000-0000-4000-8000-0000000000de", caso_codigo: "RC-2026-002" })]],
    });
    const r = await enviarPortalPendientes(admin);
    expect(r).toMatchObject({ tomados: 2, enviados: 2 });
    expect(api.crearContactoPortal).toHaveBeenCalledTimes(1);
    expect(api.crearConversacionPortal).toHaveBeenCalledTimes(2);
    expect(api.crearConversacionPortal.mock.calls[1][1]).toMatchObject({ contactoId: 41, atributos: { caso: "RC-2026-002" } });
    expect(api.crearMensajeEntrante.mock.calls.map((c) => c[2].texto)).toEqual([
      "Caso RC-2026-001 · Caja rota\n\nLa caja llegó abierta.",
      "Caso RC-2026-002 · Caja rota\n\nLa caja llegó abierta.",
    ]);
  });

  it("toma de a un video por corrida: la segunda vuelta pide p_max_videos 0", async () => {
    const admin = base({ tandas: [[tomada({ con_video: true, con_archivos: true })], []] });
    archivosBase.archivosDeMensajes.mockResolvedValue([
      { id: "v", mensajeId: MENSAJE_STUDIO, ruta: "v", nombre: "v.mp4", tipo: "video/mp4", peso: 3, clase: "video", vencido: false },
    ]);
    dep.descargar.mockResolvedValue(new Uint8Array([1]));
    await enviarPortalPendientes(admin);
    expect(llamadasA(admin, "chatwoot_portal_tomar").map((a) => a.p_max_videos)).toEqual([1, 0]);
  });

  it("sin la 0576 (la cola no conoce p_max_videos) la llama como antes", async () => {
    const admin = base({ tomarSinTope: true, tandas: [[tomada({ caso_codigo: undefined, caso_titulo: undefined, con_archivos: undefined, primero: undefined, con_video: undefined })]] });
    const r = await enviarPortalPendientes(admin);
    expect(r).toMatchObject({ tomados: 1, enviados: 1 });
    const llamadas = llamadasA(admin, "chatwoot_portal_tomar");
    expect(llamadas[0]).toHaveProperty("p_max_videos", 1);
    expect(llamadas.slice(1).every((a) => !("p_max_videos" in a))).toBe(true);
    expect(api.crearMensajeEntrante).toHaveBeenCalledWith(expect.anything(), CONV, { texto: "La caja llegó abierta.", sourceId: `dtd:${MENSAJE_STUDIO}` });
  });
});

// ═══ Revisión de la #872 ════════════════════════════════════════════════════
describe("la vuelta: reintentos con tope (M2), plazo y turno de video", () => {
  it("un 5xx suma un intento y lanza; al llegar al tope deja la nota y la conciliación avanza", async () => {
    servidor.set(blobUrl("caido.png"), () => new Response("x", { status: 502 }));
    const antes = base({ respuestas: [insertadoCaso()], intentos: TOPE_INTENTOS_ADJUNTO - 1 });
    await expect(escribirRespuestaPortal(antes, cfg(), CONV, respuesta({ attachments: [adjunto(96, "caido.png")] }))).rejects.toThrow(
      "adjunto_descarga_http_502",
    );
    expect(llamadasA(antes, "chatwoot_portal_adjunto_fallo")[0]).toMatchObject({ p_chatwoot_attachment_id: 96, p_error: "http_502" });
    expect(api.crearNotaPrivada).not.toHaveBeenCalled();

    const tope = base({ respuestas: [insertadoCaso({ resultado: "duplicado", cliente_id: CLIENTE })], intentos: TOPE_INTENTOS_ADJUNTO });
    expect(await escribirRespuestaPortal(tope, cfg(), CONV, respuesta({ attachments: [adjunto(96, "caido.png")] }))).toBe("duplicado");
    expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, {
      texto: notaArchivoNoEntregado("reintentos"),
      sourceId: `dtd:nota:adjunto:${MSG}:96`,
    });
  });

  it("una redirección sin Location o un 403 son definitivos: nota, sin sumar intentos", async () => {
    servidor.set(blobUrl("sin.png"), () => new Response(null, { status: 302 }));
    servidor.set(blobUrl("prohibido.png"), () => new Response("no", { status: 403 }));
    const admin = base({ respuestas: [insertadoCaso()] });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(97, "sin.png"), adjunto(98, "prohibido.png")] }));
    expect(llamadasA(admin, "chatwoot_portal_adjunto_fallo")).toHaveLength(0);
    expect(api.crearNotaPrivada.mock.calls.map((c) => c[2].texto)).toEqual([
      notaArchivoNoEntregado("origen"),
      notaArchivoNoEntregado("rechazado"),
    ]);
  });

  it("sin plazo por delante no descarga ni suma intento: lanza para la próxima corrida", async () => {
    servidor.set(blobUrl("a.png"), archivo(PNG));
    const admin = base({ respuestas: [insertadoCaso()] });
    await expect(
      escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ attachments: [adjunto(99, "a.png")] }), { hasta: Date.now() - 1 }),
    ).rejects.toThrow("adjunto_sin_tiempo");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(llamadasA(admin, "chatwoot_portal_adjunto_fallo")).toHaveLength(0);
  });

  it("la conciliación: un adjunto definitivo deja la nota y la marca avanza; sin plazo, la marca no se mueve", async () => {
    servidor.set(blobUrl("prohibido.png"), () => new Response("no", { status: 403 }));
    const fila = {
      id: MSG, content: "Mira esto.", content_type: "text", message_type: 1, private: false, source_id: null,
      created_at: Date.parse(CREADO) / 1000, conversation_id: CONV, inbox_id: INBOX_PORTAL,
      sender_type: "User", sender_id: 7, sender: { id: 7, type: "user" },
      attachments: [adjunto(110, "prohibido.png")],
    };
    api.obtenerConversacion.mockResolvedValue({
      ok: true,
      data: { id: CONV, inboxId: INBOX_PORTAL, estado: "open", noLeidos: 0, asignadoId: null, ultimaActividad: null, fuenteActualizada: 1, telefonoUltimos10: null },
    });
    api.paginaMensajes.mockImplementation(async (_c: unknown, _conv: number, antes: number | null) => ({ ok: true, data: antes === null ? [fila] : [] }));
    const admin = base({ respuestas: [insertadoCaso()] });
    expect(await conciliarHilo(admin, cfg(), { conversation_id: HILO, chatwoot_conversation_id: CONV, conciliado_hasta: null })).toEqual({ traidas: 1, completo: true });
    expect(llamadasA(admin, "chatwoot_portal_marcar_conciliado")).toHaveLength(1);
    expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, expect.objectContaining({ texto: notaArchivoNoEntregado("rechazado") }));

    const sinPlazo = base({ respuestas: [insertadoCaso()] });
    servidor.set(blobUrl("bien.png"), archivo(PNG));
    fila.attachments = [adjunto(111, "bien.png")];
    await expect(
      conciliarHilo(sinPlazo, cfg(), { conversation_id: HILO, chatwoot_conversation_id: CONV, conciliado_hasta: null }, 5, { hasta: Date.now() - 1 }),
    ).rejects.toThrow("adjunto_sin_tiempo");
    expect(llamadasA(sinPlazo, "chatwoot_portal_marcar_conciliado")).toHaveLength(0);
  });

  it("dos respuestas con video a la vez: la segunda descarga empieza cuando terminó la primera", async () => {
    const orden: string[] = [];
    let soltar!: () => void;
    const espera = new Promise<void>((r) => (soltar = r));
    servidor.set(blobUrl("v1.mp4"), () => {
      orden.push("v1:inicio");
      return new Response(
        new ReadableStream<Uint8Array>({
          async start(c) {
            await espera;
            c.enqueue(mp4(2048));
            orden.push("v1:fin");
            c.close();
          },
        }),
      );
    });
    servidor.set(blobUrl("v2.mp4"), () => {
      orden.push("v2:inicio");
      return archivo(mp4(2048))();
    });
    const a1 = base({ respuestas: [insertadoCaso()] });
    const a2 = base({ respuestas: [insertadoCaso({ mensaje_id: "70000000-0000-4000-8000-0000000000ee" })] });
    const p1 = escribirRespuestaPortal(a1, cfg(), CONV, respuesta({ attachments: [adjunto(120, "v1.mp4", { file_type: "video" })] }));
    const p2 = escribirRespuestaPortal(a2, cfg(), CONV, respuesta({ id: MSG + 1, attachments: [adjunto(121, "v2.mp4", { file_type: "video" })] }));
    await new Promise((r) => setTimeout(r, 20));
    expect(orden).toEqual(["v1:inicio"]);
    soltar();
    await Promise.all([p1, p2]);
    expect(orden).toEqual(["v1:inicio", "v1:fin", "v2:inicio"]);
  });
});

describe("la vuelta sin texto: el push sale con el primer archivo guardado (B2)", () => {
  it("avisa después de registrar el archivo, no antes", async () => {
    servidor.set(blobUrl("factura.pdf"), archivo(PDF));
    const admin = base({ respuestas: [{ resultado: "sin_texto", hilo_id: HILO, acepta_archivos: true }, insertadoCaso()] });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ content: "", attachments: [adjunto(130, "factura.pdf", { file_type: "file" })] }));
    const registro = admin.rpc.mock.invocationCallOrder[admin.rpc.mock.calls.findIndex(([n]) => n === "chatwoot_portal_adjunto_registrar")];
    expect(push.notifyClientReplyPush).toHaveBeenCalledTimes(1);
    expect(push.notifyClientReplyPush.mock.invocationCallOrder[0]).toBeGreaterThan(registro);
  });

  it("si el depósito falla, no avisa; el reintento (duplicado, nada guardado) guarda y avisa una vez", async () => {
    servidor.set(blobUrl("factura.pdf"), archivo(PDF));
    dep.subir.mockResolvedValueOnce(false);
    const primero = base({ respuestas: [{ resultado: "sin_texto", hilo_id: HILO, acepta_archivos: true }, insertadoCaso()] });
    const m = respuesta({ content: "", attachments: [adjunto(131, "factura.pdf", { file_type: "file" })] });
    await expect(escribirRespuestaPortal(primero, cfg(), CONV, m)).rejects.toThrow("adjunto_deposito");
    expect(push.notifyClientReplyPush).not.toHaveBeenCalled();

    const reintento = base({ respuestas: [insertadoCaso({ resultado: "duplicado", adjuntos_ya: [] })] });
    await escribirRespuestaPortal(reintento, cfg(), CONV, m);
    expect(push.notifyClientReplyPush).toHaveBeenCalledTimes(1);
    expect(push.notifyClientReplyPush).toHaveBeenCalledWith(reintento, { clientId: CLIENTE, body: PUSH_SOLO_ARCHIVO });

    // Un tercer reintento, con el archivo ya registrado, no avisa otra vez.
    const otro = base({ respuestas: [insertadoCaso({ resultado: "duplicado", adjuntos_ya: [131] })] });
    await escribirRespuestaPortal(otro, cfg(), CONV, m);
    expect(push.notifyClientReplyPush).toHaveBeenCalledTimes(1);
  });

  it("si ningún archivo queda guardado, no avisa y deja la nota", async () => {
    servidor.set(blobUrl("v.mp4"), archivo(mp4(2048)));
    const admin = base({ respuestas: [{ resultado: "sin_texto", hilo_id: HILO, acepta_archivos: true }, insertadoCaso()], registrar: () => "videos" });
    await escribirRespuestaPortal(admin, cfg(), CONV, respuesta({ content: "", attachments: [adjunto(132, "v.mp4", { file_type: "video" })] }));
    expect(push.notifyClientReplyPush).not.toHaveBeenCalled();
    expect(api.crearNotaPrivada).toHaveBeenCalledWith(expect.anything(), CONV, expect.objectContaining({ texto: notaArchivoNoEntregado("videos") }));
  });
});

describe("la ida: el hilo sin caso no adopta la conversación de un caso", () => {
  it("tras un incierto, el chat (caso nulo) crea su propia conversación aunque el contacto tenga la de un caso libre", async () => {
    api.listarConversacionesContacto.mockResolvedValue({ ok: true, data: [{ id: 9005, inboxId: INBOX_PORTAL, caso: "RC-2026-001" }] });
    const admin = base({ tandas: [[tomada({ conversacion_id: null, verificar: true, primero: true, caso_codigo: null, caso_titulo: null })]] });
    await enviarPortalPendientes(admin);
    expect(api.crearConversacionPortal).toHaveBeenCalledWith(expect.anything(), { inboxId: INBOX_PORTAL, contactoId: 41, sourceId: "src-41" });
    expect(llamadasA(admin, "chatwoot_portal_vincular").at(-1)).toMatchObject({ p_conversacion_id: CONV });
  });
});

// ═══ Segunda revisión de la #872 ════════════════════════════════════════════
describe("el plazo de la conciliación y el turno de video de la ida", () => {
  it("conciliarPortal le pasa el plazo de la corrida a cada hilo: vencido, no descarga ni marca; con plazo, sí", async () => {
    servidor.set(blobUrl("bien.png"), archivo(PNG));
    const fila = {
      id: MSG, content: "Mira esto.", content_type: "text", message_type: 1, private: false, source_id: null,
      created_at: Date.parse(CREADO) / 1000, conversation_id: CONV, inbox_id: INBOX_PORTAL,
      sender_type: "User", sender_id: 7, sender: { id: 7, type: "user" },
      attachments: [adjunto(140, "bien.png")],
    };
    api.obtenerConversacion.mockResolvedValue({
      ok: true,
      data: { id: CONV, inboxId: INBOX_PORTAL, estado: "open", noLeidos: 0, asignadoId: null, ultimaActividad: null, fuenteActualizada: 1, telefonoUltimos10: null },
    });
    api.paginaMensajes.mockImplementation(async (_c: unknown, _conv: number, antes: number | null) => ({ ok: true, data: antes === null ? [fila] : [] }));
    const pendiente = { conversation_id: HILO, chatwoot_conversation_id: CONV, conciliado_hasta: null };

    const vencido = base({ respuestas: [insertadoCaso()], porConciliar: [pendiente] });
    expect(await conciliarPortal(vencido, 10, -1)).toMatchObject({ hilos: 1, fallidos: 1, completos: 0 });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(llamadasA(vencido, "chatwoot_portal_marcar_conciliado")).toHaveLength(0);

    const conPlazo = base({ respuestas: [insertadoCaso()], porConciliar: [pendiente] });
    expect(await conciliarPortal(conPlazo, 10)).toMatchObject({ hilos: 1, fallidos: 0, completos: 1 });
    expect(llamadasA(conPlazo, "chatwoot_portal_marcar_conciliado")).toHaveLength(1);
  });

  it("la ida: dos mensajes con video de dos corridas a la vez se leen y suben de a uno", async () => {
    const orden: string[] = [];
    let soltar!: () => void;
    const espera = new Promise<void>((r) => (soltar = r));
    const M1 = "70000000-0000-4000-8000-0000000000a1";
    const M2 = "70000000-0000-4000-8000-0000000000a2";
    archivosBase.archivosDeMensajes.mockImplementation(async (_a: unknown, de: { mensajeIds: string[] }) => [
      { id: "v-" + de.mensajeIds[0], mensajeId: de.mensajeIds[0], ruta: de.mensajeIds[0] + "/v.mp4", nombre: "v.mp4", tipo: "video/mp4", peso: 4, clase: "video", vencido: false },
    ]);
    dep.descargar.mockImplementation(async (ruta: string) => {
      const cual = ruta.startsWith(M1) ? "v1" : "v2";
      orden.push(cual + ":lee");
      if (cual === "v1") await espera;
      return new Uint8Array([1, 2, 3, 4]);
    });
    api.crearMensajeEntranteConArchivos.mockImplementation(async (_c: unknown, _conv: number, datos: { sourceId: string }) => {
      orden.push((datos.sourceId === "dtd:" + M1 ? "v1" : "v2") + ":sube");
      return { ok: true, data: 600 };
    });
    const a1 = base({ tandas: [[tomada({ mensaje_id: M1, con_archivos: true, con_video: true })]] });
    const a2 = base({ tandas: [[tomada({ mensaje_id: M2, hilo_id: HILO2, con_archivos: true, con_video: true })]] });
    const p1 = enviarPortalPendientes(a1);
    await new Promise((r) => setTimeout(r, 10));
    const p2 = enviarPortalPendientes(a2);
    await new Promise((r) => setTimeout(r, 20));
    expect(orden).toEqual(["v1:lee"]);
    soltar();
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(orden).toEqual(["v1:lee", "v1:sube", "v2:lee", "v2:sube"]);
    expect([r1.enviados, r2.enviados]).toEqual([1, 1]);
  });
});
