"use client";

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import {
  buildAgingDetalleCsv,
  hrefAsientoFiltrado,
  hrefExportPdf,
} from "@/lib/studio/reports/contables/export";
import {
  etiquetaTramo,
  filtrosAQuery,
  formatearMontoReporte,
  hrefConFiltros,
  hrefDocumento,
  TRAMOS_AGING,
  type AgingGrupo,
  type AgingLadoResumen,
  type AgingResultado,
  type DocumentoAging,
  type OpcionesReporte,
  type TramoAging,
} from "@/lib/studio/reports/contables/types";
import { textoVariacion } from "@/lib/studio/reports/contables/display";
import { ReportesContablesFiltros } from "../../../../_components/ReportesContablesFiltros";

export function AgingDetalleView({
  ladoResumen,
  grupo,
  docs,
  tramo,
  resultado,
  opciones,
}: {
  ladoResumen: AgingLadoResumen;
  grupo: AgingGrupo;
  docs: readonly DocumentoAging[];
  tramo: TramoAging | null;
  resultado: AgingResultado;
  opciones: OpcionesReporte;
}) {
  const pathname = usePathname();
  const f = resultado.filtros;
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);
  const queryActual = filtrosAQuery(f, tramo ? { tramo } : undefined);
  const volver = `${pathname}?${queryActual}`;
  const csv = useMemo(
    () => buildAgingDetalleCsv(ladoResumen, grupo, docs, resultado, opciones, { tramo }),
    [ladoResumen, grupo, docs, resultado, opciones, tramo],
  );
  const pdfHref = hrefExportPdf("/studio/reportes/aging/pdf", f, {
    lado: ladoResumen.lado,
    grupo: grupo.key,
    ...(tramo ? { tramo } : {}),
  });
  const v = textoVariacion(grupo.variacion, f);
  const totalFiltrado = docs.reduce((s, d) => (d.saldoUsd === null ? s : s + d.saldoUsd), 0);
  const sinTasaFiltrado = docs.filter((d) => d.sinTasa).length;
  const fichaHref =
    ladoResumen.lado === "cxc" && grupo.markbox
      ? hrefDocumento("cliente", { markbox: grupo.markbox })
      : hrefDocumento("proveedor", {});

  const linkTramo = (t: TramoAging | null) =>
    hrefConFiltros(
      `/studio/reportes/aging/${ladoResumen.lado}/${encodeURIComponent(grupo.key)}`,
      f,
      t ? { tramo: t } : undefined,
    );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
        <Link
          href={hrefConFiltros("/studio/reportes/aging", f)}
          className="studio-btn studio-btn-ghost studio-btn-sm"
        >
          ← Aging CxC / CxP
        </Link>
        <Link
          href="/studio/reportes?cat=mod&rep=aging"
          className="studio-btn studio-btn-ghost studio-btn-sm"
        >
          Reportes
        </Link>
      </div>

      <header>
        <span className="studio-eyebrow">{ladoResumen.etiqueta} · Detalle</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          {grupo.label}
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0 }}>
          Corte {resultado.corte} · {docs.length} documento{docs.length === 1 ? "" : "s"}
          {tramo ? ` · tramo ${etiquetaTramo(tramo)}` : " · todos los tramos"} ·{" "}
          <Link href={fichaHref} style={{ color: "var(--accion-text)", fontWeight: 600 }}>
            {ladoResumen.lado === "cxc" ? "Ver ficha del cliente" : "Ver proveedores en Tesorería"}
          </Link>
        </p>
      </header>

      <ReportesContablesFiltros
        action={`/studio/reportes/aging/${ladoResumen.lado}/${encodeURIComponent(grupo.key)}`}
        filtros={f}
        opciones={opciones}
        csv={csv}
        pdfHref={pdfHref}
        etiquetaPeriodo="Período / corte"
        ocultarContenedor
      />

      {resultado.advertencias.map((a) => (
        <Aviso key={a} tono="atencion" compacto>{a}</Aviso>
      ))}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))",
          gap: "var(--s-3)",
        }}
      >
        <KpiCard
          value={fmt(totalFiltrado)}
          label="Saldo mostrado"
          sub={`${docs.length} documento${docs.length === 1 ? "" : "s"}${sinTasaFiltrado ? ` · ${sinTasaFiltrado} sin tasa` : ""}`}
        />
        <KpiCard
          value={fmt(grupo.saldoTotalUsd)}
          label="Saldo total del grupo"
          sub={`Corte ${resultado.corte}`}
        />
        <KpiCard
          value={grupo.anteriorTotalUsd === null ? "—" : `${v.monto} (${v.pct})`}
          label="Variación del grupo"
          sub={
            grupo.anteriorTotalUsd === null
              ? `Sin saldo comparable al corte ${resultado.corteAnterior}`
              : `Corte anterior ${fmt(grupo.anteriorTotalUsd)} (${resultado.corteAnterior})`
          }
        />
      </div>

      <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
        <Link
          href={linkTramo(null)}
          className={`studio-btn studio-btn-sm ${tramo === null ? "studio-btn-primary" : "studio-btn-ghost"}`}
        >
          Todos
        </Link>
        {TRAMOS_AGING.map((t) => (
          <Link
            key={t.id}
            href={linkTramo(t.id)}
            className={`studio-btn studio-btn-sm ${tramo === t.id ? "studio-btn-primary" : "studio-btn-ghost"}`}
          >
            {t.label} · {fmt(grupo.tramos[t.id])}
          </Link>
        ))}
      </div>

      {docs.length === 0 ? (
        <EmptyState
          title="Sin documentos en este tramo"
          description="Prueba otro tramo o limpia filtros para ver todos los documentos del grupo a la fecha de corte."
        />
      ) : (
        <div
          role="region"
          aria-label="Documentos del grupo"
          tabIndex={0}
          style={{ overflowX: "auto", maxWidth: "100%" }}
        >
          <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
            <caption>
              Documentos con saldo al corte {resultado.corte}. Los pagos listados son los registrados
              en el sistema para cada documento.
            </caption>
            <thead>
              <tr>
                <th scope="col">Documento</th>
                <th scope="col">Emisión</th>
                <th scope="col">Vence</th>
                <th scope="col" style={{ textAlign: "right" }}>Días vencido</th>
                <th scope="col">Tramo</th>
                <th scope="col" style={{ textAlign: "right" }}>Total original</th>
                <th scope="col" style={{ textAlign: "right" }}>Saldo original</th>
                <th scope="col" style={{ textAlign: "right" }}>Saldo {f.moneda}</th>
                <th scope="col">Pagos</th>
                <th scope="col">Asiento</th>
                <th scope="col">Origen</th>
                <th scope="col">Embarque / contenedor</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => {
                const asientoHref = hrefAsientoFiltrado(d.asientoId, f, volver);
                return (
                  <tr key={d.id}>
                    <th scope="row">
                      <Link href={d.origenHref} style={{ color: "var(--accion-text)", fontWeight: 700 }}>
                        {d.codigo}
                      </Link>
                      {d.sinTasa && <> <Badge tone="warning" size="xs">Sin tasa</Badge></>}
                    </th>
                    <td>{d.fechaEmision ?? "—"}</td>
                    <td>{d.fechaVence ?? "—"}</td>
                    <td style={{ textAlign: "right" }}>
                      {d.diasVencido == null ? "—" : d.diasVencido}
                    </td>
                    <td>{etiquetaTramo(d.tramo)}</td>
                    <td style={{ textAlign: "right" }}>
                      {d.monedaOriginal} {d.montoTotalOriginal.toFixed(2)}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {d.monedaOriginal} {d.saldoOriginal.toFixed(2)}
                      {d.fraccionContenedor < 1 && (
                        <div style={{ font: "500 10.5px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
                          Atribuido {Math.round(d.fraccionContenedor * 10000) / 100} % de{" "}
                          {d.monedaOriginal} {d.saldoOriginalDocumento.toFixed(2)}
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>
                      {d.sinTasa ? "—" : fmt(d.saldoUsd)}
                    </td>
                    <td>
                      {d.pagos.length === 0 ? (
                        "Sin pagos"
                      ) : (
                        <ul style={{ margin: 0, paddingLeft: 16 }}>
                          {d.pagos.map((p) => {
                            const pAsiento = hrefAsientoFiltrado(p.asientoId, f, volver);
                            return (
                              <li key={p.id}>
                                <Link href={p.origenHref}>{p.codigo}</Link> · {p.fecha} ·{" "}
                                {p.moneda} {p.montoOriginal.toFixed(2)}
                                {pAsiento && (
                                  <> · <Link href={pAsiento}>{p.asientoCodigo ?? "asiento"}</Link></>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </td>
                    <td>
                      {asientoHref ? (
                        <Link href={asientoHref}>{d.asientoCodigo ?? "Ver asiento"}</Link>
                      ) : "Sin asiento"}
                    </td>
                    <td><Link href={d.origenHref}>{d.origenLabel}</Link></td>
                    <td>
                      {d.embarqueId ? (
                        <Link href={`/studio/tracking/${encodeURIComponent(d.embarqueId)}`}>
                          {d.embarqueCodigo ?? d.embarqueId}
                        </Link>
                      ) : "—"}
                      {d.contenedores.length > 0 && (
                        <div style={{ font: "500 11px/1.3 var(--f-sans)" }}>
                          {d.contenedores.map((c, i) => (
                            <span key={c.id}>
                              {i > 0 && " · "}
                              <Link
                                href={hrefConFiltros(
                                  `/studio/reportes/pl-contenedor/${encodeURIComponent(c.id)}`,
                                  f,
                                )}
                              >
                                {c.label}
                              </Link>
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total mostrado</th>
                <td colSpan={6} />
                <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(totalFiltrado)}</td>
                <td colSpan={4} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
