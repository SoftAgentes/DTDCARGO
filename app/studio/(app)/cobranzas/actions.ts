/**
 * Server actions del módulo Cobranzas (SDD-0041 + SDD-0068).
 *
 * - registerCollection: registra un cobro sobre una factura (delega en la
 *   lógica de cobro manual de SDD-0488).
 * - registerUnidentifiedPayment: pago SIN referencia (cláusula 7.3) → recibo
 *   sin factura + asiento a la cuenta puente "Fondos por identificar".
 * - identifyPayment: identificación RETROACTIVA de un sin-ref contra una
 *   factura (conserva received_at + reclasifica, decisión #6).
 * - logActivity: registra una gestión de cobranza (contacto/promesa/nota/
 *   recordatorio).
 * - voidReceipt: anula un recibo (revierte saldo + anula sus asientos).
 * - getReceivableHistory: lee recibos + gestiones de una factura (gate de VISTA).
 *
 * Sin Zod: validación con `validate*Input()` propio. Las acciones sensibles
 * (cobro, anular recibo) escriben en entity_audit_log via la lógica compartida
 * (entity_type 'payment_receipt', habilitado en la migración 0079).
 */

"use server";

import { revalidatePath } from "next/cache";
import { consultarConstanciaCobro, identidadDeCobro, leerSaldoCobro, registrarCobroManual } from "@/lib/studio/collections/cobro-manual-servidor";
import type { ClaveCobro, FacturaCobro, IdentidadCobro, IntentoCobro } from "@/lib/studio/collections/cobro-manual-sesion";
import { anularReciboDeCobranza, recuperarAsientoManual } from "@/lib/studio/collections/posteo-manual";
import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { moduleEditDenial, moduleEditGate, moduleViewDenial } from "@/lib/studio/rbac-guard";
import { fireMailEvent } from "@/lib/studio/mail/mail-rule-engine";
import { fmtAmount } from "@/lib/money";
import { receivablesQueue } from "@/lib/studio/payment-queries";
import { todayCaracasISO } from "@/lib/studio/bitacora/dates";
import { contextoDeEnvio } from "@/lib/studio/collections/recordatorios-queries";
import {
  intersectarPedido,
  MOTIVO_LABEL,
  resumirSeleccion,
  seleccionarParaRecordatorio,
} from "@/lib/studio/collections/recordatorios";
import {
  identifyPaymentFor,
  registerUnidentifiedPaymentFor,
} from "@/lib/studio/collections-actions";
import {
  validateActivityInput,
  type ActivityInput,
  type UnidentifiedPaymentInput,
} from "@/lib/studio/payment-types";

export async function registerCollection(identidad: IdentidadCobro, intento: IntentoCobro) {
  const supabase = await createClient();
  const gate = await moduleEditGate(supabase, "collections");
  if (!gate.ok) return { resultado: "rechazo" as const, mensaje: gate.denied, error: gate.denied };
  const result = await registrarCobroManual(supabase, gate, "collections", identidad, intento);
  if ("receipt_id" in result) {
    if (result.posteo === "asentado") revalidatePath("/studio/contabilidad");
    revalidatePath("/studio/cobranzas");
    revalidatePath("/studio/facturacion");
    revalidatePath(`/studio/facturacion/${result.invoice_code}`);
  }
  return result;
}

export async function getManualCollectionIdentity() {
  const supabase = await createClient();
  if (await moduleViewDenial(supabase, "collections")) return null;
  return identidadDeCobro(supabase);
}

export async function getManualCollectionReceipt(identidad: IdentidadCobro, clave: ClaveCobro, factura: FacturaCobro) {
  const supabase = await createClient();
  if (await moduleViewDenial(supabase, "collections")) return null;
  return consultarConstanciaCobro(supabase, "collections", identidad, clave, factura);
}

export async function recoverManualCollectionEntry(identidad: IdentidadCobro, reciboId: string) {
  const supabase = await createClient();
  const gate = await moduleEditGate(supabase, "collections");
  if (!gate.ok) return "sin_permiso" as const;
  const resultado = await recuperarAsientoManual(supabase, gate, "collections", identidad, reciboId);
  if (resultado === "asentado") revalidatePath("/studio/contabilidad");
  return resultado;
}

