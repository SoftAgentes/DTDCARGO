"use client";

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import {
  buildPlContenedorDetalleCsv,
  hrefAsientoFiltrado,
  hrefExportPdf,
} from "@/lib/studio/reports/contables/export";
import {
  filtrosAQuery,
  formatearMontoReporte,
  hrefConFiltros,
  type ContenedorPyl,
  type DocumentoPyl,
  type OpcionesReporte,
  type PylResultado,
} from "@/lib/studio/reports/contables/types";
import { margenTexto, textoVariacion } from "@/lib/studio/reports/contables/display";
import { ReportesContablesFiltros } from "../../../_components/ReportesContablesFiltros";

function tipoDocLabel(d: DocumentoPyl): string {
  switch (d.tipo) {
    case "factura":
      return "Factura";
    case "cxp":
      return "CxP";
    case "gasto_contenedor":
      return "Gasto de contenedor";
    case "gasto_embarque":
      return "Gasto de embarque";
    case "costo_manual":
      return "Costo manual";
    default:
      return "Gasto externo";
  }
}

export function PlContenedorDetalleView({
  contenedor,
  resultado,
  opciones,
}: {
  contenedor: ContenedorPyl;
  resultado: PylResultado;
  opciones: OpcionesReporte;
}) {
  const pathname = usePathname();
  const f = resultado.filtros;
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);
  const volver = `${pathname}?${filtrosAQuery(f)}`;
  const csv = useMemo(
    () => buildPlContenedorDetalleCsv(contenedor, resultado, opciones),
    [contenedor, resultado, opciones],
  );
  const pdfHref = hrefExportPdf("/studio/reportes/pl-contenedor/pdf", f, {
    contenedor: contenedor.id,
  });
  const varUtil = textoVariacion(contenedor.variacionUtilidad, f);

  const tablaDocumentos = (docs: readonly DocumentoPyl[], esIngreso: boolean) => (
    <div
      role="region"
      aria-label={esIngreso ? "Documentos de ingreso" : "Documentos de costo"}
      tabIndex={0}
      style={{ overflowX: "auto", maxWidth: "100%" }}
    >
      <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
        <thead>
          <tr>
            <th scope="col">Documento</th>
            <th scope="col">Tipo</th>
            <th scope="col">{esIngreso ? "Cliente" : "Proveedor / responsable"}</th>
            <th scope="col">Fecha</th>
            <th scope="col">Embarque</th>
            <th scope="col">Categoría</th>
            <th scope="col" style={{ textAlign: "right" }}>Monto original</th>
            <th scope="col" style={{ textAlign: "right" }}>Atribuido</th>
            <th scope="col" style={{ textAlign: "right" }}>Proporción</th>
            {esIngreso && <th scope="col" style={{ textAlign: "right" }}>IVA (info)</th>}
            <th scope="col">Asiento</th>
            <th scope="col">Origen</th>
          </tr>
        </thead>
        <tbody>
          {docs.map((d) => {
            const asientoHref = hrefAsientoFiltrado(d.asientoId, f, volver);
            return (
              <tr key={d.key}>
                <th scope="row">
                  {d.codigo}
                  {d.sinTasa && <> <Badge tone="warning" size="xs">Sin tasa</Badge></>}
                </th>
                <td>{tipoDocLabel(d)}</td>
                <td>{esIngreso ? (d.cliente ?? "—") : (d.proveedor ?? d.cliente ?? "—")}</td>
                <td>{d.fecha ?? "—"}</td>
                <td>
                  {d.embarqueId ? (
                    <Link href={`/studio/tracking/${encodeURIComponent(d.embarqueId)}`}>
                      {d.embarqueCodigo ?? d.embarqueId}
                    </Link>
                  ) : "—"}
                </td>
                <td>{d.detalle}</td>
                <td style={{ textAlign: "right" }}>
                  {d.monedaOriginal} {d.montoOriginal.toFixed(2)}
                </td>
                <td style={{ textAlign: "right", fontWeight: 700 }}>
                  {d.sinTasa ? "—" : fmt(d.montoAtribuidoUsd)}
                </td>
                <td style={{ textAlign: "right" }}>
                  {Math.round(d.proporcion * 10000) / 100} %
                </td>
                {esIngreso && (
                  <td style={{ textAlign: "right" }}>{fmt(d.ivaUsd)}</td>
                )}
                <td>
                  {asientoHref ? (
                    <Link href={asientoHref}>{d.asientoCodigo ?? "Ver asiento"}</Link>
                  ) : "Sin asiento"}
                </td>
                <td>
                  <Link href={d.origenHref}>{d.origenLabel}</Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
        <Link
          href={hrefConFiltros("/studio/reportes/pl-contenedor", f)}
          className="studio-btn studio-btn-ghost studio-btn-sm"
        >
          ← P&amp;L por contenedor
        </Link>
        <Link
          href="/studio/reportes?cat=mod&rep=pl-contenedor"
          className="studio-btn studio-btn-ghost studio-btn-sm"
        >
          Reportes
        </Link>
      </div>

      <header>
        <span className="studio-eyebrow">P&amp;L por contenedor · Detalle</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          {contenedor.label}
          {contenedor.containerNo && !contenedor.label.includes(contenedor.containerNo)
            ? ` · ${contenedor.containerNo}`
            : ""}
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0 }}>
          Estado: {contenedor.status || "—"} · {contenedor.containerType ?? "Tipo no indicado"} ·
          {" "}Período {resultado.rango.desde} a {resultado.rango.hasta}
        </p>
      </header>

      <ReportesContablesFiltros
        action={`/studio/reportes/pl-contenedor/${encodeURIComponent(contenedor.id)}`}
        filtros={{ ...f, contenedor: contenedor.id }}
        opciones={opciones}
        csv={csv}
        pdfHref={pdfHref}
        ocultarContenedor
      />

      {resultado.advertencias.map((a) => (
        <Aviso key={a} tono="atencion" compacto>{a}</Aviso>
      ))}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 185px), 1fr))",
          gap: "var(--s-3)",
        }}
      >
        <KpiCard value={fmt(contenedor.ingresosUsd)} label="Ingresos (sin IVA)" sub="Facturas del contenedor" />
        <KpiCard
          value={fmt(contenedor.costosUsd)}
          label="Costos"
          sub={`CxP ${fmt(contenedor.cxpUsd)} · Gastos ${fmt(contenedor.gastosUsd)} · Manual ${fmt(contenedor.costosManualesUsd)}`}
        />
        <KpiCard
          value={fmt(contenedor.utilidadUsd)}
          label="Utilidad"
          sub={`Margen ${margenTexto(contenedor.margenPct)}`}
        />
        <KpiCard
          value={fmt(contenedor.ivaFacturadoUsd)}
          label="IVA facturado (info)"
          sub="No suma a ingresos"
        />
        <KpiCard
          value={contenedor.anterior ? `${varUtil.monto} (${varUtil.pct})` : "—"}
          label="Utilidad vs. período anterior"
          sub={
            contenedor.anterior
              ? `Antes: ${fmt(contenedor.anterior.utilidadUsd)} · ${resultado.rangoAnterior.desde} a ${resultado.rangoAnterior.hasta}`
              : "Sin actividad comparable en el período anterior"
          }
        />
      </div>

      {contenedor.embarques.length > 0 && (
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
          <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>Embarques del contenedor</h2>
          <div
            role="region"
            aria-label="Embarques del contenedor"
            tabIndex={0}
            style={{ overflowX: "auto", maxWidth: "100%" }}
          >
            <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
              <thead>
                <tr>
                  <th scope="col">Embarque</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Shipping Mark</th>
                  <th scope="col" style={{ textAlign: "right" }}>CBM</th>
                  <th scope="col" style={{ textAlign: "right" }}>Fracción del embarque</th>
                  <th scope="col">Ficha</th>
                </tr>
              </thead>
              <tbody>
                {contenedor.embarques.map((e) => (
                  <tr key={e.id}>
                    <th scope="row">{e.code}</th>
                    <td>{e.clientName ?? "Sin cliente"}</td>
                    <td>{e.clientMarkbox ?? "—"}</td>
                    <td style={{ textAlign: "right" }}>{e.cbm}</td>
                    <td style={{ textAlign: "right" }}>
                      {Math.round(e.fraccion * 10000) / 100} %
                    </td>
                    <td><Link href={e.href}>Abrir embarque</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {contenedor.costosPorCategoria.length > 0 && (
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
          <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>Costos por categoría</h2>
          <table className="studio-table" style={{ width: "100%", maxWidth: 520, textAlign: "left" }}>
            <thead>
              <tr>
                <th scope="col">Categoría</th>
                <th scope="col" style={{ textAlign: "right" }}>Monto</th>
              </tr>
            </thead>
            <tbody>
              {contenedor.costosPorCategoria.map((c) => (
                <tr key={c.categoria}>
                  <th scope="row">{c.label}</th>
                  <td style={{ textAlign: "right" }}>{fmt(c.montoUsd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
          Ingresos del contenedor ({contenedor.ingresos.length})
        </h2>
        {contenedor.ingresos.length === 0 ? (
          <EmptyState
            title="Sin facturas emitidas para este contenedor en el período"
            description="No hay facturas emitidas, parciales, pagadas ni vencidas ligadas a sus embarques en el rango."
          />
        ) : (
          tablaDocumentos(contenedor.ingresos, true)
        )}
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
          Costos del contenedor ({contenedor.costos.length})
        </h2>
        <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
          CxP vivas (sin anuladas), gastos de contenedor y de embarque, y costos manuales solo en
          categorías que ninguna CxP cubre en el embarque. Así un costo no se suma dos veces.
        </p>
        {contenedor.costos.length === 0 ? (
          <EmptyState
            title="Sin costos registrados para este contenedor en el período"
            description="No hay CxP, gastos ni costos manuales dentro del rango y los filtros."
          />
        ) : (
          tablaDocumentos(contenedor.costos, false)
        )}
      </section>
    </div>
  );
}
