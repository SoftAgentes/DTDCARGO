"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/db/server";
import { moduleEditGate, moduleViewDenial } from "@/lib/studio/rbac-guard";
import { retryPurchaseOrderPosting } from "@/lib/studio/purchase-orders/actions";
import {
  errorPagoPrevio, esId, leerContexto, leerSolicitud, parametrosSolicitud, textoRequerido,
  type ContextoPrevio, type DecisionPrevia, type PedidoPrevio,
  type RespuestaPrevia, type SolicitudPrevia,
} from "@/lib/studio/treasury/pagos-previos";

type Cliente = Awaited<ReturnType<typeof createClient>>;
type Resultado = RespuestaPrevia<SolicitudPrevia>;
type Lista = { rows: SolicitudPrevia[]; siguiente: boolean };

const REVISION = "No pudimos verificar el estado de la compra. Vuelve a consultar antes de pagar.";
const SIN_LISTA = "No se pudo consultar el seguimiento. Intenta actualizarlo.";
const SIN_ACCESO = "Tu acceso no permite realizar esta acción en Tesorería.";
const SIN_CONFIRMAR = "No pudimos confirmar el resultado. Consulta el mismo intento en Pagos previos.";
const ASIENTO_PENDIENTE = "El pago ya está registrado. Revisa su asiento en Pagos previos sin volver a pagar.";
const POR_PAGINA = 20;

function actualizar() {
  revalidatePath("/studio/tesoreria");
  revalidatePath("/studio/contabilidad");
}

function falla(error: string, incierto = false) {
  return { ok: false, error, incierto } as const;
}

async function permiso(db: Cliente) {
  const gate = await moduleEditGate(db, "treasury");
  return gate.ok && (gate.role === "admin" || gate.role === "accounting") ? gate : null;
}

export async function contextoPagoPrevio(billId: string): Promise<RespuestaPrevia<ContextoPrevio>> {
  if (!esId(billId)) return falla(REVISION);
  const db = await createClient();
  if (!await permiso(db)) return falla(SIN_ACCESO);
  try {
    const { data, error } = await db.rpc("purchase_payment_context", { p_bill_id: billId });
    const row = !error && leerContexto(data);
    return row ? { ok: true, data: row } : falla(REVISION);
  } catch {
    return falla(REVISION);
  }
}

async function leerLista(db: Cliente, pagina: number, intento: string | null, pendientes = false, billId: string | null = null): Promise<RespuestaPrevia<Lista>> {
  try {
    // Una fila extra determina si hay otra página. La lista proviene del historial
    // de solicitudes, independiente de la cola de CxP pendientes.
    const { data, error } = await db.rpc("list_purchase_payment_requests", {
      p_bill_id: billId, p_attempt_id: intento, p_pending_only: pendientes,
      p_offset: pagina * POR_PAGINA, p_limit: intento ? 1 : POR_PAGINA + 1,
    });
    if (error || !Array.isArray(data) || data.length > (intento ? 1 : POR_PAGINA + 1)) return falla(SIN_LISTA);
    const rows: SolicitudPrevia[] = [];
    for (const item of data) {
      const row = leerSolicitud(item, intento !== null);
      if (!row || (intento && row.attempt_id !== intento) || (billId && row.bill_id !== billId)) return falla(SIN_LISTA);
      rows.push(row);
    }
    return { ok: true, data: { rows: rows.slice(0, POR_PAGINA), siguiente: rows.length > POR_PAGINA } };
  } catch {
    return falla(SIN_LISTA);
  }
}

export async function listarPagosPrevios(pagina: number, pendientes = false, billId: string | null = null): Promise<RespuestaPrevia<Lista>> {
  if (billId !== null && !esId(billId)) return falla(SIN_LISTA);
  if (typeof pendientes !== "boolean" || !Number.isSafeInteger(pagina) || pagina < 0 || pagina * POR_PAGINA > 2147483647) return falla(SIN_LISTA);
  const db = await createClient();
  const denial = await moduleViewDenial(db, "treasury");
  if (denial) return falla(denial);
  return leerLista(db, pagina, null, pendientes, billId);
}

async function consultar(db: Cliente, intento: string): Promise<Resultado> {
  const res = await leerLista(db, 0, intento);
  if (!res.ok) return res;
  const row = res.data.rows[0];
  return row ? { ok: true, data: row } : falla("Aún no encontramos la solicitud. Vuelve a consultar.");
}

/** Solo lectura ante pérdida de respuesta. Nunca genera otra orden. */
export async function consultarPagoPrevio(intento: string): Promise<Resultado> {
  if (!esId(intento)) return falla(SIN_LISTA);
  const db = await createClient();
  const denial = await moduleViewDenial(db, "treasury");
  if (denial) return falla(denial);
  return consultar(db, intento);
}

