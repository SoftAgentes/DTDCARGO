"use client";

/**
 * SDD-0736 · Vista de la categoría «Módulo Reportes» en la central.
 * Registra los reportes de la Fase 1 y enlaza a sus páginas propias con filtros
 * y drill-down. La estructura de cálculo/PDF vive en lib/studio/reports/contables
 * y se reutiliza en las fases siguientes.
 */

import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { REPORTES_CONTABLES } from "@/lib/studio/reports/contables/registry";

function Tarjeta({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        padding: "18px 20px",
      }}
    >
      <div
        style={{
          font: "700 10px/1 var(--f-sans)",
          color: "var(--ink-soft)",
          letterSpacing: "0.14em",
          textTransform: "uppercase",
        }}
      >
        {eyebrow}
      </div>
      <div
        style={{
          font: "900 16px/1.1 var(--f-display)",
          color: "var(--ink)",
          margin: "6px 0 16px",
        }}
      >
        {title}
      </div>
      {children}
    </div>
  );
}

export function ModuloReportesView({ rep }: { rep: string }) {
  const esAging = rep === "aging";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)" }}>
      <Aviso tono="info" compacto>
        Módulo Reportes · Fase 1: P&amp;L por contenedor y Aging CxC/CxP con drill-down a documento,
        asiento y ficha de origen. Exporta CSV y PDF con marca y filtros aplicados.
      </Aviso>
      {!esAging && (
        <Tarjeta eyebrow="Contabilidad operativa" title="P&L por contenedor">
          <p style={{ margin: "0 0 var(--s-3)", color: "var(--ink-soft)", maxWidth: "72ch" }}>
            Ingresos por facturas emitidas (base sin IVA, sin borradores ni anulados), costos por CxP,
            gastos y costos manuales sin doble conteo, utilidad y margen por contenedor. El gasto
            externo mensual se muestra aparte.
          </p>
          <Link href="/studio/reportes/pl-contenedor" className="studio-btn studio-btn-primary studio-btn-sm">
            Abrir P&amp;L por contenedor →
          </Link>
        </Tarjeta>
      )}
      {esAging && (
        <Tarjeta eyebrow="Contabilidad operativa" title="Aging CxC / CxP detallado">
          <p style={{ margin: "0 0 var(--s-3)", color: "var(--ink-soft)", maxWidth: "72ch" }}>
            Resumen y detalle por cliente y proveedor con tramos al día, 1-30, 31-60, 61-90 y 90+.
            Drill-down a factura o CxP, sus pagos, el asiento contable y la ficha de origen.
          </p>
          <Link href="/studio/reportes/aging" className="studio-btn studio-btn-primary studio-btn-sm">
            Abrir aging detallado →
          </Link>
        </Tarjeta>
      )}
      <Tarjeta eyebrow="Filtros y exportación" title="Cómo leer estos reportes">
        <ul style={{ margin: 0, paddingLeft: 18, color: "var(--ink-soft)", lineHeight: 1.6 }}>
          <li>Período por rango de fechas con comparación contra el período anterior (variación en $ y %).</li>
          <li>Filtros por cliente, contenedor y moneda; USD es canónico y VES/CNY piden tasa explícita.</li>
          <li>Excluyen borradores y anulados, respetan RLS y el permiso de Reportes (solo quien ya ve dinero).</li>
          <li>La estructura de cálculo y PDF es reutilizable para las fases siguientes.</li>
        </ul>
      </Tarjeta>
      <Tarjeta eyebrow="Hoja de ruta" title="Fases siguientes del módulo">
        <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "grid", gap: "var(--s-2)" }}>
          {REPORTES_CONTABLES.filter((r) => r.estado === "planificado").map((r) => (
            <li key={r.id} style={{ display: "flex", gap: "var(--s-2)", alignItems: "center", flexWrap: "wrap" }}>
              <Badge tone="neutral" size="xs">Fase {r.fase}</Badge>
              <strong>{r.titulo}</strong>
              <span style={{ color: "var(--ink-soft)" }}>{r.descripcion}</span>
              <Badge tone="neutral" size="xs">Próximamente</Badge>
            </li>
          ))}
        </ul>
      </Tarjeta>
    </div>
  );
}
