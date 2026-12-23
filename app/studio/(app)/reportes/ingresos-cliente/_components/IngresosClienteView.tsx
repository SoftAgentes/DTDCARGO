"use client";

/**
 * SDD-0749 · Ingresos por cliente (Fase 2B): base sin IVA por cliente
 * conciliada contra el ingreso del P&L, con la fila «Sin cliente / no
 * atribuible» cuando hay asientos manuales u otros ingresos.
 */

import { useMemo } from "react";
import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import { buildIngresosClienteCsv } from "@/lib/studio/reports/contables/export";
import {
  ETIQUETA_SIN_CLIENTE,
  hrefPdfIngresosCliente,
  type IngresosPorClienteReporte,
} from "@/lib/studio/reports/contables/ventas";
import {
  formatearMontoReporte,
  type OpcionesReporte,
  type Variacion,
} from "@/lib/studio/reports/contables/types";
import { textoPct } from "@/lib/studio/reports/contables/display";
import { ReportesContablesFiltros } from "../../_components/ReportesContablesFiltros";

export function IngresosClienteView({
  resultado,
  opciones,
}: {
  resultado: IngresosPorClienteReporte;
  opciones: OpcionesReporte;
}) {
  const f = resultado.filtros;
  const csv = useMemo(() => buildIngresosClienteCsv(resultado, opciones), [resultado, opciones]);
  const pdfHref = hrefPdfIngresosCliente(f);
  const fmt = (usd: number | null | undefined) => formatearMontoReporte(usd, f.moneda, f.tasa);
  const varTxt = (v: Variacion | null | undefined) => {
    if (!v) return { monto: "—", pct: "—" };
    const abs = fmt(Math.abs(v.delta));
    return {
      monto: v.delta > 0 ? `+${abs}` : v.delta < 0 ? `-${abs}` : abs,
      pct: textoPct(v.pct),
    };
  };
  const conciliado =
    resultado.conciliado &&
    resultado.diferenciaUsd !== null &&
    Math.abs(resultado.diferenciaUsd) <= 0.01;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=ingresos-cliente"
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        ← Reportes
      </Link>
      <header>
        <span className="studio-eyebrow">Módulo Reportes · Fase 2B · Ventas y clientes</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          Ingresos por cliente
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "78ch" }}>
          Base sin IVA por cliente conciliada contra el ingreso de cuentas tipo I del P&L
          del mayor. La diferencia positiva se muestra como «{ETIQUETA_SIN_CLIENTE}».
        </p>
      </header>

      <ReportesContablesFiltros
        key={`${f.desde}|${f.hasta}|${f.cliente ?? ""}|${f.contenedor ?? ""}|${f.moneda}|${f.tasa}`}
        action="/studio/reportes/ingresos-cliente"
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
          {resultado.notaBase} Período comparativo: {resultado.rangoAnterior.desde} a{" "}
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
        {resultado.conciliado ? (
          <>
            <KpiCard value={fmt(resultado.ingresoPnlUsd)} label="Ingreso del P&L (mayor)" sub="Cuentas tipo I · actual" />
            <KpiCard value={fmt(resultado.totalAtribuidoUsd)} label="Atribuido por cliente" sub="Base sin IVA de facturas" />
            <KpiCard value={fmt(resultado.sinClienteUsd)} label={ETIQUETA_SIN_CLIENTE} sub="Asientos manuales u otros ingresos" />
            <KpiCard
              value={fmt(resultado.diferenciaUsd)}
              label="Diferencia P&L − conciliado"
              sub={conciliado ? "Conciliado" : "Revisar mayor / base"}
            />
          </>
        ) : (
          <>
            <KpiCard
              value={fmt(resultado.totalAtribuidoUsd)}
              label="Total atribuido (filtro activo)"
              sub="Base sin IVA de las facturas filtradas"
            />
            <KpiCard
              value={fmt(resultado.totalAtribuidoAnteriorUsd)}
              label="Atribuido período anterior"
              sub={`Variación ${varTxt(resultado.variacionAtribuido).monto} (${varTxt(resultado.variacionAtribuido).pct})`}
            />
            <KpiCard
              value="No aplica"
              label="Conciliación con el P&L global"
              sub="Se calcula solo sin filtro de cliente ni contenedor"
            />
          </>
        )}
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <div style={{ display: "flex", gap: "var(--s-2)", alignItems: "center", flexWrap: "wrap" }}>
          <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>Ingresos por cliente</h2>
          <Badge tone={!resultado.conciliado ? "neutral" : conciliado ? "success" : "warning"} size="sm">
            {!resultado.conciliado ? "Sin conciliación (filtros activos)" : conciliado ? "Conciliado con el P&L" : "Con diferencia"}
          </Badge>
        </div>
        {resultado.grupos.length === 0 && (resultado.sinClienteUsd ?? 0) === 0 ? (
          <EmptyState
            eyebrow="Ingresos por cliente"
            title="Sin ingresos en el período"
            description="No hay facturas vigentes ni ingreso del mayor para los filtros elegidos."
          />
        ) : (
          <div role="region" aria-label="Ingresos por cliente" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
            <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
              <caption>
                Importes en {f.moneda}. Variación contra {resultado.rangoAnterior.desde} a{" "}
                {resultado.rangoAnterior.hasta}; si la base anterior es 0 el porcentaje es «—».
              </caption>
              <thead>
                <tr>
                  <th scope="col">Cliente</th>
                  <th scope="col" style={{ textAlign: "right" }}>Base sin IVA</th>
                  <th scope="col" style={{ textAlign: "right" }}>Anterior</th>
                  <th scope="col" style={{ textAlign: "right" }}>Variación</th>
                  <th scope="col" style={{ textAlign: "right" }}>Var. %</th>
                  <th scope="col" style={{ textAlign: "right" }}>Facturas</th>
                </tr>
              </thead>
              <tbody>
                {resultado.grupos.map((g) => {
                  const vt = varTxt(g.variacion);
                  return (
                    <tr key={g.key}>
                      <th scope="row">
                        {g.nombre}
                        {g.markbox && g.markbox !== g.nombre && (
                          <div style={{ font: "500 11px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
                            {g.markbox}
                          </div>
                        )}
                      </th>
                      <td style={{ textAlign: "right", fontWeight: 600 }}>{fmt(g.facturadoBaseUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(g.facturadoBaseAnteriorUsd)}</td>
                      <td style={{ textAlign: "right" }}>{vt.monto}</td>
                      <td style={{ textAlign: "right" }}>{vt.pct}</td>
                      <td style={{ textAlign: "right" }}>{g.facturas}</td>
                    </tr>
                  );
                })}
                {resultado.conciliado &&
                  resultado.sinClienteUsd !== null &&
                  resultado.sinClienteUsd > 0.004 && (
                  <tr>
                    <th scope="row">{ETIQUETA_SIN_CLIENTE}</th>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>{fmt(resultado.sinClienteUsd)}</td>
                    <td style={{ textAlign: "right" }}>{fmt(resultado.sinClienteAnteriorUsd)}</td>
                    <td style={{ textAlign: "right" }}>—</td>
                    <td style={{ textAlign: "right" }}>—</td>
                    <td style={{ textAlign: "right" }}>—</td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total atribuido</th>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(resultado.totalAtribuidoUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(resultado.totalAtribuidoAnteriorUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{varTxt(resultado.variacionAtribuido).monto}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{varTxt(resultado.variacionAtribuido).pct}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>Conciliación contra el ingreso del P&L</h2>
        {!resultado.conciliado ? (
          <Aviso tono="info" compacto>
            No aplica con filtros activos (cliente o contenedor). Las cifras mostradas son solo del
            subconjunto filtrado y no se comparan contra el ingreso global del P&L.
          </Aviso>
        ) : (
          <div role="region" aria-label="Conciliación contra el ingreso del P&L" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
            <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
              <thead>
                <tr>
                  <th scope="col">Concepto</th>
                  <th scope="col" style={{ textAlign: "right" }}>Actual</th>
                  <th scope="col" style={{ textAlign: "right" }}>Anterior</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Ingreso del P&L (mayor, cuentas tipo I)</th>
                  <td style={{ textAlign: "right", fontWeight: 600 }}>{fmt(resultado.ingresoPnlUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.ingresoPnlAnteriorUsd)}</td>
                </tr>
                <tr>
                  <th scope="row">Total atribuido por cliente</th>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.totalAtribuidoUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.totalAtribuidoAnteriorUsd)}</td>
                </tr>
                <tr>
                  <th scope="row">{ETIQUETA_SIN_CLIENTE}</th>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.sinClienteUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.sinClienteAnteriorUsd)}</td>
                </tr>
                <tr>
                  <th scope="row">Total conciliado</th>
                  <td style={{ textAlign: "right", fontWeight: 600 }}>{fmt(resultado.totalConciliadoUsd)}</td>
                  <td style={{ textAlign: "right" }}>—</td>
                </tr>
                <tr>
                  <th scope="row">Diferencia P&L − conciliado</th>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(resultado.diferenciaUsd)}</td>
                  <td style={{ textAlign: "right" }}>—</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
        La conciliación compara la base facturada por cliente contra el ingreso de cuentas tipo I
        del P&L del mayor en USD y se calcula solo sin filtro de cliente ni contenedor. Si el mayor
        está incompleto o en cero, la diferencia se avisa y no se asigna a clientes.
      </p>
    </div>
  );
}
