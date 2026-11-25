import { Migas } from "@/app/studio/_components/ui/Migas";
import { ShipmentHeader } from "@/app/studio/(app)/tracking/[id]/_components/ShipmentHeader";
import type { Shipment } from "@/lib/studio/shipment-types";

export const casosMigas = [
  { padre: { etiqueta: "Facturación", href: "/studio/facturacion" }, actual: "F-2026-FICTICIA-001" },
  { padre: { etiqueta: "Cotizador", href: "/studio/cotizador" }, actual: "Q-2026-FICTICIA-001" },
  { padre: { etiqueta: "Tracking", href: "/studio/tracking" }, actual: "S-2026-FICTICIO-001" },
  { padre: { etiqueta: "Catálogo de Agentes", href: "/studio/admin/agentes?tab=catalog" }, actual: "Agente ficticio de operaciones" },
] as const;

export const envioMigas = {
  id: "id-interno-no-visible", tenant_id: "tenant-ficticio", code: "S-2026-FICTICIO-001",
  client_name: "Nombre reservado ficticio", client_markbox: "DTD-8001",
  origin: "Origen ficticio", destination: "Destino ficticio",
  shipment_service: "puerta_a_puerta_DDP", status: "draft",
  weight_kg: 0, volume_m3: 0, vehicle_category: null, vehicle_model: null,
  arrived_destination_at: null, planned_departure_at: null, planned_arrival_at: null,
  planned_delivery_at: null, planning_timezone: "America/Caracas", planning_version: 0,
  planning_updated_at: null, planning_updated_by: null, delivered_at: null,
  pod_signed_by: null, delivery_address: null, cancellation_reason: null,
  destination_gps: null, notes: null, deleted_at: null,
  created_at: "2026-11-24T12:00:00Z", updated_at: "2026-11-24T12:00:00Z",
} satisfies Shipment;

/** Composición visual ficticia: no monta páginas servidor ni sus consultas. */
export function MigasFixture() {
  return <main style={{ padding: "var(--s-4)", maxWidth: "100%", boxSizing: "border-box" }}>
    {casosMigas.map((caso, index) => <section key={caso.padre.href} data-caso={index}>
      <h1 style={{ font: "700 18px/1.5 var(--f-display)" }}>{caso.padre.etiqueta} · detalle ficticio</h1>
      <Migas {...caso} />
      <button type="button">Acción ficticia siguiente</button>
    </section>)}
    <section data-caso="largo">
      <Migas padre={casosMigas[3].padre} actual={"AgenteFicticioSinEspacios".repeat(12)} />
    </section>
    <section data-caso="tracking-real"><ShipmentHeader shipment={envioMigas} nombresOcultos /></section>
    <section data-caso="tracking-visible"><ShipmentHeader shipment={envioMigas} /></section>
  </main>;
}
