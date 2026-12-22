/**
 * Tipos del módulo Órdenes de compra (SDD-0071) — la OC de DTD.
 * Matchea el schema de supabase/migrations/0124_purchase_orders.sql
 * (purchase_orders + purchase_order_items).
 *
 * La OC de DTD es el gemelo "compras" de la Orden de venta: DTD compra
 * mercancía POR el cliente (compra asistida) → al recibir genera el Bill
 * (0044 Tesorería). El costo (total_cost_usd) se deriva de la suma de los
 * ítems (qty * unit_cost_usd).
 *
 * Helpers PUROS + validadores manuales (no Zod, patrón del repo).
 */

import { isCalendarDate } from "@/lib/shared/fechas-caracas";
import { BILL_CODE_RE } from "@/lib/studio/treasury/types";
import {
  DEFAULT_DOCUMENT_NUMBERING,
  formatearCodigoDocumento,
  type DocumentNumberingConfig,
} from "../document-numbering";

// ── Tonos de badge (set del sistema) ──────────────────────────
export type BadgeTone =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

// ╔═══════════════════════════════════════════════════════════╗
// ║ Estado de la OC (enum de display)                         ║
// ╚═══════════════════════════════════════════════════════════╝

export type PurchaseOrderStatus =
  | "borrador"
  | "confirmada"
  | "recibida"
  | "facturada"
  | "cerrada"
  | "cancelada";

export const PURCHASE_ORDER_STATUS: Record<
  PurchaseOrderStatus,
  { label: string; tone: BadgeTone }
> = {
  borrador: { label: "Borrador", tone: "neutral" },
  confirmada: { label: "Confirmada", tone: "info" },
  recibida: { label: "Recibida", tone: "success" },
  facturada: { label: "Facturada (Bill)", tone: "success" },
  cerrada: { label: "Cerrada", tone: "neutral" },
  cancelada: { label: "Cancelada", tone: "neutral" },
};

export const PURCHASE_ORDER_STATUSES = Object.keys(
  PURCHASE_ORDER_STATUS,
) as PurchaseOrderStatus[];

export function purchaseOrderStatusLabel(status: string): string {
  return PURCHASE_ORDER_STATUS[status as PurchaseOrderStatus]?.label ?? status;
}
export function purchaseOrderStatusTone(status: string): BadgeTone {
  return PURCHASE_ORDER_STATUS[status as PurchaseOrderStatus]?.tone ?? "neutral";
}

export function isPurchaseOrderStatus(v: unknown): v is PurchaseOrderStatus {
  return typeof v === "string" && v in PURCHASE_ORDER_STATUS;
}

/**
 * Transiciones de status permitidas. PURA — testeable sin DB.
 *
 *   borrador   → confirmada · cancelada
 *   confirmada → recibida · cancelada
 *   recibida   → facturada (genera Bill) · cerrada
 *   facturada  → cerrada
 *   cerrada    → (terminal)
 *   cancelada  → (terminal)
 *
 * 'facturada' NO se setea por transición manual: lo pone receivePurchaseOrder
 * al crear el Bill. La incluimos en el grafo para validar el orden, pero
 * `canTransition` para 'facturada' devuelve false desde la UI (solo el motor).
 */
const ALLOWED_TRANSITIONS: Record<PurchaseOrderStatus, PurchaseOrderStatus[]> = {
  borrador: ["confirmada", "cancelada"],
  confirmada: ["recibida", "cancelada"],
  recibida: ["cerrada"], // 'facturada' la pone el motor (receive → Bill)
  facturada: ["cerrada"],
  cerrada: [],
  cancelada: [],
};

