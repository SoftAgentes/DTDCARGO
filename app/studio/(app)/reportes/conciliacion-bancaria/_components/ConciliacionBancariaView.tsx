"use client";

/**
 * SDD-0755 · Reporte de conciliación bancaria (Módulo Reportes, Fase 4).
 *
 * Muestra por cuenta y período los movimientos conciliados, pendientes e
 * ignorados del extracto bancario, el saldo conciliado, la tira de saldos y la
 * diferencia contra el extracto en voz alta, el comparativo contra el período
 * anterior, las exclusiones por moneda distinta de USD y el drill-down al
 * movimiento (extracto en Contabilidad › Conciliación) y al asiento.
 * Pantalla, CSV y PDF salen del mismo motor puro (`conciliacion.ts`).
 */

import { useMemo } from "react";
import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { lineStatusBadgeTone } from "@/lib/studio/accounting/bank-statement-types";
import {
  TITULO_CONCILIACION,
  hrefPdfConciliacion,
  type ConciliacionBancariaReporte,
  type CuentaConciliacionResumen,
  type ExtractoConciliacionResumen,
  type FiltrosConciliacion,
} from "@/lib/studio/reports/contables/conciliacion";
import { buildConciliacionCsv } from "@/lib/studio/reports/contables/export-conciliacion";
import {
  formatearMontoReporte,
  nombreMoneda,
  type OpcionFiltro,
  type Variacion,
} from "@/lib/studio/reports/contables/types";
import { FiltrosConciliacion as FiltrosConciliacionBar } from "../../_components/FiltrosConciliacion";

const esAvisoDiferencia = (a: string) =>
  /diferencia contra el extracto/i.test(a);
const esAvisoAtencion = (a: string) =>
  /no cuadra|no está disponible|no existe|sin período válido|no tienen asiento|moneda distinta|marcado como Conciliado/i.test(
    a,
  );

