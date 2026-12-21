/**
 * Server actions del módulo Tesorería (SDD-0044).
 *
 * - createSupplier / updateSupplier: alta/edición de proveedor-lite (PRV-NNNN).
 * - createBill: crea la CxP + asiento de causación (delega en createBillFor).
 * - voidBill: anula una CxP sin pagos (status anulada + anula su asiento).
 * - registerPayment: registra el pago (orden OP- + saldo + asiento del pago).
 * - voidPayment: anula una orden de pago (revierte saldo + anula su asiento).
 * - getBillHistory: lee los pagos de una CxP (para el historial del drawer).
 * - getPayableForBill: abre una CxP en consulta desde el tab «Pagos» (0494).
 * - linkBillCost: liga una CxP a contenedor/embarque (SDD-0631).
 *
 * Sin Zod: validación con `validate*Input()` propio. Las mutaciones financieras
 * se auditan atómicamente mediante los triggers de dominio D2 (SDD-0174).
 */

"use server";

import { revalidatePath } from "next/cache";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { createClient } from "@/lib/db/server";
import { moduleEditDenial, moduleViewDenial } from "@/lib/studio/rbac-guard";
import {
  createBillFor,
  linkBillCostFor,
  registerPaymentFor,
  voidBillFor,
  voidPaymentFor,
} from "@/lib/studio/treasury/treasury-actions";
import { findNationalSupplierTaxMatches } from "@/lib/studio/treasury/supplier-queries";
import { isExpenseAccount } from "@/lib/studio/treasury/bill-queries";
import { supplierPaymentCashAccountAvailable } from "@/lib/studio/treasury/payment-account";
import type { Payable, SupplierPaymentView } from "@/lib/studio/treasury/bill-queries";
import {
  normalizeSupplierTaxId,
  validateSupplierInput,
  type BillInput,
  type Supplier,
  type SupplierActionState,
  type SupplierInput,
  type SupplierPaymentInput,
} from "@/lib/studio/treasury/types";

// ── Proveedores ────────────────────────────────────────────────

/**
 * Defensa: la cuenta de gasto por defecto debe ser de costo/gasto y postable.
 * Usa el MISMO criterio `isExpenseAccount` que el dropdown del drawer y la
 * imputación de la CxP (qbo_type COGS/Expense o code 5./6. + postable), para que
 * lo que el usuario puede elegir coincida con lo que se valida. RLS ya restringe
 * `accounts` al tenant; el posteo (bill-posting) revalida en uso. Devuelve un
 * mensaje de error, o null si la cuenta es válida (o no se eligió ninguna).
 */
async function validateDefaultExpenseAccount(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  accountId: string | null,
): Promise<string | null> {
  if (!accountId) return null;
  const { data, error } = await supabase
    .from("accounts")
    .select("code, qbo_type, is_postable")
    .eq("id", accountId)
    .eq("tenant_id", tenantId)
    .maybeSingle<{
      code: string;
      qbo_type: string | null;
      is_postable: boolean;
    }>();
  if (error) return "No se pudo validar la cuenta de gasto.";
  if (!data) return "La cuenta de gasto no existe o no es de tu organización.";
  if (!isExpenseAccount(data)) {
    return "La cuenta por defecto debe ser de costo o gasto (postable).";
  }
  return null;
}

type SupplierOrigin = Pick<Supplier, "id" | "country" | "type" | "tax_id">;
type SupplierClient = Awaited<ReturnType<typeof createClient>>;

async function supplierTenant(supabase: SupplierClient): Promise<string | null> {
  const { data, error } = await supabase.rpc("get_user_tenant_id");
  return !error && typeof data === "string" && data ? data : null;
}

function sameNationalTaxId(input: SupplierInput, original: SupplierOrigin): boolean {
  return input.country === "VE" && original.country.trim().toUpperCase() === "VE"
    && normalizeSupplierTaxId(input.taxId) === normalizeSupplierTaxId(original.tax_id);
}

async function validateNationalSupplier(
  supabase: SupplierClient,
  tenantId: string,
  input: SupplierInput,
  original?: SupplierOrigin,
): Promise<SupplierActionState | null> {
  if (input.country !== "VE") return null;

  const retainedLegacyType = original?.country.trim().toUpperCase() === "VE" && original.type === "proveedor_cn";
  if (input.type === "proveedor_cn" && !retainedLegacyType) {
    return { error: "Elige un tipo de proveedor para Venezuela." };
  }

  const rif = normalizeSupplierTaxId(input.taxId);
  if (!rif || (original && sameNationalTaxId(input, original))) return null;

  try {
    const matches = await findNationalSupplierTaxMatches(supabase, tenantId, rif, original?.id);
    if (matches.length === 0) return null;
    if (matches.length > 1) {
      return { fieldErrors: { taxId: "Este RIF figura en varias fichas. Revisa el catálogo antes de continuar." } };
    }
    const [match] = matches;
    const taxId = match.deleted_at
      ? `El RIF figura en el proveedor archivado ${match.supplier_code}. Revisa esa ficha antes de continuar.`
      : `Este RIF ya corresponde a ${match.supplier_code}. Usa el proveedor existente.`;
    return { fieldErrors: { taxId } };
  } catch {
    return { error: "No pudimos comprobar el RIF. Se conservaron tus datos. Intenta de nuevo." };
  }
}

