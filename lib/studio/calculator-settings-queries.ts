/**
 * Query del módulo Parámetros del calculador (Fase 3 Slice A).
 *
 * RLS filtra por tenant_id automáticamente — no se pasa tenant_id como param.
 * Consumido por app/studio/(app)/tarifas/page.tsx para poblar la pestaña
 * Parámetros.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_CALCULATOR_SETTINGS,
  type CalculatorSettings,
} from "./calculator-settings-types";
import type { ReglaSobrepeso } from "@/lib/shared/sobrepeso";

type SettingsRow = {
  tenant_id: string;
  peso_incluido_kg: number | string;
  recargo_excedente_kg: number | string;
  peso_max_envio_kg: number | string;
  descuento_valencia: number | string;
  recargo_embalaje_especial: number | string;
  recargo_bateria_mult: number | string;
  threshold_casco_km: number | string;
  tarifa_km_fuera_casco: number | string;
  cbm_max_contenedor: number | string;
  peso_max_contenedor_kg: number | string;
  updated_at: string;
  updated_by: string | null;
};

/**
 * Lee la config del calculador del tenant logueado (singleton).
 * Devuelve `null` si el tenant todavía no guardó config — el caller usa
 * `DEFAULT_CALCULATOR_SETTINGS` para poblar el form en ese caso.
 *
 * Postgres devuelve numeric como string vía PostgREST; lo normalizamos a number.
 */
export async function getCalculatorSettings(
  supabase: SupabaseClient,
): Promise<CalculatorSettings | null> {
  const { data, error } = await supabase
    .from("calculator_settings")
    .select(
      "tenant_id, peso_incluido_kg, recargo_excedente_kg, peso_max_envio_kg, descuento_valencia, recargo_embalaje_especial, recargo_bateria_mult, threshold_casco_km, tarifa_km_fuera_casco, cbm_max_contenedor, peso_max_contenedor_kg, updated_at, updated_by",
    )
    .maybeSingle<SettingsRow>();

  if (error || !data) return null;

  return {
    tenant_id: data.tenant_id,
    pesoIncluidoKg: Number(data.peso_incluido_kg),
    recargoExcedenteKg: Number(data.recargo_excedente_kg),
    pesoMaxEnvioKg: Number(data.peso_max_envio_kg),
    descuentoValencia: Number(data.descuento_valencia),
    recargoEmbalajeEspecial: Number(data.recargo_embalaje_especial),
    recargoBateriaMult: Number(data.recargo_bateria_mult),
    thresholdCascoKm: Number(data.threshold_casco_km),
    tarifaKmFueraCasco: Number(data.tarifa_km_fuera_casco),
    cbmMaxContenedor: Number(data.cbm_max_contenedor),
    pesoMaxContenedorKg: Number(data.peso_max_contenedor_kg),
    updated_at: data.updated_at,
    updated_by: data.updated_by,
  };
}

/**
 * SDD-0732 · Regla de sobrepeso configurada en calculator_settings (Ajustes >
 * Calculadora pública > Modelo de peso). Sin fila o valor inválido, devuelve
 * los defaults aprobados de DEFAULT_CALCULATOR_SETTINGS. Es la misma fuente
 * que lee la RPC de la base; este helper es para los cálculos/etiquetas TS.
 */
export async function getReglaSobrepeso(
  supabase: SupabaseClient,
  tenantId?: string,
): Promise<ReglaSobrepeso> {
  const fallback: ReglaSobrepeso = {
    pesoIncluidoKg: DEFAULT_CALCULATOR_SETTINGS.pesoIncluidoKg,
    recargoExcedenteKg: DEFAULT_CALCULATOR_SETTINGS.recargoExcedenteKg,
  };
  try {
    let query = supabase
      .from("calculator_settings")
      .select("peso_incluido_kg, recargo_excedente_kg");
    if (tenantId) query = query.eq("tenant_id", tenantId);
    const { data, error } = await query.maybeSingle<{
      peso_incluido_kg: number | string;
      recargo_excedente_kg: number | string;
    }>();
    if (error || !data) return fallback;
    const kg = Number(data.peso_incluido_kg);
    const precio = Number(data.recargo_excedente_kg);
    if (!Number.isFinite(kg) || kg <= 0 || !Number.isFinite(precio) || precio < 0) return fallback;
    return { pesoIncluidoKg: kg, recargoExcedenteKg: precio };
  } catch {
    return fallback;
  }
}