export async function getManualCollectionBalance(identidad: IdentidadCobro, invoiceId: string) {
  const supabase = await createClient();
  if (await moduleViewDenial(supabase, "collections")) return null;
  return leerSaldoCobro(supabase, identidad, invoiceId);
}

/**
 * Registra un pago que llegó SIN referencia (SDD-0068 #2 · cláusula 7.3):
 * recibo sin factura, snapshots de cliente NULL, asiento a la cuenta puente.
 * Devuelve el primer fieldError aplanado (el drawer valida client-side).
 */
export async function registerUnidentifiedPayment(
  payload: Partial<UnidentifiedPaymentInput>,
): Promise<{ ok?: boolean; error?: string; receiptCode?: string }> {
  const receivedAt = payload?.receivedAt === undefined ? todayCaracasISO() : payload.receivedAt;
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "collections");
  if (denial) return { error: denial };
  const result = await registerUnidentifiedPaymentFor(supabase, { ...payload, receivedAt });

  if (!result.ok) {
    const firstFieldError = result.fieldErrors
      ? Object.values(result.fieldErrors)[0]
      : undefined;
    return {
      error:
        result.error ?? firstFieldError ?? "No se pudo registrar el pago.",
    };
  }

  revalidatePath("/studio/cobranzas");
  return { ok: true, receiptCode: result.receiptCode };
}

/**
 * Identifica un pago sin referencia contra una factura (SDD-0068 #3 ·
 * decisión #6): conserva `received_at` original (imputación retroactiva),
 * aplica el saldo y reclasifica el asiento.
 */
export async function identifyPayment(
  receiptId: string,
  invoiceId: string,
): Promise<{
  ok?: boolean;
  error?: string;
  receiptCode?: string;
  invoiceCode?: string;
  fullyPaid?: boolean;
}> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "collections");
  if (denial) return { error: denial };
  const result = await identifyPaymentFor(supabase, receiptId, invoiceId);
  if (!result.ok) return { error: result.error };

  revalidatePath("/studio/cobranzas");
  revalidatePath("/studio/facturacion");
  return {
    ok: true,
    receiptCode: result.receiptCode,
    invoiceCode: result.invoiceCode,
    fullyPaid: result.fullyPaid,
  };
}

/**
 * Registra una gestión de cobranza (log liviano). El stage de la cola se
 * deriva de estas gestiones + saldo/vencimiento, no se persiste como estado.
 */
export async function logActivity(
  invoiceId: string,
  raw: Partial<ActivityInput>,
): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "collections");
  if (denial) return { error: denial };

  const { input, fieldErrors } = validateActivityInput(raw);
  if (fieldErrors) {
    const first = Object.values(fieldErrors)[0];
    return { error: first ?? "Datos de gestión inválidos." };
  }

  // Resolver tenant del usuario logueado (RLS) + validar que la factura existe.
  const { data: link } = await supabase
    .from("user_tenants")
    .select("tenant_id")
    .maybeSingle<{ tenant_id: string }>();
  if (!link?.tenant_id) return { error: "No se pudo resolver el tenant." };

  const { data: inv } = await supabase
    .from("invoices")
    .select("id")
    .eq("id", invoiceId)
    .maybeSingle<{ id: string }>();
  if (!inv) return { error: "Factura no encontrada." };

  const { data: user } = await supabase.auth.getUser();

  const { error } = await supabase.from("collection_activities").insert({
    tenant_id: link.tenant_id,
    invoice_id: invoiceId,
    kind: input!.kind,
    promised_amount: input!.promisedAmount,
    promised_date: input!.promisedDate,
    next_followup: input!.nextFollowup,
    body: input!.body,
    created_by: user.user?.id ?? null,
  });
  if (error) return { error: `No se pudo registrar la gestión: ${error.message}` };

  revalidatePath("/studio/cobranzas");
  return { ok: true };
}

