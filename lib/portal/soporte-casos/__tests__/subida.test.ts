// @vitest-environment node
/**
 * SDD-0719 §4.3 · La subida firmada: permiso, revisión por contenido, registro y aislamiento.
 *
 * Aceptación 7 (lo que no cumple no entra y se dice por qué), 8 (un archivo de otro cliente
 * no se puede adjuntar) y 9 (la foto queda sin GPS). El depósito y la base son dobles en
 * memoria (`dobles.ts`); el contenido de los archivos es real (`muestras.ts`).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MB } from "../archivos";
import { archivosDeMensajes } from "../base";
import type { Intento } from "../rutas";
import {
  MAX_INTENTOS_PENDIENTES,
  deshacerMensajeVacio,
  emitirPermiso,
  leerPedidos,
  prepararAdjuntos,
  quitarPendiente,
  registrarAdjuntos,
  type ArchivoPedido,
} from "../subida";
import {
  CLIENTE_A,
  CLIENTE_A2,
  SESION_A,
  TENANT_A,
  TENANT_B,
  CLIENTE_B,
  baseFalsa,
  depositoFalso,
  type BaseFalsa,
  type DepositoFalso,
} from "./dobles";
import { ejecutable, heic, html, jpegConGps, mov, mp4, pdf, pngQueDice, tieneMetadatos } from "./muestras";

const INTENTO = "11111111-2222-4333-8444-555555555555";
const OTRO_INTENTO = "11111111-2222-4333-8444-666666666666";
const DE_A: Intento = { tenantId: TENANT_A, clienteId: CLIENTE_A, intento: INTENTO };

let deposito: DepositoFalso;
let base: BaseFalsa;
let avisos: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  deposito = depositoFalso();
  base = baseFalsa();
  base.encender(TENANT_A, "soporte_casos");
  avisos = vi.spyOn(console, "warn").mockImplementation(() => {});
});

/** Pide el permiso y sube como lo haría el navegador. Devuelve lo que el formulario mandaría. */
async function subir(
  de: Intento,
  bytes: Uint8Array,
  declarado: { tipo: string; nombre: string },
): Promise<ArchivoPedido> {
  const permiso = await emitirPermiso(deposito, de, { tipo: declarado.tipo, peso: bytes.length });
  if (!permiso.ok) throw new Error(`sin permiso: ${permiso.motivo}`);
  deposito.subirComoNavegador(permiso.url, bytes, declarado.tipo);
  return { id: permiso.archivoId, nombre: declarado.nombre };
}

/** Un caso de A con su hilo y su primer mensaje, creado por la función de la base. */
async function casoDeA(intento = OTRO_INTENTO) {
  const { data } = await base.sesion(SESION_A).rpc("portal_caso_crear", {
    p_title: "Llegaron dos cajas menos",
    p_claim_type: "faltante",
    p_description: "Faltan dos cajas del envío.",
    p_shipment_id: null,
    p_request_id: intento,
  });
  const fila = data as { claim_id: string; conversation_id: string; message_id: string };
  return { casoId: fila.claim_id, hiloId: fila.conversation_id, mensajeId: fila.message_id };
}

describe("el permiso", () => {
  it("la ruta la decide el servidor: carpeta pendiente del tenant, el cliente y el intento de la sesión", async () => {
    const permiso = await emitirPermiso(deposito, DE_A, { tipo: "image/jpeg", peso: 1000 });
    expect(permiso.ok).toBe(true);
    expect(deposito.permisos).toHaveLength(1);
    expect(deposito.permisos[0]).toMatch(
      new RegExp(`^${TENANT_A}/pendientes/${CLIENTE_A}/${INTENTO}/[0-9a-f-]{36}\\.jpg$`),
    );
  });

  it("no se firma lo que de entrada no va a pasar", async () => {
    expect(await emitirPermiso(deposito, DE_A, { tipo: "application/zip", peso: 10 })).toEqual({ ok: false, motivo: "tipo" });
    expect(await emitirPermiso(deposito, DE_A, { tipo: "image/png", peso: 10 * MB + 1 })).toEqual({ ok: false, motivo: "peso_foto" });
    expect(await emitirPermiso(deposito, DE_A, { tipo: "video/mp4", peso: 50 * MB + 1 })).toEqual({ ok: false, motivo: "peso_video" });
    expect(await emitirPermiso(deposito, DE_A, { tipo: "image/png", peso: 0 })).toEqual({ ok: false, motivo: "vacio" });
    expect(deposito.permisos).toHaveLength(0);
  });

  it("con 5 archivos ya subidos en el intento no hay sexto permiso", async () => {
    for (let i = 0; i < 5; i += 1) await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: `doc-${i}.pdf` });
    expect(await emitirPermiso(deposito, DE_A, { tipo: "application/pdf", peso: 100 })).toEqual({ ok: false, motivo: "demasiados" });
  });

  it("un cliente con demasiados intentos sin enviar no abre otro", async () => {
    for (let i = 0; i < MAX_INTENTOS_PENDIENTES; i += 1) {
      const intento = `11111111-2222-4333-8444-${i.toString(16).padStart(12, "0")}`;
      await subir({ ...DE_A, intento }, pdf(), { tipo: "application/pdf", nombre: "doc.pdf" });
    }
    expect(await emitirPermiso(deposito, DE_A, { tipo: "application/pdf", peso: 100 })).toEqual({ ok: false, motivo: "pendientes" });
  });

  it("si el depósito no firma o no se deja leer, no hay permiso y el log solo lleva un código", async () => {
    deposito.fallar.firmar = true;
    expect(await emitirPermiso(deposito, DE_A, { tipo: "image/jpeg", peso: 10 })).toEqual({ ok: false, motivo: "permiso" });
    deposito.fallar.firmar = false;
    deposito.fallar.listar = true;
    expect(await emitirPermiso(deposito, DE_A, { tipo: "image/jpeg", peso: 10 })).toEqual({ ok: false, motivo: "permiso" });
  });

  it("quitar un archivo antes de enviar lo borra de la carpeta pendiente, y solo ese", async () => {
    const uno = await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: "uno.pdf" });
    const dos = await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: "dos.pdf" });
    await quitarPendiente(deposito, DE_A, uno.id);
    expect([...deposito.objetos.keys()]).toHaveLength(1);
    expect([...deposito.objetos.keys()][0]).toContain(dos.id);
    await quitarPendiente(deposito, DE_A, "../../otro");
    expect(deposito.objetos.size).toBe(1);
  });
});

