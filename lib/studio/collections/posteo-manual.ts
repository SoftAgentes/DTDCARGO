import type { SupabaseClient } from "@supabase/supabase-js";
import { validateAuditReason } from "@/lib/studio/audit/reason";
import { voidReceiptFor } from "@/lib/studio/collections-actions";
import type { StudioGateAllowed } from "@/lib/studio/rbac-guard";
import {
  uuidCobroValido, type EstadoPosteoCobro, type IdentidadCobro, type ModuloCobro,
} from "./cobro-manual-sesion";

const MOTIVOS_POSTEO: Readonly<Record<string, EstadoPosteoCobro>> = {
  asentado: "asentado",
  ya_asentado: "asentado",
  vinculo_recuperado: "asentado",
  periodo_cerrado: "periodo_cerrado",
  configuracion_cierre_ausente: "pendiente_configuracion",
  plan_incompleto: "requiere_revision",
  importe_contable_invalido: "requiere_revision",
  fecha_invalida: "requiere_revision",
  asiento_incompleto: "requiere_revision",
  asiento_anulado: "requiere_revision",
  asientos_en_conflicto: "requiere_revision",
  vinculo_incoherente: "requiere_revision",
  recibo_no_posteable: "requiere_revision",
  recibo_anulado: "recibo_no_activo",
  no_disponible: "recibo_no_activo",
};

const MOTIVOS_ANULACION: Readonly<Record<string, string>> = {
  periodo_cerrado: "El recibo pertenece a un período cerrado. El cobro y su asiento siguen vigentes.",
  asiento_conciliado_requiere_revision: "El asiento ya está conciliado. Contabilidad debe revisar el vínculo antes de anular el cobro.",
  configuracion_cierre_ausente: "Falta la configuración del cierre contable. El cobro sigue vigente.",
  asiento_requiere_revision: "Contabilidad debe revisar el asiento antes de anular el cobro.",
  recibo_requiere_revision: "Contabilidad debe revisar el recibo antes de anular el cobro.",
  recibo_ya_anulado: "El recibo ya está anulado. Si conserva un asiento vigente, consulta a Contabilidad.",
  no_disponible: "No se encontró el recibo.",
};

const ANULACION_NO_CONFIRMADA = "No se pudo confirmar la anulación. Consulta el historial del recibo.";

function esColisionCorrelativo(error: { code?: string; message?: string; hint?: string | null }) {
  return error.code === "P0001"
    && error.message === "POSTEO_RECIBO_COLISION_CORRELATIVO"
    && error.hint === "dtd-posteo-recibo-reintento";
}

/** Cada llamada RPC completa su propia transacción. Se reintenta solo el correlativo confirmado. */
export async function postearReciboManual(
  supabase: SupabaseClient, modulo: ModuloCobro, reciboId: string,
): Promise<EstadoPosteoCobro> {
  try {
    for (let intento = 1; intento <= 3; intento += 1) {
      const { data, error } = await supabase.rpc("postear_cobro_manual_recuperable", {
        p_recibo: reciboId, p_modulo: modulo,
      });
      if (error) {
        if (intento < 3 && esColisionCorrelativo(error)) continue;
        return error.code === "42501" ? "sin_permiso" : "pendiente";
      }
      const estado: unknown = data?.estado;
      if (typeof estado !== "string" || !Object.hasOwn(MOTIVOS_POSTEO, estado)) return "pendiente";
      const posteo = MOTIVOS_POSTEO[estado];
      return posteo === "asentado" && !uuidCobroValido(data?.asiento_id) ? "pendiente" : posteo;
    }
  } catch {
    // Una respuesta perdida no confirma el resultado del asiento. El recibo no cambia.
    return "pendiente";
  }
  return "pendiente";
}

export function recuperarAsientoManual(
  supabase: SupabaseClient, gate: StudioGateAllowed, modulo: ModuloCobro, identidad: IdentidadCobro, reciboId: string,
): Promise<EstadoPosteoCobro> {
  if (gate.userId !== identidad?.actor || gate.tenantId !== identidad?.tenant || !uuidCobroValido(reciboId)) {
    return Promise.resolve("sin_permiso");
  }
  return postearReciboManual(supabase, modulo, reciboId);
}

/** La clasificación y el reverso manual se resuelven en la misma transacción. */
export async function anularReciboDeCobranza(
  supabase: SupabaseClient, reciboId: string, motivoRaw: string,
): Promise<{ ok?: boolean; error?: string }> {
  if (!uuidCobroValido(reciboId)) return { error: "No se encontró el recibo." };
  const motivo = validateAuditReason(motivoRaw);
  if (!motivo.ok) return { error: motivo.error };

  try {
    const { data, error } = await supabase.rpc("anular_cobro_manual_recuperable", {
      p_recibo: reciboId, p_motivo: motivo.reason,
    });
    if (error) return { error: ANULACION_NO_CONFIRMADA };
    const estado: unknown = data?.estado;
    if (estado === "legado" && data.recibo_id === reciboId) {
      return await voidReceiptFor(supabase, reciboId, motivo.reason);
    }
    if (estado === "anulado" && data.recibo_id === reciboId) return { ok: true };
    return { error: typeof estado === "string" && Object.hasOwn(MOTIVOS_ANULACION, estado)
      ? MOTIVOS_ANULACION[estado] : ANULACION_NO_CONFIRMADA };
  } catch {
    return { error: ANULACION_NO_CONFIRMADA };
  }
}
