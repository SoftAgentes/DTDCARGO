/**
 * SDD-0719 §4.8 · El interruptor `soporte_casos`, leído desde el portal.
 *
 * El cliente del portal no lee `feature_flags` con su sesión (la RLS es del equipo), así que
 * se lee con la credencial de servicio y SIEMPRE por el tenant del principal de la sesión.
 *
 * Apagado es el comportamiento de hoy, así que ante cualquier duda la respuesta es apagado:
 * sin fila (la 0574 todavía no se aplicó), con error de lectura (`listFeatureFlags` cae a
 * los valores por defecto) o si la lectura lanza. La base repite la regla: con el
 * interruptor apagado las funciones de casos rechazan con SC001.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { listFeatureFlags } from "@/lib/studio/feature-flags-queries";

export async function soporteCasosEncendido(admin: SupabaseClient, tenantId: string | null | undefined): Promise<boolean> {
  if (!tenantId) return false;
  try {
    const flags = await listFeatureFlags(admin, tenantId);
    return flags.soporte_casos === true;
  } catch {
    return false;
  }
}
