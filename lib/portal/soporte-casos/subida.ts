/**
 * SDD-0719 §4.3 · La subida de archivos de un caso, del permiso al registro.
 *
 * Un video no cabe por una Server Action (12 MB), así que el archivo no pasa por el servidor
 * al subir. El recorrido:
 *
 *   1. PERMISO. El navegador pide un permiso por archivo. El servidor decide la ruta
 *      (`rutas.ts`: carpeta pendiente del tenant, el cliente y el intento de la sesión) y
 *      firma la subida de ESE objeto.
 *   2. SUBIDA. El navegador sube directo al depósito, con progreso.
 *   3. REVISIÓN (`prepararAdjuntos`), al enviar y ANTES de crear el mensaje: por cada archivo
 *      se busca el objeto en la carpeta pendiente de la sesión (el navegador solo manda el
 *      identificador) y lo primero es MOVERLO a la carpeta de revisión, que no tiene permiso de
 *      subida: desde ahí el navegador ya no lo puede reemplazar. Sobre esa copia se lee el peso
 *      real, el tipo real por contenido, los topes (también el de píxeles) y, si es JPEG, PNG o
 *      WebP, se reescribe sin metadatos. Lo que no pasa se borra y se dice cuál fue y por qué.
 *      Si algo no pasa, el mensaje no se crea.
 *   4. MENSAJE. La acción llama la función de la base (crear o responder).
 *   5. REGISTRO (`registrarAdjuntos`): cada objeto pasa a su ruta definitiva
 *      `{tenant}/{hilo}/{mensaje}/{archivo}.{ext}` y se registra su fila.
 *
 * El invariante del mensaje vacío (handoff de la PR B): la revisión, que es donde un archivo
 * puede no pasar, ocurre antes del mensaje. Después solo quedan mover y registrar; si aun así
 * un mensaje sin texto se queda sin ningún archivo, `deshacerMensajeVacio` lo borra y deja el
 * hilo como estaba.
 *
 * Un reintento del mismo intento (SDD-0599) no duplica: la base devuelve el mismo mensaje, lo
 * ya registrado se salta por su identificador, y lo que quedó movido sin registrar se
 * encuentra en la carpeta definitiva.
 *
 * En los logs, solo códigos: ni nombres de archivo, ni rutas, ni texto.
 */
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  MAX_ARCHIVOS,
  TIPOS_QUE_SE_REESCRIBEN,
  cabeEnElMensaje,
  nombreSeguro,
  revisarArchivo,
  topeDe,
  type ClaseArchivo,
} from "./archivos";
import {
  borrarMensajeVacio,
  registrarArchivo,
  restaurarHilo,
  type FilaArchivo,
  type HiloDelCaso,
} from "./base";
import { BYTES_DE_CABECERA, excedePixeles, quitarMetadatos, tipoReal } from "./contenido";
import type { MotivoArchivo } from "./copy";
import type { DepositoAdjuntos } from "./deposito";
import {
  archivoIdDe,
  carpetaDefinitiva,
  carpetaPendiente,
  carpetaPendientesDelCliente,
  carpetaRevision,
  esUuid,
  nombreDeObjeto,
  type Destino,
  type Intento,
} from "./rutas";

/** Intentos con archivos sin enviar que puede tener un cliente a la vez. Los limpia la purga de 24 h (PR D). */
export const MAX_INTENTOS_PENDIENTES = 30;

function anotar(codigo: string): void {
  console.warn(`[soporte-casos] ${codigo}`);
}

// ─── 1. El permiso ───────────────────────────────────────────────────────────

export type Permiso = { ok: true; archivoId: string; url: string } | { ok: false; motivo: MotivoArchivo };

/**
 * Permiso para subir UN archivo. `declarado` es lo que dice el navegador: sirve para no
 * firmar lo que de entrada no va a pasar, no para aceptarlo.
 */
