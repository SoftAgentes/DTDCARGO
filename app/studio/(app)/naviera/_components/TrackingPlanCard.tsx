"use client";

/**
 * SDD-0721 - plan manual de seguimiento por contenedor.
 * Lo edita cualquier empleado activo del Studio. No confirma estados: solo
 * calcula fechas estimadas y decide si el Portal las usa.
 */
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ActionButton } from "@/app/studio/_components/ui/ActionButton";
import { DateField } from "@/app/studio/_components/ui/DateField";
import { NumericInput } from "@/app/studio/_components/ui/NumericInput";
import {
  computeTrackingPlanMilestones,
  defaultTrackingPlan,
  todayCaracas,
  type TrackingPlanWithMeta,
} from "@/lib/studio/tracking-manual";
import { saveConsolidationTrackingPlan } from "../tracking-plan-actions";

function fmt(iso: string | null): string {
  if (!iso) return "Por definir";
  const d = new Date(`${iso}T12:00:00Z`);
  return d.toLocaleDateString("es-VE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "America/Caracas",
  });
}

export function TrackingPlanCard({
  consolidationId,
  consolidationRef,
  initialPlan,
}: {
  consolidationId: string;
  consolidationRef: string | null;
  initialPlan: TrackingPlanWithMeta | null;
}) {
  const router = useRouter();
  const base = initialPlan ?? defaultTrackingPlan();
  const [departureDate, setDepartureDate] = useState(base.departureDate ?? "");
  const [arrivalDate, setArrivalDate] = useState(base.arrivalDate ?? "");
  const [transitDays, setTransitDays] = useState<number | null>(base.transitDays);
  const [customsDays, setCustomsDays] = useState<number | null>(base.customsDays);
  const [warehouseDays, setWarehouseDays] = useState<number | null>(base.warehouseDays);
  const [deliveryDays, setDeliveryDays] = useState<number | null>(base.deliveryDays);
  const [published, setPublished] = useState(base.published);

  const current = useMemo(
    () => ({
      departureDate: departureDate || null,
      transitDays,
      arrivalDate: arrivalDate || null,
      customsDays: customsDays ?? 0,
      warehouseDays: warehouseDays ?? 0,
      deliveryDays: deliveryDays ?? 0,
      published,
    }),
    [departureDate, transitDays, arrivalDate, customsDays, warehouseDays, deliveryDays, published],
  );
  const milestones = useMemo(() => computeTrackingPlanMilestones(current), [current]);
  const hoy = todayCaracas();
  const vencidas = [
    ["Llegada a puerto", milestones.portArrival],
    ["Liberación de aduana", milestones.customsReleased],
    ["Salida de almacén", milestones.outForDelivery],
    ["Entrega", milestones.delivered],
  ].filter(([, fecha]) => fecha != null && fecha < hoy);

  return (
    <div
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        padding: "20px 22px",
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      <div>
        <div className="studio-eyebrow">Seguimiento manual · {consolidationRef ?? "contenedor"}</div>
        <p style={{ font: "500 12px/1.5 var(--f-sans)", color: "var(--ink-soft)", margin: "6px 0 0" }}>
          Configura las fechas y esperas de este contenedor. Los cambios se aplican a sus
          embarques y quedan registrados con tu usuario. Ninguna fecha confirma un arribo.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="studio-label">Fecha de salida</span>
          <DateField value={departureDate} onChange={setDepartureDate} aria-label="Fecha de salida" />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="studio-label">Llegada estimada a puerto</span>
          <DateField value={arrivalDate} onChange={setArrivalDate} aria-label="Llegada estimada a puerto" />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="studio-label">Días de tránsito (si no fijas llegada)</span>
          <NumericInput
            type="count"
            unit="días"
            value={transitDays}
            onChange={setTransitDays}
            aria-label="Días de tránsito"
          />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="studio-label">Días en aduana</span>
          <NumericInput
            type="count"
            unit="días"
            value={customsDays}
            onChange={setCustomsDays}
            aria-label="Días en aduana"
          />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="studio-label">Días en almacén Venezuela</span>
          <NumericInput
            type="count"
            unit="días"
            value={warehouseDays}
            onChange={setWarehouseDays}
            aria-label="Días en almacén Venezuela"
          />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="studio-label">Días de distribución</span>
          <NumericInput
            type="count"
            unit="días"
            value={deliveryDays}
            onChange={setDeliveryDays}
            aria-label="Días de distribución"
          />
        </label>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: 10,
          padding: "12px 14px",
          border: "1px solid var(--border)",
          borderRadius: 8,
        }}
      >
        {[
          ["Llegada a puerto", milestones.portArrival],
          ["Liberación de aduana", milestones.customsReleased],
          ["Salida de almacén", milestones.outForDelivery],
          ["Entrega estimada", milestones.delivered],
        ].map(([label, fecha]) => (
          <div key={label}>
            <div className="studio-eyebrow">{label}</div>
            <div style={{ font: "700 14px/1.4 var(--f-sans)", color: "var(--ink)", marginTop: 4 }}>
              {fmt(fecha)}
            </div>
          </div>
        ))}
      </div>

      {vencidas.length > 0 ? (
        <div
          role="status"
          style={{
            padding: "10px 12px",
            border: "1px solid var(--warning)",
            borderRadius: 8,
            font: "600 12px/1.5 var(--f-sans)",
            color: "var(--ink)",
          }}
        >
          Hay fechas estimadas vencidas sin confirmar: {vencidas.map(([label]) => label).join(", ")}.
          Actualiza la planificación o registra el hito real; el estado no cambia solo.
        </div>
      ) : null}

      <label style={{ display: "flex", alignItems: "center", gap: 8, font: "600 12px/1.4 var(--f-sans)", color: "var(--ink)" }}>
        <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
        Mostrar estas fechas estimadas en el Portal del cliente
      </label>

      <div>
        <ActionButton
          variant="primary"
          size="sm"
          idleLabel="Guardar seguimiento"
          loadingLabel="Guardando…"
          successLabel="Plan guardado"
          onAction={async () => saveConsolidationTrackingPlan(consolidationId, current)}
          onSuccess={() => router.refresh()}
        />
      </div>
    </div>
  );
}
