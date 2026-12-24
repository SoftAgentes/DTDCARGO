"use client";

/**
 * SDD-0757 · Facturado contra cobrado en el Módulo Reportes.
 *
 * Conserva el rótulo y la base publicados (SDD-0557/0687): el «Facturado» es
 * el total CON IVA (se compara con lo cobrado), ambos normalizados a USD; por
 * cobrar y vencido son saldos vivos. Pantalla, CSV y PDF salen del mismo
 * resultado puro.
 */

import { useMemo } from "react";
import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import { kpiSubSinTasa } from "@/app/studio/_components/KpiSubSinTasa";
import { buildFacturadoContraCobradoCsv } from "@/lib/studio/reports/contables/export";
import {
  hrefPdfFacturadoContraCobrado,
  NOTA_BASE_FACTURADO_CONTRA_COBRADO,
  type FacturadoContraCobradoReporte,
} from "@/lib/studio/reports/contables/facturado";
import { formatearMontoReporte } from "@/lib/studio/reports/contables/types";
import { FiltrosEstadosReportes } from "../../_components/FiltrosEstadosReportes";

/**
 * El «Facturado» de esta vista es el TOTAL CON IVA (se compara con lo cobrado)
 * y no la cifra oficial sin IVA del Estado de resultados. Exportado para su
 * prueba.
 */
export const ROTULO_FACTURADO_CON_IVA = "Facturado con IVA";

export function FacturadoContraCobradoView({
  resultado,
}: {
  resultado: FacturadoContraCobradoReporte;
}) {
  const f = resultado.filtros;
  const csv = useMemo(
    () => buildFacturadoContraCobradoCsv(resultado),
    [resultado],
  );
  const pdfHref = hrefPdfFacturadoContraCobrado(f);
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);

  const sinTasa = resultado.facturasSinTasa + resultado.recibosSinTasa;
  const hasData =
    resultado.totalBilled > 0 ||
    resultado.totalCollected > 0 ||
    resultado.outstanding > 0 ||
    sinTasa > 0 ||
    (resultado.outstandingSinTasa ?? []).length > 0;
  const hayVencido =
    resultado.overdue > 0 || (resultado.overdueSinTasa ?? []).length > 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=facturado-contra-cobrado"
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        ← Reportes
      </Link>
      <header>
        <span className="studio-eyebrow">Módulo Reportes · Contabilidad operativa</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          Facturado contra cobrado
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "78ch" }}>
          Serie mensual de facturado con IVA contra cobrado y saldos vivos por
          cobrar y vencido. No es un estado de flujos de efectivo.
        </p>
      </header>

      <FiltrosEstadosReportes
        key={`${f.desde}|${f.hasta}|${f.moneda}|${f.tasa}`}
        action="/studio/reportes/facturado-contra-cobrado"
        modo="periodo"
        desde={f.desde}
        hasta={f.hasta}
        etiquetaHasta="Hasta"
        moneda={f.moneda}
        tasa={f.tasa}
        csv={csv}
        pdfHref={pdfHref}
      />

      <Aviso tono="info" compacto>
        {NOTA_BASE_FACTURADO_CONTRA_COBRADO}
      </Aviso>
      {resultado.advertencias.map((a) => (
        <Aviso key={a} tono="atencion" compacto>{a}</Aviso>
      ))}

      {!hasData ? (
        <EmptyState
          eyebrow="Facturado contra cobrado"
          title="Sin facturación ni cobros en el período"
          description="Cuando emitas facturas y registres cobros, vas a ver acá la serie mensual de facturado vs cobrado y el saldo por cobrar."
        />
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))",
              gap: "var(--s-3)",
            }}
          >
            <KpiCard
              value={fmt(resultado.totalBilled)}
              label={ROTULO_FACTURADO_CON_IVA}
              sub={resultado.facturasSinTasa > 0 ? "subtotal conocido del período" : "en el período"}
            />
            <KpiCard
              value={fmt(resultado.totalCollected)}
              label="Cobrado"
              sub={resultado.recibosSinTasa > 0 ? "subtotal conocido del período" : "en el período"}
            />
            <KpiCard
              value={fmt(resultado.outstanding)}
              label="Por cobrar"
              sub={kpiSubSinTasa("saldo vivo total", resultado.outstandingSinTasa)}
            />
            <KpiCard
              value={fmt(resultado.overdue)}
              label="Vencido"
              sub={kpiSubSinTasa("saldo vivo", resultado.overdueSinTasa)}
              status={hayVencido ? { tono: "danger", texto: "Requiere cobro" } : undefined}
            />
          </div>

          <section
            aria-label="Facturado contra cobrado"
            style={{
              border: "1px solid var(--border)",
              borderRadius: "var(--r-lg)",
              background: "var(--bg-surface)",
              padding: "var(--s-4)",
            }}
          >
            <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
              Serie mensual · {f.moneda}
            </h2>
            <ConversionNote count={sinTasa} />
            <CashflowChart series={resultado.series} fmt={fmt} />
          </section>

          <p
            data-testid="facturado-cobrado-nota"
            style={{ font: "500 11.5px/1.5 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}
          >
            Facturado con IVA y cobrado del período se normalizan a USD (VES y CNY por la
            tasa de la factura o del recibo). El facturado lleva el IVA porque se compara
            con lo cobrado; el ingreso sin IVA está en el Estado de resultados.{" "}
            {sinTasa > 0 && (
              <strong style={{ color: "var(--ink-soft)", fontWeight: 700 }}>
                {`Sin tasa, fuera de los totales: ${resultado.facturasSinTasa} factura(s) y ${resultado.recibosSinTasa} recibo(s).`}
              </strong>
            )}{" "}
            Por cobrar y vencido son saldos vivos totales (no del rango). Diferencia
            facturado − cobrado del período:{" "}
            {sinTasa > 0
              ? "pendiente por conversión incompleta"
              : fmt(Math.max(0, resultado.totalBilled - resultado.totalCollected))}
            .
          </p>
        </>
      )}
    </div>
  );
}

