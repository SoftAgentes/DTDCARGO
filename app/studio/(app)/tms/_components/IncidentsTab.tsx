import { fmtMonto } from "@/lib/shared/cifras";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import {
  INCIDENT_TYPE_LABELS,
  INCIDENT_TYPE_TONES,
  type TmsIncidentRow,
} from "@/lib/studio/tms-types";
import type { IncidentsKpis } from "@/lib/studio/tms-queries";

const INCIDENT_GRID_COLS = "110px 100px 110px minmax(0, 1fr) 100px 100px";

export function IncidentsTab({
  rows,
  kpis,
}: {
  rows: TmsIncidentRow[];
  kpis: IncidentsKpis;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Sub-KPIs */}
      <div className="tms-incident-kpis">
        <KpiCard
          label="Total mes"
          value={`${fmtMonto(kpis.totalCost, { min: 0, max: 0 })}`}
          sub={`${kpis.totalCount} ${kpis.totalCount === 1 ? "evento" : "eventos"}`}
        />
        <KpiCard
          label="Combustible"
          value={`${fmtMonto(kpis.fuelCost, { min: 0, max: 0 })}`}
          sub="Mensual"
        />
        <KpiCard
          label="Mantenimientos"
          value={kpis.maintenanceCount}
          sub="Programados"
        />
        <KpiCard
          label="Multas"
          value={kpis.finesCount}
          sub={
            kpis.finesCount > 0
              ? `${fmtMonto(kpis.finesCost, { min: 0, max: 0 })} acumulado`
              : "Sin multas"
          }
          status={kpis.finesCount > 0 ? { tono: "danger", texto: "Requiere revisión" } : undefined}
        />
      </div>

      {/* Lista */}
      {rows.length === 0 ? (
        <EmptyState
          eyebrow="Sin incidencias"
          title="No hay incidencias registradas en los últimos 30 días."
          description="Cuando ocurra un mantenimiento, multa o gasto de combustible, registralo desde el botón del header."
        />
      ) : (
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-lg)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "14px 18px",
              borderBottom: "1px solid var(--border)",
            }}
          >
            <div
              className="studio-eyebrow"
              style={{ font: "700 10.5px/1 var(--f-sans)" }}
            >
              Incidencias · Últimos 30 días
            </div>
          </div>
          <div
            className="tms-table-scroll"
            role="region"
            aria-label="Incidencias de los últimos 30 días"
            tabIndex={0}
          >
          <div style={{ minWidth: 700 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: INCIDENT_GRID_COLS,
              gap: 14,
              padding: "10px 18px",
              borderTop: "1px solid var(--border)",
              background: "var(--bg-elevated)",
              font: "700 10px/1 var(--f-sans)",
              color: "var(--ink-soft)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            <span>Código</span>
            <span>Camión</span>
            <span>Fecha</span>
            <span>Tipo / descripción</span>
            <span style={{ textAlign: "right" }}>Costo</span>
            <span>Estado</span>
          </div>
          {rows.map((inc) => (
            <div
              key={inc.id}
              style={{
                display: "grid",
                gridTemplateColumns: INCIDENT_GRID_COLS,
                gap: 14,
                padding: "14px 18px",
                alignItems: "center",
                borderTop: "1px solid var(--border)",
              }}
            >
              <code
                style={{
                  font: "700 11.5px/1 var(--f-mono)",
                  color: "var(--ink)",
                }}
              >
                {inc.incident_code}
              </code>
              <code
                style={{
                  font: "700 11.5px/1 var(--f-mono)",
                  color: "var(--ink)",
                }}
              >
                {inc.truck?.plate ?? "—"}
              </code>
              <span
                className="mono"
                style={{
                  font: "500 11.5px/1 var(--f-mono)",
                  color: "var(--ink-soft)",
                }}
              >
                {new Date(inc.occurred_at).toLocaleDateString("es-VE", {
                  day: "2-digit",
                  month: "short",
                  year: "2-digit",
                })}
              </span>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  minWidth: 0,
                }}
              >
                <Badge
                  tone={INCIDENT_TYPE_TONES[inc.incident_type]}
                  size="sm"
                >
                  {INCIDENT_TYPE_LABELS[inc.incident_type]}
                </Badge>
                <span
                  style={{
                    font: "500 12px/1.3 var(--f-sans)",
                    color: "var(--ink-soft)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                  title={inc.description ?? undefined}
                >
                  {inc.description ?? "—"}
                </span>
              </div>
              <span
                className="mono"
                style={{
                  font: "800 13px/1 var(--f-mono)",
                  color: "var(--ink)",
                  textAlign: "right",
                }}
              >
                {fmtMonto(Number(inc.cost_usd), { min: 0, max: 0 })}
              </span>
              <Badge tone="neutral" size="sm">
                {inc.status}
              </Badge>
            </div>
          ))}
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