describe("leerPedidos · lo que manda el formulario", () => {
  it("se queda con identificadores válidos y sin repetir; el nombre se limpia", () => {
    const a = "99999999-2222-4333-8444-555555555555";
    const pedidos = leerPedidos(
      JSON.stringify([{ id: a, nombre: "C:\\fotos\\caja.jpg" }, { id: a, nombre: "repetido.jpg" }, { id: "../x", nombre: "malo" }, null, 7]),
    );
    expect(pedidos).toEqual([{ id: a, nombre: "caja.jpg" }]);
  });

  it("se queda con los primeros 5, como dice su comentario", () => {
    const ids = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: `11111111-2222-4333-8444-00000000000${n}`, nombre: `${n}.pdf` }));
    expect(leerPedidos(JSON.stringify(ids)).map((p) => p.nombre)).toEqual(["1.pdf", "2.pdf", "3.pdf", "4.pdf", "5.pdf"]);
  });

  it("lo que no es una lista en JSON es «sin archivos»", () => {
    for (const crudo of [null, "", "no es json", "{}", '"texto"']) expect(leerPedidos(crudo)).toEqual([]);
  });

  it("una ruta en lugar de un identificador no pasa", () => {
    const ruta = `${TENANT_A}/pendientes/${CLIENTE_A2}/${INTENTO}/99999999-2222-4333-8444-555555555555.jpg`;
    expect(leerPedidos(JSON.stringify([{ id: ruta, nombre: "ajeno.jpg" }]))).toEqual([]);
  });
});

