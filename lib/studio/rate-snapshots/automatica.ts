import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ShipmentService } from "../shipment-types";

/**
 * SDD-0732 · Congelación automática de la tarifa de una recepción.
 *
 * La hace la RPC `congelar_tarifa_recepcion_automatica` (0602, service_role):
 * resuelve estimado aceptado → tarifa del cliente → precio público y aplica la
 * regla de sobrepeso de calculator_settings. No reemplaza una tarifa viva.
 *
 * Tolerante a la ausencia de la 0602: si la función todavía no existe, la
 * recepción/consolidación sigue su curso sin congelar (el flujo manual de la
 * tarifa queda disponible cuando la migración se aplique).
 */
/** Servicio con el que se congela al recibir (por defecto DDP) y al consolidar. */
export const SERVICIO_RECEPCION = "puerta_a_puerta_DDP" as const;
export const SERVICIO_CONSOLIDADO = "consolidado_lcl" as const;

export type ResultadoTarifaAutomatica =
  | { estado: "congelada" }
  | { estado: "sin_cambios" }
  | { estado: "no_disponible" }
  | { estado: "error"; error: string };

const SIN_MIGRACION = new Set(["PGRST202", "PGRST205", "42883", "42P01"]);

export async function congelarTarifaAutomaticaRecepcion(
  admin: SupabaseClient,
  receiptId: string,
  service: ShipmentService = "puerta_a_puerta_DDP",
): Promise<ResultadoTarifaAutomatica> {
  if (!receiptId) return { estado: "sin_cambios" };
  try {
    const { data, error } = await admin.rpc("congelar_tarifa_recepcion_automatica", {
      p_receipt_id: receiptId,
      p_service: service,
    });
    if (error) {
      if (error.code && SIN_MIGRACION.has(error.code)) return { estado: "no_disponible" };
      if (/could not find the function|does not exist/i.test(error.message ?? "")) {
        return { estado: "no_disponible" };
      }
      return { estado: "error", error: error.message ?? "error al congelar la tarifa automática" };
    }
    const row = Array.isArray(data) ? data[0] : data;
    return row ? { estado: "congelada" } : { estado: "sin_cambios" };
  } catch (e) {
    return { estado: "error", error: e instanceof Error ? e.message : String(e) };
  }
}
