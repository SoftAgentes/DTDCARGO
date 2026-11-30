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