describe("la revisión · tipo real, peso real y topes", () => {
  it("manda el contenido: un ejecutable subido como foto no entra y se borra del depósito", async () => {
    const pedido = await subir(DE_A, ejecutable(), { tipo: "image/jpeg", nombre: "foto.jpg" });
    const r = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    expect(r).toEqual({ ok: false, fallidos: [{ id: pedido.id, nombre: "foto.jpg", motivo: "tipo" }] });
    expect(deposito.objetos.size).toBe(0);
  });

  it("un HTML o un archivo sin tipo reconocible tampoco, aunque diga ser PDF", async () => {
    const pedido = await subir(DE_A, html(), { tipo: "application/pdf", nombre: "factura.pdf" });
    const r = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.fallidos[0]?.motivo).toBe("tipo");
    expect(deposito.objetos.size).toBe(0);
  });

  it("el tipo que queda es el real: un PDF subido como «image/jpeg» se registra como PDF", async () => {
    const pedido = await subir(DE_A, pdf(), { tipo: "image/jpeg", nombre: "escaneo.jpg" });
    const r = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    expect(r.ok && r.listos[0]).toMatchObject({ tipo: "application/pdf", clase: "documento" });
    expect(r.ok && r.listos[0]?.nombreFinal).toBe(`${pedido.id}.pdf`);
  });

  it("el peso es el del objeto, no el que dijo el navegador: un PDF de más de 10 MB pedido como de 1 KB no entra", async () => {
    const permiso = await emitirPermiso(deposito, DE_A, { tipo: "application/pdf", peso: 1024 });
    if (!permiso.ok) throw new Error("sin permiso");
    deposito.subirComoNavegador(permiso.url, pdf(10 * MB + 1), "application/pdf");
    const r = await prepararAdjuntos(deposito, DE_A, [{ id: permiso.archivoId, nombre: "grande.pdf" }], null);
    expect(r).toEqual({ ok: false, fallidos: [{ id: permiso.archivoId, nombre: "grande.pdf", motivo: "peso_foto" }] });
    expect(deposito.objetos.size).toBe(0);
  });

  it("un video real pedido como foto se mide con el tope de video, y uno de más de 50 MB no entra", async () => {
    const comoFoto = await emitirPermiso(deposito, DE_A, { tipo: "image/jpeg", peso: 1000 });
    if (!comoFoto.ok) throw new Error("sin permiso");
    deposito.subirComoNavegador(comoFoto.url, mp4(11 * MB), "image/jpeg");
    const chico = { id: comoFoto.archivoId, nombre: "clip.jpg" };
    const r1 = await prepararAdjuntos(deposito, DE_A, [chico], null);
    expect(r1.ok && r1.listos[0]).toMatchObject({ tipo: "video/mp4", clase: "video", peso: 11 * MB });

    const permiso = await emitirPermiso(deposito, { ...DE_A, intento: OTRO_INTENTO }, { tipo: "video/mp4", peso: 1000 });
    if (!permiso.ok) throw new Error("sin permiso");
    deposito.subirComoNavegador(permiso.url, mp4(50 * MB + 1), "video/mp4");
    const r2 = await prepararAdjuntos(deposito, { ...DE_A, intento: OTRO_INTENTO }, [{ id: permiso.archivoId, nombre: "largo.mp4" }], null);
    expect(!r2.ok && r2.fallidos[0]?.motivo).toBe("peso_video");
  });

  it("a lo sumo un video por mensaje: el segundo no entra y se dice cuál", async () => {
    const uno = await subir(DE_A, mp4(2000), { tipo: "video/mp4", nombre: "uno.mp4" });
    const dos = await subir(DE_A, mov(2000), { tipo: "video/quicktime", nombre: "dos.mov" });
    const r = await prepararAdjuntos(deposito, DE_A, [uno, dos], null);
    expect(r).toEqual({ ok: false, fallidos: [{ id: dos.id, nombre: "dos.mov", motivo: "videos" }] });
  });

  it("hasta 5 archivos: el sexto no entra aunque el objeto exista", async () => {
    const pedidos: ArchivoPedido[] = [];
    for (let i = 0; i < 5; i += 1) pedidos.push(await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: `doc-${i}.pdf` }));
    // El sexto objeto llega al depósito por fuera del conteo del permiso (dos pestañas a la vez).
    const sexto = "99999999-2222-4333-8444-555555555555";
    deposito.objetos.set(`${TENANT_A}/pendientes/${CLIENTE_A}/${INTENTO}/${sexto}.pdf`, { bytes: pdf(), tipo: "application/pdf" });
    const r = await prepararAdjuntos(deposito, DE_A, [...pedidos, { id: sexto, nombre: "doc-6.pdf" }], null);
    expect(r).toEqual({ ok: false, fallidos: [{ id: sexto, nombre: "doc-6.pdf", motivo: "demasiados" }] });
  });

  it("5 fotos, o un PDF, o un video (aceptación 5): todos pasan", async () => {
    const fotos: ArchivoPedido[] = [];
    for (let i = 0; i < 5; i += 1) fotos.push(await subir(DE_A, await jpegConGps(), { tipo: "image/jpeg", nombre: `foto-${i}.jpg` }));
    const r = await prepararAdjuntos(deposito, DE_A, fotos, null);
    expect(r.ok && r.listos.map((l) => l.clase)).toEqual(["foto", "foto", "foto", "foto", "foto"]);
  });

  it("HEIC entra como foto y se guarda como llegó", async () => {
    const conTipo = await subir(DE_A, heic(5000), { tipo: "image/heic", nombre: "IMG_0001.HEIC" });
    const antes = [...deposito.objetos.values()][0].bytes;
    const r = await prepararAdjuntos(deposito, DE_A, [conTipo], null);
    expect(r.ok && r.listos[0]).toMatchObject({ tipo: "image/heic", clase: "foto", peso: 5000 });
    expect([...deposito.objetos.values()][0].bytes).toBe(antes);
  });

  it("un archivo que nunca terminó de subir no entra: «no_subido»", async () => {
    const permiso = await emitirPermiso(deposito, DE_A, { tipo: "image/jpeg", peso: 100 });
    if (!permiso.ok) throw new Error("sin permiso");
    const r = await prepararAdjuntos(deposito, DE_A, [{ id: permiso.archivoId, nombre: "a-medias.jpg" }], null);
    expect(r).toEqual({ ok: false, fallidos: [{ id: permiso.archivoId, nombre: "a-medias.jpg", motivo: "no_subido" }] });
  });

  it("si el depósito no se deja leer, no se sabe nada y no se borra nada", async () => {
    const pedido = await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: "doc.pdf" });
    deposito.fallar.listar = true;
    expect(await prepararAdjuntos(deposito, DE_A, [pedido], null)).toEqual({ ok: false, fallidos: [], sinDeposito: true });
    expect(deposito.objetos.size).toBe(1);
  });
});

