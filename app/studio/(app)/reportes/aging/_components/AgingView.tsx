"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import {
  buildAgingCsv,
  hrefDetalleAging,
  hrefExportPdf,
} from "@/lib/studio/reports/contables/export";
import {
  formatearMontoReporte,
  TRAMOS_AGING,
  type AgingLadoResumen,
  type AgingResultado,
  type FiltrosReporte,
  type OpcionesReporte,
  type TramoAging,
} from "@/lib/studio/reports/contables/types";
import { textoVariacion } from "@/lib/studio/reports/contables/display";
import { ReportesContablesFiltros } from "../../_components/ReportesContablesFiltros";

function LadoAging({
  lado,
  f,
  hrefPdf,
}: {
  lado: AgingLadoResumen;
  f: FiltrosReporte;
  hrefPdf: string;
}) {
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);
  const v = textoVariacion(lado.variacion, f);
  const vencido = TRAMOS_AGING.filter((t) => t.id !== "al_dia").reduce(
    (s, t) => s + lado.totales.tramos[t.id],
    0,
  );
  return (
    <section
      aria-label={lado.etiqueta}
      style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)" }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "var(--s-3)", flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, font: "900 20px/1.2 var(--f-display)" }}>{lado.etiqueta}</h2>
        <Link href={hrefPdf} className="studio-btn studio-btn-ghost studio-btn-xs">
          PDF de este lado
        </Link>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))",
          gap: "var(--s-3)",
        }}
      >
        <KpiCard
          value={fmt(lado.totales.saldoTotalUsd)}
          label="Saldo total"
          sub={`Corte ${f.hasta} · ${lado.totales.count} documento${lado.totales.count === 1 ? "" : "s"}`}
        />
        <KpiCard
          value={fmt(vencido)}
          label="Vencido (1-30 a 90+)"
          sub="Excluye tramo al día y documentos sin tasa"
        />
        <KpiCard
          value={lado.anterior ? `${v.monto} (${v.pct})` : "—"}
          label="Variación vs. corte anterior"
          sub={
            lado.anterior
              ? `Saldo anterior ${fmt(lado.anterior.saldoTotalUsd)} · ${lado.totales.sinTasaCount} sin tasa`
              : `Sin saldos comparables al corte anterior · ${lado.totales.sinTasaCount} sin tasa`
          }
        />
      </div>

      <div
        role="region"
        aria-label={`Totales por tramo · ${lado.etiqueta}`}
        tabIndex={0}
        style={{ overflowX: "auto", maxWidth: "100%" }}
      >
        <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
          <caption>Saldo por tramo de antigüedad · {f.moneda}</caption>
          <thead>
            <tr>
              {TRAMOS_AGING.map((t) => (
                <th key={`h-${t.id}`} scope="col" style={{ textAlign: "right" }}>{t.label}</th>
              ))}
              <th scope="col" style={{ textAlign: "right" }}>Total</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              {TRAMOS_AGING.map((t) => (
                <td key={`v-${t.id}`} style={{ textAlign: "right", fontWeight: 700 }}>
                  {fmt(lado.totales.tramos[t.id])}
                </td>
              ))}
              <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(lado.totales.saldoTotalUsd)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {lado.grupos.length === 0 ? (
        <EmptyState
          title={lado.lado === "cxc" ? "Sin saldos por cobrar al corte" : "Sin saldos por pagar al corte"}
          description={
            lado.totales.sinTasaCount > 0
              ? `Hay ${lado.totales.sinTasaCount} documento(s) con saldo sin tasa; no suman a los tramos en USD.`
              : "No hay documentos con saldo abierto a la fecha de corte y filtros."
          }
        />
      ) : (
        <div
          role="region"
          aria-label={`Detalle por ${lado.lado === "cxc" ? "cliente" : "proveedor"}`}
          tabIndex={0}
          style={{ overflowX: "auto", maxWidth: "100%" }}
        >
          <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
            <caption>
              Una fila por {lado.lado === "cxc" ? "cliente" : "proveedor"}. Toca un tramo o el nombre para
              ver sus documentos y pagos.
            </caption>
            <thead>
              <tr>
                <th scope="col">{lado.lado === "cxc" ? "Cliente" : "Proveedor"}</th>
                {TRAMOS_AGING.map((t) => (
                  <th key={t.id} scope="col" style={{ textAlign: "right" }}>{t.label}</th>
                ))}
                <th scope="col" style={{ textAlign: "right" }}>Total</th>
                <th scope="col" style={{ textAlign: "right" }}>Vs. anterior</th>
                <th scope="col">Docs</th>
              </tr>
            </thead>
            <tbody>
              {lado.grupos.map((g) => {
                const gv = textoVariacion(g.variacion, f);
                return (
                  <tr key={g.key}>
                    <th scope="row">
                      <Link
                        href={hrefDetalleAging(lado.lado, g.key, f)}
                        style={{ color: "var(--accion-text)", fontWeight: 700 }}
                      >
                        {g.label}
                      </Link>
                      {g.markbox && g.markbox !== g.label && (
                        <div style={{ font: "500 11px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
                          {g.markbox}
                        </div>
                      )}
                      {g.sinTasaCount > 0 && (
                        <div><Badge tone="warning" size="xs">{g.sinTasaCount} sin tasa</Badge></div>
                      )}
                    </th>
                    {TRAMOS_AGING.map((t: { id: TramoAging }) => (
                      <td key={`${g.key}-${t.id}`} style={{ textAlign: "right" }}>
                        {g.tramos[t.id] === 0 ? (
                          "—"
                        ) : (
                          <Link href={hrefDetalleAging(lado.lado, g.key, f, t.id)}>
                            {fmt(g.tramos[t.id])}
                          </Link>
                        )}
                      </td>
                    ))}
                    <td style={{ textAlign: "right", fontWeight: 700 }}>
                      <Link href={hrefDetalleAging(lado.lado, g.key, f)}>
                        {fmt(g.saldoTotalUsd)}
                      </Link>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {g.anteriorTotalUsd === null ? "—" : `${gv.monto} (${gv.pct})`}
                    </td>
                    <td>{g.count}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                {TRAMOS_AGING.map((t) => (
                  <td key={`tot-${t.id}`} style={{ textAlign: "right", fontWeight: 700 }}>
                    {fmt(lado.totales.tramos[t.id])}
                  </td>
                ))}
                <td style={{ textAlign: "right", fontWeight: 700 }}>
                  {fmt(lado.totales.saldoTotalUsd)}
                </td>
                <td style={{ textAlign: "right", fontWeight: 700 }}>
                  {lado.variacion ? `${v.monto} (${v.pct})` : "—"}
                </td>
                <td style={{ fontWeight: 700 }}>{lado.totales.count}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}

export function AgingView({
  resultado,
  opciones,
  ladoVisible = null,
}: {
  resultado: AgingResultado;
  opciones: OpcionesReporte;
  ladoVisible?: "cxc" | "cxp" | null;
}) {
  const f = resultado.filtros;
  const csv = useMemo(
    () => buildAgingCsv(resultado, opciones, undefined, { lado: ladoVisible }),
    [resultado, opciones, ladoVisible],
  );
  const pdfHref = hrefExportPdf(
    "/studio/reportes/aging/pdf",
    f,
    ladoVisible ? { lado: ladoVisible } : undefined,
  );
  const pdfCxc = hrefExportPdf("/studio/reportes/aging/pdf", f, { lado: "cxc" });
  const pdfCxp = hrefExportPdf("/studio/reportes/aging/pdf", f, { lado: "cxp" });
  const esLado = ladoVisible !== null;
  const repVolver = ladoVisible ? `aging-${ladoVisible}` : "aging";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href={`/studio/reportes?cat=mod&rep=${repVolver}`}
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        ← Reportes
      </Link>
      <header>
        <span className="studio-eyebrow">Módulo Reportes · Fase 1 · Contabilidad operativa</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          {ladoVisible === "cxc"
            ? "Aging CxC (cuentas por cobrar)"
            : ladoVisible === "cxp"
              ? "Aging CxP (cuentas por pagar)"
              : "Aging CxC / CxP"}
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "78ch" }}>
          Resumen y detalle por cliente y proveedor con tramos de antigüedad (al día, 1-30, 31-60,
          61-90 y 90+). Saldo y pagos calculados a la fecha de corte; sin borradores ni anulados.
          {esLado && " Esta entrada muestra solo el lado elegido; el cálculo es el mismo del Aging detallado."}
        </p>
      </header>

      <ReportesContablesFiltros
        action="/studio/reportes/aging"
        filtros={f}
        opciones={opciones}
        csv={csv}
        pdfHref={pdfHref}
        etiquetaPeriodo="Período / corte"
      />

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <Aviso tono="info" compacto>
          Corte de saldos: <strong>{resultado.corte}</strong> (fecha «hasta»). Comparación contra el
          corte anterior: <strong>{resultado.corteAnterior}</strong> (día anterior a «desde»). El saldo
          a cada corte resta los pagos registrados después de esa fecha. CxC usa la fecha de emisión y
          vencimiento de la factura; CxP la de emisión y vencimiento de la CxP.
        </Aviso>
        {resultado.advertencias.map((a) => (
          <Aviso key={a} tono="atencion" compacto>{a}</Aviso>
        ))}
      </div>

      {ladoVisible !== "cxp" && <LadoAging lado={resultado.cxc} f={f} hrefPdf={pdfCxc} />}
      {ladoVisible !== "cxc" && <LadoAging lado={resultado.cxp} f={f} hrefPdf={pdfCxp} />}

      <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
        Drill-down: nombre o tramo → documentos y pagos → asiento contable → ficha de la factura,
        del embarque o del proveedor. Los filtros se conservan en cada paso.
      </p>
    </div>
  );
}
