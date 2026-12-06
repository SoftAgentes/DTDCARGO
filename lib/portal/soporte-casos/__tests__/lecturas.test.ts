// @vitest-environment node
/**
 * SDD-0719 §4.3 y §4.7 · Lo que el portal lee de un caso, y de quién.
 *
 * Aceptación 8 (un archivo de otro cliente no se puede leer, ni adivinando la ruta ni
 * cambiando el id del hilo) y 14 (un archivo purgado dice «Archivo vencido»).
 */
import { beforeEach, describe, expect, it } from "vitest";
import { SEGUNDOS_DE_LECTURA } from "../deposito";
import { leerHiloDelCaso, listarMisCasos, resumirCaso } from "../lecturas";
import {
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
} from "./dobles";
import { pdf } from "./muestras";

let base: BaseFalsa;
let deposito: DepositoFalso;
let intentos = 0;

beforeEach(() => {
  base = baseFalsa();
  base.encender(TENANT_A, "soporte_casos");
  base.encender(TENANT_B, "soporte_casos");
  deposito = depositoFalso();
});

async function crear(sesion: Sesion, titulo: string) {
  intentos += 1;
  const { data } = await base.sesion(sesion).rpc("portal_caso_crear", {
    p_title: titulo,
    p_claim_type: "dano",
    p_description: `Descripción de ${titulo}`,
    p_shipment_id: null,
    p_request_id: `11111111-2222-4333-8444-${intentos.toString(16).padStart(12, "0")}`,
  });
  const fila = data as { claim_id: string; claim_code: string; conversation_id: string; message_id: string };
  return { casoId: fila.claim_id, codigo: fila.claim_code, hiloId: fila.conversation_id, mensajeId: fila.message_id };
}

function adjuntar(tenantId: string, hiloId: string, mensajeId: string, nombre: string, extra: Record<string, unknown> = {}) {
  const ruta = `${tenantId}/${hiloId}/${mensajeId}/${nombre}`;
  deposito.objetos.set(ruta, { bytes: pdf(), tipo: "application/pdf" });
  base.filas("conversation_message_attachments").push({
    id: `archivo-${nombre}`,
    tenant_id: tenantId,
    message_id: mensajeId,
    storage_path: ruta,
    file_name: nombre,
    content_type: "application/pdf",
    size_bytes: 2048,
    kind: "documento",
    origin: "portal",
    created_at: "2026-12-01T15:00:00.000Z",
    purged_at: null,
    ...extra,
  });
  return ruta;
}

describe("listarMisCasos", () => {
  it("devuelve solo los casos de la sesión, con su estado derivado", async () => {
    const mio = await crear(SESION_A, "Caja rota");
    await crear(SESION_A2, "De otro cliente del mismo tenant");
    await crear(SESION_B, "De otro tenant con el mismo Shipping Mark");

    const { casos } = await listarMisCasos(base.sesion(SESION_A));
    expect(casos).toHaveLength(1);
    expect(casos![0]).toMatchObject({ id: mio.casoId, codigo: mio.codigo, titulo: "Caja rota", estado: "recibido", hiloId: mio.hiloId });
  });

  it("el acuse no cuenta como respuesta: el caso recién creado está «Recibido», no «Te respondimos»", async () => {
    const mio = await crear(SESION_A, "Caja rota");
    const acuse = base.filas("conversation_messages").find((m) => m.external_msg_id === `acuse:${mio.casoId}`);
    expect(acuse).toBeDefined();
    const { casos } = await listarMisCasos(base.sesion(SESION_A));
    expect(casos![0].estado).toBe("recibido");
  });

  it("cuando el equipo responde pasa a «Te respondimos», y al cerrar, a «Cerrado» y al final de la lista", async () => {
    const uno = await crear(SESION_A, "Primero");
    const dos = await crear(SESION_A, "Segundo");
    base.filas("conversation_messages").push({
      id: "respuesta-1", tenant_id: TENANT_A, conversation_id: uno.hiloId, direction: "out", body: "Ya lo revisamos.",
      author_name: "Ana", sent_at: "2026-12-01T16:00:00.000Z", external_msg_id: null,
    });
    let { casos } = await listarMisCasos(base.sesion(SESION_A));
    expect(casos!.find((c) => c.id === uno.casoId)!.estado).toBe("te_respondimos");

    Object.assign(base.filas("conversations").find((c) => c.id === uno.hiloId)!, {
      status: "resuelto",
      last_resolved_at: "2026-12-01T17:00:00.000Z",
    });
    ({ casos } = await listarMisCasos(base.sesion(SESION_A)));
    expect(casos!.map((c) => [c.id, c.estado])).toEqual([
      [dos.casoId, "recibido"],
      [uno.casoId, "cerrado"],
    ]);
    expect(casos![1].cerradoEn).toBe("2026-12-01T17:00:00.000Z");
  });

  it("con el interruptor apagado no devuelve casos: la base responde SC001", async () => {
    await crear(SESION_A, "Caja rota");
    base.encender(TENANT_A, "soporte_casos", false);
    const { casos, error } = await listarMisCasos(base.sesion(SESION_A));
    expect(casos).toBeNull();
    expect(error?.code).toBe("SC001");
  });

  it("un reclamo anterior a los casos sale sin hilo y con el título vacío", () => {
    const resumen = resumirCaso({
      claim_id: "c1", claim_code: "RC-2026-001", title: null, claim_type: "retraso", claim_status: "evaluacion",
      created_at: "2026-10-01T10:00:00+00:00", conversation_id: null, hilo_estado: null, resolved_at: null,
      ultimo_mensaje_at: null, ultimo_mensaje_dir: null, equipo_respondio: false,
    });
    expect(resumen).toMatchObject({ titulo: null, hiloId: null, estado: "en_revision", ultimoMovimiento: "2026-10-01T10:00:00+00:00" });
  });
});

