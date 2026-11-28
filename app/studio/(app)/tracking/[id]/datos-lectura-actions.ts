"use server";

import { createClient } from "@/lib/db/server";
import { leerCargaDelEmbarque } from "@/lib/studio/medidas-embarque-queries";
import { canSeeClientNames, type MembresiaConRegion } from "@/lib/studio/privacidad-cn";
import { moduleEditGate, moduleViewDenial } from "@/lib/studio/rbac-guard";
import type { Shipment } from "@/lib/studio/shipment-types";

export type LecturaDatosEnvio =
  Pick<Shipment, "origin" | "destination" | "vehicle_category" | "vehicle_model" | "notes" | "status" | "shipment_service"> &
  Partial<Pick<Shipment, "destination_gps" | "weight_kg" | "volume_m3">>;

type ContextoLectura = { nombresOcultos: boolean; enContenedor: boolean };
type ResultadoLectura = { ok: true; datos: LecturaDatosEnvio } | { ok: false; error: string };

const UUID = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const ERROR_LECTURA = "No pudimos actualizar los datos. Intenta de nuevo.";
const CAMBIO_CONTEXTO = "Cambió el acceso o la carga del envío. Recarga la ficha para continuar.";

export async function leerDatosEnvio(shipmentId: string, contexto: ContextoLectura): Promise<ResultadoLectura> {
  if (typeof shipmentId !== "string" || !UUID.test(shipmentId) ||
      typeof contexto?.nombresOcultos !== "boolean" || typeof contexto?.enContenedor !== "boolean") {
    return { ok: false, error: ERROR_LECTURA };
  }

  try {
    const supabase = await createClient();
    if (await moduleViewDenial(supabase, "tracking")) return { ok: false, error: CAMBIO_CONTEXTO };
    const gate = await moduleEditGate(supabase, "tracking");
    if (!gate.ok || !gate.tenantId || !gate.userId) return { ok: false, error: CAMBIO_CONTEXTO };

    const { data: membresia, error: errorMembresia } = await supabase
      .from("user_tenants")
      .select("region, role")
      .eq("tenant_id", gate.tenantId)
      .eq("user_id", gate.userId)
      .is("disabled_at", null)
      .maybeSingle<MembresiaConRegion>();
    if (errorMembresia) return { ok: false, error: ERROR_LECTURA };
    if (!membresia || membresia.role !== gate.role) return { ok: false, error: CAMBIO_CONTEXTO };

    const nombresOcultos = !canSeeClientNames(membresia);
    if (nombresOcultos !== contexto.nombresOcultos) return { ok: false, error: CAMBIO_CONTEXTO };

    const carga = await leerCargaDelEmbarque(supabase, shipmentId);
    if (carga.lecturaFallida) return { ok: false, error: ERROR_LECTURA };
    if (carga.enContenedor !== contexto.enContenedor) return { ok: false, error: CAMBIO_CONTEXTO };

    const columnas = [
      "origin", "destination", "vehicle_category", "vehicle_model", "notes", "status", "shipment_service",
      ...(!nombresOcultos ? ["destination_gps"] : []),
      ...(!carga.enContenedor ? ["weight_kg", "volume_m3"] : []),
    ];
    const { data, error } = await supabase
      .from("shipments")
      .select(columnas.join(","))
      .eq("tenant_id", gate.tenantId)
      .eq("id", shipmentId)
      .is("deleted_at", null)
      .maybeSingle<LecturaDatosEnvio>();
    if (error || !data) return { ok: false, error: ERROR_LECTURA };

    const datos: LecturaDatosEnvio = {
      origin: data.origin,
      destination: data.destination,
      vehicle_category: data.vehicle_category,
      vehicle_model: data.vehicle_model,
      notes: data.notes,
      status: data.status,
      shipment_service: data.shipment_service,
    };
    if (!nombresOcultos) datos.destination_gps = data.destination_gps ?? null;
    if (!carga.enContenedor) {
      datos.weight_kg = data.weight_kg ?? null;
      datos.volume_m3 = data.volume_m3 ?? null;
    }
    return { ok: true, datos };
  } catch {
    return { ok: false, error: ERROR_LECTURA };
  }
}
