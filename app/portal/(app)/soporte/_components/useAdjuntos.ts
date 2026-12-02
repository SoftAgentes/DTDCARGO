"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  cabeEnElMensaje,
  revisarArchivo,
  tipoDeclarado,
  type ClaseArchivo,
} from "@/lib/portal/soporte-casos/archivos";
import { COPY, textoDelMotivo, type MotivoArchivo } from "@/lib/portal/soporte-casos/copy";
import { pedirPermisoDeSubidaAction, quitarArchivoAction } from "../actions";
import { subirAlDeposito } from "./subir-al-deposito";

/**
 * Los estados de UPL-01: en cola, subiendo, listo, falló (se puede reintentar) y rechazado
 * (no entra: por tipo, peso o cantidad; lo dijo el navegador antes de subir o el servidor al
 * revisar el contenido).
 */
export type EstadoAdjunto = "en_cola" | "subiendo" | "listo" | "fallo" | "rechazado";

export type Adjunto = {
  /** Clave local de la fila; no sale del navegador. */
  clave: string;
  nombre: string;
  peso: number;
  clase: ClaseArchivo | null;
  estado: EstadoAdjunto;
  /** 0 a 100, real. */
  progreso: number;
  /** Identificador del permiso: lo único que el formulario le manda al servidor. */
  archivoId: string | null;
  motivo: MotivoArchivo | null;
};