export async function emitirPermiso(
  deposito: DepositoAdjuntos,
  intento: Intento,
  declarado: { tipo: string; peso: number },
): Promise<Permiso> {
  const revision = revisarArchivo(declarado);
  if (!revision.ok) return { ok: false, motivo: revision.motivo };

  const carpeta = carpetaPendiente(intento);
  // Cuentan los del navegador y los que ya pasaron a revisión en un envío que no entró.
  const enPendiente = await deposito.listar(carpeta);
  const enRevision = await deposito.listar(carpetaRevision(intento));
  if (!enPendiente || !enRevision) return { ok: false, motivo: "permiso" };
  const yaSubidos = enPendiente.length + enRevision.length;
  if (yaSubidos >= MAX_ARCHIVOS) return { ok: false, motivo: "demasiados" };
  if (yaSubidos === 0) {
    const intentos = await deposito.listar(carpetaPendientesDelCliente(intento));
    if (!intentos) return { ok: false, motivo: "permiso" };
    if (intentos.length >= MAX_INTENTOS_PENDIENTES) return { ok: false, motivo: "pendientes" };
  }

  const archivoId = crypto.randomUUID();
  const url = await deposito.firmarSubida(`${carpeta}/${nombreDeObjeto(archivoId, revision.ext)}`);
  if (!url) {
    anotar("permiso_no_firmado");
    return { ok: false, motivo: "permiso" };
  }
  return { ok: true, archivoId, url };
}

/**
 * El cliente quitó un archivo antes de enviar, o el archivo no llegó a registrarse: se borra
 * de la carpeta pendiente y de la de revisión (si un envío anterior ya lo había movido).
 */
export async function quitarPendiente(deposito: DepositoAdjuntos, intento: Intento, archivoId: string): Promise<void> {
  if (!esUuid(archivoId)) return;
  for (const carpeta of [carpetaPendiente(intento), carpetaRevision(intento)]) {
    const objetos = (await deposito.listar(carpeta)) ?? [];
    await deposito.borrar(objetos.filter((o) => archivoIdDe(o.nombre) === archivoId).map((o) => `${carpeta}/${o.nombre}`));
  }
}

/**
 * El intento del texto nuevo que trae un reintento (ver `responderCasoAction`): un uuid que
 * sale del intento original y del texto. El mismo reintento con el mismo texto da el mismo
 * intento, así que la base no lo duplica; otro texto, otro intento.
 */
export function intentoDelTexto(intento: string, texto: string): string {
  const h = createHash("sha256").update(`${intento}\n${texto}`).digest("hex");
  const variante = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variante}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

// ─── 3. La revisión ──────────────────────────────────────────────────────────

/** Lo que manda el navegador de cada archivo: el identificador del permiso y el nombre para mostrar. */
export type ArchivoPedido = { id: string; nombre: string };
export type ArchivoFallido = { id: string; nombre: string; motivo: MotivoArchivo };
export type ArchivoListo = {
  id: string;
  nombre: string;
  tipo: string;
  clase: ClaseArchivo;
  peso: number;
  /** Dónde está ahora el objeto. */
  ruta: string;
  /** Nombre del objeto en la carpeta definitiva. */
  nombreFinal: string;
  /** Un intento anterior ya lo dejó en la carpeta definitiva, sin registrar. */
  yaMovido: boolean;
};

/**
 * Lo que el formulario mandó en el campo de adjuntos: los primeros 5 identificadores válidos,
 * sin repetir. Lo que venga después del quinto se ignora (el navegador no deja elegir más).
 */
export function leerPedidos(crudo: FormDataEntryValue | null): ArchivoPedido[] {
  if (typeof crudo !== "string" || crudo === "") return [];
  let lista: unknown;
  try {
    lista = JSON.parse(crudo);
  } catch {
    return [];
  }
  if (!Array.isArray(lista)) return [];
  const pedidos: ArchivoPedido[] = [];
  for (const item of lista) {
    const id = (item as { id?: unknown } | null)?.id;
    if (!esUuid(id) || pedidos.some((p) => p.id === id)) continue;
    pedidos.push({ id, nombre: nombreSeguro((item as { nombre?: unknown }).nombre, "bin") });
    if (pedidos.length >= MAX_ARCHIVOS) break;
  }
  return pedidos;
}

/** El mensaje que ya dejó este intento y lo que ya tiene registrado (un reintento). */
export type EnvioPrevio = { destino: Destino; registrados: FilaArchivo[] };

export type Preparacion =
  | { ok: true; listos: ArchivoListo[] }
  /** Uno o más archivos no pasaron: el mensaje no se crea. */
  | { ok: false; fallidos: ArchivoFallido[] }
  /** No se pudo leer el depósito: nada se sabe y nada se borró. */
  | { ok: false; fallidos: []; sinDeposito: true };

function idsRegistrados(previo: EnvioPrevio | null): Set<string> {
  const ids = new Set<string>();
  for (const fila of previo?.registrados ?? []) {
    const id = archivoIdDe(fila.ruta.slice(fila.ruta.lastIndexOf("/") + 1));
    if (id) ids.add(id);
  }
  return ids;
}

