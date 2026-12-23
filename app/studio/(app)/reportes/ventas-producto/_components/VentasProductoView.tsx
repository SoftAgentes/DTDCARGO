"use client";

/**
 * SDD-0749 · Ventas por producto/servicio (resumen y detalle), Fase 2B.
 * Agrupación por `itemId` del catálogo, grupo explícito «Sin ítem / descripción
 * libre» y grupo separado «Descuentos»; líneas `subtotal` ignoradas; suma de
 * líneas reconciliada con `base_amount`.
 */

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import { buildVentasProductoCsv } from "@/lib/studio/reports/contables/export";
import {
  hrefDetalleVentasProducto,
  hrefPdfVentasProducto,
  type VentasPorProductoReporte,
} from "@/lib/studio/reports/contables/ventas";
import {
  filtrosAQuery,
  formatearMontoReporte,
  type OpcionesReporte,
  type Variacion,
} from "@/lib/studio/reports/contables/types";
import { textoPct } from "@/lib/studio/reports/contables/display";
import { ReportesContablesFiltros } from "../../_components/ReportesContablesFiltros";

export function VentasProductoView({
  resultado,
  opciones,
  modo = "resumen",
  grupoKey,
}: {
  resultado: VentasPorProductoReporte;
  opciones: OpcionesReporte;
  modo?: "resumen" | "detalle";
  grupoKey?: string;
}) {
  const f = resultado.filtros;
  const pathname = usePathname();
  const detalle = modo === "detalle";
  const grupo = detalle ? resultado.grupos.find((g) => g.key === grupoKey) ?? null : null;
  const csv = useMemo(
    () =>
      buildVentasProductoCsv(resultado, opciones, undefined, {
        grupo: detalle ? grupoKey ?? null : null,
      }),
    [resultado, opciones, detalle, grupoKey],
  );
  const pdfHref = hrefPdfVentasProducto(f, detalle ? grupoKey ?? null : null);
  const volver = `${pathname}?${filtrosAQuery(f)}`;
  const fmt = (usd: number | null | undefined) => formatearMontoReporte(usd, f.moneda, f.tasa);
  const varTxt = (v: Variacion | null | undefined) => {
    if (!v) return { monto: "—", pct: "—" };
    const abs = fmt(Math.abs(v.delta));
    return {
      monto: v.delta > 0 ? `+${abs}` : v.delta < 0 ? `-${abs}` : abs,
      pct: textoPct(v.pct),
    };
  };
  const hrefAsientoDe = (id: string | null) =>
    id ? `/studio/reportes/asiento/${encodeURIComponent(id)}?volver=${encodeURIComponent(volver)}` : null;
  const t = resultado.totales;
  const urlResumen = `/studio/reportes/ventas-producto?${filtrosAQuery(f)}`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href={detalle ? urlResumen : "/studio/reportes?cat=mod&rep=ventas-producto"}
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        {detalle ? "← Ventas por producto" : "← Reportes"}
      </Link>
      <header>
        <span className="studio-eyebrow">Módulo Reportes · Fase 2B · Ventas y clientes</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          {detalle ? `Ventas por producto · ${grupo?.nombre ?? grupoKey ?? ""}` : "Ventas por producto / servicio"}
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "78ch" }}>
          Agrupación por ítem del catálogo, grupo «Sin ítem / descripción libre» y grupo separado
          «Descuentos». Las líneas marcador «subtotal» no suman y la suma de líneas se reconcilia
          con la base facturada.
        </p>
      </header>

      <ReportesContablesFiltros
        key={`${f.desde}|${f.hasta}|${f.cliente ?? ""}|${f.contenedor ?? ""}|${f.moneda}|${f.tasa}|${modo}|${grupoKey ?? ""}`}
        action={detalle ? pathname : "/studio/reportes/ventas-producto"}
        filtros={f}
        opciones={opciones}
        csv={csv}
        pdfHref={pdfHref}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        {resultado.advertencias.map((a) => (
          <Aviso key={a} tono="atencion" compacto>{a}</Aviso>
        ))}
        <Aviso tono="info" compacto>
          Base: {resultado.notaBase} Período comparativo: {resultado.rangoAnterior.desde} a{" "}
          {resultado.rangoAnterior.hasta}.
        </Aviso>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))",
          gap: "var(--s-3)",
        }}
      >
        <KpiCard value={fmt(t.baseUsd)} label="Ventas base sin IVA" sub={`${t.lineas} línea(s) · ${t.facturas} factura(s)`} />
        <KpiCard value={fmt(resultado.baseFacturasUsd)} label="Base facturada" sub="base_amount de las mismas facturas" />
        <KpiCard
          value={fmt(resultado.diferenciaReconciliacionUsd)}
          label="Diferencia base − líneas"
          sub={resultado.conciliado ? "Conciliado" : "Diferencia explicada en avisos"}
        />
        <KpiCard
          value={String(resultado.lineasConMarcaSubtotal)}
          label="Líneas con marca subtotal (cierre)"
          sub={`${resultado.lineasSinItem} sin ítem · ${resultado.lineasDescuento} descuento(s)`}
        />
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <div style={{ display: "flex", gap: "var(--s-2)", alignItems: "center", flexWrap: "wrap" }}>
          <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>Resumen por producto / servicio</h2>
          <Badge tone={resultado.conciliado ? "success" : "warning"} size="sm">
            {resultado.conciliado ? "Reconciliado con base_amount" : "Diferencia de reconciliación"}
          </Badge>
        </div>
        {resultado.grupos.length === 0 ? (
          <EmptyState
            eyebrow="Ventas por producto"
            title="Sin líneas facturadas en el período"
            description="No hay facturas vigentes con líneas para los filtros elegidos."
          />
        ) : (
          <div role="region" aria-label="Ventas por producto" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
            <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
              <caption>
                Importes en {f.moneda}. Variación contra {resultado.rangoAnterior.desde} a{" "}
                {resultado.rangoAnterior.hasta}; si la base anterior es 0 el porcentaje es «—».
              </caption>
              <thead>
                <tr>
                  <th scope="col">Producto / servicio</th>
                  <th scope="col">Código</th>
                  <th scope="col" style={{ textAlign: "right" }}>Cantidad</th>
                  <th scope="col" style={{ textAlign: "right" }}>Base sin IVA</th>
                  <th scope="col" style={{ textAlign: "right" }}>Anterior</th>
                  <th scope="col" style={{ textAlign: "right" }}>Variación</th>
                  <th scope="col" style={{ textAlign: "right" }}>Var. %</th>
                  <th scope="col">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {resultado.grupos.map((g) => {
                  const vt = varTxt(g.variaciones.base);
                  return (
                    <tr key={g.key}>
                      <th scope="row">
                        <Link
                          href={hrefDetalleVentasProducto(g.key, f)}
                          style={{ color: "var(--accion-text)", fontWeight: 700 }}
                        >
                          {g.nombre}
                        </Link>
                        {g.tipo === "descuento" && <Badge tone="warning" size="xs">Descuento</Badge>}
                        {g.tipo === "sin_item" && <Badge tone="neutral" size="xs">Sin ítem</Badge>}
                      </th>
                      <td>{g.codigo ?? "—"}</td>
                      <td style={{ textAlign: "right" }}>{g.actual.cantidad}</td>
                      <td style={{ textAlign: "right", fontWeight: 600 }}>{fmt(g.actual.baseUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(g.anterior.baseUsd)}</td>
                      <td style={{ textAlign: "right" }}>{vt.monto}</td>
                      <td style={{ textAlign: "right" }}>{vt.pct}</td>
                      <td>
                        <Link
                          href={hrefDetalleVentasProducto(g.key, f)}
                          className="studio-btn studio-btn-ghost studio-btn-xs"
                        >
                          Ver líneas →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td />
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{t.cantidad}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.baseUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(resultado.totalesAnterior.baseUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{varTxt(resultado.variaciones.base).monto}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{varTxt(resultado.variaciones.base).pct}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {detalle && (
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
          <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
            Líneas de {grupo?.nombre ?? grupoKey}
          </h2>
          {!grupo || grupo.lineas.length === 0 ? (
            <EmptyState
              title="Sin líneas para este grupo"
              description="El grupo no tiene líneas en el período o los filtros aplicados."
            />
          ) : (
            <div role="region" aria-label="Líneas del grupo" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
              <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                <thead>
                  <tr>
                    <th scope="col">Factura</th>
                    <th scope="col">Fecha</th>
                    <th scope="col">Cliente</th>
                    <th scope="col">Descripción</th>
                    <th scope="col" style={{ textAlign: "right" }}>Cantidad</th>
                    <th scope="col" style={{ textAlign: "right" }}>Precio</th>
                    <th scope="col" style={{ textAlign: "right" }}>Monto</th>
                    <th scope="col">Origen</th>
                  </tr>
                </thead>
                <tbody>
                  {grupo.lineas.map((l, idx) => (
                    <tr key={`${l.facturaId}-${idx}`}>
                      <th scope="row">
                        {l.facturaCodigo}
                        {l.sinTasa && <Badge tone="warning" size="xs">Sin tasa</Badge>}
                      </th>
                      <td>{l.fecha ?? "—"}</td>
                      <td>{l.clienteNombre}</td>
                      <td>{l.desc}</td>
                      <td style={{ textAlign: "right" }}>{l.qty}</td>
                      <td style={{ textAlign: "right" }}>
                        {l.unitPrice} {l.moneda}
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 600 }}>
                        {l.sinTasa ? "Sin tasa" : fmt(l.montoAtribuidoUsd)}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <Link href={l.facturaHref} className="studio-btn studio-btn-ghost studio-btn-xs">
                          Factura
                        </Link>{" "}
                        {l.asientoId && (
                          <Link
                            href={hrefAsientoDe(l.asientoId) ?? "#"}
                            className="studio-btn studio-btn-ghost studio-btn-xs"
                          >
                            Asiento
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
        Drill-down: producto/servicio → línea y factura → asiento contable. Las líneas de descuento
        van en su propio grupo negativo para no inflar las ventas.
      </p>
    </div>
  );
}