export async function createSupplier(
  raw: Partial<SupplierInput>,
): Promise<SupplierActionState> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "treasury");
  if (denial) return { error: denial };

  const { input, fieldErrors } = validateSupplierInput(raw);
  if (fieldErrors) {
    const first = Object.values(fieldErrors)[0];
    return { error: first ?? "Datos del proveedor inválidos." };
  }

  const tenantId = await supplierTenant(supabase);
  if (!tenantId) return { error: "No se pudo resolver tu organización." };

  const nationalError = await validateNationalSupplier(supabase, tenantId, input!);
  if (nationalError) return nationalError;

  const acctErr = await validateDefaultExpenseAccount(supabase, tenantId, input!.defaultExpenseAccountId);
  if (acctErr) return { error: acctErr };

  const { data: codeData, error: codeErr } = await supabase.rpc(
    "next_supplier_code",
    { p_tenant_id: tenantId },
  );
  if (codeErr || !codeData) {
    return { error: "No se pudo generar el código del proveedor." };
  }
  const supplierCode = String(codeData);

  const { data: inserted, error } = await supabase
    .from("suppliers")
    .insert({
      tenant_id: tenantId,
      supplier_code: supplierCode,
      name: input!.name,
      name_cn: input!.nameCn,
      type: input!.type,
      country: input!.country,
      default_currency: input!.defaultCurrency,
      payment_channel: input!.paymentChannel,
      contact_name: input!.contactName,
      contact_phone: input!.contactPhone,
      contact_email: input!.contactEmail,
      tax_id: input!.taxId,
      notes: input!.notes,
      default_expense_account_id: input!.defaultExpenseAccountId,
    })
    .select("id")
    .single();
  if (error || !inserted) {
    return { error: `No se pudo crear el proveedor: ${error?.message}` };
  }

  revalidatePath("/studio/tesoreria");
  return { ok: true, supplierCode };
}

export async function updateSupplier(
  supplierId: string,
  raw: Partial<SupplierInput>,
): Promise<SupplierActionState> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "treasury");
  if (denial) return { error: denial };

  const { input, fieldErrors } = validateSupplierInput(raw);
  if (fieldErrors) {
    const first = Object.values(fieldErrors)[0];
    return { error: first ?? "Datos del proveedor inválidos." };
  }

  const tenantId = await supplierTenant(supabase);
  if (!tenantId) return { error: "No se pudo resolver tu organización." };

  const { data: original, error: readError } = await supabase.from("suppliers")
    .select("id, country, type, tax_id")
    .eq("id", supplierId).eq("tenant_id", tenantId).is("deleted_at", null)
    .maybeSingle<SupplierOrigin>();
  if (readError || !original) return { error: "No pudimos consultar un proveedor activo de tu organización." };

  const nationalError = await validateNationalSupplier(supabase, tenantId, input!, original);
  if (nationalError) return nationalError;

  const acctErr = await validateDefaultExpenseAccount(supabase, tenantId, input!.defaultExpenseAccountId);
  if (acctErr) return { error: acctErr };

  const { data: updated, error } = await supabase
    .from("suppliers")
    .update({
      name: input!.name,
      name_cn: input!.nameCn,
      type: input!.type,
      country: input!.country,
      default_currency: input!.defaultCurrency,
      payment_channel: input!.paymentChannel,
      contact_name: input!.contactName,
      contact_phone: input!.contactPhone,
      contact_email: input!.contactEmail,
      ...(sameNationalTaxId(input!, original) ? {} : { tax_id: input!.taxId }),
      ...(raw.notes === undefined ? {} : { notes: input!.notes }),
      default_expense_account_id: input!.defaultExpenseAccountId,
    })
    .eq("id", supplierId).eq("tenant_id", tenantId).is("deleted_at", null)
    .select("id").maybeSingle();
  if (error || !updated) return { error: "No se pudieron guardar los cambios del proveedor." };

  revalidatePath("/studio/tesoreria");
  return { ok: true };
}

// ── CxP ────────────────────────────────────────────────────────

export async function createBill(
  raw: Partial<BillInput>,
): Promise<{
  ok?: boolean;
  error?: string;
  /** El error de cada campo, para mostrarlo debajo de él (p. ej. la tasa). */
  fieldErrors?: Partial<Record<keyof BillInput, string>>;
  billCode?: string;
}> {
  const issueDate = raw?.issueDate === undefined ? fechaCaracas() : raw.issueDate;
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "treasury");
  if (denial) return { error: denial };
  const result = await createBillFor(supabase, { ...raw, issueDate });
  if (!result.ok) {
    const firstFieldError = result.fieldErrors
      ? Object.values(result.fieldErrors)[0]
      : undefined;
    return {
      error: result.error ?? firstFieldError ?? "No se pudo crear la CxP.",
      ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
    };
  }
  revalidatePath("/studio/tesoreria");
  revalidatePath("/studio/contabilidad");
  revalidatePath("/studio/costing");
  return { ok: true, billCode: result.billCode };
}