/** Anula un recibo: revierte saldo de la factura + anula su asiento. */
export async function voidReceipt(
  receiptId: string,
  reason: string,
): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "collections");
  if (denial) return { error: denial };
  const r = await anularReciboDeCobranza(supabase, receiptId, reason);
  if (!r.ok) return { error: r.error };

  revalidatePath("/studio/cobranzas");
  revalidatePath("/studio/facturacion");
  revalidatePath("/studio/contabilidad");
  return { ok: true };
}

/**
 * Lee los recibos + gestiones de una factura (para el historial del drawer).
 * Devuelve datos serializables (el drawer es client).
 *
 * Gate de VISTA (SDD-0497): gemelo exacto del `getBillHistory` de Tesorería que
 * cerró SDD-0494. Era la única de las ocho acciones de este archivo sin gate,
 * mientras las otras siete llaman `moduleEditDenial(supabase, "collections")`.
 * El `requireModuleView("collections")` del layout protege la PÁGINA, no esta
 * action —endpoint invocable directo, SDD-0085 §Seguridad—. Antes de la 0528 la
 * RLS no compensaba: `payment_receipts_team_select` (0470:186-191) sólo
 * comparaba `tenant_id`, y cualquier miembro del tenant leía monto, fecha,
 * método y banco de los cobros. Desde la 0528 (SDD-0624) los recibos los lee
 * `payment_receipts_money_select` (tenant + `studio_can_read_money()`), pero
 * `"collection_activities by tenant"` (0079:151-155) sigue comparando sólo
 * `tenant_id`, y la base puede no tener la 0528 todavía: el candado se queda.
 *
 * Es el de VISTA, no el de edición: no muta nada, pero expone dinero.
 */
export async function getReceivableHistory(invoiceId: string): Promise<{
  receipts: import("@/lib/studio/payment-types").PaymentReceipt[];
  activities: import("@/lib/studio/payment-types").CollectionActivity[];
  error?: string;
}> {
  const supabase = await createClient();
  const denial = await moduleViewDenial(supabase, "collections");
  if (denial) return { receipts: [], activities: [], error: denial };
  const { listReceipts, listActivities } = await import(
    "@/lib/studio/payment-queries"
  );
  const [receipts, activities] = await Promise.all([
    listReceipts(supabase, { invoiceId }),
    listActivities(supabase, invoiceId),
  ]);
  return { receipts, activities };
}

/**
 * SDD-0630 · Reportes de pago del portal sin revisar de una factura, para el
 * aviso del cobro. Misma puerta de VISTA que el historial. null = no se pudo leer.
 */
export async function getPendingPaymentReports(invoiceId: string): Promise<{
  pending: import("@/lib/studio/payment-queries").PendingReportsSummary | null;
  error?: string;
}> {
  const supabase = await createClient();
  const denial = await moduleViewDenial(supabase, "collections");
  if (denial) return { pending: null, error: denial };
  const { pendingReportsForInvoice } = await import("@/lib/studio/payment-queries");
  return { pending: await pendingReportsForInvoice(supabase, invoiceId) };
}

// ─────────────────────────────────────────────────────────────
// SDD-0306 · Recordatorio de cobranza
//
// 🔴 DOS acciones, no una, y la separación ES la seguridad:
//
//   · `previewRecordatorios()` NO manda nada. Devuelve a quién se le
//     escribiría y —lo más importante— a quién no y por qué.
//   · `enviarRecordatorios(codes)` manda, y exige la lista explícita.
//
// Nunca hay un botón que mande «a los vencidos» sin que una persona haya visto
// antes la lista. Un recordatorio de cobranza incomoda a un cliente que paga.
// ─────────────────────────────────────────────────────────────

export type PreviewRecordatorios = {
  error?: string;
  resumen?: string;
  aEnviar?: {
    code: string;
    markbox: string;
    clientName: string;
    balance: number;
    currency: string;
    daysOverdue: number | null;
  }[];
  omitidos?: { code: string; markbox: string; motivo: string }[];
};

