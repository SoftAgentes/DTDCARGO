/**
 * SDD-0719 §4.3 · El depósito privado `soporte-adjuntos`, visto desde el servidor.
 *
 * El depósito no tiene policies: ni el cliente del portal ni el equipo lo tocan. Todo pasa
 * por aquí con la credencial de servicio, y las rutas las arma `rutas.ts`.
 *
 * Es una interfaz para que la subida (`subida.ts`) y las lecturas se prueben contra un
 * depósito en memoria; el adaptador de abajo es el de Supabase Storage.
 *
 * Ningún método lanza ni escribe en los logs nombres o rutas: devuelve null, false o vacío.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export const DEPOSITO_SOPORTE = "soporte-adjuntos";

/** Enlaces de lectura de 5 minutos (spec §4.3). */
export const SEGUNDOS_DE_LECTURA = 300;

export type ObjetoDelDeposito = { nombre: string; peso: number };

export interface DepositoAdjuntos {
  /** Permiso para que el navegador suba UN objeto a esa ruta. No reemplaza uno que ya esté. */
  firmarSubida(ruta: string): Promise<string | null>;
  /** Los objetos de una carpeta, con su peso real. null si no se pudo leer. */
  listar(carpeta: string): Promise<ObjetoDelDeposito[] | null>;
  /** Los primeros bytes del objeto, para reconocer el tipo sin traer un video entero. */
  cabecera(ruta: string, bytes: number): Promise<Uint8Array | null>;
  descargar(ruta: string): Promise<Uint8Array | null>;
  /** Escribe el objeto, reemplazando el que haya. */
  subir(ruta: string, contenido: Uint8Array, tipo: string): Promise<boolean>;
  mover(de: string, a: string): Promise<boolean>;
  borrar(rutas: string[]): Promise<void>;
  /** Enlaces firmados de lectura, por ruta. Las que no se pudieron firmar no salen. */
  firmarLectura(rutas: string[], segundos: number): Promise<Map<string, string>>;
}

async function leerHasta(respuesta: Response, bytes: number): Promise<Uint8Array | null> {
  const lector = respuesta.body?.getReader();
  if (!lector) return null;
  const partes: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < bytes) {
      const { done, value } = await lector.read();
      if (done || !value) break;
      partes.push(value);
      total += value.length;
    }
  } finally {
    await lector.cancel().catch(() => {});
  }
  const salida = new Uint8Array(Math.min(total, bytes));
  let puesto = 0;
  for (const parte of partes) {
    const cabe = Math.min(parte.length, salida.length - puesto);
    salida.set(parte.subarray(0, cabe), puesto);
    puesto += cabe;
    if (puesto >= salida.length) break;
  }
  return salida;
}

/** El depósito de verdad. `admin` es el cliente con la credencial de servicio. */
export function depositoDeSupabase(admin: SupabaseClient): DepositoAdjuntos {
  const deposito = () => admin.storage.from(DEPOSITO_SOPORTE);

  return {
    async firmarSubida(ruta) {
      try {
        const { data, error } = await deposito().createSignedUploadUrl(ruta, { upsert: false });
        return error || !data?.signedUrl ? null : data.signedUrl;
      } catch {
        return null;
      }
    },

    async listar(carpeta) {
      try {
        const { data, error } = await deposito().list(carpeta, { limit: 100 });
        if (error || !data) return null;
        return data.map((objeto) => ({
          nombre: objeto.name,
          peso: Number((objeto.metadata as { size?: unknown } | null)?.size ?? 0),
        }));
      } catch {
        return null;
      }
    },

    async cabecera(ruta, bytes) {
      try {
        const { data, error } = await deposito().createSignedUrl(ruta, 60);
        if (error || !data?.signedUrl) return null;
        const respuesta = await fetch(data.signedUrl, {
          headers: { Range: `bytes=0-${bytes - 1}` },
          cache: "no-store",
        });
        if (!respuesta.ok) return null;
        // Si el depósito ignora el rango y manda el objeto entero, se lee solo el principio.
        return await leerHasta(respuesta, bytes);
      } catch {
        return null;
      }
    },

    async descargar(ruta) {
      try {
        const { data, error } = await deposito().download(ruta);
        if (error || !data) return null;
        return new Uint8Array(await data.arrayBuffer());
      } catch {
        return null;
      }
    },

    async subir(ruta, contenido, tipo) {
      try {
        const { error } = await deposito().upload(ruta, Buffer.from(contenido), { contentType: tipo, upsert: true });
        return !error;
      } catch {
        return false;
      }
    },

    async mover(de, a) {
      try {
        const { error } = await deposito().move(de, a);
        return !error;
      } catch {
        return false;
      }
    },

    async borrar(rutas) {
      if (rutas.length === 0) return;
      try {
        await deposito().remove(rutas);
      } catch {
        // Lo que no se pudo borrar lo barre la purga (PR D): no tiene fila que lo nombre.
      }
    },

    async firmarLectura(rutas, segundos) {
      const firmadas = new Map<string, string>();
      if (rutas.length === 0) return firmadas;
      try {
        const { data } = await deposito().createSignedUrls([...new Set(rutas)], segundos);
        for (const fila of data ?? []) {
          if (fila.path && fila.signedUrl) firmadas.set(fila.path, fila.signedUrl);
        }
      } catch {
        // Sin enlace, el hilo muestra el archivo como no disponible.
      }
      return firmadas;
    },
  };
}