export async function solicitarPagoPrevio(pedido: PedidoPrevio): Promise<Resultado> {
  const args = parametrosSolicitud(pedido);
  if (!args) return falla("Revisa la fecha, el importe, la cuenta, el motivo y la referencia del soporte.");
  const db = await createClient();
  if (!await permiso(db)) return falla(SIN_ACCESO);
  try {
    const { data, error } = await db.rpc("request_purchase_payment", args);
    const row = !error && leerSolicitud(data);
    if (row && row.bill_id === args.p_bill_id && row.attempt_id === args.p_attempt_id) {
      actualizar();
      return { ok: true, data: row };
    }
    const mensaje = errorPagoPrevio(error);
    if (mensaje) return falla(mensaje);
  } catch { /* El servidor pudo confirmar la solicitud. Conservar su clave. */ }
  return falla(SIN_CONFIRMAR, true);
}

export async function decidirPagoPrevio(intento: string, decision: DecisionPrevia, motivo: string): Promise<Resultado> {
  if (!esId(intento) || !["approved", "rejected", "revoked"].includes(decision) || !textoRequerido(motivo)) {
    return falla("Selecciona una decisión y escribe su motivo, hasta 500 caracteres.");
  }
  const db = await createClient();
  const gate = await permiso(db);
  if (gate?.role !== "admin") return falla(SIN_ACCESO);
  try {
    const { data, error } = await db.rpc("decide_purchase_payment", {
      p_attempt_id: intento, p_decision: decision, p_reason: motivo.trim(),
    });
    const row = !error && leerSolicitud(data);
    if (row && row.attempt_id === intento && row.status === decision) {
      actualizar();
      return { ok: true, data: row };
    }
    const mensaje = errorPagoPrevio(error);
    if (mensaje) return falla(mensaje);
  } catch { /* Se consulta la decisión antes de volver a decidir. */ }
  return falla(SIN_CONFIRMAR, true);
}

async function contabilizarOrden(db: Cliente, row: SolicitudPrevia): Promise<Resultado> {
  try {
    const { data, error } = await db.rpc("post_purchase_payment", { p_attempt_id: row.attempt_id });
    const posted = !error && leerSolicitud(data);
    if (posted && posted.attempt_id === row.attempt_id && posted.status === "paid" &&
        posted.payment_id === row.payment_id && posted.payment_state === "linked") {
      return { ok: true, data: posted };
    }
  } catch { /* La OP está confirmada aunque se pierda el acuse del asiento. */ }
  return { ok: true, data: row, aviso: ASIENTO_PENDIENTE };
}

export async function ejecutarPagoPrevio(intento: string): Promise<Resultado> {
  if (!esId(intento)) return falla("Identificador de solicitud inválido.");
  const db = await createClient();
  if (!await permiso(db)) return falla(SIN_ACCESO);
  try {
    const { data, error } = await db.rpc("execute_purchase_payment", { p_attempt_id: intento });
    const row = !error && leerSolicitud(data);
    if (row && row.attempt_id === intento && row.status === "paid") {
      const result = row.payment_status === "active" && row.payment_state === "pending"
        ? await contabilizarOrden(db, row) : { ok: true as const, data: row };
      actualizar();
      return result;
    }
    const mensaje = errorPagoPrevio(error);
    if (mensaje) return falla(mensaje);
  } catch { /* Una respuesta perdida se recupera por intento, nunca por importe. */ }
  const recovered = await consultar(db, intento);
  if (recovered.ok && recovered.data.status === "paid") {
    actualizar();
    return { ...recovered, aviso: "Recuperamos la orden de pago registrada. Verifica los dos asientos." };
  }
  return falla(SIN_CONFIRMAR, true);
}

/** Reintenta solo el asiento solicitado, conservando la OP y la referencia de la deuda. */
export async function regularizarPagoPrevio(intento: string, destino: "bill" | "payment"): Promise<Resultado> {
  if (!esId(intento) || (destino !== "bill" && destino !== "payment")) return falla(SIN_LISTA);
  const db = await createClient();
  if (!await permiso(db)) return falla(SIN_ACCESO);
  const actual = await consultar(db, intento);
  if (!actual.ok) return actual;
  const row = actual.data;
  if (row.status !== "paid") return falla("Primero verifica la orden de pago registrada.");
  if (destino === "payment") {
    if (!row.can_post || row.payment_state !== "pending" || row.payment_status !== "active") return actual;
    const result = await contabilizarOrden(db, row);
    actualizar();
    return result;
  }
  if (row.bill_state !== "pending") return actual;
  // La acción de Compras vuelve a comprobar permiso y vínculo de la OC con la CxP.
  const posted = await retryPurchaseOrderPosting(row.order_id, row.bill_id);
  if (posted.outcome === "pending") return falla(posted.message);
  return consultar(db, intento);
}