/** Un identificador de intento (SDD-0599). `randomUUID` pide contexto seguro; si falta, se arma igual. */
export function nuevoIntento(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") return globalThis.crypto.randomUUID();
  const b = globalThis.crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * El identificador del intento de un envío (SDD-0599). Nace en el navegador la primera vez
 * que hace falta (al subir un archivo o al enviar), se repite en cada reintento y se renueva
 * solo cuando el envío entró.
 */
export function useIntento() {
  const valor = useRef<string | null>(null);
  const actual = useCallback(() => (valor.current ??= nuevoIntento()), []);
  const renovar = useCallback(() => {
    valor.current = null;
  }, []);
  return { actual, renovar };
}

/**
 * Los archivos de un mensaje: revisión previa, permiso, subida con progreso y lo que se le
 * manda al servidor al enviar. `intento` da el identificador del envío; mientras no se
 * renueve, los archivos subidos son de ese envío.
 */
export function useAdjuntos(intento: () => string) {
  const [adjuntos, setAdjuntos] = useState<Adjunto[]>([]);
  /** Lo último que pasó, para el lector de pantalla. No repite cada porcentaje. */
  const [anuncio, setAnuncio] = useState("");
  const archivos = useRef(new Map<string, File>());
  const cancelar = useRef(new Map<string, () => void>());
  const lista = useRef<Adjunto[]>([]);
  useEffect(() => {
    lista.current = adjuntos;
  }, [adjuntos]);

  const cambiar = useCallback((clave: string, cambio: Partial<Adjunto>) => {
    setAdjuntos((antes) => antes.map((a) => (a.clave === clave ? { ...a, ...cambio } : a)));
  }, []);

  const subir = useCallback(
    async (clave: string) => {
      const archivo = archivos.current.get(clave);
      if (!archivo) return;
      const delIntento = intento();
      const tipo = tipoDeclarado(archivo);
      const falla = (motivo: MotivoArchivo, estado: EstadoAdjunto = "fallo") => {
        cambiar(clave, { estado, motivo, progreso: 0 });
        setAnuncio(COPY.archivos.anuncioFallo(archivo.name, textoDelMotivo(motivo)));
      };

      cambiar(clave, { estado: "subiendo", progreso: 0, motivo: null, archivoId: null });
      let permiso;
      try {
        permiso = await pedirPermisoDeSubidaAction({ intento: delIntento, tipo, peso: archivo.size });
      } catch {
        falla("permiso");
        return;
      }
      if (!archivos.current.has(clave)) return; // lo quitaron mientras se pedía el permiso
      if (!permiso.ok) {
        // «permiso» y «pendientes» se pueden reintentar; los demás son de este archivo.
        falla(permiso.motivo, permiso.motivo === "permiso" || permiso.motivo === "pendientes" ? "fallo" : "rechazado");
        return;
      }
      cambiar(clave, { archivoId: permiso.archivoId });

      const subida = subirAlDeposito(permiso.url, archivo, tipo, (porcentaje) => cambiar(clave, { progreso: porcentaje }));
      cancelar.current.set(clave, subida.cancelar);
      const subio = await subida.termina;
      cancelar.current.delete(clave);
      if (!archivos.current.has(clave)) return;
      if (!subio) {
        falla("red");
        return;
      }
      cambiar(clave, { estado: "listo", progreso: 100 });
      setAnuncio(COPY.archivos.anuncioListo(archivo.name));
    },
    [cambiar, intento],
  );

  const agregar = useCallback(
    (elegidos: File[]) => {
      const clases = lista.current.filter((a) => a.estado !== "rechazado" && a.clase).map((a) => a.clase as ClaseArchivo);
      const nuevos: Adjunto[] = [];
      for (const archivo of elegidos) {
        const clave = nuevoIntento();
        const revision = revisarArchivo({ tipo: tipoDeclarado(archivo), peso: archivo.size });
        const noCabe = revision.ok ? cabeEnElMensaje(clases, revision.clase) : null;
        const motivo = revision.ok ? noCabe : revision.motivo;
        if (revision.ok && !noCabe) {
          clases.push(revision.clase);
          archivos.current.set(clave, archivo);
        }
        nuevos.push({
          clave,
          nombre: archivo.name,
          peso: archivo.size,
          clase: revision.ok ? revision.clase : null,
          estado: motivo ? "rechazado" : "en_cola",
          progreso: 0,
          archivoId: null,
          motivo,
        });
        if (motivo) setAnuncio(COPY.archivos.anuncioFallo(archivo.name, textoDelMotivo(motivo)));
      }
      setAdjuntos((antes) => [...antes, ...nuevos]);
      for (const nuevo of nuevos) {
        if (nuevo.estado === "en_cola") void subir(nuevo.clave);
      }
    },
    [subir],
  );

  const quitar = useCallback(
    (clave: string) => {
      const adjunto = lista.current.find((a) => a.clave === clave);
      cancelar.current.get(clave)?.();
      cancelar.current.delete(clave);
      archivos.current.delete(clave);
      setAdjuntos((antes) => antes.filter((a) => a.clave !== clave));
      if (adjunto?.archivoId && adjunto.estado !== "rechazado") {
        // Quitar un archivo ya subido lo borra del depósito; si falla, lo barre la purga.
        void quitarArchivoAction({ intento: intento(), archivoId: adjunto.archivoId }).catch(() => {});
      }
    },
    [intento],
  );

  /** El servidor revisó el contenido y estos no entraron: ya los borró del depósito. */
  const marcarRechazados = useCallback((fallidos: { id: string; motivo: MotivoArchivo }[]) => {
    if (fallidos.length === 0) return;
    for (const a of lista.current) {
      if (fallidos.some((f) => f.id === a.archivoId)) archivos.current.delete(a.clave);
    }
    setAdjuntos((antes) =>
      antes.map((a) => {
        const fallido = fallidos.find((f) => f.id === a.archivoId);
        return fallido ? { ...a, estado: "rechazado", motivo: fallido.motivo, progreso: 0 } : a;
      }),
    );
  }, []);

  /** Después de un envío que entró: la lista queda vacía para el siguiente mensaje. */
  const limpiar = useCallback(() => {
    archivos.current.clear();
    cancelar.current.clear();
    setAdjuntos([]);
    setAnuncio("");
  }, []);

  return {
    adjuntos,
    anuncio,
    agregar,
    quitar,
    reintentar: subir,
    marcarRechazados,
    limpiar,
    subiendo: adjuntos.some((a) => a.estado === "en_cola" || a.estado === "subiendo"),
    hayFallidos: adjuntos.some((a) => a.estado === "fallo"),
    /** Lo que viaja en el formulario: identificador del permiso y nombre para mostrar. */
    pedidos: adjuntos
      .filter((a) => a.estado === "listo" && a.archivoId)
      .map((a) => ({ id: a.archivoId as string, nombre: a.nombre })),
  };
}
