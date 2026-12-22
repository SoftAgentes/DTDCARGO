/**
 * Server actions del módulo Órdenes de compra (SDD-0071) — la OC de DTD.
 *
 * "use server" + parsing manual + validate*Input (sin Zod) + revalidatePath.
 *
 *  - createPurchaseOrder  · crea la OC (proveedor + ítems) + total derivado.
 *  - updatePurchaseOrder  · edita la OC + reemplaza sus ítems (solo borrador/confirmada).
 *  - setPurchaseOrderStatus · transición de status (valida el grafo canTransition).
 *  - cancelPurchaseOrder  · marca 'cancelada' (atajo de transición).
 *  - receivePurchaseOrder · confirma la CxP y el vínculo en la RPC transaccional.
 */

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/db/server";
import { validateAuditReason } from "@/lib/studio/audit/reason";
import { capabilityDenial, moduleEditDenial } from "@/lib/studio/rbac-guard";
import {
  canTransition,
  computeTotalCost,
  parsePurchaseOrderReceipt,
  parsePurchaseOrderPosting,
  pendingPurchaseOrderPosting,
  purchaseOrderPostingIdentity,
  unconfirmedPurchaseOrderReceipt,
  validatePurchaseOrderInput,
  validateReceivePurchaseOrder,
  type PurchaseOrderInput,
  type PurchaseOrderPosting,
  type PurchaseOrderStatus,
  type ReceivePurchaseOrderOptions,
  type ReceivePurchaseOrderResult,
} from "./types";

const PO_PATH = "/studio/ordenes-compra";

async function resolveTenantId(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<string | null> {
  const { data } = await supabase
    .from("user_tenants")
    .select("tenant_id")
    .maybeSingle<{ tenant_id: string }>();
  return data?.tenant_id ?? null;
}

// ── Insertar/reemplazar ítems ──────────────────────────────────

async function insertItems(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  purchaseOrderId: string,
  items: PurchaseOrderInput["items"],
): Promise<{ error?: string }> {
  if (items.length === 0) return {};
  const rows = items.map((it, i) => ({
    tenant_id: tenantId,
    purchase_order_id: purchaseOrderId,
    description: it.description,
    qty: it.qty,
    unit_cost_usd: it.unitCostUsd,
    position: i,
  }));
  const { error } = await supabase.from("purchase_order_items").insert(rows);
  if (error) return { error: error.message };
  return {};
}

// ── Crear OC ───────────────────────────────────────────────────

export async function createPurchaseOrder(
  raw: Partial<PurchaseOrderInput>,
): Promise<{ ok?: boolean; error?: string; purchaseOrderCode?: string }> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "purchase-orders");
  if (denial) return { error: denial };

  const { input, fieldErrors } = validatePurchaseOrderInput(raw);
  if (fieldErrors) {
    const first = Object.values(fieldErrors)[0];
    return { error: first ?? "Datos de la compra inválidos." };
  }

  const tenantId = await resolveTenantId(supabase);
  if (!tenantId) return { error: "No se pudo resolver el tenant." };

  const total = computeTotalCost(
    input!.items.map((i) => ({ qty: i.qty, unit_cost_usd: i.unitCostUsd })),
  );

  // SDD-0733 · max+1 sin lock: el unique (tenant_id, purchase_order_code) es la
  // barrera; ante 23505 por una alta concurrente se pide otro correlativo hasta
  // 3 intentos (mismo patrón de SDD-0728).
  let purchaseOrderCode = "";
  let inserted: { id: string } | null = null;
  let insErr: { message?: string; code?: string } | null = null;
  for (let intento = 0; intento < 3; intento += 1) {
    const { data: codeData, error: codeErr } = await supabase.rpc(
      "next_purchase_order_code",
      { p_tenant_id: tenantId },
    );
    if (codeErr || !codeData) {
      return { error: "No se pudo generar el código de la orden de compra." };
    }
    purchaseOrderCode = String(codeData);

    const res = await supabase
      .from("purchase_orders")
      .insert({
        tenant_id: tenantId,
        purchase_order_code: purchaseOrderCode,
        client_markbox: input!.clientMarkbox,
        supplier_id: input!.supplierId,
        supplier_name: input!.supplierName,
        sales_order_id: input!.salesOrderId,
        status: "borrador",
        total_cost_usd: total,
        notes: input!.notes,
      })
      .select("id")
      .single<{ id: string }>();
    inserted = res.data ?? null;
    insErr = res.error ?? null;
    if (!insErr) break;
    if (insErr.code !== "23505") break;
  }
  if (insErr || !inserted) {
    return { error: `No se pudo crear la orden de compra: ${insErr?.message}` };
  }

  const itemsRes = await insertItems(
    supabase,
    tenantId,
    inserted.id,
    input!.items,
  );
  if (itemsRes.error) {
    return { error: `Compra creada pero fallaron los ítems: ${itemsRes.error}` };
  }

  revalidatePath(PO_PATH);
  return { ok: true, purchaseOrderCode };
}