/** ¿Se puede pasar la OC de `from` a `to` por acción manual del operador? PURA. */
export function canTransition(
  from: string,
  to: string,
): boolean {
  if (!isPurchaseOrderStatus(from) || !isPurchaseOrderStatus(to)) return false;
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/** Estados terminales (no admiten más cambios). PURA. */
export function isTerminalStatus(status: string): boolean {
  return status === "cerrada" || status === "cancelada";
}

/** ¿La OC está lista para recibir (→ generar Bill)? Solo 'confirmada' o 'recibida' sin Bill. */
export function canReceive(
  po: Pick<PurchaseOrder, "status" | "bill_id">,
): boolean {
  if (po.bill_id) return false; // ya generó su Bill
  return po.status === "confirmada" || po.status === "recibida";
}

// ╔═══════════════════════════════════════════════════════════╗
// ║ Filas persistidas                                         ║
// ╚═══════════════════════════════════════════════════════════╝

export type PurchaseOrder = {
  id: string;
  tenant_id: string;
  purchase_order_code: string;
  client_markbox: string | null;
  supplier_id: string | null;
  supplier_name: string | null;
  sales_order_id: string | null;
  status: PurchaseOrderStatus;
  total_cost_usd: number;
  bill_id: string | null;
  /** Marca de origen de la CxP de Compras (0577), ausente en el legado. */
  bill_origin_ready?: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type PurchaseOrderItem = {
  id: string;
  tenant_id: string;
  purchase_order_id: string;
  description: string;
  qty: number;
  unit_cost_usd: number;
  position: number;
  created_at: string;
  updated_at: string;
};

// ╔═══════════════════════════════════════════════════════════╗
// ║ Cálculo de total (helpers PUROS)                          ║
// ╚═══════════════════════════════════════════════════════════╝

/** Costo de una línea: qty * unit_cost_usd (no negativo, redondeado a 2). PURA. */
export function itemLineTotal(
  item: Pick<PurchaseOrderItem, "qty" | "unit_cost_usd">,
): number {
  const total = Number(item.qty) * Number(item.unit_cost_usd);
  return round2(Math.max(0, Number.isFinite(total) ? total : 0));
}

/** Suma de los ítems = total_cost_usd de la OC (redondeado a 2). PURA. */
export function computeTotalCost(
  items: Pick<PurchaseOrderItem, "qty" | "unit_cost_usd">[],
): number {
  return round2(items.reduce((acc, it) => acc + itemLineTotal(it), 0));
}

// ╔═══════════════════════════════════════════════════════════╗
// ║ Inputs + validadores manuales (no Zod, patrón del repo)   ║
// ╚═══════════════════════════════════════════════════════════╝

/** Una línea editable de la OC (sin id/timestamps). */
export type PurchaseOrderItemInput = {
  description: string;
  qty: number;
  unitCostUsd: number;
};

/** Lo que el operador edita al crear/editar una OC (sin code/status/timestamps). */
export type PurchaseOrderInput = {
  clientMarkbox: string | null;
  supplierId: string | null;
  supplierName: string | null;
  salesOrderId: string | null;
  notes: string | null;
  items: PurchaseOrderItemInput[];
};

export type PurchaseOrderActionState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Partial<Record<keyof PurchaseOrderInput, string>>;
  purchaseOrderCode?: string;
};

/**
 * Validación manual del input de la OC (sin zod, patrón del repo).
 *
 * Reglas (criterios de aceptación §6):
 *  - al menos un ítem con descripción.
 *  - cada ítem: descripción requerida, qty > 0, unitCostUsd ≥ 0.
 *  - proveedor: supplierId (ficha suppliers_cn) O supplierName libre — al menos uno.
 *  - clientMarkbox / salesOrderId / notes opcionales.
 *
 * Los ítems sin descripción se descartan (filas vacías del form); si tras
 * filtrar no queda ninguno → error.
 */
export function validatePurchaseOrderInput(
  input: Partial<PurchaseOrderInput>,
): {
  input?: PurchaseOrderInput;
  fieldErrors?: PurchaseOrderActionState["fieldErrors"];
} {
  const errors: PurchaseOrderActionState["fieldErrors"] = {};

  const supplierId = (input.supplierId ?? "").toString().trim() || null;
  const supplierName = (input.supplierName ?? "").toString().trim() || null;
  if (!supplierId && !supplierName) {
    errors.supplierName =
      "Indica el proveedor (elige una ficha o escribe el nombre).";
  }

  // Filtrar ítems vacíos (sin descripción) y validar el resto.
  const rawItems = Array.isArray(input.items) ? input.items : [];
  const cleaned: PurchaseOrderItemInput[] = [];
  let badItem = false;
  for (const it of rawItems) {
    const description = (it?.description ?? "").toString().trim();
    if (!description) continue; // fila vacía → se descarta
    const qty = Number(it?.qty);
    const unitCostUsd = Number(it?.unitCostUsd);
    if (!Number.isFinite(qty) || qty <= 0) {
      badItem = true;
      continue;
    }
    if (!Number.isFinite(unitCostUsd) || unitCostUsd < 0) {
      badItem = true;
      continue;
    }
    cleaned.push({
      description,
      qty: round2(qty),
      unitCostUsd: round2(unitCostUsd),
    });
  }

  if (cleaned.length === 0) {
    errors.items = badItem
      ? "Revisa las líneas: cantidad mayor a cero y costo no negativo."
      : "Agrega al menos un ítem con descripción.";
  } else if (badItem) {
    errors.items =
      "Alguna línea tiene cantidad o costo inválido (qty > 0, costo ≥ 0).";
  }

  if (Object.keys(errors).length > 0) {
    return { fieldErrors: errors };
  }

  return {
    input: {
      clientMarkbox: (input.clientMarkbox ?? "").toString().trim() || null,
      supplierId,
      supplierName,
      salesOrderId: (input.salesOrderId ?? "").toString().trim() || null,
      notes: (input.notes ?? "").toString().trim() || null,
      items: cleaned,
    },
  };
}

// ── Contrato de recepción con CxP ─────────────────────────────

export type ReceivePurchaseOrderOptions = {
  supplierId: string;
  expenseAccountId: string;
  dueDate?: string | null;
};

export type PurchaseOrderReceipt = {
  ok: true;
  orderId: string;
  billId: string;
  billCode: string;
  result: "created" | "already_linked";
  posting: PurchaseOrderPosting;
};

export type PurchaseOrderPosting =
  | { outcome: "posted" | "already_posted"; entryId: string; entryCode: string }
  | { outcome: "pending"; message: string };

export type PurchaseOrderReceiptFailure = {
  ok: false;
  reason: "input" | "permission" | "not_found" | "legacy" | "rejected" | "unconfirmed" | "unavailable" | "collision";
  error: string;
};

export type ReceivePurchaseOrderResult = PurchaseOrderReceipt | PurchaseOrderReceiptFailure;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NIL_UUID = "00000000-0000-0000-0000-000000000000";

function normalizedId(value: unknown): string | null {
  if (typeof value !== "string" || value.length !== 36 || !UUID_RE.test(value) || value === NIL_UUID) return null;
  return value.toLowerCase();
}

export function validateReceivePurchaseOrder(purchaseOrderId: unknown, options: ReceivePurchaseOrderOptions) {
  const orderId = normalizedId(purchaseOrderId);
  const supplierId = normalizedId(options?.supplierId);
  const expenseAccountId = normalizedId(options?.expenseAccountId);
  const dueDate = options?.dueDate ?? null;
  if (!orderId || !supplierId || !expenseAccountId || (dueDate !== null && !isCalendarDate(dueDate))) return null;

  return Object.freeze({
    p_order_id: orderId,
    p_supplier_id: supplierId,
    p_expense_account_id: expenseAccountId,
    p_due_date: dueDate,
  });
}

export function parsePurchaseOrderReceipt(value: unknown, orderId: string): Omit<PurchaseOrderReceipt, "posting"> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const receipt = value as Record<string, unknown>;
  const billId = normalizedId(receipt.bill_id);
  const { result, bill_code: billCode } = receipt;
  if (
    !billId || normalizedId(receipt.purchase_order_id) !== orderId ||
    typeof billCode !== "string" || billCode !== billCode.trim() || !BILL_CODE_RE.test(billCode) ||
    (result !== "created" && result !== "already_linked")
  ) return null;
  return { ok: true, orderId, billId, billCode, result };
}

