"use server";

/**
 * SDD-0721 - guardar y publicar el plan manual de seguimiento de un contenedor.
 * Cualquier empleado activo del tenant puede editarlo; la sesion de cliente no
 * tiene membership en user_tenants y queda fuera.
 */
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/db/server";
import { getStudioAccess } from "@/lib/studio/rbac-guard";
import { validateTrackingPlanInput, type TrackingPlanWithMeta } from "@/lib/studio/tracking-manual";
import { getTrackingPlan, saveTrackingPlanRow } from "@/lib/studio/tracking-manual-queries";

export type SaveTrackingPlanResult = {
  ok?: boolean;
  error?: string;
  plan?: TrackingPlanWithMeta;
};

export async function saveConsolidationTrackingPlan(
  consolidationId: string,
  raw: unknown,
): Promise<SaveTrackingPlanResult> {
  if (typeof consolidationId !== "string" || !consolidationId.trim()) {
    return { error: "Falta el contenedor." };
  }
  const validation = validateTrackingPlanInput(raw);
  if (!validation.ok) return { error: validation.error };

  const supabase = await createClient();
  const access = await getStudioAccess(supabase);
  if (!access.tenantId || !access.userId || !access.role) {
    return { error: "Tu sesion no tiene acceso de empleado a este Studio." };
  }

  const { data: cont, error: contErr } = await supabase
    .from("consolidations")
    .select("id")
    .eq("id", consolidationId)
    .eq("tenant_id", access.tenantId)
    .is("deleted_at", null)
    .maybeSingle();
  if (contErr || !cont) return { error: "No encontramos ese contenedor." };

  const previous = await getTrackingPlan(supabase, consolidationId);
  const saved = await saveTrackingPlanRow(supabase, {
    tenantId: access.tenantId,
    consolidationId,
    userId: access.userId,
    plan: validation.input,
    previous,
  });
  if (!saved.ok) return { error: `No se pudo guardar el seguimiento: ${saved.error}` };

  revalidatePath("/studio/naviera");
  revalidatePath("/studio/tracking");
  revalidatePath("/portal/envios", "layout");
  return { ok: true, plan: saved.plan };
}