// ── Editar OC (solo borrador/confirmada) ───────────────────────

export async function updatePurchaseOrder(
  purchaseOrderId: string,
  raw: Partial<PurchaseOrderInput>,
): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "purchase-orders");
  if (denial) return { error: denial };

  const { input, fieldErrors } = validatePurchaseOrderInput(raw);
  if (fieldErrors) {
    const first = Object.values(fieldErrors)[0];
    return { error: first ?? "Datos de la compra inválidos." };
  }

  const { data: po, error: readErr } = await supabase
    .from("purchase_orders")
    .select("id, tenant_id, status, bill_id")
    .eq("id", purchaseOrderId)
    .is("deleted_at", null)
    .maybeSingle<{
      id: string;
      tenant_id: string;
      status: string;
      bill_id: string | null;
    }>();
  if (readErr || !po) return { error: "Compra no encontrada." };
  if (po.status !== "borrador" && po.status !== "confirmada") {
    return {
      error: "Solo se puede editar una compra en borrador o confirmada.",
    };
  }

  const total = computeTotalCost(
    input!.items.map((i) => ({ qty: i.qty, unit_cost_usd: i.unitCostUsd })),
  );

  const { error: updErr } = await supabase
    .from("purchase_orders")
    .update({
      client_markbox: input!.clientMarkbox,
      supplier_id: input!.supplierId,
      supplier_name: input!.supplierName,
      sales_order_id: input!.salesOrderId,
      notes: input!.notes,
      total_cost_usd: total,
    })
    .eq("id", po.id);
  if (updErr) {
    return { error: `No se pudo actualizar la compra: ${updErr.message}` };
  }

  // Reemplazar ítems (borrar + insertar).
  const { error: delErr } = await supabase
    .from("purchase_order_items")
    .delete()
    .eq("purchase_order_id", po.id);
  if (delErr) {
    return { error: `No se pudieron reemplazar los ítems: ${delErr.message}` };
  }
  const itemsRes = await insertItems(
    supabase,
    po.tenant_id,
    po.id,
    input!.items,
  );
  if (itemsRes.error) {
    return { error: `Compra actualizada pero fallaron los ítems: ${itemsRes.error}` };
  }

  revalidatePath(PO_PATH);
  return { ok: true };
}

// ── Transición de status ───────────────────────────────────────

export async function setPurchaseOrderStatus(
  purchaseOrderId: string,
  to: PurchaseOrderStatus,
  reasonRaw?: string,
): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "purchase-orders");
  if (denial) return { error: denial };

  const { data: po, error: readErr } = await supabase
    .from("purchase_orders")
    .select("id, tenant_id, status, purchase_order_code")
    .eq("id", purchaseOrderId)
    .is("deleted_at", null)
    .maybeSingle<{
      id: string;
      tenant_id: string;
      status: string;
      purchase_order_code: string;
    }>();
  if (readErr || !po) return { error: "Compra no encontrada." };

  if (!canTransition(po.status, to)) {
    return {
      error: `No se puede pasar la compra de "${po.status}" a "${to}".`,
    };
  }

  if (to === "cancelada") {
    const reasonResult = validateAuditReason(reasonRaw);
    if (!reasonResult.ok) return { error: reasonResult.error };

    const { data: cancelled, error: cancelErr } = await supabase.rpc(
      "cancel_purchase_order_with_audit_reason",
      { p_id: po.id, p_reason: reasonResult.reason },
    );
    if (cancelErr) {
      return { error: `No se pudo cancelar la compra: ${cancelErr.message}` };
    }
    if (!cancelled) {
      return { error: "La compra cambió de estado y ya no puede cancelarse." };
    }

    revalidatePath(PO_PATH);
    return { ok: true };
  }

  const { error: updErr } = await supabase
    .from("purchase_orders")
    .update({ status: to })
    .eq("id", po.id);
  if (updErr) return { error: `No se pudo cambiar el estado: ${updErr.message}` };

  revalidatePath(PO_PATH);
  return { ok: true };
}

export async function cancelPurchaseOrder(
  purchaseOrderId: string,
  reasonRaw: string,
): Promise<{ ok?: boolean; error?: string }> {
  return setPurchaseOrderStatus(purchaseOrderId, "cancelada", reasonRaw);
}

