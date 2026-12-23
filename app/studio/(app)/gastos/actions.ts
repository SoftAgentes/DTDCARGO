"use server";

/**
 * Server actions del módulo Gastos web (SDD-0039).
 *
 * El módulo web lo usa el equipo CN (warehouse/operations/accounting) +
 * accounting VE. RLS (policies expenses_cn_team / expenses_ve_accounting
 * de 0074) decide qué ve/crea cada rol. Auth normal (auth.uid()).
 *
 * Diferencia vs mobile m/erp: maneja scope (shipment/external) + moneda
 * dual (amount_usd + fx_rate); desde la SDD-0569 ya no escribe tenant_fx_history. Reusa next_expense_code
 * RPC + bucket expense-receipts.
 */

import { revalidatePath } from "next/cache";
import { fechaCaracas, isCalendarDate } from "@/lib/shared/fechas-caracas";
import { createClient } from "@/lib/db/server";
import {
  capabilityDenial,
  moduleEditDenial,
  moduleViewDenial,
} from "@/lib/studio/rbac-guard";
import { createAdminClient } from "@/lib/db/admin";
import {
  autoResolveAlertForShipment,
  resolveAlertManual,
} from "@/lib/studio/expense-alerts-queries";
import {
  listMonthExpensesForExport,
  expenseContainerSchemaAvailable,
  expenseSettlementSchemaAvailable,
  resolveExpenseAccountId,
  signReceiptUrls,
} from "@/lib/studio/expense-queries";
import {
  syncExpenseEntry,
  voidExpenseEntriesForExpense,
} from "@/lib/studio/accounting/expense-posting";
import {
  isPeriodClosed,
} from "@/lib/studio/accounting/period-queries";
import {
  validateExpenseInput,
  EXPENSE_WITHOUT_CONTAINER,
  CATEGORY_LABELS,
  categoryLabel,
  METHOD_LABEL_KEYS,
  type CreateExpenseInput,
  type ExpenseActionState,
  type ExpenseCategory,
  type ExpenseCurrency,
  type ExpenseMethod,
  type ExpenseScope,
  type ExpenseBillingMode,
} from "@/lib/studio/expense-types";
import {
  canLinkExpenseToBill,
  costCategoryForExpense,
  isExpenseBankAccount,
  isExpenseBillingMode,
  isSupplierBillLive,
  shouldPostExpenseEntry,
} from "@/lib/studio/expense-settlement";
import { getStudioRole } from "@/lib/studio/rbac-guard";
import { leerContenedoresDeEmbarques } from "@/lib/studio/embarques-contenedores-queries";
import { resolveLocale } from "@/lib/i18n/resolve-server";
import { t } from "@/lib/i18n";
import { attachmentsPilotState } from "@/lib/studio/attachments/pilot-gate";
import {
  expenseVoidErrorMessage,
  validateExpenseVoidInput,
  voidExpenseGoverned,
  type ExpenseVoidOutcome,
} from "@/lib/studio/expense-void";

const RECEIPT_BUCKET = "expense-receipts";
const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;
const RECEIPT_ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

function extFromMime(mime: string): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/heic":
      return "heic";
    case "image/heif":
      return "heif";
    default:
      return "bin";
  }
}

