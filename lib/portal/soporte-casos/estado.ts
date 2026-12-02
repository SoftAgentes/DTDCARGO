/**
 * SDD-0719 §4.7 · El estado que ve el cliente en su caso.
 *
 * No hay columna: se deriva de lo que devuelve `portal_casos_listar` (0574), que ya salta el
 * acuse del sistema al decir cuál fue el último mensaje y si el equipo respondió.
 *
 * | Etiqueta        | Cuándo                                                                 |
 * |-----------------|------------------------------------------------------------------------|
 * | Recibido        | Hilo abierto y el equipo todavía no ha respondido                      |
 * | En revisión     | Chatwoot lo tiene en pendiente, o el último mensaje es del cliente     |
 * |                 | después de una respuesta del equipo                                    |
 * | Te respondimos  | El último mensaje es del equipo y el caso sigue abierto                |
 * | Cerrado         | Hilo resuelto                                                          |
 *
 * Los reclamos anteriores a los casos no tienen hilo: su estado sale del reclamo.
 *
 * PURO.
 */
import { DIAS_PARA_REABRIR } from "./copy";

export type EstadoCaso = "recibido" | "en_revision" | "te_respondimos" | "cerrado";

export type DatosDelCaso = {
  /** `conversations.status` del hilo del caso; null si el reclamo no tiene hilo. */
  hiloEstado: string | null;
  /** Dirección del último mensaje que no es el acuse. */
  ultimoMensajeDir: string | null;
  /** El equipo ya respondió alguna vez (sin contar el acuse). */
  equipoRespondio: boolean;
  /** Estado económico del reclamo (`client_claims.status`). */
  estadoReclamo: string;
};

const RECLAMO_TERMINADO = new Set(["pagado", "resuelto", "rechazado"]);

export function derivarEstado(caso: DatosDelCaso): EstadoCaso {
  if (caso.hiloEstado === null) {
    if (RECLAMO_TERMINADO.has(caso.estadoReclamo)) return "cerrado";
    return caso.estadoReclamo === "reportado" ? "recibido" : "en_revision";
  }
  if (caso.hiloEstado === "resuelto") return "cerrado";
  if (caso.hiloEstado === "pendiente") return "en_revision";
  if (caso.hiloEstado !== "abierto") return "en_revision";
  if (!caso.equipoRespondio) return "recibido";
  return caso.ultimoMensajeDir === "out" ? "te_respondimos" : "en_revision";
}

/** Paso de la línea de avance: 1 Recibido, 2 En revisión, 3 Cerrado. «Te respondimos» es del paso 2. */
export function pasoDeAvance(estado: EstadoCaso): 1 | 2 | 3 {
  if (estado === "recibido") return 1;
  return estado === "cerrado" ? 3 : 2;
}

/**
 * Tono de la etiqueta, que decide su icono: reloj mientras el caso espera al equipo, aviso
 * cuando hay una respuesta por leer y visto bueno al cerrar. El color y el icono nunca van
 * solos: la etiqueta siempre lleva su texto.
 */
export function tonoDelEstado(estado: EstadoCaso): "neutral" | "info" | "success" {
  if (estado === "te_respondimos") return "info";
  return estado === "cerrado" ? "success" : "neutral";
}

export type Reapertura =
  /** No está cerrado: se responde normal. */
  | { tipo: "abierto" }
  /** Cerrado y dentro del plazo (o sin fecha de cierre): responder lo reabre. */
  | { tipo: "reabre"; hasta: string | null }
  /** Cerrado hace más de 7 días: solo queda crear uno nuevo. */
  | { tipo: "fuera_de_plazo" };

/**
 * Qué pasa si el cliente responde. Es lo que se le muestra; la regla que cuenta la aplica
 * `portal_caso_responder` (SC003), con el mismo plazo: 7 días justos todavía entra, y un
 * cerrado sin fecha de cierre se reabre.
 */
export function reapertura(estado: EstadoCaso, cerradoEn: string | null, ahora: Date): Reapertura {
  if (estado !== "cerrado") return { tipo: "abierto" };
  if (!cerradoEn) return { tipo: "reabre", hasta: null };
  const cierre = new Date(cerradoEn).getTime();
  if (!Number.isFinite(cierre)) return { tipo: "reabre", hasta: null };
  const limite = cierre + DIAS_PARA_REABRIR * 24 * 60 * 60 * 1000;
  if (ahora.getTime() > limite) return { tipo: "fuera_de_plazo" };
  return { tipo: "reabre", hasta: new Date(limite).toISOString() };
}

/** Orden de «Mis casos»: los abiertos primero y, dentro de cada grupo, el movimiento más reciente arriba. */
export function ordenarCasos<T extends { estado: EstadoCaso; ultimoMovimiento: string }>(casos: readonly T[]): T[] {
  return [...casos].sort((a, b) => {
    const cerradoA = a.estado === "cerrado" ? 1 : 0;
    const cerradoB = b.estado === "cerrado" ? 1 : 0;
    if (cerradoA !== cerradoB) return cerradoA - cerradoB;
    return (Date.parse(b.ultimoMovimiento) || 0) - (Date.parse(a.ultimoMovimiento) || 0);
  });
}