describe("aceptación 9 · la foto queda guardada sin GPS", () => {
  it("el objeto del depósito se reescribe sin metadatos antes de crear el mensaje", async () => {
    const pedido = await subir(DE_A, await jpegConGps(), { tipo: "image/jpeg", nombre: "caja-rota.jpg" });
    const ruta = [...deposito.objetos.keys()][0];
    expect(await tieneMetadatos(deposito.objetos.get(ruta)!.bytes)).toBe(true);

    const r = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    expect(r.ok).toBe(true);
    // Lo revisado está en la carpeta de revisión; en la del navegador ya no queda nada.
    expect(deposito.objetos.has(ruta)).toBe(false);
    const enRevision = ruta.replace("/pendientes/", "/revision/");
    expect(r.ok && r.listos[0]?.ruta).toBe(enRevision);
    const guardado = deposito.objetos.get(enRevision)!;
    expect(await tieneMetadatos(guardado.bytes)).toBe(false);
    expect(guardado.tipo).toBe("image/jpeg");
    // El peso que se registra es el de lo que quedó guardado.
    expect(r.ok && r.listos[0]?.peso).toBe(guardado.bytes.length);
  });

  it("y así llega a su ruta definitiva y a su fila", async () => {
    const { hiloId, mensajeId } = await casoDeA();
    const pedido = await subir(DE_A, await jpegConGps(), { tipo: "image/jpeg", nombre: "caja-rota.jpg" });
    const r = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    if (!r.ok) throw new Error("no pasó");
    const registro = await registrarAdjuntos(deposito, base.admin, { tenantId: TENANT_A, hiloId, mensajeId }, r.listos);
    expect(registro).toEqual({ registrados: 1, fallidos: [] });

    const final = `${TENANT_A}/${hiloId}/${mensajeId}/${pedido.id}.jpg`;
    expect([...deposito.objetos.keys()]).toEqual([final]);
    expect(await tieneMetadatos(deposito.objetos.get(final)!.bytes)).toBe(false);
    expect(base.filas("conversation_message_attachments")).toMatchObject([
      {
        tenant_id: TENANT_A,
        message_id: mensajeId,
        storage_path: final,
        file_name: "caja-rota.jpg",
        content_type: "image/jpeg",
        kind: "foto",
        origin: "portal",
      },
    ]);
  });

  it("una imagen dañada no se guarda: se borra y se dice que no se pudo leer", async () => {
    const rota = (await jpegConGps()).slice(0, 120);
    const pedido = await subir(DE_A, rota, { tipo: "image/jpeg", nombre: "rota.jpg" });
    const r = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    expect(r).toEqual({ ok: false, fallidos: [{ id: pedido.id, nombre: "rota.jpg", motivo: "ilegible" }] });
    expect(deposito.objetos.size).toBe(0);
  });
});

describe("revisión de la PR #871 · se revisa en una carpeta sin permiso de subida", () => {
  it("si Storage dejara reemplazar en pendientes, lo que se registra es lo revisado, no lo que el navegador subió después", async () => {
    deposito.reemplazable = true;
    const foto = await jpegConGps();
    const pedido = await subir(DE_A, foto, { tipo: "image/jpeg", nombre: "caja.jpg" });
    const url = deposito.permisos.map((r) => `https://deposito.sintetico/subir/${encodeURIComponent(r)}`)[0];
    // El navegador, con su permiso todavía vigente, sube un ejecutable a la misma ruta mientras
    // el servidor revisa.
    deposito.alLeerCabecera = () => {
      deposito.alLeerCabecera = null;
      deposito.subirComoNavegador(url, ejecutable(), "image/jpeg");
    };

    const r = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { hiloId, mensajeId } = await casoDeA();
    const destino = { tenantId: TENANT_A, hiloId, mensajeId };
    const registro = await registrarAdjuntos(deposito, base.admin, destino, r.listos);
    expect(registro.registrados).toBe(1);

    const [fila] = (await archivosDeMensajes(base.admin, { tenantId: TENANT_A, mensajeIds: [mensajeId] }))!;
    const guardado = deposito.objetos.get(fila.ruta)!;
    expect(fila.tipo).toBe("image/jpeg");
    expect(Buffer.from(guardado.bytes).subarray(0, 2).toString("latin1")).not.toBe("MZ");
    expect(await tieneMetadatos(guardado.bytes)).toBe(false);
    // El ejecutable quedó en la carpeta del navegador, sin fila: lo barre la purga de 24 h.
    expect([...deposito.objetos.keys()].filter((k) => k.includes("/pendientes/"))).toHaveLength(1);
  });

  it("si no se puede aislar en revisión, el archivo no se revisa ni entra", async () => {
    const pedido = await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: "guia.pdf" });
    deposito.fallar.moverARevision = true;
    const r = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    expect(r).toEqual({ ok: false, fallidos: [{ id: pedido.id, nombre: "guia.pdf", motivo: "no_guardado" }] });
  });

  it("un reintento encuentra lo que ya pasó a revisión y no pide subirlo de nuevo", async () => {
    const pedido = await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: "guia.pdf" });
    expect((await prepararAdjuntos(deposito, DE_A, [pedido], null)).ok).toBe(true);
    const otra = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    expect(otra.ok && otra.listos.map((l) => l.id)).toEqual([pedido.id]);
  });

  it("lo que ya está en revisión cuenta para el tope de 5 permisos", async () => {
    for (const n of [1, 2, 3, 4, 5]) await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: `${n}.pdf` });
    const pedidos = [...deposito.objetos.keys()].map((k, i) => ({ id: k.slice(k.lastIndexOf("/") + 1, -4), nombre: `${i}.pdf` }));
    await prepararAdjuntos(deposito, DE_A, pedidos, null);
    expect(await emitirPermiso(deposito, DE_A, { tipo: "application/pdf", peso: 10 })).toEqual({ ok: false, motivo: "demasiados" });
  });

  it("quitar un archivo lo borra también de la carpeta de revisión", async () => {
    const pedido = await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: "guia.pdf" });
    await prepararAdjuntos(deposito, DE_A, [pedido], null);
    expect(deposito.objetos.size).toBe(1);
    await quitarPendiente(deposito, DE_A, pedido.id);
    expect(deposito.objetos.size).toBe(0);
  });
});