export async function prepararAdjuntos(
  deposito: DepositoAdjuntos,
  intento: Intento,
  pedidos: ArchivoPedido[],
  previo: EnvioPrevio | null,
): Promise<Preparacion> {
  const yaEstan = idsRegistrados(previo);
  const porRevisar = pedidos.filter((p) => !yaEstan.has(p.id));
  if (porRevisar.length === 0) return { ok: true, listos: [] };

  const pendiente = carpetaPendiente(intento);
  const revision = carpetaRevision(intento);
  const enPendiente = await deposito.listar(pendiente);
  const enRevisionAntes = await deposito.listar(revision);
  if (!enPendiente || !enRevisionAntes) {
    anotar("deposito_sin_leer");
    return { ok: false, fallidos: [], sinDeposito: true };
  }
  const definitiva = previo ? carpetaDefinitiva(previo.destino) : null;
  const enDefinitiva = definitiva ? ((await deposito.listar(definitiva)) ?? []) : [];

  const fallidos: ArchivoFallido[] = [];
  const falla = (pedido: ArchivoPedido, motivo: MotivoArchivo) => {
    fallidos.push({ id: pedido.id, nombre: pedido.nombre, motivo });
    anotar(`archivo_rechazado:${motivo}`);
  };
  const delPedido = <T extends { nombre: string }>(lista: T[], id: string): T | undefined =>
    lista.find((o) => archivoIdDe(o.nombre) === id);

  // 1. Lo que está en la carpeta del navegador pasa a la de revisión ANTES de mirarlo. Lo que
  //    ya estaba en revisión o en la definitiva (un intento anterior que no terminó) se queda
  //    donde está, y una copia que el navegador haya vuelto a subir a pendientes se descarta.
  const dondeEsta = new Map<string, "revision" | "definitiva">();
  for (const pedido of porRevisar) {
    const enLaDelNavegador = delPedido(enPendiente, pedido.id);
    const previoLugar = delPedido(enDefinitiva, pedido.id)
      ? "definitiva"
      : delPedido(enRevisionAntes, pedido.id)
        ? "revision"
        : null;
    if (previoLugar) {
      dondeEsta.set(pedido.id, previoLugar);
      if (enLaDelNavegador) await deposito.borrar([`${pendiente}/${enLaDelNavegador.nombre}`]);
      continue;
    }
    if (!enLaDelNavegador) continue;
    const nombre = enLaDelNavegador.nombre;
    if (await deposito.mover(`${pendiente}/${nombre}`, `${revision}/${nombre}`)) {
      dondeEsta.set(pedido.id, "revision");
    } else {
      anotar("archivo_sin_aislar");
      dondeEsta.set(pedido.id, "revision"); // no está: se informa como «no se pudo guardar»
    }
  }

  // 2. El peso se lee en la carpeta de revisión, después de mover: es el del objeto que se va a
  //    revisar, no uno que el navegador pudo cambiar entretanto.
  const enRevision = (await deposito.listar(revision)) ?? [];

  const clases: ClaseArchivo[] = (previo?.registrados ?? []).map((r) => r.clase);
  const listos: ArchivoListo[] = [];

  for (const pedido of porRevisar) {
    const lugar = dondeEsta.get(pedido.id);
    const objeto =
      lugar === "definitiva"
        ? delPedido(enDefinitiva, pedido.id)
        : lugar === "revision"
          ? delPedido(enRevision, pedido.id)
          : undefined;
    if (!objeto) {
      falla(pedido, lugar ? "no_guardado" : "no_subido");
      continue;
    }
    const yaMovido = lugar === "definitiva";
    const ruta = `${yaMovido ? definitiva : revision}/${objeto.nombre}`;

    const cabecera = await deposito.cabecera(ruta, BYTES_DE_CABECERA);
    if (!cabecera) {
      falla(pedido, "no_guardado");
      continue;
    }
    const tipo = await tipoReal(cabecera);
    const resultado = tipo ? revisarArchivo({ tipo, peso: objeto.peso }) : ({ ok: false, motivo: "tipo" } as const);
    if (!tipo || !resultado.ok) {
      await deposito.borrar([ruta]);
      falla(pedido, resultado.ok ? "tipo" : resultado.motivo);
      continue;
    }
    const noCabe = cabeEnElMensaje(clases, resultado.clase);
    if (noCabe) {
      await deposito.borrar([ruta]);
      falla(pedido, noCabe);
      continue;
    }

    let peso = objeto.peso;
    if (!yaMovido && TIPOS_QUE_SE_REESCRIBEN.has(tipo)) {
      const original = await deposito.descargar(ruta);
      if (!original) {
        falla(pedido, "no_guardado");
        continue;
      }
      if (await excedePixeles(original)) {
        await deposito.borrar([ruta]);
        falla(pedido, "pixeles");
        continue;
      }
      const limpio = await quitarMetadatos(original, tipo);
      if (!limpio) {
        await deposito.borrar([ruta]);
        falla(pedido, "ilegible");
        continue;
      }
      if (limpio.length > topeDe(resultado.clase)) {
        await deposito.borrar([ruta]);
        falla(pedido, "peso_foto");
        continue;
      }
      if (!(await deposito.subir(ruta, limpio, tipo))) {
        falla(pedido, "no_guardado");
        continue;
      }
      peso = limpio.length;
    }

    clases.push(resultado.clase);
    listos.push({
      id: pedido.id,
      nombre: nombreSeguro(pedido.nombre, resultado.ext),
      tipo,
      clase: resultado.clase,
      peso,
      ruta,
      nombreFinal: yaMovido ? objeto.nombre : nombreDeObjeto(pedido.id, resultado.ext),
      yaMovido,
    });
  }

  return fallidos.length > 0 ? { ok: false, fallidos } : { ok: true, listos };
}

