/**
 * SDD-0719 §4.7 · Lo que el portal lee de los casos del cliente.
 *
 * La frontera es `portal_casos_listar`, que corre con la sesión y solo devuelve los casos del
 * cliente de esa sesión, con el hilo de cada uno. El hilo de un caso SOLO se lee si salió de
 * ahí: cambiar el identificador en la URL por el de un caso ajeno no encuentra nada. Los
 * mensajes y los archivos se leen después con la credencial de servicio (el cliente del
 * portal no lee la tabla de archivos), acotados por el tenant y por ese hilo.
 *
 * Los archivos se entregan con enlaces firmados de 5 minutos; uno ya purgado por la
 * conservación de 12 meses sale como vencido, sin enlace.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ClaseArchivo } from "./archivos";
import { archivosDeMensajes, listarCasosDeLaSesion, mensajesDelHilo, type ErrorBase, type FilaCaso, type CursorDelHilo } from "./base";
import { SEGUNDOS_DE_LECTURA, type DepositoAdjuntos } from "./deposito";
import { derivarEstado, ordenarCasos, type EstadoCaso } from "./estado";

export type CasoResumen = {
  id: string;
  codigo: string;
  /** Null en los reclamos anteriores a los casos: se muestra su tipo. */
  titulo: string | null;
  tipo: string;
  /** Estado económico del reclamo (`client_claims.status`). */
  estadoReclamo: string;
  /** Null si el reclamo es anterior a los casos y no tiene hilo. */
  hiloId: string | null;
  estado: EstadoCaso;
  creadoEn: string;
  ultimoMovimiento: string;
  cerradoEn: string | null;
};

export function resumirCaso(fila: FilaCaso): CasoResumen {
  return {
    id: fila.claim_id,
    codigo: fila.claim_code,
    titulo: fila.title?.trim() ? fila.title.trim() : null,
    tipo: fila.claim_type,
    estadoReclamo: fila.claim_status,
    hiloId: fila.conversation_id,
    estado: derivarEstado({
      hiloEstado: fila.conversation_id ? fila.hilo_estado : null,
      ultimoMensajeDir: fila.ultimo_mensaje_dir,
      equipoRespondio: fila.equipo_respondio === true,
      estadoReclamo: fila.claim_status,
    }),
    creadoEn: fila.created_at,
    ultimoMovimiento: fila.ultimo_mensaje_at ?? fila.created_at,
    cerradoEn: fila.resolved_at,
  };
}

/** Los casos del cliente de la sesión, abiertos primero. `casos` es null si no se pudo leer. */
export async function listarMisCasos(
  sesion: SupabaseClient,
): Promise<{ casos: CasoResumen[] | null; error: ErrorBase | null }> {
  const { filas, error } = await listarCasosDeLaSesion(sesion);
  if (!filas) return { casos: null, error };
  return { casos: ordenarCasos(filas.map(resumirCaso)), error: null };
}

export type ArchivoDelHilo = {
  id: string;
  nombre: string;
  tipo: string;
  clase: ClaseArchivo;
  peso: number;
  /** Purgado por la conservación de 12 meses: «Archivo vencido». */
  vencido: boolean;
  /** Enlace firmado de 5 minutos; null si venció o no se pudo firmar. */
  url: string | null;
};

export type MensajeDelCaso = {
  id: string;
  /** `in`: del cliente. `out`: del equipo. */
  direccion: "in" | "out";
  cuerpo: string;
  autor: string | null;
  enviadoEn: string;
  archivos: ArchivoDelHilo[];
  archivosNoDisponibles?: boolean;
};

/**
 * El hilo de un caso, con sus archivos firmados. `hiloId` TIENE que venir de
 * `listarMisCasos`: aquí ya no se vuelve a comprobar de quién es.
 *
 * Un mensaje sin texto conserva su lugar, incluso si sus archivos siguen registrándose.
 */
export async function leerHiloDelCaso(
  admin: SupabaseClient,
  deposito: DepositoAdjuntos,
  de: { tenantId: string; hiloId: string; antes?: CursorDelHilo },
): Promise<MensajeDelCaso[] | null> {
  const mensajes = await mensajesDelHilo(admin, de);
  if (!mensajes) return null;

  const filas = await archivosDeMensajes(admin, { tenantId: de.tenantId, mensajeIds: mensajes.map((m) => m.id) });
  // Solo se firma lo que está bajo la carpeta de ESTE hilo: una fila con otra ruta no sale.
  const carpetaDelHilo = `${de.tenantId}/${de.hiloId}/`;
  const propias = (filas ?? []).filter((f) => f.ruta.startsWith(carpetaDelHilo));
  const enlaces = await deposito.firmarLectura(
    propias.filter((f) => !f.vencido).map((f) => f.ruta),
    SEGUNDOS_DE_LECTURA,
  );

  const porMensaje = new Map<string, ArchivoDelHilo[]>();
  for (const fila of propias) {
    const lista = porMensaje.get(fila.mensajeId) ?? [];
    lista.push({
      id: fila.id,
      nombre: fila.nombre,
      tipo: fila.tipo,
      clase: fila.clase,
      peso: fila.peso,
      vencido: fila.vencido,
      url: fila.vencido ? null : (enlaces.get(fila.ruta) ?? null),
    });
    porMensaje.set(fila.mensajeId, lista);
  }

  return mensajes
    .map((m) => ({
      id: m.id,
      direccion: m.direccion,
      cuerpo: m.cuerpo,
      autor: m.autor,
      enviadoEn: m.enviadoEn,
      archivos: porMensaje.get(m.id) ?? [],
      archivosNoDisponibles: filas === null,
    }));
}