/** Qué pasaría si se mandaran los recordatorios hoy. No manda nada. */
export async function previewRecordatorios(): Promise<PreviewRecordatorios> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "collections");
  if (denial) return { error: denial };

  try {
    // SDD-0558: la fecha de Caracas, la misma de la cola y de la 0492.
    const hoy = todayCaracasISO();
    const cola = await receivablesQueue(supabase, hoy);
    const ctx = await contextoDeEnvio(supabase, cola);
    const sel = seleccionarParaRecordatorio(cola, hoy, ctx);

    return {
      resumen: resumirSeleccion(sel),
      aEnviar: sel.aEnviar.map((r) => ({
        code: r.invoice.invoice_code,
        markbox: r.invoice.client_markbox,
        clientName: r.invoice.client_name,
        balance: r.balance,
        currency: r.invoice.currency,
        daysOverdue: r.daysOverdue,
      })),
      omitidos: sel.omitidos.map((o) => ({
        code: o.code,
        markbox: o.markbox,
        motivo: MOTIVO_LABEL[o.motivo],
      })),
    };
  } catch (e) {
    console.error("[previewRecordatorios]", e);
    return { error: "No se pudo calcular la lista de recordatorios." };
  }
}

/**
 * Manda el recordatorio de las facturas indicadas.
 *
 * 🔴 **La selección se vuelve a calcular en el servidor y se INTERSECTA con lo
 * que pidió el cliente.** La lista que llega sólo puede ACOTAR, nunca ampliar:
 * si viniera un código que hoy no corresponde —porque ya pagó, porque prometió
 * pagar, porque marcó spam— se descarta acá aunque el navegador lo mande.
 * Confiar en la lista del cliente sería un vector para escribirle a cualquiera.
 *
 * Como en SDD-0305, `fireMailEvent` no envía si el tenant no tiene una regla
 * activa para `invoice_overdue`: mientras no se configure en Studio › Mailing,
 * esto no saca ningún correo.
 */
export async function enviarRecordatorios(
  codes: string[],
): Promise<{ ok?: boolean; error?: string; enviados?: number; descartados?: number }> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "collections");
  if (denial) return { error: denial };

  const pedidos = new Set((codes ?? []).filter((c) => typeof c === "string"));
  if (pedidos.size === 0) return { error: "No se indicó ninguna factura." };

  try {
    // SDD-0558: la fecha de Caracas, la misma de la cola y de la 0492.
    const hoy = todayCaracasISO();
    const cola = await receivablesQueue(supabase, hoy);
    const ctx = await contextoDeEnvio(supabase, cola);
    const { aEnviar } = seleccionarParaRecordatorio(cola, hoy, ctx);

    const permitidos = intersectarPedido(aEnviar, [...pedidos]);
    const descartados = pedidos.size - permitidos.length;

    const admin = createAdminClient();
    let enviados = 0;
    for (const r of permitidos) {
      try {
        await fireMailEvent(admin, r.invoice.tenant_id, {
          event: "invoice_overdue",
          vars: {
            customer_name: r.invoice.client_name || "cliente",
            invoice_code: r.invoice.invoice_code,
            markbox: r.invoice.client_markbox,
            due_date: (r.invoice.due_date ?? "").slice(0, 10) || "—",
            days_overdue: String(r.daysOverdue ?? 0),
            // SDD-0687 fase 5b: el correo lo lee el cliente, `1.234,50`.
            total_usd: fmtAmount(r.balance),
          },
          clientMarkbox: r.invoice.client_markbox,
          clientName: r.invoice.client_name,
          sourceRef: { kind: "invoice", id: r.invoice.id },
        });
        enviados += 1;
      } catch (e) {
        console.error(`[enviarRecordatorios] ${r.invoice.invoice_code}`, e);
      }
    }

    revalidatePath("/studio/cobranzas");
    return { ok: true, enviados, descartados };
  } catch (e) {
    console.error("[enviarRecordatorios]", e);
    return { error: "No se pudieron enviar los recordatorios." };
  }
}