function ConversionNote({ count, unit = "documento" }: { count: number; unit?: "documento" | "factura" | "embarque" }) {
  if (count <= 0) return null;
  return (
    <div style={{ font: "500 11px/1.5 var(--f-sans)", color: "var(--ink-soft)", marginTop: "var(--s-1)" }}>
      Conversión incompleta · subtotal conocido · {count} {unit}{count === 1 ? "" : "s"} sin tasa
    </div>
  );
}

// Gráfico de barras agrupadas (facturado vs cobrado) tokenizado, sin libs.
function CashflowChart({
  series,
  fmt,
}: {
  series: FacturadoContraCobradoReporte["series"];
  fmt: (usd: number | null | undefined) => string;
}) {
  if (series.length === 0) {
    return (
      <div style={{ font: "500 12.5px/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
        Sin movimientos en el período.
      </div>
    );
  }
  const W = 760;
  const H = 220;
  const pad = 32;
  const plotH = H - 40;
  const max = Math.max(1, ...series.map((p) => Math.max(p.billed, p.collected)));
  const gw = (W - pad * 2) / series.length;

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: "100%", height: "auto" }}
        role="img"
        aria-label="Facturado con IVA contra cobrado por mes"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((p, i) => (
          <line
            key={i}
            x1={pad}
            x2={W - pad}
            y1={H - 24 - p * plotH}
            y2={H - 24 - p * plotH}
            stroke="var(--border)"
            strokeWidth="1"
            strokeDasharray={i === 0 ? "0" : "2 4"}
          />
        ))}
        {series.map((p, i) => {
          const bh = (p.billed / max) * plotH;
          const ch = (p.collected / max) * plotH;
          const x = pad + i * gw;
          const bw = gw * 0.32;
          return (
            <g key={p.month}>
              <title>
                {`${p.label}: facturado ${fmt(p.billed)}, cobrado ${fmt(p.collected)}${
                  (p.facturasSinTasa ?? 0) + (p.recibosSinTasa ?? 0) > 0
                    ? ` · subtotales conocidos · ${p.facturasSinTasa ?? 0} factura(s) y ${p.recibosSinTasa ?? 0} recibo(s) sin tasa`
                    : ""
                }`}
              </title>
              <rect x={x + gw * 0.14} y={H - 24 - bh} width={bw} height={Math.max(0, bh)} fill="var(--ink)" rx="2" />
              <rect
                x={x + gw * 0.14 + bw + 3}
                y={H - 24 - ch}
                width={bw}
                height={Math.max(0, ch)}
                fill="color-mix(in srgb, var(--ink) 50%, var(--bg-surface))"
                rx="2"
              />
              <text
                x={x + gw / 2}
                y={H - 8}
                fontFamily="var(--f-sans)"
                fontSize="9"
                fontWeight="600"
                fill="var(--ink-soft)"
                textAnchor="middle"
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div style={{ display: "flex", gap: 18, marginTop: 8 }}>
        <LegendDot color="var(--ink)" label={ROTULO_FACTURADO_CON_IVA} />
        <LegendDot color="color-mix(in srgb, var(--ink) 50%, var(--bg-surface))" label="Cobrado" />
      </div>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
      <span style={{ width: 10, height: 10, borderRadius: 2, background: color }} />
      <span style={{ font: "600 11.5px/1 var(--f-sans)", color: "var(--ink-soft)" }}>{label}</span>
    </span>
  );
}
