/**
 * SDD-0739 · Reglas puras de liquidación de gastos.
 *
 * Un costo = UN SOLO documento contable:
 *  - paid: gasto directo con banco/caja/tarjeta como haber.
 *  - bill_created: CxP 1:1; la CxP asienta DR gasto / CR 2.1.1 y el gasto NO
 *    emite asiento propio.
 *  - bill_linked: atribución/soporte a una CxP abierta; no toca total ni asiento.
 *
 * Este módulo no importa Supabase ni React: lo usan server actions, posting y UI.
 */

import type { CostCategoryKey } from "@/lib/studio/costing/types";
import type {
  ExpenseBillingMode,
  ExpenseCurrency,
} from "@/lib/studio/expense-types";

export const EXPENSE_BILLING_MODES: readonly ExpenseBillingMode[] = [
  "paid",
  "bill_created",
  "bill_linked",
];

export function isExpenseBillingMode(value: unknown): value is ExpenseBillingMode {
  return value === "paid" || value === "bill_created" || value === "bill_linked";
}

/**
 * Categoría del gasto → renglón de Costing de la CxP creada.
 * "aduana" → customs; "flete" → freight; "transporte local" → transport;
 * el resto → other. Acepta también las claves operativas equivalentes.
 */
export function costCategoryForExpense(category: string): CostCategoryKey {
  const normalized = category.trim().toLowerCase();
  if (normalized === "aduana" || normalized === "op_customs_local") return "customs";
  if (normalized === "flete" || normalized === "freight") return "freight";
  if (
    normalized === "op_local_transport" ||
    normalized === "transporte local" ||
    normalized === "transporte_local" ||
    normalized === "transport"
  ) {
    return "transport";
  }
  return "other";
}

export type SettlementAccountLike = {
  code: string;
  qbo_type: string | null;
  is_postable: boolean;
};

/** Cuenta de banco/caja válida para el haber del gasto pagado. */
export function isBankOrCashAccount(acct: SettlementAccountLike): boolean {
  if (!acct.is_postable) return false;
  return acct.qbo_type === "Bank" || acct.code.startsWith("1.1.1");
}

/** Tarjeta de crédito válida para el haber del gasto pagado. */
export function isCreditCardAccount(acct: SettlementAccountLike): boolean {
  if (!acct.is_postable) return false;
  return acct.qbo_type === "Credit Card" || acct.code.startsWith("2.1.2");
}

/** Cuenta de salida aceptada para un gasto pagado (banco/caja o tarjeta). */
export function isExpenseBankAccount(acct: SettlementAccountLike): boolean {
  return isBankOrCashAccount(acct) || isCreditCardAccount(acct);
}

/**
 * ¿El gasto debe emitir asiento propio de gasto? Solo si liquida en `paid` y
 * no tiene una CxP asociada. `bill_created` / `bill_linked` nunca duplican.
 */
export function shouldPostExpenseEntry(input: {
  billing_mode?: ExpenseBillingMode | null;
  supplier_bill_id?: string | null;
}): boolean {
  const mode = input.billing_mode ?? "paid";
  return mode === "paid" && !input.supplier_bill_id;
}

export type OpenBillLike = {
  status: string;
  deleted_at?: string | null;
  supplier_id?: string | null;
  currency?: string | null;
  total_amount: number | string;
  paid_amount: number | string;
};

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function supplierBillBalance(bill: Pick<OpenBillLike, "total_amount" | "paid_amount">): number {
  return roundMoney(Number(bill.total_amount) - Number(bill.paid_amount));
}

export function isSupplierBillLive(bill: Pick<OpenBillLike, "status" | "deleted_at">): boolean {
  return bill.deleted_at == null && bill.status !== "anulada";
}

export function isSupplierBillOpen(bill: Pick<OpenBillLike, "status" | "deleted_at">): boolean {
  return bill.deleted_at == null && (bill.status === "pendiente" || bill.status === "parcial");
}

export function canLinkExpenseToBill(input: {
  expenseAmount: number;
  expenseCurrency: ExpenseCurrency | string;
  supplierId: string;
  bill: OpenBillLike | null;
}): { ok: true } | { ok: false; error: string } {
  const { bill } = input;
  if (!bill) return { ok: false, error: "La CxP elegida ya no está disponible." };
  if (!isSupplierBillOpen(bill)) {
    return { ok: false, error: "Solo puedes vincular una CxP abierta (pendiente o parcial)." };
  }
  if (bill.supplier_id && bill.supplier_id !== input.supplierId) {
    return { ok: false, error: "La CxP elegida no pertenece al proveedor seleccionado." };
  }
  if (bill.currency && bill.currency !== input.expenseCurrency) {
    return { ok: false, error: "La moneda del gasto debe coincidir con la moneda de la CxP." };
  }
  const balance = supplierBillBalance(bill);
  if (roundMoney(input.expenseAmount) > balance) {
    const moneda = bill.currency ?? "";
    return {
      ok: false,
      error: `El monto del gasto supera el saldo de la CxP (${balance.toFixed(2)} ${moneda}).`,
    };
  }
  return { ok: true };
}
