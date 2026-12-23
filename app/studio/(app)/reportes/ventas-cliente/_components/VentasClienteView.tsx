"use client";

/**
 * SDD-0749 · Ventas por cliente (resumen y detalle), Fase 2B.
 * Facturado base sin IVA, IVA informativo, cobrado y saldo por cobrar con
 * comparativo, CSV/PDF con marca y drill-down a factura, recibo y asiento.
 */

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import { buildVentasClienteCsv } from "@/lib/studio/reports/contables/export";
import {
  hrefDetalleVentasCliente,
  hrefPdfVentasCliente,
  type VentasPorClienteReporte,
} from "@/lib/studio/reports/contables/ventas";
import {
  filtrosAQuery,
  formatearMontoReporte,
  type OpcionesReporte,
  type Variacion,
} from "@/lib/studio/reports/contables/types";
import { textoPct } from "@/lib/studio/reports/contables/display";
import { ReportesContablesFiltros } from "../../_components/ReportesContablesFiltros";

export function VentasClienteView({
  resultado,
  opciones,
  modo = "resumen",
  clienteKey,
}: {
  resultado: VentasPorClienteReporte;
  opciones: OpcionesReporte;
  modo?: "resumen" | "detalle";
  clienteKey?: string;
}) {
  const f = resultado.filtros;
  const pathname = usePathname();
  const detalle = modo === "detalle";
  const csv = useMemo(
    () => buildVentasClienteCsv(resultado, opciones, undefined, { detalle }),
    [resultado, opciones, detalle],
  );
  const pdfHref = hrefPdfVentasCliente(f);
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
  const grupoDetalle = detalle
    ? resultado.grupos.find((g) => g.key === clienteKey) ?? resultado.grupos[0] ?? null
    : null;
  const urlResumen = `/studio/reportes/ventas-cliente?${filtrosAQuery({ ...f, cliente: null })}`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href={detalle ? urlResumen : "/studio/reportes?cat=mod&rep=ventas-cliente"}
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        {detalle ? "← Ventas por cliente" : "← Reportes"}
      </Link>
      <header>
        <span className="studio-eyebrow">Módulo Reportes · Fase 2B · Ventas y clientes</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          {detalle
            ? `Ventas por cliente · ${grupoDetalle?.nombre ?? clienteKey ?? ""}`
            : "Ventas por cliente"}
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "78ch" }}>
          Facturado base sin IVA, IVA informativo, cobrado y saldo por cobrar por cliente.
          Clientes fusionados resueltos; comparativo contra el período anterior de igual duración.
        </p>
      </header>

      <ReportesContablesFiltros
        key={`${f.desde}|${f.hasta}|${f.cliente ?? ""}|${f.contenedor ?? ""}|${f.moneda}|${f.tasa}|${modo}`}
        action={detalle ? pathname : "/studio/reportes/ventas-cliente"}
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
        <KpiCard
          value={fmt(t.facturadoBaseUsd)}
          label="Facturado base sin IVA"
          sub={`${t.facturas} factura${t.facturas === 1 ? "" : "s"} · ${t.sinTasa} sin tasa`}
        />
        <KpiCard value={fmt(t.ivaUsd)} label="IVA informativo" sub="No suma al ingreso" />
        <KpiCard value={fmt(t.cobradoUsd)} label="Cobrado" sub={`${t.recibos} recibo(s) · ${t.recibosSinTasa} sin tasa`} />
        <KpiCard value={fmt(t.saldoUsd)} label="Saldo por cobrar" sub="Total con IVA − cobrado" />
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>Resumen por cliente</h2>
        {resultado.grupos.length === 0 ? (
          <EmptyState
            eyebrow="Ventas por cliente"
            title="Sin facturación en el período"
            description="No hay facturas emitidas, parciales, pagadas o vencidas para los filtros elegidos."
          />
        ) : (
          <div role="region" aria-label="Ventas por cliente" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
            <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
              <caption>
                Importes en {f.moneda}. Variación contra {resultado.rangoAnterior.desde} a{" "}
                {resultado.rangoAnterior.hasta}; si la base anterior es 0 el porcentaje es «—».
              </caption>
              <thead>
                <tr>
                  <th scope="col">Cliente</th>
                  <th scope="col" style={{ textAlign: "right" }}>Facturado base</th>
                  <th scope="col" style={{ textAlign: "right" }}>IVA</th>
                  <th scope="col" style={{ textAlign: "right" }}>Cobrado</th>
                  <th scope="col" style={{ textAlign: "right" }}>Saldo</th>
                  <th scope="col" style={{ textAlign: "right" }}>Anterior</th>
                  <th scope="col" style={{ textAlign: "right" }}>Variación</th>
                  <th scope="col" style={{ textAlign: "right" }}>Var. %</th>
                  <th scope="col">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {resultado.grupos.map((g) => {
                  const vt = varTxt(g.variaciones.facturadoBase);
                  return (
                    <tr key={g.key}>
                      <th scope="row">
                        <Link
                          href={hrefDetalleVentasCliente(g.key, f)}
                          style={{ color: "var(--accion-text)", fontWeight: 700 }}
                        >
                          {g.nombre}
                        </Link>
                        {g.markbox && g.markbox !== g.nombre && (
                          <div style={{ font: "500 11px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
                            {g.markbox}
                          </div>
                        )}
                        {g.actual.sinTasa > 0 && (
                          <div><Badge tone="warning" size="xs">{g.actual.sinTasa} sin tasa</Badge></div>
                        )}
                      </th>
                      <td style={{ textAlign: "right", fontWeight: 600 }}>{fmt(g.actual.facturadoBaseUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(g.actual.ivaUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(g.actual.cobradoUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(g.actual.saldoUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(g.anterior.facturadoBaseUsd)}</td>
                      <td style={{ textAlign: "right" }}>{vt.monto}</td>
                      <td style={{ textAlign: "right" }}>{vt.pct}</td>
                      <td>
                        <Link
                          href={hrefDetalleVentasCliente(g.key, f)}
                          className="studio-btn studio-btn-ghost studio-btn-xs"
                        >
                          Ver facturas →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.facturadoBaseUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.ivaUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.cobradoUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.saldoUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(resultado.totalesAnterior.facturadoBaseUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{varTxt(resultado.variaciones.facturadoBase).monto}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{varTxt(resultado.variaciones.facturadoBase).pct}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {detalle && grupoDetalle && (
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)" }}>
          <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
            Facturas y recibos de {grupoDetalle.nombre}
          </h2>
          {grupoDetalle.documentos.length === 0 ? (
            <EmptyState
              title="Sin facturas del cliente en el período"
              description="El cliente no tiene facturas vigentes con los filtros aplicados."
            />
          ) : (
            grupoDetalle.documentos.map((d) => (
              <article
                key={d.facturaId}
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: "var(--r-lg)",
                  background: "var(--bg-surface)",
                  padding: "var(--s-3)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--s-2)",
                }}
              >
                <div style={{ display: "flex", gap: "var(--s-2)", alignItems: "center", flexWrap: "wrap" }}>
                  <strong>{d.codigo}</strong>
                  <span style={{ color: "var(--ink-soft)" }}>{d.fecha ?? "—"} · {d.estado}</span>
                  {d.sinTasa && <Badge tone="warning" size="xs">Sin tasa</Badge>}
                  {d.fraccionContenedor < 1 && (
                    <Badge tone="info" size="xs">
                      Fracción contenedor {Math.round(d.fraccionContenedor * 10000) / 100} %
                    </Badge>
                  )}
                  <Link href={d.origenHref} className="studio-btn studio-btn-ghost studio-btn-xs">
                    Ver nota de entrega
                  </Link>
                  {d.asientoId && (
                    <Link
                      href={hrefAsientoDe(d.asientoId) ?? "#"}
                      className="studio-btn studio-btn-ghost studio-btn-xs"
                    >
                      Asiento {d.asientoCodigo ?? d.asientoId}
                    </Link>
                  )}
                </div>
                <div
                  role="region"
                  aria-label={`Importes de la factura ${d.codigo}`}
                  tabIndex={0}
                  style={{ overflowX: "auto", maxWidth: "100%" }}
                >
                  <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                    <thead>
                      <tr>
                        <th scope="col">Base</th>
                        <th scope="col">IVA</th>
                        <th scope="col">Total</th>
                        <th scope="col">Cobrado</th>
                        <th scope="col">Saldo</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>{d.sinTasa ? "Sin tasa" : fmt(d.baseUsd)}</td>
                        <td>{d.sinTasa ? "Sin tasa" : fmt(d.ivaUsd)}</td>
                        <td>{d.sinTasa ? "Sin tasa" : fmt(d.totalUsd)}</td>
                        <td>{fmt(d.sinTasa ? 0 : d.cobradoUsd)}</td>
                        <td>{fmt(d.sinTasa ? 0 : d.saldoUsd)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                {d.contenedores.length > 0 && (
                  <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
                    Contenedores: {d.contenedores.map((c) => `${c.ref} (${Math.round(c.fraccion * 10000) / 100} %)`).join("; ")}
                  </p>
                )}
                <div>
                  <h3 style={{ margin: "0 0 var(--s-1)", font: "800 13px/1.3 var(--f-sans)" }}>
                    Recibos
                  </h3>
                  {d.recibos.length === 0 ? (
                    <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
                      Sin recibos registrados para esta factura. Cobrado incluye créditos de referido o reportes legados cuando existan.
                    </p>
                  ) : (
                    <ul style={{ margin: 0, paddingLeft: 18, color: "var(--ink-soft)", lineHeight: 1.6 }}>
                      {d.recibos.map((r) => (
                        <li key={r.id}>
                          <Link href={r.origenHref} style={{ color: "var(--accion-text)", fontWeight: 600 }}>
                            {r.codigo}
                          </Link>{" "}
                          · {r.fecha ?? "—"} · {r.montoOriginal} {r.moneda}
                          {r.sinTasa ? " · sin tasa" : ` · ${fmt(r.montoUsd)}`}
                          {r.asientoId && (
                            <>
                              {" · "}
                              <Link href={hrefAsientoDe(r.asientoId) ?? "#"} style={{ color: "var(--accion-text)", fontWeight: 600 }}>
                                Asiento {r.asientoCodigo ?? r.asientoId}
                              </Link>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  {(d.creditosUsd > 0 || d.reportesLegadoUsd > 0) && (
                    <p style={{ margin: "var(--s-1) 0 0", color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
                      Otros abonos: créditos de referido {fmt(d.creditosUsd)} · reportes de pago legados {fmt(d.reportesLegadoUsd)}.
                    </p>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      )}

      <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
        Drill-down: cliente → factura → recibo → asiento contable → ficha de origen. Los filtros se conservan en cada paso.
      </p>
    </div>
  );
}
