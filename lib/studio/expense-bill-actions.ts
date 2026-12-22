/**
 * SDD-0739 · Lista de CxP abiertas por proveedor para vincular un gasto.
 *
 * Solo accounting/admin (y admin implícito por rol de la base). Devuelve la
 * CxP abierta con su saldo porque son los únicos roles que pueden ver/y
 * vincular CxP; a cualquier otro rol no se le expone ni la lista ni saldos.
 */

"use server";

import { createClient } from "@/lib/db/server";
import { getStudioRole } from "@/lib/studio/rbac-guard";
import { supplierBillBalance } from "@/lib/studio/expense-settlement";

export type OpenSupplierBillHit = {
  id: string;
  bill_code: string;
  issue_date: string;
  due_date: string;
  currency: string;
  total_amount: number;
  paid_amount: number;
  balance: number;
};

export type OpenSupplierBillsResult = {
  bills: OpenSupplierBillHit[];
  error?: string;
};

const OPEN_BILL_LIMIT = 100;

export async function listOpenSupplierBillsAction(
  supplierId: string,
): Promise<OpenSupplierBillsResult> {
  const id = (supplierId ?? "").trim();
  if (!id) return { bills: [] };

  const supabase = await createClient();
  const role = await getStudioRole(supabase);
  if (role !== "accounting" && role !== "admin") {
    return {
      bills: [],
      error: "Solo contabilidad o administración pueden ver las CxP abiertas.",
    };
  }

  try {
    const { data, error } = await supabase
      .from("supplier_bills")
      .select("id, bill_code, issue_date, due_date, currency, total_amount, paid_amount")
      .eq("supplier_id", id)
      .in("status", ["pendiente", "parcial"])
      .is("deleted_at", null)
      .order("issue_date", { ascending: true })
      .limit(OPEN_BILL_LIMIT);
    if (error) return { bills: [], error: "No se pudieron cargar las CxP abiertas." };
    const bills = ((data as Record<string, unknown>[] | null) ?? []).map((row) => {
      const total = Number(row.total_amount) || 0;
      const paid = Number(row.paid_amount) || 0;
      return {
        id: String(row.id),
        bill_code: String(row.bill_code),
        issue_date: String(row.issue_date),
        due_date: String(row.due_date),
        currency: String(row.currency),
        total_amount: total,
        paid_amount: paid,
        balance: supplierBillBalance({ total_amount: total, paid_amount: paid }),
      };
    });
    return { bills };
  } catch {
    return { bills: [], error: "No se pudieron cargar las CxP abiertas." };
  }
}