const POSTING_MESSAGES: Record<string, string> = {
  bill_not_postable: "Revisa el estado de la cuenta por pagar antes de contabilizarla.",
  invalid_issue_date: "Revisa la fecha de emisión de la cuenta por pagar.",
  invalid_amount: "El importe de la cuenta por pagar requiere revisión.",
  invalid_rate: "La tasa guardada en la cuenta por pagar requiere revisión.",
  missing_accounts: "Revisa las cuentas de costo y de control de CxP en Contabilidad.",
  period_closed: "El período contable de la fecha de emisión está cerrado.",
  existing_requires_review: "El asiento existente necesita revisión en Contabilidad.",
};

export function pendingPurchaseOrderPosting(message = "No pudimos confirmar el asiento. Puedes reintentar la causación de esta cuenta por pagar."): PurchaseOrderPosting {
  return { outcome: "pending", message };
}

export function purchaseOrderPostingIdentity(orderId: unknown, billId: unknown) {
  const order = normalizedId(orderId);
  const bill = normalizedId(billId);
  return order && bill ? { p_order_id: order, p_bill_id: bill } : null;
}

export function parsePurchaseOrderPosting(value: unknown, orderId: string, billId: string): PurchaseOrderPosting {
  if (!value || typeof value !== "object" || Array.isArray(value)) return pendingPurchaseOrderPosting();
  const result = value as Record<string, unknown>;
  if (normalizedId(result.purchase_order_id) !== orderId || normalizedId(result.bill_id) !== billId) {
    return pendingPurchaseOrderPosting();
  }
  if (result.outcome === "pending" && typeof result.reason === "string" && Object.hasOwn(POSTING_MESSAGES, result.reason)) {
    return pendingPurchaseOrderPosting(POSTING_MESSAGES[result.reason]);
  }
  const entryId = normalizedId(result.entry_id);
  if ((result.outcome === "posted" || result.outcome === "already_posted") && entryId &&
      typeof result.entry_code === "string" && /^A-\d{4}-\d{4,}$/.test(result.entry_code)) {
    return { outcome: result.outcome, entryId, entryCode: result.entry_code };
  }
  return pendingPurchaseOrderPosting();
}