/**
 * SDD-0631: liga, cambia o quita el contenedor/embarque de una CxP. El costo
 * cambia de embarque en Costing; el asiento y el saldo no se tocan.
 */
export async function linkBillCost(
  billId: string,
  link: { consolidationId: string | null; shipmentId: string | null; costCategory: string | null },
): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "treasury");
  if (denial) return { error: denial };
  const r = await linkBillCostFor(supabase, billId, link);
  if (!r.ok) return { error: r.error };
  revalidatePath("/studio/tesoreria");
  revalidatePath("/studio/costing");
  return { ok: true };
}

export async function voidBill(
  billId: string,
  reason: string,
): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "treasury");
  if (denial) return { error: denial };
  const r = await voidBillFor(supabase, billId, reason);
  if (!r.ok) return { error: r.error };
  revalidatePath("/studio/tesoreria");
  revalidatePath("/studio/contabilidad");
  return { ok: true };
}

// ── Pagos ──────────────────────────────────────────────────────

export async function registerPayment(
  billId: string,
  payload: Partial<SupplierPaymentInput>,
): Promise<{
  ok?: boolean;
  error?: string;
  /** El error de cada campo, para mostrarlo debajo de él (p. ej. sin tasa). */
  fieldErrors?: Partial<Record<keyof SupplierPaymentInput, string>>;
  paymentCode?: string;
  fullyPaid?: boolean;
}> {
  const paidAt = payload?.paidAt === undefined ? fechaCaracas() : payload.paidAt;
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "treasury");
  if (denial) return { error: denial };
  const cashAccountId = typeof payload?.cashAccountId === "string" ? payload.cashAccountId.trim() : "";
  if (cashAccountId && !(await supplierPaymentCashAccountAvailable(supabase, cashAccountId))) {
    const error = "No se pudo validar la cuenta de caja o banco que paga. Revisa la cuenta e intenta otra vez.";
    return { error, fieldErrors: { cashAccountId: error } };
  }
  const result = await registerPaymentFor(supabase, billId, { ...payload, cashAccountId, paidAt });
  if (!result.ok) {
    const firstFieldError = result.fieldErrors
      ? Object.values(result.fieldErrors)[0]
      : undefined;
    return {
      error: result.error ?? firstFieldError ?? "No se pudo registrar el pago.",
      ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
    };
  }
  revalidatePath("/studio/tesoreria");
  revalidatePath("/studio/contabilidad");
  return {
    ok: true,
    paymentCode: result.paymentCode,
    fullyPaid: result.fullyPaid,
  };
}

export async function voidPayment(
  paymentId: string,
  reason: string,
): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "treasury");
  if (denial) return { error: denial };
  const r = await voidPaymentFor(supabase, paymentId, reason);
  if (!r.ok) return { error: r.error };
  revalidatePath("/studio/tesoreria");
  revalidatePath("/studio/contabilidad");
  return { ok: true };
}

/**
 * Lee los pagos de una CxP (para el historial del drawer). Serializable.
 *
 * Gate de VISTA (SDD-0494): el layout de Tesorería exige `requireModuleView`,
 * pero eso protege la PÁGINA, no esta action — que es un endpoint invocable
 * directo, igual que las mutaciones (SDD-0085 §Seguridad). Antes de la 0528 la
 * RLS no ayudaba: `supplier_payments_team_select` (0470) era tenant-wide, y sin
 * este candado un rol `operations` o `commercial` leía órdenes de pago con sus
 * montos, contra lo que el propio layout declara («NUNCA operations/commercial»).
 * Desde la 0528 (SDD-0624) la lectura es `supplier_payments_money_select`
 * (tenant + `studio_can_read_money()`); el candado se queda como defensa en
 * profundidad y para la base que todavía no tenga la 0528.
 */
export async function getBillHistory(
  billId: string,
): Promise<{ payments: SupplierPaymentView[]; error?: string }> {
  const supabase = await createClient();
  const denial = await moduleViewDenial(supabase, "treasury");
  if (denial) return { payments: [], error: denial };
  const { listPayments } = await import("@/lib/studio/treasury/bill-queries");
  const payments = await listPayments(supabase, { billId });
  return { payments };
}

/**
 * Lee UNA CxP como `Payable` para abrir su drawer desde el tab «Pagos»
 * (SDD-0494), incluso si quedó saldada y por eso salió de la cola.
 *
 * Lleva el gate de VISTA, no el de edición: no muta nada, pero expone datos de
 * dinero (proveedor, total, pagado, saldo) que el módulo reserva a `accounting`
 * y `admin`. El mismo razonamiento que `getBillHistory`, arriba.
 */
export async function getPayableForBill(
  billId: string,
): Promise<{ payable: Payable | null; error?: string }> {
  const supabase = await createClient();
  const denial = await moduleViewDenial(supabase, "treasury");
  if (denial) return { payable: null, error: denial };
  const { payableForBill } = await import("@/lib/studio/treasury/bill-queries");
  return { payable: await payableForBill(supabase, billId) };
}