describe("revisión de la PR #871 · tope de píxeles", () => {
  it("una imagen de más de 50 millones de píxeles se rechaza con su motivo y se borra", async () => {
    const pedido = await subir(DE_A, await pngQueDice(10_000, 6_000), { tipo: "image/png", nombre: "enorme.png" });
    const r = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    expect(r).toEqual({ ok: false, fallidos: [{ id: pedido.id, nombre: "enorme.png", motivo: "pixeles" }] });
    expect(deposito.objetos.size).toBe(0);
  });

  it("una foto de 48 MP (8.000 × 6.000) no choca con el tope", async () => {
    const pedido = await subir(DE_A, await pngQueDice(8_000, 6_000), { tipo: "image/png", nombre: "telefono.png" });
    const r = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    // La cabecera dice 48 MP pero el contenido es de 40 × 20: pasa el tope y cae al leerla.
    expect(r).toEqual({ ok: false, fallidos: [{ id: pedido.id, nombre: "telefono.png", motivo: "ilegible" }] });
  });
});

describe("aceptación 8 · un archivo de otro cliente no se puede adjuntar", () => {
  it("el identificador de un archivo que subió otro cliente no existe para esta sesión", async () => {
    const deA2: Intento = { tenantId: TENANT_A, clienteId: CLIENTE_A2, intento: INTENTO };
    const ajeno = await subir(deA2, pdf(), { tipo: "application/pdf", nombre: "contrato-ajeno.pdf" });
    // El cliente A manda el identificador del archivo de A2, con el mismo intento.
    const r = await prepararAdjuntos(deposito, DE_A, [ajeno], null);
    expect(r).toEqual({ ok: false, fallidos: [{ id: ajeno.id, nombre: "contrato-ajeno.pdf", motivo: "no_subido" }] });
    // Y el archivo del otro sigue donde estaba: no se borró ni se movió.
    expect([...deposito.objetos.keys()]).toEqual([`${TENANT_A}/pendientes/${CLIENTE_A2}/${INTENTO}/${ajeno.id}.pdf`]);
  });

  it("tampoco el de un cliente de otro tenant", async () => {
    const deB: Intento = { tenantId: TENANT_B, clienteId: CLIENTE_B, intento: INTENTO };
    const ajeno = await subir(deB, pdf(), { tipo: "application/pdf", nombre: "de-otro-tenant.pdf" });
    const r = await prepararAdjuntos(deposito, DE_A, [ajeno], null);
    expect(!r.ok && r.fallidos[0]?.motivo).toBe("no_subido");
    expect(deposito.objetos.size).toBe(1);
  });

  it("ni un archivo ya registrado en el caso de otro: la carpeta definitiva que se mira es la del propio mensaje", async () => {
    const { hiloId, mensajeId } = await casoDeA();
    const final = `${TENANT_A}/${hiloId}/${mensajeId}/99999999-2222-4333-8444-555555555555.pdf`;
    deposito.objetos.set(final, { bytes: pdf(), tipo: "application/pdf" });
    const deA2: Intento = { tenantId: TENANT_A, clienteId: CLIENTE_A2, intento: INTENTO };
    const otroDestino = { tenantId: TENANT_A, hiloId: "aaaaaaaa-0000-4000-8000-000000000001", mensajeId: "aaaaaaaa-0000-4000-8000-000000000002" };
    const r = await prepararAdjuntos(
      deposito,
      deA2,
      [{ id: "99999999-2222-4333-8444-555555555555", nombre: "ajeno.pdf" }],
      { destino: otroDestino, registrados: [] },
    );
    expect(!r.ok && r.fallidos[0]?.motivo).toBe("no_subido");
    expect(deposito.objetos.has(final)).toBe(true);
  });
});