export function unconfirmedPurchaseOrderReceipt(): PurchaseOrderReceiptFailure {
  return {
    ok: false,
    reason: "unconfirmed",
    error: "No pudimos confirmar el vínculo de la cuenta por pagar. Consulta la orden y, si hace falta, reintenta con los mismos datos.",
  };
}

// ╔═══════════════════════════════════════════════════════════╗
// ║ Código correlativo (espejo en TS para test sin DB)        ║
// ╚═══════════════════════════════════════════════════════════╝

/**
 * Patrón del purchase_order_code (SDD-0733): acepta cualquier sigla configurable
 * sin año (`PREFIJO-NNNN`, default `OC-NNNN`) y los históricos `CA####` (0208) y
 * `OC-YYYY-NNNN` (0124).
 */
export const PURCHASE_ORDER_CODE_RE =
  /^(?:[A-Z][A-Z0-9]{0,7}-[0-9]+|OC-[0-9]{4}-[0-9]{4,}|CA[0-9]{4,})$/;

/** Formatea un purchase_order_code. Espejo en TS de la SQL next_purchase_order_code. */
export function formatPurchaseOrderCode(
  seq: number,
  config: Partial<DocumentNumberingConfig> = DEFAULT_DOCUMENT_NUMBERING.purchase_order,
): string {
  return formatearCodigoDocumento("purchase_order", seq, config);
}