function textOrNull(formData: FormData, key: string): string | null {
  const raw = formData.get(key);
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

function parseExpenseForm(formData: FormData): Partial<CreateExpenseInput> {
  const billingRaw = textOrNull(formData, "billing_mode");
  return {
    amount: Number(formData.get("amount") ?? 0),
    currency: (formData.get("currency") as ExpenseCurrency) || "USD",
    fx_rate: Number(formData.get("fx_rate") ?? 1),
    category: (formData.get("category") as ExpenseCategory) || "otro",
    scope: (formData.get("scope") as ExpenseScope) || "shipment",
    method: (formData.get("method") as ExpenseMethod) || "cash",
    shipment_id: (formData.get("shipment_id") as string | null) || null,
    expense_consolidation_id: (formData.get("expense_consolidation_id") as string | null) || null,
    expense_client_id: (formData.get("expense_client_id") as string | null) || null,
    note: (formData.get("note") as string | null) || null,
    location: (formData.get("location") as string | null) || null,
    billable:
      formData.get("billable") === "on" || formData.get("billable") === "true",
    billing_mode: (billingRaw as ExpenseBillingMode | null) ?? "paid",
    supplier_id: textOrNull(formData, "supplier_id"),
    supplier_bill_id: textOrNull(formData, "supplier_bill_id"),
    bank_account_id: textOrNull(formData, "bank_account_id"),
    bill_due_date: textOrNull(formData, "bill_due_date"),
  };
}

type ExpenseOrigin = {
  id: string; tenant_id: string; deleted_at: null; expense_code: string;
  amount_usd: number; account_id: string | null; method: ExpenseMethod; occurred_at: string;
  shipment_id: string | null;
  scope?: ExpenseScope;
  expense_consolidation_id?: string | null;
  expense_client_id?: string | null;
  amount?: number | string;
  currency?: ExpenseCurrency | string;
  fx_rate?: number | string;
  supplier_id?: string | null;
  supplier_bill_id?: string | null;
  billing_mode?: ExpenseBillingMode;
  bank_account_id?: string | null;
};
const HISTORY_UNAVAILABLE = "No pudimos comprobar el origen, el cierre o los asientos del gasto. No cambiamos el gasto ni su asiento. Reintenta o consulta a contabilidad. Código: GASTO-HISTORIA.";

/** Cero filas sólo es apertura tras lectura completa válida; un error no lo es. */
async function strictClosingDate(supabase: Awaited<ReturnType<typeof createClient>>, tenantId: string): Promise<string | null> {
  const { data, error } = await supabase.from("accounting_settings")
    .select("tenant_id, closing_date").eq("tenant_id", tenantId).limit(2);
  if (error || !Array.isArray(data) || data.length > 1) throw new Error(HISTORY_UNAVAILABLE);
  if (data.length === 0) return null;
  const row = data[0];
  if (!row || row.tenant_id !== tenantId || (row.closing_date !== null && !isCalendarDate(row.closing_date))) throw new Error(HISTORY_UNAVAILABLE);
  return row.closing_date;
}

async function expenseDestinationDenial(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  shipmentId: string,
  selectedContainer: FormDataEntryValue | null,
): Promise<string | null> {
  if (typeof selectedContainer !== "string" || !selectedContainer) {
    return "Elige el contenedor o marca Embarque sin contenedor.";
  }
  const { data, error } = await supabase.from("shipments").select("id")
    .eq("id", shipmentId).eq("tenant_id", tenantId).is("deleted_at", null).maybeSingle();
  if (error || data?.id !== shipmentId) return "El embarque elegido ya no está disponible.";
  const current = await leerContenedoresDeEmbarques(supabase, [shipmentId]);
  if (!current) return "No pudimos comprobar el contenedor. Vuelve a cargar Gastos e intenta otra vez.";
  const currentContainer = current.porEmbarque[shipmentId] ?? EXPENSE_WITHOUT_CONTAINER;
  if (selectedContainer !== currentContainer) {
    return "El embarque ya no pertenece al contenedor elegido. Vuelve a cargar Gastos y selecciónalo otra vez.";
  }
  return null;
}

const CONTAINER_SCHEMA_UNAVAILABLE = "El gasto general de contenedor todavía no está disponible en esta instalación.";

async function containerExpenseDenial(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  input: CreateExpenseInput,
): Promise<string | null> {
  const { data, error } = await supabase.from("consolidations").select("id")
    .eq("id", input.expense_consolidation_id).eq("tenant_id", tenantId).is("deleted_at", null).maybeSingle();
  if (error || data?.id !== input.expense_consolidation_id) return "El contenedor elegido ya no está disponible.";
  if (input.expense_client_id) {
    const { data: validClient, error: clientError } = await supabase.rpc("expense_container_client_matches", {
      p_tenant_id: tenantId,
      p_container_id: input.expense_consolidation_id,
      p_client_id: input.expense_client_id,
    });
    if (clientError || validClient !== true) {
      return "El cliente no está disponible para el contenedor elegido.";
    }
  }
  return null;
}

function containerExpenseFields(input: CreateExpenseInput) {
  if (input.scope === "container") {
    return { expense_consolidation_id: input.expense_consolidation_id, expense_client_id: input.expense_client_id };
  }
  // SDD-0739: contenedor/clase y cliente son atributos también en shipment/external.
  return {
    ...(input.expense_consolidation_id
      ? { expense_consolidation_id: input.expense_consolidation_id }
      : {}),
    ...(input.expense_client_id
      ? { expense_client_id: input.expense_client_id }
      : {}),
  };
}

async function validClient(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  clientId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data, error } = await supabase
    .from("clients")
    .select("id")
    .eq("id", clientId)
    .eq("tenant_id", tenantId)
    .is("deleted_at", null)
    .maybeSingle<{ id: string }>();
  if (error || !data?.id) {
    return { ok: false, error: "El cliente elegido ya no está disponible." };
  }
  return { ok: true };
}

const SETTLEMENT_UNAVAILABLE =
  "La liquidación con proveedor, CxP o cuenta de salida todavía no está disponible en esta instalación.";

type SettlementContext = {
  supplierName: string;
  supplierCode: string;
};

async function validSupplier(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  supplierId: string,
): Promise<{ ok: true; supplier: SettlementContext } | { ok: false; error: string }> {
  const { data, error } = await supabase
    .from("suppliers")
    .select("id, name, supplier_code")
    .eq("id", supplierId)
    .eq("tenant_id", tenantId)
    .is("deleted_at", null)
    .maybeSingle<{ id: string; name: string; supplier_code: string }>();
  if (error || !data?.id) {
    return { ok: false, error: "El proveedor elegido ya no está disponible." };
  }
  return { ok: true, supplier: { supplierName: data.name, supplierCode: data.supplier_code } };
}

async function validBankAccount(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  accountId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data, error } = await supabase
    .from("accounts")
    .select("id, code, qbo_type, is_postable")
    .eq("id", accountId)
    .eq("tenant_id", tenantId)
    .maybeSingle<{ id: string; code: string; qbo_type: string | null; is_postable: boolean }>();
  if (error || !data?.id || !isExpenseBankAccount(data)) {
    return { ok: false, error: "La cuenta de salida debe ser un banco, caja o tarjeta de crédito válida." };
  }
  return { ok: true };
}

type BillLinkRow = {
  id: string;
  bill_code: string;
  supplier_id: string;
  status: string;
  deleted_at: string | null;
  currency: string;
  total_amount: number | string;
  paid_amount: number | string;
};