describe("el registro y el reintento (SDD-0599)", () => {
  it("un reintento no vuelve a revisar ni a registrar lo que ya quedó", async () => {
    const { hiloId, mensajeId } = await casoDeA();
    const destino = { tenantId: TENANT_A, hiloId, mensajeId };
    const pedido = await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: "guia.pdf" });
    const r1 = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    if (!r1.ok) throw new Error("no pasó");
    await registrarAdjuntos(deposito, base.admin, destino, r1.listos);

    // El mismo envío llega otra vez: el objeto ya no está en la carpeta pendiente.
    const registrados = (await archivosDeMensajes(base.admin, { tenantId: TENANT_A, mensajeIds: [mensajeId] })) ?? [];
    const r2 = await prepararAdjuntos(deposito, DE_A, [pedido], { destino, registrados });
    expect(r2).toEqual({ ok: true, listos: [] });
    expect(base.filas("conversation_message_attachments")).toHaveLength(1);
    expect(deposito.objetos.size).toBe(1);
  });

  it("lo que quedó movido pero sin fila se encuentra en la carpeta definitiva y se registra al reintentar", async () => {
    const { hiloId, mensajeId } = await casoDeA();
    const destino = { tenantId: TENANT_A, hiloId, mensajeId };
    const pedido = await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: "guia.pdf" });
    const r1 = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    if (!r1.ok) throw new Error("no pasó");
    // Se movió y el proceso murió antes del alta.
    await deposito.mover(r1.listos[0].ruta, `${TENANT_A}/${hiloId}/${mensajeId}/${pedido.id}.pdf`);

    const r2 = await prepararAdjuntos(deposito, DE_A, [pedido], { destino, registrados: [] });
    expect(r2.ok && r2.listos[0]).toMatchObject({ yaMovido: true, tipo: "application/pdf" });
    if (!r2.ok) throw new Error("no pasó");
    expect(await registrarAdjuntos(deposito, base.admin, destino, r2.listos)).toEqual({ registrados: 1, fallidos: [] });
    expect(base.filas("conversation_message_attachments")).toHaveLength(1);
  });

  it("dos envíos del mismo intento a la vez dejan una sola fila: el segundo recibe 23505 y lo da por registrado", async () => {
    const { hiloId, mensajeId } = await casoDeA();
    const destino = { tenantId: TENANT_A, hiloId, mensajeId };
    const pedido = await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: "guia.pdf" });
    const r = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    if (!r.ok) throw new Error("no pasó");
    const [uno, dos] = await Promise.all([
      registrarAdjuntos(deposito, base.admin, destino, r.listos),
      registrarAdjuntos(deposito, base.admin, destino, r.listos),
    ]);
    expect(uno.registrados + dos.registrados).toBe(2);
    expect([...uno.fallidos, ...dos.fallidos]).toEqual([]);
    expect(base.filas("conversation_message_attachments")).toHaveLength(1);
    expect(deposito.objetos.size).toBe(1);
  });

  it("si el objeto no se puede mover, el archivo no se registra y se dice cuál", async () => {
    const { hiloId, mensajeId } = await casoDeA();
    const pedido = await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: "guia.pdf" });
    const r = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    if (!r.ok) throw new Error("no pasó");
    deposito.fallar.mover = true;
    const registro = await registrarAdjuntos(deposito, base.admin, { tenantId: TENANT_A, hiloId, mensajeId }, r.listos);
    expect(registro).toEqual({ registrados: 0, fallidos: [{ id: pedido.id, nombre: "guia.pdf", motivo: "no_guardado" }] });
    expect(base.filas("conversation_message_attachments")).toHaveLength(0);
  });

  it("si el alta falla, el objeto no queda huérfano en la carpeta definitiva", async () => {
    const { hiloId, mensajeId } = await casoDeA();
    const pedido = await subir(DE_A, pdf(), { tipo: "application/pdf", nombre: "guia.pdf" });
    const r = await prepararAdjuntos(deposito, DE_A, [pedido], null);
    if (!r.ok) throw new Error("no pasó");
    base.estado.fallarArchivos = 1;
    const registro = await registrarAdjuntos(deposito, base.admin, { tenantId: TENANT_A, hiloId, mensajeId }, r.listos);
    expect(registro.registrados).toBe(0);
    expect(registro.fallidos[0]?.motivo).toBe("no_guardado");
    expect(deposito.objetos.size).toBe(0);
  });

  it("la base repite el tope: una sexta fila da 23514 y ese archivo no queda", async () => {
    const { hiloId, mensajeId } = await casoDeA();
    const destino = { tenantId: TENANT_A, hiloId, mensajeId };
    for (let tanda = 0; tanda < 2; tanda += 1) {
      const intento = { ...DE_A, intento: `11111111-2222-4333-8444-00000000000${tanda}` };
      const pedidos: ArchivoPedido[] = [];
      for (let i = 0; i < 3; i += 1) pedidos.push(await subir(intento, pdf(), { tipo: "application/pdf", nombre: `t${tanda}-${i}.pdf` }));
      const r = await prepararAdjuntos(deposito, intento, pedidos, null);
      if (!r.ok) throw new Error("no pasó");
      const registro = await registrarAdjuntos(deposito, base.admin, destino, r.listos);
      if (tanda === 1) {
        expect(registro.registrados).toBe(2);
        expect(registro.fallidos).toEqual([expect.objectContaining({ motivo: "demasiados" })]);
      }
    }
    expect(base.filas("conversation_message_attachments")).toHaveLength(5);
  });
});

