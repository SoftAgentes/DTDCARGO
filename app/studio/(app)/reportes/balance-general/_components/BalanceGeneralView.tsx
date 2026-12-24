"use client";

/**
 * SDD-0748 · Balance general a una fecha (Fase 2A).
 *
 * Activo, Pasivo, Patrimonio y Resultado acumulado (sin cierre contra 3.4),
 * verificación A = P + PT + R visible, comparativo contra el corte anterior y
 * detalle por cuenta con jerarquía padre-hijo y drill-down al mayor.
 */

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import { buildBalanceGeneralCsv } from "@/lib/studio/reports/contables/export";
import {
  hrefCuentaReporte,
  hrefPdfBalanceGeneral,
  queryFiltrosBalance,
  type BalanceGeneralReporte,
  type FilaEstadoCuenta,
} from "@/lib/studio/reports/contables/estados";
import {
  formatearMontoReporte,
  nombreMoneda,
  type Variacion,
} from "@/lib/studio/reports/contables/types";
import { textoPct } from "@/lib/studio/reports/contables/display";
import { FiltrosEstadosReportes } from "../../_components/FiltrosEstadosReportes";

export function BalanceGeneralView({
  resultado,
}: {
  resultado: BalanceGeneralReporte;
}) {
  const f = resultado.filtros;
  const pathname = usePathname();
  const csv = useMemo(() => buildBalanceGeneralCsv(resultado), [resultado]);
  const pdfHref = hrefPdfBalanceGeneral(f);
  const volver = `${pathname}?${queryFiltrosBalance(f)}`;
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);
  const varTxt = (v: Variacion | null | undefined): { monto: string; pct: string } => {
    if (!v) return { monto: "—", pct: "—" };
    const abs = fmt(Math.abs(v.delta));
    const monto = v.delta > 0 ? `+${abs}` : v.delta < 0 ? `-${abs}` : abs;
    return { monto, pct: textoPct(v.pct) };
  };
  const t = resultado.totales;
  const ant = resultado.anterior;
  const comp = resultado.comparativo;
  const e = resultado.ecuacion;
  const totalDerechoAnt = ant.liabilities + ant.equity + ant.netIncome;

  const filasResumen: {
    label: string;
    actual: number;
    anterior: number;
    variacion: Variacion;
    fuerte?: boolean;
  }[] = [
    { label: "Activo", actual: t.assets, anterior: ant.assets, variacion: comp.activos, fuerte: true },
    { label: "Pasivo", actual: t.liabilities, anterior: ant.liabilities, variacion: comp.pasivos },
    { label: "Patrimonio", actual: t.equity, anterior: ant.equity, variacion: comp.patrimonio },
    {
      label: resultado.etiquetaResultado,
      actual: t.netIncome,
      anterior: ant.netIncome,
      variacion: comp.resultadoAcumulado,
      fuerte: true,
    },
    {
      label: "Pasivo + Patrimonio + Resultado",
      actual: e.totalDerecho,
      anterior: totalDerechoAnt,
      variacion: comp.totalDerecho,
      fuerte: true,
    },
  ];

  const hrefCuenta = (accountId: string) =>
    hrefCuentaReporte(accountId, {
      hasta: f.corte,
      moneda: f.moneda,
      tasa: f.tasa,
      volver,
    });
  const monedaQuery = f.moneda !== "USD" ? `&moneda=${f.moneda}${f.tasa != null ? `&tasa=${f.tasa}` : ""}` : "";
  const hrefComprobacion = `/studio/reportes/balance-comprobacion?corte=${encodeURIComponent(f.corte)}${monedaQuery}`;
  const hrefEstado = `/studio/reportes/estado-resultados?hasta=${encodeURIComponent(f.corte)}${monedaQuery}`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=balance-general"
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        ← Reportes
      </Link>
      <header>
        <span className="studio-eyebrow">
          Módulo Reportes · Fase 2A · Estados financieros
        </span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          Balance general a una fecha
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "78ch" }}>
          Activo, Pasivo, Patrimonio y resultado acumulado al corte, con verificación
          A = P + PT + R y comparativo contra el corte anterior. El resultado acumulado
          se presenta sin cierre contra la cuenta 3.4.
        </p>
      </header>

      <nav aria-label="Estados financieros" style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
        <Link href={hrefEstado} className="studio-btn studio-btn-ghost studio-btn-xs">
          Estado de resultados →
        </Link>
        <Link href={hrefComprobacion} className="studio-btn studio-btn-ghost studio-btn-xs">
          Balance de comprobación al corte →
        </Link>
      </nav>

      <FiltrosEstadosReportes
        key={`${f.corte}|${f.corteAnterior}|${f.moneda}|${f.tasa}`}
        action="/studio/reportes/balance-general"
        modo="corte"
        hasta={f.corte}
        comparar={f.corteAnterior}
        etiquetaHasta="Fecha de corte"
        etiquetaComparar="Comparar contra (corte anterior)"
        moneda={f.moneda}
        tasa={f.tasa}
        csv={csv}
        pdfHref={pdfHref}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        {resultado.advertencias.map((a) => (
          <Aviso key={a} tono="error" compacto>{a}</Aviso>
        ))}
        <Aviso tono="info" compacto>
          Base: mayor en USD funcional (solo asientos asentados y vivos) acumulado hasta el{" "}
          {f.corte}, expresado en {nombreMoneda(f.moneda)}. {resultado.notaResultado} El
          corte comparativo es {f.corteAnterior}.
        </Aviso>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 185px), 1fr))",
          gap: "var(--s-3)",
        }}
      >
        <KpiCard value={fmt(t.assets)} label="Activo" sub="Cuentas tipo A al corte" />
        <KpiCard value={fmt(t.liabilities)} label="Pasivo" sub="Cuentas tipo P al corte" />
        <KpiCard value={fmt(t.equity)} label="Patrimonio" sub="Cuentas tipo PT al corte" />
        <KpiCard
          value={fmt(t.netIncome)}
          label={resultado.etiquetaResultado}
          sub="Sin cierre contra 3.4"
        />
      </div>

      <section
        aria-label="Verificación del balance general"
        style={{
          border: "1px solid var(--border)",
          borderRadius: "var(--r-lg)",
          background: "var(--bg-surface)",
          padding: "var(--s-4)",
          display: "flex",
          flexDirection: "column",
          gap: "var(--s-3)",
        }}
      >
        <div style={{ display: "flex", gap: "var(--s-2)", alignItems: "center", flexWrap: "wrap" }}>
          <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
            Verificación A = P + PT + R
          </h2>
          <Badge tone={e.cuadra ? "success" : "warning"} size="md">
            {e.cuadra ? "Cuadra" : `Descuadre ${fmt(Math.abs(e.diferencia))}`}
          </Badge>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s-4)", color: "var(--ink-soft)" }}>
          <span>Activo: <strong style={{ color: "var(--ink)" }}>{fmt(e.activo)}</strong></span>
          <span>Pasivo: <strong style={{ color: "var(--ink)" }}>{fmt(e.pasivo)}</strong></span>
          <span>Patrimonio: <strong style={{ color: "var(--ink)" }}>{fmt(e.patrimonio)}</strong></span>
          <span>Resultado acumulado: <strong style={{ color: "var(--ink)" }}>{fmt(e.resultadoAcumulado)}</strong></span>
          <span>Pasivo + Patrimonio + Resultado: <strong style={{ color: "var(--ink)" }}>{fmt(e.totalDerecho)}</strong></span>
          <span>Diferencia: <strong style={{ color: "var(--ink)" }}>{fmt(e.diferencia)}</strong></span>
        </div>
        {!e.cuadra && (
          <Aviso tono="error" compacto titulo="El balance no cuadra">
            El activo difiere de Pasivo + Patrimonio + resultado acumulado en{" "}
            {fmt(Math.abs(e.diferencia))}. Revisa los asientos y el plan de cuentas.
          </Aviso>
        )}
        <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
          {resultado.notaResultado}
        </p>
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
          Comparativo contra el corte anterior
        </h2>
        <div role="region" aria-label="Comparativo del balance general" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
          <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
            <caption>
              Importes en {f.moneda}. Corte actual {f.corte} vs corte anterior {f.corteAnterior};
              si la base anterior es 0 el porcentaje es «—».
            </caption>
            <thead>
              <tr>
                <th scope="col">Concepto</th>
                <th scope="col" style={{ textAlign: "right" }}>Al {f.corte}</th>
                <th scope="col" style={{ textAlign: "right" }}>Al {f.corteAnterior}</th>
                <th scope="col" style={{ textAlign: "right" }}>Variación</th>
                <th scope="col" style={{ textAlign: "right" }}>Variación %</th>
              </tr>
            </thead>
            <tbody>
              {filasResumen.map((fila) => {
                const vt = varTxt(fila.variacion);
                return (
                  <tr key={fila.label}>
                    <th scope="row" style={{ fontWeight: fila.fuerte ? 800 : 600 }}>{fila.label}</th>
                    <td style={{ textAlign: "right", fontWeight: fila.fuerte ? 800 : 600 }}>{fmt(fila.actual)}</td>
                    <td style={{ textAlign: "right" }}>{fmt(fila.anterior)}</td>
                    <td style={{ textAlign: "right" }}>{vt.monto}</td>
                    <td style={{ textAlign: "right" }}>{vt.pct}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <SeccionCuentas
        titulo="Activo"
        filas={resultado.activos}
        moneda={f.moneda}
        fmt={fmt}
        varTxt={varTxt}
        hrefCuenta={hrefCuenta}
      />
      <SeccionCuentas
        titulo="Pasivo"
        filas={resultado.pasivos}
        moneda={f.moneda}
        fmt={fmt}
        varTxt={varTxt}
        hrefCuenta={hrefCuenta}
      />
      <SeccionCuentas
        titulo="Patrimonio"
        filas={resultado.patrimonio}
        moneda={f.moneda}
        fmt={fmt}
        varTxt={varTxt}
        hrefCuenta={hrefCuenta}
      />

      <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
        Las cuentas grupo muestran su total con hijas; cada cuenta hoja muestra su saldo
        directo. El enlace de cada cuenta abre su mayor hasta el corte con asiento y
        documento origen.
      </p>
    </div>
  );
}

function SeccionCuentas({
  titulo,
  filas,
  moneda,
  fmt,
  varTxt,
  hrefCuenta,
}: {
  titulo: string;
  filas: readonly FilaEstadoCuenta[];
  moneda: string;
  fmt: (usd: number | null | undefined) => string;
  varTxt: (v: Variacion | null | undefined) => { monto: string; pct: string };
  hrefCuenta: (accountId: string) => string;
}) {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
      <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>{titulo}</h2>
      {filas.length === 0 ? (
        <EmptyState
          eyebrow={titulo}
          title="Sin saldo al corte"
          description="No hay cuentas con movimiento en esta sección al corte elegido."
        />
      ) : (
        <div role="region" aria-label={titulo} tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
          <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
            <caption>Importes en {moneda}.</caption>
            <thead>
              <tr>
                <th scope="col">Cuenta</th>
                <th scope="col">Nombre</th>
                <th scope="col" style={{ textAlign: "right" }}>Saldo</th>
                <th scope="col" style={{ textAlign: "right" }}>Corte anterior</th>
                <th scope="col" style={{ textAlign: "right" }}>Variación</th>
                <th scope="col" style={{ textAlign: "right" }}>Variación %</th>
                <th scope="col">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((r) => {
                const vt = varTxt(r.variacion);
                return (
                  <tr key={r.accountId}>
                    <th
                      scope="row"
                      style={{
                        paddingLeft: 12 + Math.min(r.nivel, 5) * 14,
                        fontWeight: r.esGrupo ? 800 : 600,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {r.code}
                    </th>
                    <td>
                      <span style={{ fontWeight: r.esGrupo ? 700 : 500 }}>{r.name}</span>
                      {r.esGrupo && (
                        <> <Badge tone="neutral" size="xs">Grupo</Badge></>
                      )}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: r.esGrupo ? 800 : 600 }}>{fmt(r.montoActualUsd)}</td>
                    <td style={{ textAlign: "right" }}>{fmt(r.montoAnteriorUsd)}</td>
                    <td style={{ textAlign: "right" }}>{vt.monto}</td>
                    <td style={{ textAlign: "right" }}>{vt.pct}</td>
                    <td>
                      <Link
                        href={hrefCuenta(r.accountId)}
                        className="studio-btn studio-btn-ghost studio-btn-xs"
                      >
                        Ver mayor →
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
