/**
 * AgentKpisRow · 4 KPIs del módulo Agentes y Skills (SDD-0020 Fase 2B).
 *
 * Server component puro. Reusa el primitive KpiCard del Studio para
 * mantener el patrón visual del dashboard.
 */

import { fmtNumeroPantalla } from "@/lib/shared/cifras";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import { formatCostUsd, type AgentKpis } from "@/lib/studio/agent-types";

export function AgentKpisRow({ kpis }: { kpis: AgentKpis }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
        gap: 14,
      }}
    >
      <KpiCard style={{ minWidth: 0, overflowWrap: "anywhere" }}
        value={fmtNumeroPantalla(kpis.active)}
        label="Activos"
        sub="agentes corriendo"
      />
      <KpiCard style={{ minWidth: 0, overflowWrap: "anywhere" }}
        value={fmtNumeroPantalla(kpis.runsToday)}
        label="Runs hoy"
        sub="ejecuciones desde las 00:00 VE"
      />
      <KpiCard style={{ minWidth: 0, overflowWrap: "anywhere" }}
        value={fmtNumeroPantalla(kpis.approvalsPending)}
        label="Aprobaciones"
        sub={
          kpis.approvalsPending > 0
            ? "esperando revisión"
            : "ninguna pendiente"
        }
      />
      <KpiCard style={{ minWidth: 0, overflowWrap: "anywhere" }}
        value={formatCostUsd(kpis.spendMtd)}
        label="Gasto MTD"
        sub={
          kpis.errors24h > 0
            ? `${fmtNumeroPantalla(kpis.errors24h)} errores últimas 24h`
            : "sin errores recientes"
        }
      />
    </div>
  );
}