async function loadBill(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  billId: string,
): Promise<{ ok: true; bill: BillLinkRow } | { ok: false; error: string }> {
  const { data, error } = await supabase
    .from("supplier_bills")
    .select("id, bill_code, supplier_id, status, deleted_at, currency, total_amount, paid_amount")
    .eq("id", billId)
    .eq("tenant_id", tenantId)
    .maybeSingle<BillLinkRow>();
  if (error || !data?.id) return { ok: false, error: "La CxP elegida ya no está disponible." };
  return { ok: true, bill: data };
}

export async function createExpenseAction(
  _prev: ExpenseActionState,
  formData: FormData,
): Promise<ExpenseActionState> {
  const occurredAt = new Date().toISOString();
  const businessDay = fechaCaracas(occurredAt);
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "expenses");
  if (denial) return { error: denial };

  const { data: userResp } = await supabase.auth.getUser();
  if (!userResp.user) return { errorCode: "auth_required" };

  const { input, fieldErrors } = validateExpenseInput(parseExpenseForm(formData));
  if (fieldErrors) return { fieldErrors, errorCode: "field_errors_present" };

  const { data: link } = await supabase
    .from("user_tenants")
    .select("tenant_id")
    .maybeSingle<{ tenant_id: string }>();
  if (!link?.tenant_id) return { errorCode: "tenant_unresolved" };

  if (input?.scope === "container") {
    if (!(await expenseContainerSchemaAvailable(supabase))) return { error: CONTAINER_SCHEMA_UNAVAILABLE };
    const denial = await containerExpenseDenial(supabase, link.tenant_id, input);
    if (denial) return { error: denial };
  }

  if (input?.shipment_id) {
    const destinationDenial = await expenseDestinationDenial(
      supabase, link.tenant_id, input.shipment_id, formData.get("expense_container_id"),
    );
    if (destinationDenial) return { error: destinationDenial };
  }

  const billingMode: ExpenseBillingMode = input!.billing_mode ?? "paid";
  const supplierId = input!.supplier_id ?? null;
  const linkedBillId = input!.supplier_bill_id ?? null;
  const bankAccountId = input!.bank_account_id ?? null;
  const requestRef = textOrNull(formData, "request_ref");
  const needsSettlement = billingMode !== "paid" || !!supplierId || !!bankAccountId || !!linkedBillId || !!input!.bill_due_date;
  let settlementAvailable = false;
  if (needsSettlement) {
    settlementAvailable = await expenseSettlementSchemaAvailable(supabase);
    if (!settlementAvailable) return { error: SETTLEMENT_UNAVAILABLE };
  }

  // SDD-0739: crear o vincular CxP desde Gastos es de accounting/admin.
  if (billingMode === "bill_created" || billingMode === "bill_linked") {
    const role = await getStudioRole(supabase);
    if (role !== "accounting" && role !== "admin") {
      return { error: "Solo contabilidad o administración pueden crear o vincular CxP desde gastos." };
    }
  }
  if (billingMode === "bill_created") {
    if (!requestRef || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(requestRef)) {
      return {
        fieldErrors: { request_ref: "Falta la referencia de idempotencia del alta. Recarga el formulario." },
        errorCode: "field_errors_present",
      };
    }
  }

  if (supplierId) {
    const sup = await validSupplier(supabase, link.tenant_id, supplierId);
    if (!sup.ok) return { error: sup.error };
  }
  if (input!.expense_client_id && input!.scope !== "container") {
    const client = await validClient(supabase, link.tenant_id, input!.expense_client_id);
    if (!client.ok) return { error: client.error };
  }

  if (billingMode === "paid" && settlementAvailable) {
    // SDD-0739: en el formulario nuevo el banco/caja/tarjeta manda; el method
    // queda como nota y solo es fallback para filas viejas o móvil sin actualizar.
    if (supplierId && !bankAccountId) return { error: "Elige la cuenta de salida del gasto." };
    if (bankAccountId) {
      const bank = await validBankAccount(supabase, link.tenant_id, bankAccountId);
      if (!bank.ok) return { error: bank.error };
    }
  }

  let linkedBill: BillLinkRow | null = null;
  if (billingMode === "bill_linked") {
    if (!supplierId || !linkedBillId) return { error: "Elige el proveedor y la CxP abierta." };
    const loaded = await loadBill(supabase, link.tenant_id, linkedBillId);
    if (!loaded.ok) return { error: loaded.error };
    linkedBill = loaded.bill;
    const linkCheck = canLinkExpenseToBill({
      expenseAmount: input!.amount,
      expenseCurrency: input!.currency,
      supplierId,
      bill: linkedBill,
    });
    if (!linkCheck.ok) return { error: linkCheck.error };
  }

  // Guard de período cerrado (SDD-0080): el gasto se fecha hoy (occurred_at =
  // now); si el período de hoy está cerrado, no se carga (su asiento sería
  // rechazado por el trigger). Se valida antes de gastar correlativo/subir foto.
  let closingDate: string | null;
  try { closingDate = await strictClosingDate(supabase, link.tenant_id); }
  catch { return { error: HISTORY_UNAVAILABLE }; }
  if (isPeriodClosed(closingDate, businessDay)) {
    return {
      error: `Período contable cerrado al ${closingDate}: no puedes cargar gastos en un período cerrado.`,
    };
  }

  // Validar recibo ANTES de gastar correlativo
  const receiptRaw = attachmentsPilotState().enabled ? null : formData.get("receipt");
  let receiptFile: File | null = null;
  if (receiptRaw && receiptRaw instanceof File && receiptRaw.size > 0) {
    if (!RECEIPT_ALLOWED_MIME.has(receiptRaw.type)) {
      return { fieldErrors: { receipt: "Formato inválido (JPG/PNG/WebP/HEIC)." } };
    }
    if (receiptRaw.size > RECEIPT_MAX_BYTES) {
      return { fieldErrors: { receipt: "Foto demasiado pesada (máx 5 MB)." } };
    }
    receiptFile = receiptRaw;
  }

  const { data: codeRaw, error: codeErr } = await supabase.rpc(
    "next_expense_code",
    { p_tenant_id: link.tenant_id },
  );
  if (codeErr || !codeRaw) {
    return { errorCode: "internal_error", error: codeErr?.message };
  }
  const expenseCode = String(codeRaw);

  let receiptPath: string | null = null;
  if (receiptFile) {
    const ext = extFromMime(receiptFile.type);
    const path = `${link.tenant_id}/${userResp.user.id}/${expenseCode}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from(RECEIPT_BUCKET)
      .upload(path, receiptFile, { contentType: receiptFile.type, upsert: true });
    if (uploadErr) return { errorCode: "internal_error", error: uploadErr.message };
    receiptPath = path;
  }

  // Imputación contable: cuenta del plan según la categoría (SDD-0077).
  const accountId = await resolveExpenseAccountId(
    supabase,
    link.tenant_id,
    input!.category,
  );

  let responseBillCode: string | undefined;
  let responseExpenseCode = expenseCode;

  if (billingMode === "bill_created") {
    if (!accountId) {
      if (receiptPath) await supabase.storage.from(RECEIPT_BUCKET).remove([receiptPath]);
      return { error: "No hay cuenta de gasto imputable para crear la CxP del gasto." };
    }
    const concept = input!.note?.trim() || CATEGORY_LABELS[input!.category] || "Gasto";
    // SDD-0739: alta atómica gasto + CxP 1:1 + asiento en una sola RPC
    // (transacción) e idempotente por request_ref. Si falla cualquier etapa no
    // queda gasto, CxP ni asiento a medias.
    const { data: rawBill, error: billErr } = await supabase.rpc(
      "create_expense_with_supplier_bill_0739",
      {
        p_tenant_id: link.tenant_id,
        p_expense_code: expenseCode,
        p_amount: input!.amount,
        p_currency: input!.currency,
        p_amount_usd: input!.amount_usd,
        p_fx_rate: input!.fx_rate,
        p_category: input!.category,
        p_scope: input!.scope,
        p_method: input!.method,
        p_shipment_id: input!.shipment_id,
        p_expense_consolidation_id: input!.expense_consolidation_id ?? null,
        p_expense_client_id: input!.expense_client_id ?? null,
        p_note: input!.note,
        p_location: input!.location,
        p_billable: input!.billable,
        p_receipt_path: receiptPath,
        p_occurred_at: occurredAt,
        p_account_id: accountId,
        p_supplier_id: supplierId,
        p_due_date: input!.bill_due_date ?? null,
        p_concept: concept,
        p_cost_category: costCategoryForExpense(input!.category),
        p_request_ref: requestRef,
      },
    );
    const billResult = rawBill as {
      expense_id?: unknown;
      expense_code?: unknown;
      bill_id?: unknown;
      bill_code?: unknown;
      receipt_path?: unknown;
      replayed?: unknown;
    } | null;
    if (
      billErr || !billResult ||
      typeof billResult.expense_id !== "string" ||
      typeof billResult.bill_id !== "string" ||
      typeof billResult.bill_code !== "string"
    ) {
      if (receiptPath) await supabase.storage.from(RECEIPT_BUCKET).remove([receiptPath]);
      return {
        errorCode: "internal_error",
        error: billErr?.message ?? "No se pudo crear la CxP del gasto.",
      };
    }
    responseBillCode = billResult.bill_code;
    if (typeof billResult.expense_code === "string" && billResult.expense_code) {
      responseExpenseCode = billResult.expense_code;
    }
    // Reintento idempotente: el gasto existente conserva su recibo; si este
    // intento subió una copia distinta, se limpia para no dejar huérfanos.
    if (
      billResult.replayed === true &&
      receiptPath &&
      billResult.receipt_path !== receiptPath
    ) {
      await supabase.storage.from(RECEIPT_BUCKET).remove([receiptPath]);
    }
  } else {
    const settlementFields = needsSettlement
      ? {
          supplier_id: supplierId,
          supplier_bill_id: billingMode === "bill_linked" ? linkedBillId : null,
          billing_mode: billingMode,
          bank_account_id: billingMode === "paid" ? bankAccountId : null,
        }
      : {};
    const { data: insertedExp, error: insertErr } = await supabase
      .from("expenses")
      .insert({
        tenant_id: link.tenant_id,
        occurred_at: occurredAt,
        user_id: userResp.user.id,
        expense_code: expenseCode,
        amount: input!.amount,
        currency: input!.currency,
        amount_usd: input!.amount_usd,
        fx_rate: input!.fx_rate,
        category: input!.category,
        scope: input!.scope,
        method: input!.method,
        shipment_id: input!.shipment_id,
        ...containerExpenseFields(input!),
        note: input!.note,
        location: input!.location,
        billable: input!.billable,
        receipt_path: receiptPath,
        account_id: accountId,
        ...settlementFields,
      })
      .select("id, occurred_at")
      .single<{ id: string; occurred_at: string }>();

    if (insertErr || !insertedExp) {
      // Si se perdió la respuesta del alta general, el gasto ya puede tener esta evidencia.
      if (receiptPath && input!.scope !== "container") {
        await supabase.storage.from(RECEIPT_BUCKET).remove([receiptPath]);
      }
      return { errorCode: "internal_error", error: insertErr?.message };
    }

    if (billingMode === "bill_linked") {
      responseBillCode = linkedBill?.bill_code;
    } else {
      // Asiento automático del gasto (best-effort) — DR cuenta de gasto / CR
      // cuenta de salida (si hay banco/caja/tarjeta) o método fallback.
      await syncExpenseEntry({
        tenantId: link.tenant_id,
        expenseId: insertedExp.id,
        expenseCode,
        accountId,
        amountUsd: input!.amount_usd,
        method: input!.method,
        bankAccountId: bankAccountId,
        billingMode: billingMode,
        supplierBillId: null,
        entryDate: businessDay,
      });
    }
  }

  // SDD-0569: la tasa de un gasto queda en el gasto. Ya no se copia a
  // tenant_fx_history: mezclaba tasas operativas con la del admin, y las tasas
  // del tenant viven en fx_rates (Admin › Tasas).

  // Auto-cerrar la alerta del contenedor: la contadora cargó un gasto del
  // shipment → su parte está hecha (SDD-0039 B.8, cierre 'auto'). Side-effect
  // de sistema → admin client.
  if (input!.scope === "shipment" && input!.shipment_id) {
    await autoResolveAlertForShipment(createAdminClient(), input!.shipment_id);
    revalidatePath("/studio/cn");
  }

  revalidatePath("/studio/gastos");
  return { ok: true, expenseCode: responseExpenseCode, ...(responseBillCode ? { billCode: responseBillCode } : {}) };
}

export async function updateExpenseAction(
  id: string,
  _prev: ExpenseActionState,
  formData: FormData,
): Promise<ExpenseActionState> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "expenses");
  if (denial) return { error: denial };

  const { data: userResp } = await supabase.auth.getUser();
  if (!userResp.user) return { errorCode: "auth_required" };

  const { input, fieldErrors } = validateExpenseInput(parseExpenseForm(formData));
  if (fieldErrors) return { fieldErrors, errorCode: "field_errors_present" };

  // Re-imputar la cuenta del plan (la categoría pudo cambiar al editar · SDD-0077).
  const { data: link } = await supabase
    .from("user_tenants")
    .select("tenant_id")
    .maybeSingle<{ tenant_id: string }>();
  if (!link?.tenant_id) return { errorCode: "tenant_unresolved" };
  const tenantId = link.tenant_id;
  const accountId = await resolveExpenseAccountId(supabase, tenantId, input!.category);
  const hasSettlementForm =
    formData.has("billing_mode") ||
    formData.has("supplier_id") ||
    formData.has("supplier_bill_id") ||
    formData.has("bank_account_id");
  const newBillingMode: ExpenseBillingMode = input!.billing_mode ?? "paid";
  const newSupplierId = input!.supplier_id ?? null;
  const newLinkedBillId = input!.supplier_bill_id ?? null;
  const newBankAccountId = input!.bank_account_id ?? null;
  const hasClientField = formData.has("expense_client_id");
  let oldExp: ExpenseOrigin;
  let entryDate: string;
  let changed: boolean;
  let canPostExpense = true;
  let effectiveBillingMode: ExpenseBillingMode = "paid";
  let effectiveSupplierBillId: string | null = null;
  let effectiveBankAccountId: string | null = null;
  let effectiveClientId: string | null = null;
  let settlementColsAvailable = false;
  try {
    const containerScope = input!.scope === "container";
    if (containerScope && !(await expenseContainerSchemaAvailable(supabase))) {
      return { error: CONTAINER_SCHEMA_UNAVAILABLE };
    }
    const baseColumns =
      "id, tenant_id, deleted_at, expense_code, amount_usd, account_id, method, occurred_at, shipment_id, scope, amount, currency, fx_rate";
    const containerColumns = ", expense_consolidation_id, expense_client_id";
    const fallbackColumns = baseColumns + (containerScope ? containerColumns : "");
    type OriginRows = Omit<ExpenseOrigin, "amount_usd"> & { amount_usd: unknown };
    const readOrigin = (columns: string) => supabase.from("expenses")
      .select<string, OriginRows>(columns)
      .eq("id", id).eq("tenant_id", tenantId).is("deleted_at", null).limit(2);
    let { data: origins, error: originError } = await readOrigin(
      baseColumns + containerColumns + ", supplier_id, supplier_bill_id, billing_mode, bank_account_id",
    );
    if (originError?.code === "42703") {
      ({ data: origins, error: originError } = await readOrigin(fallbackColumns));
    } else if (!originError) {
      settlementColsAvailable = true;
    }
    if (originError || !Array.isArray(origins) || origins.length !== 1) return { error: HISTORY_UNAVAILABLE };
    const origin = origins[0];
    if (!origin || origin.id !== id || origin.tenant_id !== tenantId || origin.deleted_at !== null
      || typeof origin.expense_code !== "string"
      || (typeof origin.amount_usd !== "number" && typeof origin.amount_usd !== "string")
      || (typeof origin.amount_usd === "string" && origin.amount_usd.trim() === "")
      || !Number.isFinite(Number(origin.amount_usd))
      || (origin.account_id !== null && typeof origin.account_id !== "string")
      || !["cash", "card", "transfer", "usdt"].includes(origin.method)
      || typeof origin.occurred_at !== "string") return { error: HISTORY_UNAVAILABLE };
    const readOptionalText = (v: unknown): boolean => v === undefined || v === null || typeof v === "string";
    if (!readOptionalText(origin.supplier_id) || !readOptionalText(origin.supplier_bill_id)
      || !readOptionalText(origin.bank_account_id)
      || (origin.billing_mode !== undefined && origin.billing_mode !== null
        && origin.billing_mode !== "paid" && origin.billing_mode !== "bill_created" && origin.billing_mode !== "bill_linked")) {
      return { error: HISTORY_UNAVAILABLE };
    }
    oldExp = { ...origin, amount_usd: Number(origin.amount_usd) };
    effectiveBillingMode = isExpenseBillingMode(origin.billing_mode) ? origin.billing_mode : "paid";
    effectiveSupplierBillId = (origin.supplier_bill_id as string | null | undefined) ?? null;
    effectiveBankAccountId = (origin.bank_account_id as string | null | undefined) ?? null;
    const originClientId = (origin.expense_client_id as string | null | undefined) ?? null;
    const originSupplierId = (origin.supplier_id as string | null | undefined) ?? null;
    // Si el formulario no trae el campo, conserva el cliente guardado; si lo
    // trae vacío, lo limpia (cambio explícito a proveedor o a ninguno).
    effectiveClientId = hasClientField ? (input!.expense_client_id ?? null) : originClientId;
    const nextSupplierId = hasSettlementForm ? newSupplierId : originSupplierId;
    if (effectiveClientId && nextSupplierId) {
      return {
        fieldErrors: {
          expense_client_id: "Elige un cliente o un proveedor, no ambos.",
          supplier_id: "Elige un cliente o un proveedor, no ambos.",
        },
        errorCode: "field_errors_present",
      };
    }

    if (hasSettlementForm && !settlementColsAvailable) return { error: SETTLEMENT_UNAVAILABLE };
    if (hasSettlementForm) {
      if (newBillingMode !== effectiveBillingMode || newLinkedBillId !== effectiveSupplierBillId) {
        return { error: "El modo de liquidación no se cambia al editar: anula el gasto y vuelve a crearlo." };
      }
      if (newSupplierId) {
        const sup = await validSupplier(supabase, tenantId, newSupplierId);
        if (!sup.ok) return { error: sup.error };
      }
      if (newBillingMode === "paid") {
        if (newSupplierId && !newBankAccountId) return { error: "Elige la cuenta de salida del gasto." };
        if (newBankAccountId) {
          const bank = await validBankAccount(supabase, tenantId, newBankAccountId);
          if (!bank.ok) return { error: bank.error };
        }
      }
    }

    if (containerScope !== (oldExp.scope === "container")) {
      return { error: "El ámbito de un gasto de contenedor no se puede cambiar." };
    }
    if (containerScope && (input!.expense_consolidation_id !== oldExp.expense_consolidation_id
      || input!.expense_client_id !== oldExp.expense_client_id)) {
      const denial = await containerExpenseDenial(supabase, tenantId, input!);
      if (denial) return { error: denial };
    }
    if (
      effectiveClientId &&
      !containerScope &&
      effectiveClientId !== originClientId
    ) {
      const client = await validClient(supabase, tenantId, effectiveClientId);
      if (!client.ok) return { error: client.error };
    }
    const selectedContainer = formData.get("expense_container_id");
    if (input?.shipment_id && (selectedContainer || input.shipment_id !== oldExp.shipment_id)) {
      const destinationDenial = await expenseDestinationDenial(
        supabase, tenantId, input.shipment_id, selectedContainer,
      );
      if (destinationDenial) return { error: destinationDenial };
    }

    // SDD-0739: con CxP viva no se edita monto, moneda, proveedor, cuenta ni
    // contenedor. Para corregir: anular el gasto y volver a crearlo.
    if (effectiveSupplierBillId && effectiveBillingMode !== "paid") {
      const { data: oldBill, error: oldBillErr } = await supabase
        .from("supplier_bills")
        .select("id, status, deleted_at")
        .eq("id", effectiveSupplierBillId)
        .eq("tenant_id", tenantId)
        .maybeSingle<{ id: string; status: string; deleted_at: string | null }>();
      if (oldBillErr) return { error: HISTORY_UNAVAILABLE };
      if (oldBill?.id && isSupplierBillLive(oldBill)) {
        const oldAmount = typeof origin.amount === "number"
          ? origin.amount
          : typeof origin.amount === "string" && origin.amount.trim() !== ""
            ? Number(origin.amount)
            : null;
        const oldCurrency = typeof origin.currency === "string" ? origin.currency : null;
        const oldScope = typeof origin.scope === "string" ? origin.scope : null;
        const oldShipmentId = (origin.shipment_id as string | null | undefined) ?? null;
        const oldSupplierId = (origin.supplier_id as string | null | undefined) ?? null;
        const oldConsolidationId = (origin.expense_consolidation_id as string | null | undefined) ?? null;
        const oldClientId = originClientId;
        const nextBankAccountId = hasSettlementForm ? newBankAccountId : effectiveBankAccountId;
        const lockedChange =
          (oldAmount !== null && oldAmount !== Number(input!.amount)) ||
          (oldCurrency !== null && oldCurrency !== input!.currency) ||
          (oldScope !== null && oldScope !== input!.scope) ||
          oldShipmentId !== (input!.shipment_id ?? null) ||
          oldSupplierId !== nextSupplierId ||
          (oldExp.account_id ?? null) !== (accountId ?? null) ||
          oldConsolidationId !== (input!.expense_consolidation_id ?? null) ||
          oldClientId !== effectiveClientId ||
          effectiveBankAccountId !== nextBankAccountId;
        if (lockedChange) {
          return {
            error:
              "El gasto está vinculado a una CxP viva: no puedes cambiar monto, moneda, proveedor, cuenta, embarque, contenedor ni cliente. Anula el gasto y vuelve a crearlo.",
          };
        }
      }
    }

    entryDate = fechaCaracas(oldExp.occurred_at);
    const closingDate = await strictClosingDate(supabase, tenantId);
    if (isPeriodClosed(closingDate, entryDate)) {
      return { error: "Período contable cerrado al " + closingDate + ": no puedes editar un gasto de período cerrado." };
    }
    const nextBankAccountId = hasSettlementForm ? newBankAccountId : effectiveBankAccountId;
    canPostExpense = shouldPostExpenseEntry({
      billing_mode: effectiveBillingMode,
      supplier_bill_id: effectiveSupplierBillId,
    });
    changed = (oldExp.account_id ?? null) !== (accountId ?? null)
      || Number(oldExp.amount_usd) !== Number(input!.amount_usd) || oldExp.method !== input!.method
      || (nextBankAccountId ?? null) !== (effectiveBankAccountId ?? null);
    if (changed && canPostExpense) {
      // SDD-0624: desde la 0528 operaciones y almacén no leen journal_entries;
      // con su sesión verían 0 filas y la comprobación pasaría en falso. El gasto
      // ya se leyó con la sesión (tenant y RLS de expenses); el asiento se lee
      // con el cliente de servicio, el mismo que después lo anula y lo reasienta.
      const { data: entries, error: entriesError } = await createAdminClient().from("journal_entries")
        .select("id, tenant_id, expense_id, source, entry_date, status, deleted_at")
        .eq("tenant_id", tenantId).eq("expense_id", id).eq("status", "asentado").is("deleted_at", null).limit(2);
      if (entriesError || !Array.isArray(entries) || entries.length > 1) return { error: HISTORY_UNAVAILABLE };
      const live = entries[0];
      if (entries.length === 1) {
        if (!live || typeof live !== "object" || Array.isArray(live)
          || typeof live.id !== "string" || !live.id || live.tenant_id !== tenantId || live.expense_id !== id
          || live.source !== "expense" || live.status !== "asentado" || live.deleted_at !== null
          || !isCalendarDate(live.entry_date)) return { error: HISTORY_UNAVAILABLE };
        if (isPeriodClosed(closingDate, live.entry_date)) {
          return { error: "El asiento del gasto pertenece a un período cerrado al " + closingDate + ". No cambiamos el gasto ni su asiento." };
        }
        if (live.entry_date !== entryDate) {
          return { error: "La edición cambiaría la fecha contable histórica de " + live.entry_date + " a " + entryDate + ". No cambiamos el gasto ni su asiento. Solicita la corrección por la vía gobernada de contabilidad." };
        }
      }
    }
  } catch { return { error: HISTORY_UNAVAILABLE }; }

  const nextBankAccountId = hasSettlementForm ? newBankAccountId : effectiveBankAccountId;
  const { error } = await supabase
    .from("expenses")
    .update({
      amount: input!.amount,
      currency: input!.currency,
      amount_usd: input!.amount_usd,
      fx_rate: input!.fx_rate,
      category: input!.category,
      scope: input!.scope,
      method: input!.method,
      shipment_id: input!.shipment_id,
      ...containerExpenseFields(input!),
      expense_client_id: effectiveClientId,
      note: input!.note,
      location: input!.location,
      billable: input!.billable,
      account_id: accountId,
      ...(hasSettlementForm && settlementColsAvailable
        ? {
            supplier_id: newSupplierId,
            supplier_bill_id: newLinkedBillId,
            billing_mode: newBillingMode,
            bank_account_id: newBillingMode === "paid" ? newBankAccountId : null,
          }
        : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id).eq("tenant_id", tenantId).is("deleted_at", null);

  if (error) return { errorCode: "internal_error", error: error.message };

  // Re-sincronizar el asiento si cambió monto, cuenta, método o banco
  // (anula + repostea). Con CxP (bill_created/bill_linked) no hay asiento del
  // gasto que tocar: manda el asiento de la CxP.
  if (link?.tenant_id && oldExp) {
    if (changed && canPostExpense) {
      await voidExpenseEntriesForExpense(link.tenant_id, id);
      await syncExpenseEntry({
        tenantId: link.tenant_id,
        expenseId: id,
        expenseCode: oldExp.expense_code,
        accountId,
        amountUsd: input!.amount_usd,
        method: input!.method,
        bankAccountId: nextBankAccountId,
        billingMode: effectiveBillingMode,
        supplierBillId: effectiveSupplierBillId,
        entryDate,
      });
    }
  }

  revalidatePath("/studio/gastos");
  return { ok: true };
}

export async function voidExpenseAction(
  id: string,
  reason: string,
  requestRef: string,
): Promise<{ ok?: boolean; outcome?: ExpenseVoidOutcome; error?: string }> {
  const parsed = validateExpenseVoidInput({ expenseId: id, reason, requestRef });
  if ("error" in parsed) return { error: parsed.error };

  const supabase = await createClient();
  const denial = await capabilityDenial(supabase, "void_expense");
  if (denial) return { error: denial };

  try {
    const outcome = await voidExpenseGoverned(supabase, parsed.input);
    revalidatePath("/studio/gastos");
    revalidatePath("/m/erp");
    return { ok: true, outcome };
  } catch (error) {
    return { error: expenseVoidErrorMessage(error, parsed.input.requestRef) };
  }
}

/**
 * Cierre manual de una alerta de consolidado (contadora/admin · "ya cargué
 * todos los gastos de este contenedor"). RLS valida que el user puede.
 */
export async function resolveExpenseAlertAction(
  alertId: string,
): Promise<ExpenseActionState> {
  const supabase = await createClient();
  // SDD-0624: cerrar una alerta es editar gastos (accounting, operations y
  // warehouse —el equipo CN que la atiende— + admin). Antes bastaba la sesión.
  const denial = await moduleEditDenial(supabase, "expenses");
  if (denial) return { error: denial };

  const { data: userResp } = await supabase.auth.getUser();
  if (!userResp.user) return { errorCode: "auth_required" };

  const res = await resolveAlertManual(supabase, alertId, userResp.user.id);
  if (res.error) return { errorCode: "internal_error", error: res.error };

  revalidatePath("/studio/gastos");
  revalidatePath("/studio/cn");
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────
// Export CSV del mes (loop de la contadora · SDD-0039 B.4)
// ─────────────────────────────────────────────────────────────

type ExportResult = {
  ok?: boolean;
  filename?: string;
  csv?: string;
  errorCode?: import("@/lib/i18n").ErrorCode;
  error?: string;
};

function csvCell(v: string | number | boolean | null | undefined): string {
  const s = v == null ? "" : String(v);
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

/**
 * Export de todos los gastos del mes (ambos scopes) a CSV (UTF-8 BOM para
 * Excel/contabilidad). Columnas estables para importar en software contable.
 * Las URLs de recibo se firman server-side (no se exponen en la página).
 *
 * Privacidad: el export NO incluye nombres de cliente — los gastos se
 * identifican por código de contenedor (shipment_code), nunca por importador.
 */
export async function exportExpensesCsvAction(
  month?: string,
): Promise<ExportResult> {
  const exportMonth = month ?? fechaCaracas().slice(0, 7);
  const supabase = await createClient();
  // SDD-0624: una exportación es tan invocable como una mutación; exige ver
  // el módulo de gastos.
  const denial = await moduleViewDenial(supabase, "expenses");
  if (denial) return { error: denial };

  const { data: userResp } = await supabase.auth.getUser();
  if (!userResp.user) return { errorCode: "auth_required" };

  // locale para los labels legibles (categoría / método)
  const [{ data: prof }, { data: ut }] = await Promise.all([
    supabase
      .from("user_profiles")
      .select("locale")
      .eq("user_id", userResp.user.id)
      .maybeSingle<{ locale: string | null }>(),
    supabase
      .from("user_tenants")
      .select("region")
      .eq("user_id", userResp.user.id)
      .maybeSingle<{ region: string | null }>(),
  ]);
  const { locale } = await resolveLocale({
    userProfileLocale: prof?.locale ?? null,
    userTenantRegion: ut?.region ?? null,
  });

  let rows;
  try {
    rows = await listMonthExpensesForExport(supabase, exportMonth);
  } catch (e) {
    return {
      errorCode: "internal_error",
      error: e instanceof Error ? e.message : String(e),
    };
  }

  // URLs de recibo firmadas 24h (la contadora descarga el CSV y lo reenvía).
  const signed = await signReceiptUrls(supabase, rows, 24 * 60 * 60);

  const headers = [
    "expense_code", "date", "scope", "container", "category", "note",
    "location", "amount", "currency", "fx_rate", "amount_usd", "method",
    "billable", "receipt_url",
  ];
  const lines = [headers.join(",")];
  for (const r of rows) {
    lines.push(
      [
        csvCell(r.expense_code),
        csvCell(fechaCaracas(r.occurred_at)),
        csvCell(r.scope),
        csvCell(r.scope === "container" ? r.container_ref : r.shipment_code),
        csvCell(categoryLabel(r.category, locale)),
        csvCell(r.note),
        csvCell(r.location),
        csvCell(r.amount),
        csvCell(r.currency),
        csvCell(r.fx_rate),
        csvCell(r.amount_usd),
        csvCell(t(locale, METHOD_LABEL_KEYS[r.method])),
        csvCell(r.billable ? "yes" : "no"),
        csvCell(r.receipt_path ? signed[r.receipt_path] ?? "" : ""),
      ].join(","),
    );
  }
  const csv = "﻿" + lines.join("\r\n");
  return { ok: true, filename: `gastos-${exportMonth}.csv`, csv };
}
