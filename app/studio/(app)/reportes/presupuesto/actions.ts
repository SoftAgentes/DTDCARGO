"use server";

/**
 * SDD-0753 · Captura e importación del presupuesto (Fase 4).
 *
 * Toda escritura pasa por el gate de edición de Contabilidad
 * (`moduleEditGate(supabase, "accounting")`), el mismo de las acciones de
 * Contabilidad: solo accounting/admin del tenant, con el tenant resuelto por
 * el gate y RLS de sesión en `public.budgets`. Nunca se usa `createAdminClient`.
 */

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/db/server";
import { listAccountsComplete } from "@/lib/studio/account-queries";
import { moduleEditGate } from "@/lib/studio/rbac-guard";
import {
  parsearCsvPresupuesto,
  primerDiaDeMes,
  validarCamposPresupuesto,
  type CuentaParaPresupuesto,
  type ErrorLineaCsv,
} from "@/lib/studio/reports/contables/presupuesto";

export type PresupuestoActionState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  erroresCsv?: ErrorLineaCsv[];
  mensaje?: string;
};

async function cuentasPermitidas(supabase: SupabaseClient): Promise<CuentaParaPresupuesto[]> {
  const cuentas = await listAccountsComplete(supabase);
  return cuentas
    .filter(
      (c) =>
        (c.type === "I" || c.type === "CGS" || c.type === "G") &&
        c.is_postable !== false,
    )
    .map((c) => ({ id: c.id, code: c.code }));
}

function revalidarPresupuesto(): void {
  revalidatePath("/studio/reportes/presupuesto");
  revalidatePath("/studio/reportes/presupuesto-vs-real");
}

export async function guardarPresupuestoLineaAction(
  _prev: PresupuestoActionState,
  formData: FormData,
): Promise<PresupuestoActionState> {
  const supabase = await createClient();
  const gate = await moduleEditGate(supabase, "accounting");
  if (!gate.ok) return { error: gate.denied };

  const campos = {
    cuenta: String(formData.get("cuenta") ?? ""),
    mes: String(formData.get("mes") ?? ""),
    monto: String(formData.get("monto") ?? ""),
    moneda: String(formData.get("moneda") ?? ""),
    tasa: String(formData.get("tasa") ?? ""),
    responsable: String(formData.get("responsable") ?? ""),
    version: String(formData.get("version") ?? ""),
  };
  const cuentas = await cuentasPermitidas(supabase);
  const res = validarCamposPresupuesto(campos, cuentas);
  if (!res.ok) return { error: res.error };

  const { error } = await supabase.from("budgets").upsert(
    {
      tenant_id: gate.tenantId,
      account_id: res.fila.accountId,
      period_month: res.fila.periodMonth,
      amount: res.fila.amount,
      currency: res.fila.currency,
      fx_rate: res.fila.fxRate,
      responsible: res.fila.responsible,
      version: res.fila.version,
    },
    { onConflict: "tenant_id,version,account_id,period_month" },
  );
  if (error) return { error: `No se pudo guardar el presupuesto: ${error.message}` };

  revalidarPresupuesto();
  return {
    ok: true,
    mensaje: `Presupuesto guardado: ${res.fila.cuentaCodigo} · ${res.fila.periodMonth.slice(0, 7)} · versión ${res.fila.version}.`,
  };
}

export async function eliminarPresupuestoLineaAction(input: {
  version: string;
  accountId: string;
  periodMonth: string;
}): Promise<PresupuestoActionState> {
  const supabase = await createClient();
  const gate = await moduleEditGate(supabase, "accounting");
  if (!gate.ok) return { error: gate.denied };

  const version = String(input?.version ?? "").trim();
  const accountId = String(input?.accountId ?? "").trim();
  const mes = primerDiaDeMes(String(input?.periodMonth ?? ""));
  if (!version || version.length > 60) return { error: "Indica una versión válida." };
  if (!accountId) return { error: "Indica la cuenta de la línea a borrar." };
  if (!mes) return { error: "Indica un mes válido (AAAA-MM)." };

  const { data, error } = await supabase
    .from("budgets")
    .delete()
    .eq("tenant_id", gate.tenantId)
    .eq("version", version)
    .eq("account_id", accountId)
    .eq("period_month", mes)
    .select("id");
  if (error) return { error: `No se pudo borrar la línea de presupuesto: ${error.message}` };
  if (!Array.isArray(data) || data.length === 0) {
    return { error: "No se encontró la línea de presupuesto a borrar." };
  }

  revalidarPresupuesto();
  return { ok: true, mensaje: "Línea de presupuesto eliminada." };
}

export async function importarPresupuestoCsvAction(
  _prev: PresupuestoActionState,
  formData: FormData,
): Promise<PresupuestoActionState> {
  const supabase = await createClient();
  const gate = await moduleEditGate(supabase, "accounting");
  if (!gate.ok) return { error: gate.denied };

  const texto = String(formData.get("csv") ?? "");
  if (!texto.trim()) return { error: "Pega el contenido CSV del presupuesto." };

  const cuentas = await cuentasPermitidas(supabase);
  const parsed = parsearCsvPresupuesto(texto, cuentas);
  if (parsed.errores.length > 0) {
    return {
      error: "El CSV tiene errores; no se guardó ninguna línea.",
      erroresCsv: parsed.errores,
    };
  }

  const filas = parsed.filas.map((f) => ({
    tenant_id: gate.tenantId,
    account_id: f.accountId,
    period_month: f.periodMonth,
    amount: f.amount,
    currency: f.currency,
    fx_rate: f.fxRate,
    responsible: f.responsible,
    version: f.version,
  }));

  for (let i = 0; i < filas.length; i += 200) {
    const lote = filas.slice(i, i + 200);
    const { error } = await supabase
      .from("budgets")
      .upsert(lote, { onConflict: "tenant_id,version,account_id,period_month" });
    if (error) {
      return { error: `No se pudo importar el presupuesto: ${error.message}` };
    }
  }

  revalidarPresupuesto();
  return {
    ok: true,
    mensaje: `Se importaron ${filas.length} línea(s) de presupuesto.`,
  };
}
