import type { SupabaseClient } from "@supabase/supabase-js";
import { postCollectionReceiptEntry } from "@/lib/studio/collections-actions";
import { computeBalance, type InvoiceCurrency } from "@/lib/studio/invoice-types";
import { validatePaymentInput, type PayerRelation } from "@/lib/studio/payment-types";
import { getStudioAccess, type StudioGateAllowed } from "@/lib/studio/rbac-guard";
import {
  comprobarConstancia,
  uuidCobroValido,
  type ClaveCobro,
  type FacturaCobro,
  type IdentidadCobro,
  type IntentoCobro,
  type ModuloCobro,
} from "./cobro-manual-sesion";

const rechazos: Record<string, string> = {
  PAYMENT_FORBIDDEN: "Tu rol no puede registrar cobros.",
  PAYMENT_INPUT: "Revisa los datos del cobro.",
  PAYMENT_INVOICE_NOT_FOUND: "Factura no encontrada.",
  PAYMENT_STATE: "Solo se pueden registrar cobros en facturas emitidas o parciales.",
  PAYMENT_INVOICE_PAID: "La factura ya está pagada. Actualiza la página.",
  PAYMENT_EXCEEDS_BALANCE: "El monto supera el saldo vigente. Actualiza la factura y revisa el monto.",
  PAYMENT_CURRENCY: "La unidad del cobro ya no coincide con la factura. Actualiza la página.",
  PAYMENT_CASH_ACCOUNT: "Elige una cuenta de caja o banco habilitada para registrar el cobro.",
  PAYMENT_FX_NOT_EXACT: "El monto no puede aplicarse exactamente con la tasa de la factura. Revisa el monto.",
};

const rechazo = (mensaje: string) => ({ resultado: "rechazo" as const, mensaje });
const incierto = { resultado: "incierto" as const };

/** El caller ya aplicó la vista de su módulo. La identidad siempre sale de la sesión. */
export async function identidadDeCobro(supabase: SupabaseClient): Promise<IdentidadCobro | null> {
  const { userId, tenantId } = await getStudioAccess(supabase);
  return userId && tenantId ? { actor: userId, tenant: tenantId } : null;
}

export async function registrarCobroManual(
  supabase: SupabaseClient, gate: StudioGateAllowed, modulo: ModuloCobro, identidad: IdentidadCobro, intento: IntentoCobro,
) {
  // Si una pestaña antigua alcanza esta acción, su formulario lee «error».
  // La forma anterior enviaba el ID de factura como primer argumento.
  if (typeof identidad === "string") {
    return { ...incierto, error: "Esta pantalla de cobro debe actualizarse. Recarga y revisa el historial antes de confirmar otro cobro." };
  }
  if (gate.userId !== identidad?.actor || gate.tenantId !== identidad?.tenant) return incierto;
  if (intento?.clave?.version !== 1 || !uuidCobroValido(intento.clave.id) || !uuidCobroValido(intento.factura?.id)) {
    return rechazo("Vuelve a abrir la factura para confirmar el cobro.");
  }
  const d = intento.datos;
  if (!d?.fecha || (d.unidad !== "USD" && d.unidad !== "original")) {
    return rechazo("Revisa la fecha y la unidad del cobro.");
  }
  // El saldo y la conversión se validan bajo lock para un intento nuevo. Un
  // replay debe alcanzar la RPC aunque la factura ya esté pagada.
  const { input, fieldErrors } = validatePaymentInput({
    amount: Number(d.monto), cashAccountId: d.cuenta, receivedAt: d.fecha,
    method: d.metodo as Parameters<typeof validatePaymentInput>[0]["method"],
    reference: d.referencia, notes: d.notas, payerKind: d.pagador, payerName: d.nombre,
    payerRelation: d.relacion as PayerRelation | null, licitDeclared: d.licitud,
  }, Number.POSITIVE_INFINITY);
  if (!input || !uuidCobroValido(input.cashAccountId)) {
    return rechazo(Object.values(fieldErrors ?? {})[0] ?? "Elige la cuenta de caja o banco del cobro.");
  }
  const factura = await leerFactura(supabase, gate.tenantId, intento.factura.id);
  if (!factura || factura.invoice_code !== intento.factura.codigo) return incierto;

  const { data, error } = await supabase.rpc("registrar_cobro_manual_idempotente", {
    p_module: modulo, p_request_id: intento.clave.id, p_invoice_id: factura.id,
    p_amount: input.amount, p_amount_unit: d.unidad, p_cash_account_id: input.cashAccountId,
    p_method: input.method, p_received_at: input.receivedAt, p_reference: input.reference,
    p_notes: input.notes, p_payer_kind: input.payerKind, p_payer_name: input.payerName,
    p_payer_relation: input.payerRelation, p_licit_declared: input.licitDeclared,
  });
  if (error) {
    // Un conflicto, fallo de catálogo o transporte puede ocultar un recibo ya confirmado.
    const mensaje = Object.hasOwn(rechazos, error.message) ? rechazos[error.message] : null;
    return mensaje ? rechazo(mensaje) : incierto;
  }
  const recibo = comprobarConstancia(data, intento.clave, intento.factura);
  const replayed = data?.replayed;
  if (!recibo || typeof replayed !== "boolean") return incierto;
  if (!replayed) {
    const amount = Number(data.amount);
    if (recibo.estado !== "active" || data.tenant_id !== gate.tenantId ||
        data.cash_account_id !== input.cashAccountId || data.received_at !== input.receivedAt ||
        data.currency !== factura.currency || !Number.isFinite(amount) || amount <= 0) return incierto;
    await postCollectionReceiptEntry(supabase, {
      tenantId: gate.tenantId, receiptId: recibo.id, receiptCode: recibo.codigo,
      cashAccountId: input.cashAccountId, amount, currency: data.currency,
      fxRate: data.fx_rate ?? null, entryDate: input.receivedAt,
    });
  }
  return {
    request_id: intento.clave.id, invoice_id: factura.id, invoice_code: factura.invoice_code,
    receipt_id: recibo.id, receipt_code: recibo.codigo, receipt_state: recibo.estado, replayed,
  };
}

