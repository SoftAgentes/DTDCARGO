"use client";

/**
 * SDD-0749 · Vista compartida de Gastos por proveedor y Gastos por cuenta
 * (Fase 2B). Muestra causado (CxP), pagado (pagos) y gasto directo separados,
 * con deduplicación gasto–CxP, comparativo, CSV/PDF y drill-down a documento y
 * asiento.
 */

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import {
  buildGastosCuentaCsv,
  buildGastosProveedorCsv,
} from "@/lib/studio/reports/contables/export";
import {
  hrefDetalleGastosCuenta,
  hrefDetalleGastosProveedor,
  hrefPdfGastosCuenta,
  hrefPdfGastosProveedor,
  queryFiltrosGastos,
  type GastosReporte,
  type OpcionesGastos,
} from "@/lib/studio/reports/contables/gastos";
import {
  formatearMontoReporte,
  type Variacion,
} from "@/lib/studio/reports/contables/types";
import { textoPct } from "@/lib/studio/reports/contables/display";
import { FiltrosGastosReportes } from "./FiltrosGastosReportes";

export function GastosReporteView({
  resultado,
  opciones,
  modo = "resumen",
}: {
  resultado: GastosReporte;
  opciones: OpcionesGastos;
  modo?: "resumen" | "detalle";
}) {
  const f = resultado.filtros;
  const esCuenta = resultado.dimension === "cuenta";
  const detalle = modo === "detalle";
  const pathname = usePathname();
  const basePath = esCuenta ? "/studio/reportes/gastos-cuenta" : "/studio/reportes/gastos-proveedor";
  const repId = esCuenta ? "gastos-cuenta" : "gastos-proveedor";
  const csv = useMemo(
    () =>
      esCuenta
        ? buildGastosCuentaCsv(resultado, opciones, undefined, { detalle })
        : buildGastosProveedorCsv(resultado, opciones, undefined, { detalle }),
    [resultado, opciones, detalle, esCuenta],
  );
  const pdfHref = esCuenta ? hrefPdfGastosCuenta(f) : hrefPdfGastosProveedor(f);
  const volver = `${pathname}?${queryFiltrosGastos(f)}`;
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
  const hrefDetalle = (key: string) =>
    esCuenta ? hrefDetalleGastosCuenta(key, f) : hrefDetalleGastosProveedor(key, f);
  const urlResumen = `${basePath}?${queryFiltrosGastos({ ...f, proveedor: null, cuenta: null })}`;
  const t = resultado.totales;
  const cxp = resultado.grupos.flatMap((g) => g.cxp);
  const pagos = resultado.grupos.flatMap((g) => g.pagos);
  const gastosDirectos = resultado.grupos.flatMap((g) => g.gastosDirectos);
  const vinculados = resultado.grupos.flatMap((g) => g.vinculados);
  const titulo = esCuenta ? "Gastos por cuenta / categoría" : "Gastos por proveedor";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href={detalle ? urlResumen : `/studio/reportes?cat=mod&rep=${repId}`}
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        {detalle ? `← ${titulo}` : "← Reportes"}
      </Link>
      <header>
        <span className="studio-eyebrow">Módulo Reportes · Fase 2B · Compras y gastos</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          {detalle ? `${titulo} · detalle` : titulo}
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "78ch" }}>
          Causado (CxP) por fecha de emisión, pagado (órdenes de pago) por fecha de pago y gasto
          directo por fecha del gasto (día Caracas). Un gasto vinculado a una CxP no se cuenta dos
          veces; el IVA de las CxP no se fabrica.
        </p>
      </header>

      <FiltrosGastosReportes
        key={`${f.desde}|${f.hasta}|${f.proveedor ?? ""}|${f.cuenta ?? ""}|${f.contenedor ?? ""}|${f.moneda}|${f.tasa}|${modo}`}
        action={detalle ? pathname : basePath}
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
          {resultado.notaBase} {resultado.notaSinIva} Período comparativo:{" "}
          {resultado.rangoAnterior.desde} a {resultado.rangoAnterior.hasta}.
        </Aviso>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))",
          gap: "var(--s-3)",
        }}
      >
        <KpiCard value={fmt(t.causadoUsd)} label="Causado (CxP)" sub={`${t.cxpDocs} CxP · ${t.sinTasaCxp} sin tasa`} />
        <KpiCard value={fmt(t.pagadoUsd)} label="Pagado (órdenes de pago)" sub={`${t.pagosDocs} pago(s) · ${t.sinTasaPagos} sin tasa`} />
        <KpiCard value={fmt(t.gastoDirectoUsd)} label="Gasto directo" sub={`${t.gastosDocs} gasto(s) no vinculado(s)`} />
        <KpiCard
          value={fmt(t.costoUsd)}
          label="Costo sin doble conteo"
          sub={`Causado + directo · ${fmt(t.vinculadosExcluidosUsd)} vinculados excluidos`}
        />
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
          {esCuenta ? "Resumen por cuenta / categoría" : "Resumen por proveedor"}
        </h2>
        {resultado.grupos.length === 0 ? (
          <EmptyState
            eyebrow={titulo}
            title="Sin gastos en el período"
            description="No hay CxP, pagos ni gastos directos para los filtros elegidos."
          />
        ) : (
          <div role="region" aria-label={titulo} tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
            <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
              <caption>
                Importes en {f.moneda}. Causado + gasto directo = costo sin doble conteo. Los gastos
                vinculados a CxP se muestran aparte y no suman al gasto directo.
              </caption>
              <thead>
                <tr>
                  <th scope="col">{esCuenta ? "Cuenta / categoría" : "Proveedor"}</th>
                  <th scope="col" style={{ textAlign: "right" }}>Causado (CxP)</th>
                  <th scope="col" style={{ textAlign: "right" }}>Pagado</th>
                  <th scope="col" style={{ textAlign: "right" }}>Gasto directo</th>
                  <th scope="col" style={{ textAlign: "right" }}>Vinculados excluidos</th>
                  <th scope="col" style={{ textAlign: "right" }}>Costo</th>
                  <th scope="col" style={{ textAlign: "right" }}>Costo anterior</th>
                  <th scope="col" style={{ textAlign: "right" }}>Var. %</th>
                  <th scope="col">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {resultado.grupos.map((g) => {
                  const vt = varTxt(g.variaciones.costo);
                  return (
                    <tr key={g.key}>
                      <th
                        scope="row"
                        style={{
                          paddingLeft: 12 + Math.min(g.nivel, 5) * 14,
                          fontWeight: g.esGrupo ? 800 : 600,
                        }}
                      >
                        <Link href={hrefDetalle(g.key)} style={{ color: "var(--accion-text)", fontWeight: 700 }}>
                          {g.label}
                        </Link>
                        {g.esGrupo && <> <Badge tone="neutral" size="xs">Grupo</Badge></>}
                        {(g.actual.sinTasaCxp > 0 || g.actual.sinTasaPagos > 0 || g.actual.sinTasaGastos > 0) && (
                          <div><Badge tone="warning" size="xs">Con documentos sin tasa</Badge></div>
                        )}
                      </th>
                      <td style={{ textAlign: "right", fontWeight: 600 }}>{fmt(g.actual.causadoUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(g.actual.pagadoUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(g.actual.gastoDirectoUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(g.actual.vinculadosExcluidosUsd)}</td>
                      <td style={{ textAlign: "right", fontWeight: 600 }}>{fmt(g.actual.costoUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(g.anterior.costoUsd)}</td>
                      <td style={{ textAlign: "right" }}>{vt.pct}</td>
                      <td>
                        <Link href={hrefDetalle(g.key)} className="studio-btn studio-btn-ghost studio-btn-xs">
                          Ver documentos →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.causadoUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.pagadoUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.gastoDirectoUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.vinculadosExcluidosUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.costoUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(resultado.totalesAnterior.costoUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{varTxt(resultado.variaciones.costo).pct}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {detalle && (
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)" }}>
          <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>Documentos del detalle</h2>

          <BloqueDocumentos titulo="Causado (CxP)">
            {cxp.length === 0 ? (
              <p style={{ margin: 0, color: "var(--ink-soft)" }}>Sin CxP en el período.</p>
            ) : (
              <div role="region" aria-label="Causado (CxP)" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
                <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                  <thead>
                    <tr>
                      <th scope="col">CxP</th>
                      <th scope="col">Fecha</th>
                      <th scope="col">Proveedor</th>
                      <th scope="col">Cuenta</th>
                      <th scope="col">Concepto</th>
                      <th scope="col" style={{ textAlign: "right" }}>Total</th>
                      <th scope="col" style={{ textAlign: "right" }}>Saldo</th>
                      <th scope="col">Origen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cxp.map((d) => (
                      <tr key={d.id}>
                        <th scope="row">
                          {d.codigo}
                          {d.sinTasa && <Badge tone="warning" size="xs">Sin tasa</Badge>}
                        </th>
                        <td>{d.fecha ?? "—"}</td>
                        <td>{d.proveedorNombre}</td>
                        <td>{d.cuentaTexto}</td>
                        <td>{d.concepto ?? "—"}</td>
                        <td style={{ textAlign: "right" }}>{d.sinTasa ? "Sin tasa" : fmt(d.totalUsd)}</td>
                        <td style={{ textAlign: "right" }}>{d.sinTasa ? "—" : fmt(d.saldoUsd)}</td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          <Link href={d.origenHref} className="studio-btn studio-btn-ghost studio-btn-xs">CxP</Link>{" "}
                          {d.asientoId && (
                            <Link href={hrefAsientoDe(d.asientoId) ?? "#"} className="studio-btn studio-btn-ghost studio-btn-xs">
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
          </BloqueDocumentos>

          <BloqueDocumentos titulo="Pagado (órdenes de pago)">
            {pagos.length === 0 ? (
              <p style={{ margin: 0, color: "var(--ink-soft)" }}>Sin órdenes de pago en el período.</p>
            ) : (
              <div role="region" aria-label="Pagado (órdenes de pago)" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
                <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                  <thead>
                    <tr>
                      <th scope="col">Orden</th>
                      <th scope="col">Fecha</th>
                      <th scope="col">CxP</th>
                      <th scope="col">Proveedor</th>
                      <th scope="col">Cuenta</th>
                      <th scope="col" style={{ textAlign: "right" }}>Monto</th>
                      <th scope="col">Origen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagos.map((d) => (
                      <tr key={d.id}>
                        <th scope="row">
                          {d.codigo}
                          {d.sinTasa && <Badge tone="warning" size="xs">Sin tasa</Badge>}
                        </th>
                        <td>{d.fecha ?? "—"}</td>
                        <td>{d.billCodigo ?? "—"}</td>
                        <td>{d.proveedorNombre}</td>
                        <td>{d.cuentaTexto}</td>
                        <td style={{ textAlign: "right" }}>{d.sinTasa ? "Sin tasa" : fmt(d.montoUsd)}</td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          <Link href={d.origenHref} className="studio-btn studio-btn-ghost studio-btn-xs">Pago</Link>{" "}
                          {d.asientoId && (
                            <Link href={hrefAsientoDe(d.asientoId) ?? "#"} className="studio-btn studio-btn-ghost studio-btn-xs">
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
          </BloqueDocumentos>

          <BloqueDocumentos titulo="Gasto directo (no vinculado a CxP)">
            {gastosDirectos.length === 0 ? (
              <p style={{ margin: 0, color: "var(--ink-soft)" }}>Sin gastos directos en el período.</p>
            ) : (
              <div role="region" aria-label="Gasto directo" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
                <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                  <thead>
                    <tr>
                      <th scope="col">Gasto</th>
                      <th scope="col">Fecha</th>
                      <th scope="col">Proveedor</th>
                      <th scope="col">Cuenta / categoría</th>
                      <th scope="col">Modo</th>
                      <th scope="col" style={{ textAlign: "right" }}>Monto</th>
                      <th scope="col">Origen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gastosDirectos.map((d) => (
                      <tr key={d.id}>
                        <th scope="row">
                          {d.codigo}
                          {d.sinTasa && <Badge tone="warning" size="xs">Sin tasa</Badge>}
                        </th>
                        <td>{d.fecha ?? "—"}</td>
                        <td>{d.proveedorNombre}</td>
                        <td>{d.cuentaTexto}</td>
                        <td>{d.billingMode ?? "paid"}</td>
                        <td style={{ textAlign: "right" }}>{d.sinTasa ? "Sin tasa" : fmt(d.montoUsd)}</td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          <Link href={d.origenHref} className="studio-btn studio-btn-ghost studio-btn-xs">Gasto</Link>{" "}
                          {d.asientoId && (
                            <Link href={hrefAsientoDe(d.asientoId) ?? "#"} className="studio-btn studio-btn-ghost studio-btn-xs">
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
          </BloqueDocumentos>

          <BloqueDocumentos titulo="Gastos vinculados a CxP (excluidos del gasto directo)">
            {vinculados.length === 0 ? (
              <p style={{ margin: 0, color: "var(--ink-soft)" }}>Sin gastos vinculados a CxP en el período.</p>
            ) : (
              <div role="region" aria-label="Gastos vinculados a CxP" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
                <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                  <thead>
                    <tr>
                      <th scope="col">Gasto</th>
                      <th scope="col">Fecha</th>
                      <th scope="col">Proveedor</th>
                      <th scope="col">Cuenta / categoría</th>
                      <th scope="col">Modo</th>
                      <th scope="col" style={{ textAlign: "right" }}>Monto excluido</th>
                      <th scope="col">Origen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vinculados.map((d) => (
                      <tr key={d.id}>
                        <th scope="row">{d.codigo}</th>
                        <td>{d.fecha ?? "—"}</td>
                        <td>{d.proveedorNombre}</td>
                        <td>{d.cuentaTexto}</td>
                        <td>{d.billingMode ?? "—"}{d.billId ? ` · CxP ${d.billId}` : ""}</td>
                        <td style={{ textAlign: "right" }}>{d.sinTasa ? "Sin tasa" : fmt(d.montoUsd)}</td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          <Link href={d.origenHref} className="studio-btn studio-btn-ghost studio-btn-xs">Gasto</Link>{" "}
                          {d.asientoId && (
                            <Link href={hrefAsientoDe(d.asientoId) ?? "#"} className="studio-btn studio-btn-ghost studio-btn-xs">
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
          </BloqueDocumentos>
        </section>
      )}

      <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
        Drill-down: proveedor o cuenta → CxP, pago o gasto → asiento contable → ficha de origen.
        El filtro por contenedor prorratea cada documento por su fracción en los embarques.
      </p>
    </div>
  );
}

function BloqueDocumentos({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-1)" }}>
      <h3 style={{ margin: 0, font: "800 14px/1.3 var(--f-sans)" }}>{titulo}</h3>
      {children}
    </div>
  );
}