describe("leerHiloDelCaso", () => {
  it("entrega los mensajes en orden, con sus archivos firmados por 5 minutos", async () => {
    const caso = await crear(SESION_A, "Caja rota");
    const ruta = adjuntar(TENANT_A, caso.hiloId, caso.mensajeId, "guia.pdf");

    const hilo = await leerHiloDelCaso(base.admin, deposito, { tenantId: TENANT_A, hiloId: caso.hiloId });
    expect(hilo!.map((m) => m.direccion)).toEqual(["in", "out"]);
    expect(hilo![0].archivos).toEqual([
      expect.objectContaining({ nombre: "guia.pdf", clase: "documento", vencido: false, url: expect.stringContaining("https://deposito.sintetico/leer/") }),
    ]);
    expect(SEGUNDOS_DE_LECTURA).toBe(300);
    expect(deposito.lecturas).toEqual([{ rutas: [ruta], segundos: 300 }]);
  });

  it("un archivo purgado sale como vencido, sin enlace, y ni siquiera se pide su firma", async () => {
    const caso = await crear(SESION_A, "Caja rota");
    adjuntar(TENANT_A, caso.hiloId, caso.mensajeId, "viejo.pdf", { purged_at: "2027-12-01T00:00:00.000Z" });
    const hilo = await leerHiloDelCaso(base.admin, deposito, { tenantId: TENANT_A, hiloId: caso.hiloId });
    expect(hilo![0].archivos).toEqual([expect.objectContaining({ nombre: "viejo.pdf", vencido: true, url: null })]);
    expect(deposito.lecturas.flatMap((l) => l.rutas)).toEqual([]);
  });

  it("un mensaje sin texto conserva su lugar mientras se registran archivos", async () => {
    const caso = await crear(SESION_A, "Caja rota");
    const vacio = { id: "m-vacio", tenant_id: TENANT_A, conversation_id: caso.hiloId, direction: "in", body: "", author_name: "A", sent_at: "2026-12-01T18:00:00.000Z", external_msg_id: "portal:x:1" };
    const soloArchivo = { ...vacio, id: "m-archivo", sent_at: "2026-12-01T19:00:00.000Z", external_msg_id: "portal:x:2" };
    base.filas("conversation_messages").push(vacio, soloArchivo);
    adjuntar(TENANT_A, caso.hiloId, "m-archivo", "foto.pdf");

    const hilo = await leerHiloDelCaso(base.admin, deposito, { tenantId: TENANT_A, hiloId: caso.hiloId });
    expect(hilo!.map((m) => m.id)).toContain("m-vacio");
    expect(hilo!.find((m) => m.id === "m-archivo")!.archivos).toHaveLength(1);
  });

  it("cambiar el id del hilo por el de otro cliente no sirve: ese hilo no sale de la lista de la sesión", async () => {
    await crear(SESION_A, "Mío");
    const ajeno = await crear(SESION_A2, "Ajeno");
    adjuntar(TENANT_A, ajeno.hiloId, ajeno.mensajeId, "contrato-ajeno.pdf");

    // Lo que hace la página: el hilo se busca entre los casos de la sesión, por el id de la URL.
    const { casos } = await listarMisCasos(base.sesion(SESION_A));
    expect(casos!.find((c) => c.id === ajeno.casoId)).toBeUndefined();
    expect(casos!.some((c) => c.hiloId === ajeno.hiloId)).toBe(false);
    expect(deposito.lecturas).toEqual([]);
  });

  it("con el tenant de la sesión, el hilo de otro tenant no entrega mensajes ni archivos", async () => {
    const ajeno = await crear(SESION_B, "De otro tenant");
    adjuntar(TENANT_B, ajeno.hiloId, ajeno.mensajeId, "de-otro-tenant.pdf");
    const hilo = await leerHiloDelCaso(base.admin, deposito, { tenantId: TENANT_A, hiloId: ajeno.hiloId });
    expect(hilo).toEqual([]);
    expect(deposito.lecturas).toEqual([{ rutas: [], segundos: 300 }]);
  });

  it("una fila que apunta a una ruta fuera de la carpeta del hilo no se firma (adivinar la ruta no alcanza)", async () => {
    const caso = await crear(SESION_A, "Mío");
    const ajeno = await crear(SESION_A2, "Ajeno");
    const rutaAjena = adjuntar(TENANT_A, ajeno.hiloId, ajeno.mensajeId, "contrato-ajeno.pdf");
    // Una fila del mensaje propio que nombra el objeto de otro cliente.
    base.filas("conversation_message_attachments").push({
      id: "fila-torcida", tenant_id: TENANT_A, message_id: caso.mensajeId, storage_path: rutaAjena, file_name: "x.pdf",
      content_type: "application/pdf", size_bytes: 10, kind: "documento", origin: "portal", created_at: "2026-12-01T15:00:00.000Z", purged_at: null,
    });
    const hilo = await leerHiloDelCaso(base.admin, deposito, { tenantId: TENANT_A, hiloId: caso.hiloId });
    expect(hilo!.flatMap((m) => m.archivos)).toEqual([]);
    expect(deposito.lecturas.flatMap((l) => l.rutas)).not.toContain(rutaAjena);
  });
});