export function ConciliacionBancariaView({
  resultado,
  opciones,
  filtros,
}: {
  resultado: ConciliacionBancariaReporte;
  opciones: { cuentas: OpcionFiltro[] };
  filtros: FiltrosConciliacion;
}) {
  const f = resultado.filtros ?? filtros;
  const invalido =
    resultado.moduloNoDisponible ||
    resultado.cuentaFiltradaNoEncontrada ||
    resultado.sinExtractos;
  const csv = useMemo(
    () => (invalido ? null : buildConciliacionCsv(resultado)),
    [resultado, invalido],
  );
  const pdfHref = invalido ? null : hrefPdfConciliacion(resultado.filtros);
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);
  const fmtDeltaMonto = (v: Variacion) => {
    const abs = fmt(Math.abs(v.delta));
    return v.delta > 0 ? `+${abs}` : v.delta < 0 ? `-${abs}` : abs;
  };
  const fmtDeltaEntero = (v: Variacion) => {
    const n = Math.round(v.delta);
    return n > 0 ? `+${n}` : String(n);
  };
  const fmtPct = (pct: number | null) =>
    pct === null ? "—" : `${pct > 0 ? "+" : ""}${String(pct).replace(".", ",")} %`;
  const extractosConDiferencia = resultado.cuentas.reduce(
    (n, c) => n + c.extractos.filter((e) => !e.conciliado).length,
    0,
  );
  const diferenciaNeta = resultado.totales.diferenciaContraExtractoUsd;
  const diferenciaNetaCero = Math.abs(diferenciaNeta) < 0.005;

  const avisosDiferencia = resultado.advertencias.filter(esAvisoDiferencia);
  const avisosError = resultado.advertencias.filter(
    (a) => !esAvisoDiferencia(a) && esAvisoAtencion(a),
  );
  const avisosInfo = resultado.advertencias.filter(
    (a) => !esAvisoDiferencia(a) && !esAvisoAtencion(a),
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=conciliacion-bancaria"
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        ← Reportes
      </Link>
      <header>
        <span className="studio-eyebrow">
          Módulo Reportes · Fase 4 · Tesorería
        </span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          {TITULO_CONCILIACION}
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "82ch" }}>
          Movimientos del extracto bancario conciliados, pendientes e ignorados
          por cuenta y período, saldo conciliado y diferencia contra el extracto
          en voz alta. Reutiliza los extractos de Contabilidad › Conciliación y
          no modifica sus reglas. El período selecciona los extractos por su mes
          (YYYY-MM) y cada extracto se muestra completo.
        </p>
      </header>

      <FiltrosConciliacionBar
        key={`${f.cuenta ?? ""}|${f.desde}|${f.hasta}|${f.moneda}|${f.tasa ?? ""}`}
        action="/studio/reportes/conciliacion-bancaria"
        filtros={f}
        opciones={opciones}
        csv={csv}
        pdfHref={pdfHref}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        {avisosDiferencia.map((a) => (
          <Aviso key={a} tono="error" titulo="Diferencia contra el extracto">
            {a}
          </Aviso>
        ))}
        {avisosError.map((a) => (
          <Aviso key={a} tono="error" titulo="Atención en la conciliación">
            {a}
          </Aviso>
        ))}
        {avisosInfo.map((a) => (
          <Aviso key={a} tono="atencion" compacto>
            {a}
          </Aviso>
        ))}
        <Aviso tono="info" compacto>
          Base: {resultado.notaBase} Período del {f.desde} al {f.hasta} (
          {resultado.periodo.mesDesde} a {resultado.periodo.mesHasta}) en{" "}
          {nombreMoneda(f.moneda)}; período anterior {resultado.periodo.anteriorDesdeMes}{" "}
          a {resultado.periodo.anteriorHastaMes}.
        </Aviso>
      </div>

      {resultado.moduloNoDisponible ? (
        <EmptyState
          eyebrow="Conciliación bancaria"
          title="El módulo de conciliación no está disponible"
          description="No se pudieron leer los extractos bancarios (bank_statements y bank_statement_lines). No se muestran ceros silenciosos; revisa la disponibilidad de las tablas del módulo."
        />
      ) : resultado.cuentaFiltradaNoEncontrada ? (
        <EmptyState
          eyebrow="Conciliación bancaria"
          title="La cuenta filtrada no tiene extractos cargados"
          description="Elige una cuenta con extractos o limpia el filtro de cuenta para ver todas las cuentas con extractos."
          action={
            <Link
              href="/studio/reportes/conciliacion-bancaria"
              className="studio-btn studio-btn-primary studio-btn-sm"
            >
              Ver todas las cuentas
            </Link>
          }
        />
      ) : resultado.sinExtractos ? (
        <EmptyState
          eyebrow="Conciliación bancaria"
          title="No hay extractos bancarios en el período seleccionado"
          description={
            <>
              El rango {f.desde} a {f.hasta} no tiene extractos cargados para la
              cuenta seleccionada. Carga el extracto del banco en{" "}
              <Link
                href="/studio/contabilidad?tab=conciliacion"
                style={{ color: "var(--accion-text)", fontWeight: 600 }}
              >
                Contabilidad › Conciliación
              </Link>{" "}
              o cambia el período.
            </>
          }
        />
      ) : (
        <>
          {/* Resumen del período */}
          <section aria-label="Resumen de conciliación">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 170px), 1fr))",
                gap: "var(--s-3)",
              }}
            >
              <KpiMini label="Extractos" value={String(resultado.totales.extractos)} />
              <KpiMini
                label="Movimientos"
                value={String(resultado.totales.movimientos)}
              />
              <KpiMini
                label="Conciliados"
                value={String(resultado.totales.conciliados)}
                sub={`${resultado.totales.conciliadosPct}% del extracto`}
              />
              <KpiMini
                label="Pendientes"
                value={String(resultado.totales.pendientes)}
              />
              <KpiMini
                label="Ignorados"
                value={String(resultado.totales.ignorados)}
              />
              <KpiMini
                label="Diferencia contra el extracto"
                value={fmt(diferenciaNeta)}
                sub={
                  extractosConDiferencia > 0
                    ? `${extractosConDiferencia} extracto(s) sin conciliar`
                    : undefined
                }
                strong
              />
            </div>
            <p
              style={{
                margin: "var(--s-2) 0 0",
                color: "var(--ink-soft)",
                font: "500 12px/1.4 var(--f-sans)",
              }}
            >
              Créditos {fmt(resultado.totales.creditosUsd)} · Débitos{" "}
              {fmt(resultado.totales.debitosUsd)} · Tira de saldos: diferencia{" "}
              {fmt(resultado.totales.tiraDiferenciaUsd)}.
            </p>
          </section>

          {/* Diferencia contra el extracto en voz alta */}
          <section
            aria-label="Diferencia contra el extracto"
            style={{
              border: "1px solid var(--border)",
              borderRadius: "var(--r-lg)",
              background: "var(--bg-surface)",
              padding: "var(--s-4)",
              display: "flex",
              flexDirection: "column",
              gap: "var(--s-2)",
            }}
          >
            <div style={{ display: "flex", gap: "var(--s-2)", alignItems: "center", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0, font: "900 16px/1.2 var(--f-display)" }}>
                Diferencia contra el extracto
              </h2>
              <Badge
                tone={
                  resultado.totales.extractos === 0
                    ? "neutral"
                    : resultado.totalesConciliado
                      ? resultado.totalesTodoConciliado
                        ? "success"
                        : "warning"
                      : "danger"
                }
                size="md"
              >
                {resultado.totales.extractos === 0
                  ? "Sin extractos en USD"
                  : resultado.totalesConciliado
                    ? resultado.totalesTodoConciliado
                      ? "Conciliado"
                      : "Conciliado con pendientes"
                    : "Extractos sin conciliar"}
              </Badge>
              <Link
                href={`/studio/reportes/balance-general?corte=${encodeURIComponent(f.hasta)}`}
                className="studio-btn studio-btn-ghost studio-btn-sm"
                style={{ marginLeft: "auto" }}
              >
                Ver balance general al {f.hasta}
              </Link>
            </div>
            <p style={{ margin: 0, color: resultado.totales.extractos === 0 ? "var(--ink-soft)" : resultado.totalesConciliado ? "var(--ink-soft)" : "var(--danger)" }}>
              {resultado.totales.extractos === 0
                ? "No hay extractos en USD en el período seleccionado; revisa los extractos excluidos por moneda distinta de USD."
                : resultado.totalesConciliado
                  ? "El saldo conciliado de todos los extractos coincide con su cierre declarado y la tira de saldos cuadra."
                  : diferenciaNetaCero
                    ? `Hay ${extractosConDiferencia} extracto(s) sin conciliar (diferencia contra el extracto o tira de saldos descuadrada) cuyas diferencias se compensan en la suma neta (${fmt(diferenciaNeta)}). Revisa cada extracto.`
                    : `Los extractos seleccionados presentan una diferencia neta de ${fmt(diferenciaNeta)} entre el cierre declarado y el saldo conciliado, con ${extractosConDiferencia} extracto(s) sin conciliar. Revisa los movimientos pendientes, ignorados o la tira de saldos en cada extracto.`}
            </p>
            <p
              style={{
                margin: 0,
                color: "var(--ink-soft)",
                font: "500 12px/1.4 var(--f-sans)",
              }}
            >
              La diferencia contra el extracto = cierre declarado − (saldo inicial +
              créditos conciliados − débitos conciliados). Se desglosa en tira de saldos +
              neto de pendientes + neto de ignorados.
            </p>
          </section>

          <Comparativo resultado={resultado} fmt={fmt} fmtDeltaMonto={fmtDeltaMonto} fmtDeltaEntero={fmtDeltaEntero} fmtPct={fmtPct} />

          {resultado.cuentas.map((c) => (
            <CuentaBloque
              key={c.cuenta.id}
              grupo={c}
              fmt={fmt}
              fmtDeltaMonto={fmtDeltaMonto}
              fmtDeltaEntero={fmtDeltaEntero}
              fmtPct={fmtPct}
            />
          ))}

          {resultado.excluidosNoUsd.length > 0 && (
            <section
              aria-label="Extractos excluidos por moneda distinta de USD"
              style={{
                border: "1px solid var(--border)",
                borderRadius: "var(--r-lg)",
                background: "var(--bg-surface)",
                padding: "var(--s-4)",
                display: "flex",
                flexDirection: "column",
                gap: "var(--s-2)",
              }}
            >
              <h2 style={{ margin: 0, font: "900 16px/1.2 var(--f-display)" }}>
                Extractos excluidos (moneda distinta de USD)
              </h2>
              <div style={{ overflowX: "auto" }}>
                <table className="studio-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: "left" }}>Cuenta</th>
                      <th style={{ textAlign: "left" }}>Período</th>
                      <th style={{ textAlign: "left" }}>Moneda</th>
                      <th style={{ textAlign: "right" }}>Cierre declarado</th>
                      <th style={{ textAlign: "left" }}>Motivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultado.excluidosNoUsd.map((e) => (
                      <tr key={e.id}>
                        <td>{e.cuentaCode} · {e.cuentaName}</td>
                        <td>{e.periodLabel}</td>
                        <td>{e.currency}</td>
                        <td style={{ textAlign: "right" }}>{e.closingBalance}</td>
                        <td>{e.motivo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function Comparativo({
  resultado,
  fmt,
  fmtDeltaMonto,
  fmtDeltaEntero,
  fmtPct,
}: {
  resultado: ConciliacionBancariaReporte;
  fmt: (usd: number | null | undefined) => string;
  fmtDeltaMonto: (v: Variacion) => string;
  fmtDeltaEntero: (v: Variacion) => string;
  fmtPct: (pct: number | null) => string;
}) {
  const a = resultado.totales;
  const b = resultado.anterior;
  const v = resultado.variaciones;
  const filas: {
    concepto: string;
    actual: string;
    anterior: string;
    delta: string;
    pct: string;
  }[] = [
    {
      concepto: "Movimientos",
      actual: String(a.movimientos),
      anterior: String(b.movimientos),
      delta: fmtDeltaEntero(v.movimientos),
      pct: fmtPct(v.movimientos.pct),
    },
    {
      concepto: "Conciliados",
      actual: String(a.conciliados),
      anterior: String(b.conciliados),
      delta: fmtDeltaEntero(v.conciliados),
      pct: fmtPct(v.conciliados.pct),
    },
    {
      concepto: "Pendientes",
      actual: String(a.pendientes),
      anterior: String(b.pendientes),
      delta: fmtDeltaEntero(v.pendientes),
      pct: fmtPct(v.pendientes.pct),
    },
    {
      concepto: "Ignorados",
      actual: String(a.ignorados),
      anterior: String(b.ignorados),
      delta: fmtDeltaEntero(v.ignorados),
      pct: fmtPct(v.ignorados.pct),
    },
    {
      concepto: "Créditos",
      actual: fmt(a.creditosUsd),
      anterior: fmt(b.creditosUsd),
      delta: fmtDeltaMonto(v.creditos),
      pct: fmtPct(v.creditos.pct),
    },
    {
      concepto: "Débitos",
      actual: fmt(a.debitosUsd),
      anterior: fmt(b.debitosUsd),
      delta: fmtDeltaMonto(v.debitos),
      pct: fmtPct(v.debitos.pct),
    },
    {
      concepto: "Diferencia contra el extracto",
      actual: fmt(a.diferenciaContraExtractoUsd),
      anterior: fmt(b.diferenciaContraExtractoUsd),
      delta: fmtDeltaMonto(v.diferenciaContraExtracto),
      pct: fmtPct(v.diferenciaContraExtracto.pct),
    },
  ];
  return (
    <section
      aria-label="Comparativo contra el período anterior"
      style={{
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        background: "var(--bg-surface)",
        padding: "var(--s-4)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--s-2)",
      }}
    >
      <h2 style={{ margin: 0, font: "900 16px/1.2 var(--f-display)" }}>
        Comparativo contra el período anterior
      </h2>
      <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
        Período anterior: {resultado.periodo.anteriorDesdeMes} a{" "}
        {resultado.periodo.anteriorHastaMes}. Si la base anterior es 0, el porcentaje
        queda «—».
      </p>
      <div style={{ overflowX: "auto" }}>
        <table className="studio-table" style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left" }}>Concepto</th>
              <th style={{ textAlign: "right" }}>Actual</th>
              <th style={{ textAlign: "right" }}>Anterior</th>
              <th style={{ textAlign: "right" }}>Variación</th>
              <th style={{ textAlign: "right" }}>%</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => (
              <tr key={fila.concepto}>
                <td>{fila.concepto}</td>
                <td style={{ textAlign: "right" }}>{fila.actual}</td>
                <td style={{ textAlign: "right" }}>{fila.anterior}</td>
                <td style={{ textAlign: "right" }}>{fila.delta}</td>
                <td style={{ textAlign: "right" }}>{fila.pct}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CuentaBloque({
  grupo,
  fmt,
  fmtDeltaMonto,
  fmtDeltaEntero,
  fmtPct,
}: {
  grupo: CuentaConciliacionResumen;
  fmt: (usd: number | null | undefined) => string;
  fmtDeltaMonto: (v: Variacion) => string;
  fmtDeltaEntero: (v: Variacion) => string;
  fmtPct: (pct: number | null) => string;
}) {
  const c = grupo.cuenta;
  return (
    <section
      aria-label={`Cuenta ${c.code} ${c.name}`}
      style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)" }}
    >
      <div
        style={{
          display: "flex",
          gap: "var(--s-2)",
          alignItems: "center",
          flexWrap: "wrap",
          padding: "var(--s-3) var(--s-4)",
          border: "1px solid var(--border)",
          borderRadius: "var(--r-lg)",
          background: "var(--bg-surface)",
        }}
      >
        <h2 style={{ margin: 0, font: "900 16px/1.2 var(--f-display)" }}>
          {c.code} · {c.name}
        </h2>
        {grupo.extractos.length === 0 ? (
          <Badge tone="neutral" size="sm">
            Sin extractos en el período actual
          </Badge>
        ) : (
          <Badge tone={grupo.conciliado ? "success" : "danger"} size="sm">
            {grupo.conciliado ? "Sin diferencia" : "Con diferencia"}
          </Badge>
        )}
        <Badge tone={grupo.actual.pendientes > 0 ? "warning" : "neutral"} size="sm">
          {grupo.actual.pendientes} pendiente(s)
        </Badge>
        <span style={{ color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
          {grupo.actual.extractos} extracto(s) · {grupo.actual.movimientos} movimiento(s)
        </span>
      </div>

      {grupo.extractos.length === 0 ? (
        <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 13px/1.5 var(--f-sans)" }}>
          Esta cuenta no tiene extractos en el período actual; se muestra solo su
          comparativo contra el período anterior.
        </p>
      ) : (
        grupo.extractos.map((e) => (
          <ExtractoBloque key={e.id} extracto={e} fmt={fmt} />
        ))
      )}

      <div
        style={{
          border: "1px solid var(--border)",
          borderRadius: "var(--r-lg)",
          background: "var(--bg-surface)",
          padding: "var(--s-3) var(--s-4)",
          overflowX: "auto",
        }}
      >
        <span className="studio-eyebrow">Totales de la cuenta y comparativo</span>
        <table className="studio-table" style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left" }}>Concepto</th>
              <th style={{ textAlign: "right" }}>Actual</th>
              <th style={{ textAlign: "right" }}>Anterior</th>
              <th style={{ textAlign: "right" }}>Variación</th>
              <th style={{ textAlign: "right" }}>%</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Movimientos</td>
              <td style={{ textAlign: "right" }}>{grupo.actual.movimientos}</td>
              <td style={{ textAlign: "right" }}>{grupo.anterior.movimientos}</td>
              <td style={{ textAlign: "right" }}>{fmtDeltaEntero(grupo.variaciones.movimientos)}</td>
              <td style={{ textAlign: "right" }}>{fmtPct(grupo.variaciones.movimientos.pct)}</td>
            </tr>
            <tr>
              <td>Conciliados</td>
              <td style={{ textAlign: "right" }}>{grupo.actual.conciliados}</td>
              <td style={{ textAlign: "right" }}>{grupo.anterior.conciliados}</td>
              <td style={{ textAlign: "right" }}>{fmtDeltaEntero(grupo.variaciones.conciliados)}</td>
              <td style={{ textAlign: "right" }}>{fmtPct(grupo.variaciones.conciliados.pct)}</td>
            </tr>
            <tr>
              <td>Pendientes</td>
              <td style={{ textAlign: "right" }}>{grupo.actual.pendientes}</td>
              <td style={{ textAlign: "right" }}>{grupo.anterior.pendientes}</td>
              <td style={{ textAlign: "right" }}>{fmtDeltaEntero(grupo.variaciones.pendientes)}</td>
              <td style={{ textAlign: "right" }}>{fmtPct(grupo.variaciones.pendientes.pct)}</td>
            </tr>
            <tr>
              <td>Ignorados</td>
              <td style={{ textAlign: "right" }}>{grupo.actual.ignorados}</td>
              <td style={{ textAlign: "right" }}>{grupo.anterior.ignorados}</td>
              <td style={{ textAlign: "right" }}>{fmtDeltaEntero(grupo.variaciones.ignorados)}</td>
              <td style={{ textAlign: "right" }}>{fmtPct(grupo.variaciones.ignorados.pct)}</td>
            </tr>
            <tr>
              <td>Créditos</td>
              <td style={{ textAlign: "right" }}>{fmt(grupo.actual.creditosUsd)}</td>
              <td style={{ textAlign: "right" }}>{fmt(grupo.anterior.creditosUsd)}</td>
              <td style={{ textAlign: "right" }}>{fmtDeltaMonto(grupo.variaciones.creditos)}</td>
              <td style={{ textAlign: "right" }}>{fmtPct(grupo.variaciones.creditos.pct)}</td>
            </tr>
            <tr>
              <td>Débitos</td>
              <td style={{ textAlign: "right" }}>{fmt(grupo.actual.debitosUsd)}</td>
              <td style={{ textAlign: "right" }}>{fmt(grupo.anterior.debitosUsd)}</td>
              <td style={{ textAlign: "right" }}>{fmtDeltaMonto(grupo.variaciones.debitos)}</td>
              <td style={{ textAlign: "right" }}>{fmtPct(grupo.variaciones.debitos.pct)}</td>
            </tr>
            <tr>
              <td>Diferencia contra el extracto</td>
              <td style={{ textAlign: "right" }}>{fmt(grupo.actual.diferenciaContraExtractoUsd)}</td>
              <td style={{ textAlign: "right" }}>{fmt(grupo.anterior.diferenciaContraExtractoUsd)}</td>
              <td style={{ textAlign: "right" }}>{fmtDeltaMonto(grupo.variaciones.diferenciaContraExtracto)}</td>
              <td style={{ textAlign: "right" }}>{fmtPct(grupo.variaciones.diferenciaContraExtracto.pct)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ExtractoBloque({
  extracto: e,
  fmt,
}: {
  extracto: ExtractoConciliacionResumen;
  fmt: (usd: number | null | undefined) => string;
}) {
  const diferencia = !e.conciliado;
  return (
    <div
      style={{
        border: `1px solid ${diferencia ? "var(--danger)" : "var(--border)"}`,
        borderRadius: "var(--r-lg)",
        background: "var(--bg-surface)",
        padding: "var(--s-4)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--s-3)",
      }}
    >
      <div style={{ display: "flex", gap: "var(--s-2)", alignItems: "center", flexWrap: "wrap" }}>
        <h3 style={{ margin: 0, font: "800 14px/1.2 var(--f-display)" }}>
          Extracto {e.periodLabel}
        </h3>
        <span style={{ color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
          {e.bankName ?? "Extracto bancario"}
          {e.statementRef ? ` · ref. ${e.statementRef}` : ""} · {e.currency}
        </span>
        <Badge tone={e.status === "reconciled" ? "success" : e.status === "archived" ? "neutral" : "info"} size="sm">
          {e.statusLabel}
        </Badge>
        <Badge tone={e.conciliado ? "success" : "danger"} size="sm">
          {e.conciliado
            ? "Sin diferencia contra el extracto"
            : Math.abs(e.diferenciaContraExtractoUsd) >= 0.005
              ? `Diferencia ${fmt(e.diferenciaContraExtractoUsd)}`
              : !e.tiraSaldosCuadra
                ? `Tira de saldos descuadrada ${fmt(e.tiraSaldosDiferenciaUsd)}`
                : "Sin conciliar"}
        </Badge>
        {e.status === "reconciled" && (!e.conciliado || e.resumen.pendientes > 0) && (
          <Badge tone="warning" size="sm">Marcado conciliado con pendientes</Badge>
        )}
      </div>

      {e.advertencias.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
          {e.advertencias.map((a) => (
            <Aviso
              key={a}
              tono={/diferencia contra el extracto|no cuadra|no tienen asiento/i.test(a) ? "error" : "atencion"}
              compacto
            >
              {a}
            </Aviso>
          ))}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 140px), 1fr))",
          gap: "var(--s-2)",
          padding: "var(--s-3)",
          border: "1px solid var(--border)",
          borderRadius: "var(--r-lg)",
          background: "var(--bg-base)",
        }}
      >
        <Dato label="Saldo inicial" value={fmt(e.openingBalanceUsd)} />
        <Dato label="Créditos" value={`+${fmt(e.totalCreditosUsd)}`} />
        <Dato label="Débitos" value={`-${fmt(e.totalDebitosUsd)}`} />
        <Dato label="Cierre declarado" value={fmt(e.closingBalanceUsd)} />
        <Dato label="Saldo conciliado" value={fmt(e.saldoConciliadoUsd)} strong />
        <Dato
          label="Diferencia contra el extracto"
          value={fmt(e.diferenciaContraExtractoUsd)}
          color={
            e.conciliado
              ? "var(--success)"
              : Math.abs(e.diferenciaContraExtractoUsd) >= 0.005
                ? "var(--danger)"
                : "var(--ink)"
          }
          strong
        />
        <Dato
          label="Tira de saldos: esperado"
          value={fmt(e.expectedClosingUsd)}
        />
        <Dato
          label="Tira de saldos: diferencia"
          value={fmt(e.tiraSaldosDiferenciaUsd)}
          color={e.tiraSaldosCuadra ? "var(--success)" : "var(--danger)"}
        />
      </div>

      <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
        {e.resumen.movimientos} movimiento(s): {e.resumen.conciliados} conciliado(s)
        ({e.kpis.reconciledPct}%), {e.resumen.pendientes} pendiente(s),{" "}
        {e.resumen.ignorados} ignorado(s). Pendientes neto {fmt(e.pendientesNetoUsd)} ·
        ignorados neto {fmt(e.ignoradosNetoUsd)} · verificación {fmt(e.verificacionDiferenciaUsd)}.
      </p>

      {e.movimientos.length === 0 ? (
        <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 13px/1.5 var(--f-sans)" }}>
          Este extracto no tiene movimientos cargados.
        </p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="studio-table" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left" }}>Fecha</th>
                <th style={{ textAlign: "left" }}>Descripción</th>
                <th style={{ textAlign: "left" }}>Dirección</th>
                <th style={{ textAlign: "right" }}>Monto</th>
                <th style={{ textAlign: "left" }}>Estado</th>
                <th style={{ textAlign: "left" }}>Asiento</th>
                <th style={{ textAlign: "left" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {e.movimientos.map((mv) => (
                <tr key={mv.id}>
                  <td style={{ whiteSpace: "nowrap" }}>{mv.lineDate}</td>
                  <td>
                    {mv.description}
                    {mv.reference && (
                      <>
                        {" "}
                        <code style={{ font: "500 11px/1 var(--f-mono)", color: "var(--ink-soft)" }}>
                          {mv.reference}
                        </code>
                      </>
                    )}
                  </td>
                  <td>{mv.directionLabel}</td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    {mv.direction === "credit" ? "+" : "-"}
                    {fmt(mv.amountUsd)}
                  </td>
                  <td>
                    <Badge tone={lineStatusBadgeTone(mv.status)} size="sm">
                      {mv.statusLabel}
                    </Badge>
                  </td>
                  <td>
                    {mv.matchedEntryCode ?? (mv.matchedEntryId ? "Asiento vinculado" : "—")}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <Link
                        href={mv.hrefMovimiento}
                        className="studio-btn studio-btn-ghost studio-btn-xs"
                      >
                        Abrir movimiento
                      </Link>
                      {mv.hrefAsiento && (
                        <Link
                          href={mv.hrefAsiento}
                          className="studio-btn studio-btn-ghost studio-btn-xs"
                        >
                          Ver asiento
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function KpiMini({
  label,
  value,
  sub,
  strong = false,
}: {
  label: string;
  value: string;
  sub?: string;
  strong?: boolean;
}) {
  return (
    <div
      style={{
        padding: "var(--s-3)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        background: "var(--bg-surface)",
      }}
    >
      <div className="studio-eyebrow">{label}</div>
      <div
        style={{
          font: `${strong ? "900 22px" : "800 20px"}/1.2 var(--f-display)`,
          marginTop: 6,
        }}
      >
        {value}
      </div>
      {sub && (
        <div style={{ marginTop: 4, color: "var(--ink-soft)", font: "500 11.5px/1.4 var(--f-sans)" }}>
          {sub}
        </div>
      )}
    </div>
  );
}

function Dato({
  label,
  value,
  color,
  strong = false,
}: {
  label: string;
  value: string;
  color?: string;
  strong?: boolean;
}) {
  return (
    <div>
      <div className="studio-eyebrow">{label}</div>
      <div
        style={{
          font: `${strong ? "900 18px" : "800 16px"}/1.2 var(--f-mono)`,
          marginTop: 6,
          color: color ?? "var(--ink)",
        }}
      >
        {value}
      </div>
    </div>
  );
}