export async function consultarConstanciaCobro(
  supabase: SupabaseClient, modulo: ModuloCobro, identidad: IdentidadCobro, clave: ClaveCobro, factura: FacturaCobro,
) {
  const actual = await identidadDeCobro(supabase);
  if (!mismaIdentidad(actual, identidad) || clave?.version !== 1 ||
      !uuidCobroValido(clave.id) || !uuidCobroValido(factura?.id)) return null;
  const { data, error } = await supabase.rpc("constancia_cobro_manual", {
    p_module: modulo, p_request_id: clave.id, p_invoice_id: factura.id,
  }, { get: true });
  const recibo = !error && comprobarConstancia(data, clave, factura);
  return recibo ? {
    request_id: clave.id, invoice_id: factura.id, invoice_code: factura.codigo,
    receipt_id: recibo.id, receipt_code: recibo.codigo, receipt_state: recibo.estado,
  } : null;
}

function mismaIdentidad(actual: IdentidadCobro | null, esperada: IdentidadCobro | null): actual is IdentidadCobro {
  return actual !== null && actual.actor === esperada?.actor && actual.tenant === esperada.tenant;
}

async function leerFactura(supabase: SupabaseClient, tenant: string, id: string) {
  const { data, error } = await supabase.from("invoices")
    .select("id, invoice_code, currency, total_amount, paid_amount, fx_rate")
    .eq("tenant_id", tenant).eq("id", id).is("deleted_at", null)
    .maybeSingle<{ id: string; invoice_code: string; currency: InvoiceCurrency; total_amount: number; paid_amount: number; fx_rate: number | null }>();
  return error ? null : data;
}

export async function leerSaldoCobro(
  supabase: SupabaseClient, identidad: IdentidadCobro, invoiceId: string,
) {
  const actual = await identidadDeCobro(supabase);
  if (!mismaIdentidad(actual, identidad) || !uuidCobroValido(invoiceId)) return null;
  const factura = await leerFactura(supabase, actual.tenant, invoiceId);
  return factura && {
    factura: { id: factura.id, codigo: factura.invoice_code },
    saldo: Math.max(computeBalance(factura), 0), moneda: factura.currency, tasa: factura.fx_rate,
  };
}