// ── Recepción con CxP transaccional ────────────────────────────

const MAX_RECEIVE_ATTEMPTS = 3;

async function postPurchaseBill(
  supabase: Awaited<ReturnType<typeof createClient>>,
  identity: NonNullable<ReturnType<typeof purchaseOrderPostingIdentity>>,
): Promise<PurchaseOrderPosting> {
  try {
    const { data, error } = await supabase.rpc("post_purchase_order_bill", identity);
    if (error?.code === "42501") {
      return pendingPurchaseOrderPosting("La causación está pausada o tu acceso actual no permite contabilizarla.");
    }
    if (error?.code === "PT404") {
      return pendingPurchaseOrderPosting("Revisa el vínculo de la orden y su cuenta por pagar antes de contabilizarla.");
    }
    return error ? pendingPurchaseOrderPosting()
      : parsePurchaseOrderPosting(data, identity.p_order_id, identity.p_bill_id);
  } catch {
    return pendingPurchaseOrderPosting();
  }
}

function refreshPurchasePosting() {
  revalidatePath(PO_PATH);
  revalidatePath("/studio/tesoreria");
  revalidatePath("/studio/contabilidad");
}

export async function retryPurchaseOrderPosting(purchaseOrderId: string, billId: string): Promise<PurchaseOrderPosting> {
  const identity = purchaseOrderPostingIdentity(purchaseOrderId, billId);
  if (!identity) return pendingPurchaseOrderPosting("Revisa los identificadores de la orden y de la cuenta por pagar.");

  const supabase = await createClient();
  const denial = await capabilityDenial(supabase, "approve_money") ??
    await moduleEditDenial(supabase, "purchase-orders");
  if (denial) return pendingPurchaseOrderPosting(denial);

  const result = await postPurchaseBill(supabase, identity);
  if (result.outcome !== "pending") refreshPurchasePosting();
  return result;
}

export async function receivePurchaseOrder(
  purchaseOrderId: string,
  options: ReceivePurchaseOrderOptions,
): Promise<ReceivePurchaseOrderResult> {
  const payload = validateReceivePurchaseOrder(purchaseOrderId, options);
  if (!payload) {
    return { ok: false, reason: "input", error: "Revisa la orden, el proveedor, la cuenta de costo y el vencimiento." };
  }

  const supabase = await createClient();
  const denial = await capabilityDenial(supabase, "approve_money") ??
    await moduleEditDenial(supabase, "purchase-orders");
  if (denial) return { ok: false, reason: "permission", error: denial };

  for (let attempt = 0; attempt < MAX_RECEIVE_ATTEMPTS; attempt++) {
    let response;
    try {
      response = await supabase.rpc("receive_purchase_order_and_create_bill", payload);
    } catch {
      return unconfirmedPurchaseOrderReceipt();
    }

    const { data, error } = response;
    if (error) {
      if (error.code === "23505" && error.message === "PO_BILL_CODE_COLLISION") continue;
      if (error.code === "23514" && error.message === "PO_BILL_LEGACY_REVIEW") {
        return { ok: false, reason: "legacy", error: "Esta orden requiere revisar su cuenta por pagar anterior." };
      }
      if (error.code === "42501") {
        return { ok: false, reason: "permission", error: "Tu acceso actual no permite generar la cuenta por pagar." };
      }
      if (error.code === "PT404" && error.message === "PO_BILL_ORDER_NOT_FOUND") {
        return { ok: false, reason: "not_found", error: "No encontramos la orden de compra." };
      }
      if (error.code === "PGRST202") {
        return { ok: false, reason: "unavailable", error: "La recepción con cuenta por pagar no está disponible en este momento." };
      }
      if (typeof error.code !== "string" || !error.code || error.code.startsWith("PGRST00")) {
        return unconfirmedPurchaseOrderReceipt();
      }
      return { ok: false, reason: "rejected", error: "No pudimos completar la solicitud. Consulta la orden antes de volver a intentar." };
    }

    const receipt = parsePurchaseOrderReceipt(data, payload.p_order_id);
    if (!receipt) return unconfirmedPurchaseOrderReceipt();

    const posting = await postPurchaseBill(supabase, { p_order_id: receipt.orderId, p_bill_id: receipt.billId });
    refreshPurchasePosting();
    return { ...receipt, posting };
  }

  return { ok: false, reason: "collision", error: "El correlativo se ocupó en los tres intentos. Vuelve a intentar con los mismos datos." };
}