describe("el invariante: nunca un mensaje vacío sin archivos", () => {
  it("borra el mensaje sin texto y deja el hilo como estaba (fecha, no leídos y cierre)", async () => {
    const { casoId, hiloId } = await casoDeA();
    const hilo = base.filas("conversations").find((c) => c.id === hiloId)!;
    Object.assign(hilo, { status: "resuelto", last_resolved_at: "2026-11-30T15:00:00.000Z", unread_count: 0 });
    const fechaAntes = String(hilo.last_message_at);
    const antes = { hiloId, estado: "resuelto", noLeidos: 0, ultimoMensajeAt: fechaAntes, cerradoEn: "2026-11-30T15:00:00.000Z" };
    base.estado.ahora = new Date(base.estado.ahora.getTime() + 60_000);

    const { data } = await base.sesion(SESION_A).rpc("portal_caso_responder", {
      p_claim_id: casoId, p_body: "", p_request_id: INTENTO, p_con_archivos: true,
    });
    const r = data as { message_id: string; reabierto: boolean };
    expect(hilo).toMatchObject({ status: "abierto", unread_count: 1 });
    expect(r.reabierto).toBe(true);

    const limpio = await deshacerMensajeVacio(base.admin, {
      destino: { tenantId: TENANT_A, hiloId, mensajeId: r.message_id },
      antes,
      reabierto: true,
    });
    expect(limpio).toBe(true);
    expect(base.filas("conversation_messages").some((m) => m.id === r.message_id)).toBe(false);
    // El sello de cierre de la 0574 corre al volver a `resuelto`; la fecha del cierre vuelve a
    // la de antes: un mensaje deshecho no le alarga al cliente el plazo de 7 días.
    expect(hilo).toMatchObject({
      status: "resuelto",
      unread_count: 0,
      last_message_at: fechaAntes,
      last_resolved_at: "2026-11-30T15:00:00.000Z",
    });
  });

  it("nunca borra un mensaje con texto, ni uno de otro hilo o de otro tenant", async () => {
    const { hiloId, mensajeId } = await casoDeA();
    const antes = { hiloId, estado: "abierto", noLeidos: 0, ultimoMensajeAt: null, cerradoEn: null };
    expect(await deshacerMensajeVacio(base.admin, { destino: { tenantId: TENANT_A, hiloId, mensajeId }, antes, reabierto: false })).toBe(false);
    expect(await deshacerMensajeVacio(base.admin, { destino: { tenantId: TENANT_B, hiloId, mensajeId }, antes, reabierto: false })).toBe(false);
    expect(base.filas("conversation_messages").some((m) => m.id === mensajeId)).toBe(true);
  });

  it("si el equipo respondió en medio, last_message_at no retrocede ni el caso vuelve a cerrarse (revisión de la PR #871)", async () => {
    const { casoId, hiloId } = await casoDeA();
    const hilo = base.filas("conversations").find((c) => c.id === hiloId)!;
    Object.assign(hilo, { status: "resuelto", last_resolved_at: "2026-11-30T15:00:00.000Z", unread_count: 0, last_message_at: "2026-11-29T10:00:00.000Z" });
    const antes = { hiloId, estado: "resuelto", noLeidos: 0, ultimoMensajeAt: "2026-11-29T10:00:00.000Z", cerradoEn: "2026-11-30T15:00:00.000Z" };
    const { data } = await base.sesion(SESION_A).rpc("portal_caso_responder", {
      p_claim_id: casoId, p_body: "", p_request_id: INTENTO, p_con_archivos: true,
    });
    // El equipo responde antes de que el servidor deshaga.
    const respuesta = "2026-12-01T15:05:00.000Z";
    base.filas("conversation_messages").push({
      id: "99999999-0000-4000-8000-000000000001", tenant_id: TENANT_A, conversation_id: hiloId,
      direction: "out", body: "Revisamos tu caso.", sent_at: respuesta, external_msg_id: "chatwoot:1",
    });
    hilo.last_message_at = respuesta;

    await deshacerMensajeVacio(base.admin, {
      destino: { tenantId: TENANT_A, hiloId, mensajeId: (data as { message_id: string }).message_id },
      antes,
      reabierto: true,
    });
    expect(hilo.last_message_at).toBe(respuesta);
    expect(hilo.status).toBe("abierto");
  });

  it("en un reintento (sin `antes`) la fecha vuelve a la del último mensaje que queda", async () => {
    const { casoId, hiloId } = await casoDeA();
    const hilo = base.filas("conversations").find((c) => c.id === hiloId)!;
    const fechaDelCaso = String(hilo.last_message_at);
    base.estado.ahora = new Date(base.estado.ahora.getTime() + 60_000);
    const { data } = await base.sesion(SESION_A).rpc("portal_caso_responder", {
      p_claim_id: casoId, p_body: "", p_request_id: INTENTO, p_con_archivos: true,
    });
    expect(hilo.last_message_at).not.toBe(fechaDelCaso);
    const limpio = await deshacerMensajeVacio(base.admin, {
      destino: { tenantId: TENANT_A, hiloId, mensajeId: (data as { message_id: string }).message_id },
      antes: null,
      reabierto: false,
    });
    expect(limpio).toBe(false); // el contador no se pudo devolver: no se sabe cómo estaba
    expect(hilo.last_message_at).toBe(fechaDelCaso);
  });

  it("SDD-0719 (revisión de la #872): la fecha recalculada tampoco toma la del mensaje de cierre del sistema", async () => {
    const { casoId, hiloId } = await casoDeA();
    const hilo = base.filas("conversations").find((c) => c.id === hiloId)!;
    const fechaDelCaso = String(hilo.last_message_at);
    // El cierre del sistema (0576) no mueve last_message_at, pero es el mensaje más nuevo del hilo.
    base.filas("conversation_messages").push({
      id: "99999999-0000-4000-8000-000000000002", tenant_id: TENANT_A, conversation_id: hiloId, direction: "out",
      body: "Cerramos tu caso.", sent_at: new Date(Date.parse(fechaDelCaso) + 30_000).toISOString(),
      external_msg_id: `cierre:${casoId}:1`,
    });
    base.estado.ahora = new Date(base.estado.ahora.getTime() + 60_000);
    const { data } = await base.sesion(SESION_A).rpc("portal_caso_responder", {
      p_claim_id: casoId, p_body: "", p_request_id: INTENTO, p_con_archivos: true,
    });
    await deshacerMensajeVacio(base.admin, {
      destino: { tenantId: TENANT_A, hiloId, mensajeId: (data as { message_id: string }).message_id },
      antes: null,
      reabierto: false,
    });
    expect(hilo.last_message_at).toBe(fechaDelCaso);
  });

  it("si el equipo ya leyó el hilo, el contador no se pisa", async () => {
    const { casoId, hiloId } = await casoDeA();
    const hilo = base.filas("conversations").find((c) => c.id === hiloId)!;
    const antes = { hiloId, estado: "abierto", noLeidos: 1, ultimoMensajeAt: String(hilo.last_message_at), cerradoEn: null };
    const { data } = await base.sesion(SESION_A).rpc("portal_caso_responder", {
      p_claim_id: casoId, p_body: "", p_request_id: INTENTO, p_con_archivos: true,
    });
    hilo.unread_count = 0; // el equipo abrió el hilo entretanto
    await deshacerMensajeVacio(base.admin, {
      destino: { tenantId: TENANT_A, hiloId, mensajeId: (data as { message_id: string }).message_id },
      antes,
      reabierto: false,
    });
    expect(hilo.unread_count).toBe(0);
  });
});

describe("los logs llevan solo códigos", () => {
  it("ni el nombre del archivo, ni la ruta, ni el identificador", async () => {
    const pedido = await subir(DE_A, ejecutable(), { tipo: "image/jpeg", nombre: "cedula-de-juan.jpg" });
    await prepararAdjuntos(deposito, DE_A, [pedido], null);
    deposito.fallar.firmar = true;
    await emitirPermiso(deposito, DE_A, { tipo: "image/jpeg", peso: 10 });
    const escrito = avisos.mock.calls.map((llamada: unknown[]) => llamada.join(" ")).join("\n");
    expect(escrito).toContain("[soporte-casos] archivo_rechazado:tipo");
    expect(escrito).toContain("[soporte-casos] permiso_no_firmado");
    for (const privado of ["cedula", "juan", pedido.id, TENANT_A, CLIENTE_A, INTENTO, "pendientes"]) {
      expect(escrito).not.toContain(privado);
    }
  });
});