// ─── 5. El registro ──────────────────────────────────────────────────────────

export type Registro = { registrados: number; fallidos: ArchivoFallido[] };

export async function registrarAdjuntos(
  deposito: DepositoAdjuntos,
  admin: SupabaseClient,
  destino: Destino,
  listos: ArchivoListo[],
): Promise<Registro> {
  const carpeta = carpetaDefinitiva(destino);
  let registrados = 0;
  const fallidos: ArchivoFallido[] = [];

  for (const listo of listos) {
    const final = `${carpeta}/${listo.nombreFinal}`;
    if (!listo.yaMovido) {
      let movido = await deposito.mover(listo.ruta, final);
      if (!movido) {
        // Otro envío del mismo intento pudo moverlo un instante antes.
        movido = ((await deposito.listar(carpeta)) ?? []).some((o) => o.nombre === listo.nombreFinal);
      }
      if (!movido) {
        fallidos.push({ id: listo.id, nombre: listo.nombre, motivo: "no_guardado" });
        anotar("archivo_sin_mover");
        continue;
      }
    }
    const resultado = await registrarArchivo(admin, {
      tenantId: destino.tenantId,
      mensajeId: destino.mensajeId,
      ruta: final,
      nombre: listo.nombre,
      tipo: listo.tipo,
      peso: listo.peso,
      clase: listo.clase,
    });
    if (resultado === "registrado" || resultado === "ya_estaba") {
      registrados += 1;
      continue;
    }
    // Sin fila no hay archivo: el objeto se borra para que no quede huérfano.
    await deposito.borrar([final]);
    fallidos.push({ id: listo.id, nombre: listo.nombre, motivo: resultado === "tope" ? "demasiados" : "no_guardado" });
    anotar(`archivo_sin_registrar:${resultado}`);
  }

  return { registrados, fallidos };
}

// ─── El invariante: nunca un mensaje vacío sin archivos ──────────────────────

/**
 * Un mensaje sin texto que se quedó sin archivos se borra, y el hilo vuelve a como estaba
 * antes de él (`antes` se leyó justo antes de llamar a la base; null en un reintento, y ahí
 * solo se corrige la fecha del último mensaje). Devuelve si quedó limpio.
 */
export async function deshacerMensajeVacio(
  admin: SupabaseClient,
  de: { destino: Destino; antes: HiloDelCaso | null; reabierto: boolean },
): Promise<boolean> {
  const { tenantId, hiloId, mensajeId } = de.destino;
  const borradoEn = await borrarMensajeVacio(admin, { tenantId, hiloId, mensajeId });
  if (!borradoEn) {
    anotar("mensaje_vacio_sin_borrar");
    return false;
  }
  const restaurado = await restaurarHilo(admin, { tenantId, hiloId, borradoEn, antes: de.antes, reabierto: de.reabierto });
  if (!restaurado) anotar("hilo_sin_restaurar");
  return restaurado;
}
