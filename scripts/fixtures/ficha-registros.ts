import type { Shipment } from "@/lib/studio/shipment-types";

/** Registro íntegramente ficticio, tipado sin aserciones a Shipment. */
export const registroFicha = {
  id: "ficha-ficticia", tenant_id: "tenant-ficticio", code: "DTD-FICTICIO",
  status: "in_transit", shipment_service: "consolidado_lcl",
  client_name: "Nombre restringido ficticio", client_markbox: " DTD-0123 ",
  origin: "Origen ficticio", destination: "Destino ficticio", destination_gps: null,
  weight_kg: 0, volume_m3: null, vehicle_category: null, vehicle_model: null,
  notes: "Nota\ncon salto", planning_timezone: "America/Caracas", planning_version: 1,
  planned_departure_at: "2026-11-24T12:00:00Z", planned_arrival_at: null, planned_delivery_at: null,
  arrived_destination_at: null, planning_updated_at: null, planning_updated_by: null,
  delivered_at: null, pod_signed_by: null, delivery_address: null, cancellation_reason: null,
  deleted_at: null, created_at: "2026-11-24T00:00:00Z", updated_at: "2026-11-24T00:00:00Z",
} satisfies Shipment;

export type CasoFicha = { nombre: string; shipment: Shipment; canEdit: boolean; enContenedor: boolean; nombresOcultos: boolean; puedeCorregir: boolean };
const largo = "DTD-FICTICIO-" + "MARCA".repeat(12);
export const casosFicha: Record<string, CasoFicha> = {
  lectura: { nombre: "Lectura completa y texto largo", shipment: { ...registroFicha, client_markbox: largo, weight_kg: 1234.5678, volume_m3: 0.0012, notes: "Nota ficticia con salto\n" + "TextoLargo".repeat(12) }, canEdit: false, enContenedor: false, nombresOcultos: false, puedeCorregir: true },
  privado: { nombre: "Privacidad activa", shipment: registroFicha, canEdit: false, enContenedor: true, nombresOcultos: true, puedeCorregir: false },
  cero: { nombre: "Cero real y zona China", shipment: { ...registroFicha, weight_kg: 0, volume_m3: 0, planning_timezone: "Asia/Shanghai" }, canEdit: false, enContenedor: true, nombresOcultos: false, puedeCorregir: false },
  ausente: { nombre: "Datos ausentes", shipment: { ...registroFicha, client_name: null, client_markbox: null, weight_kg: null, volume_m3: null, origin: null, destination: null, notes: null, planned_departure_at: null }, canEdit: false, enContenedor: false, nombresOcultos: false, puedeCorregir: false },
  contenedor: { nombre: "Edición con contenedor y corrección", shipment: registroFicha, canEdit: true, enContenedor: true, nombresOcultos: false, puedeCorregir: true },
  sinCorreccion: { nombre: "Edición con contenedor sin corrección", shipment: registroFicha, canEdit: true, enContenedor: true, nombresOcultos: true, puedeCorregir: false },
  editable: { nombre: "Edición fuera de contenedor", shipment: registroFicha, canEdit: true, enContenedor: false, nombresOcultos: false, puedeCorregir: false },
};
