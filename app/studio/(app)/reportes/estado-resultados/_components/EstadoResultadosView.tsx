"use client";

/**
 * SDD-0748 · Estado de resultados del período (Fase 2A).
 *
 * Detalle por cuenta con jerarquía padre-hijo, totales de sección, tarjeta
 * del ingreso oficial con control contra la cuenta 4.5 y comparativo contra el
 * período anterior de igual duración. CSV, PDF y pantalla salen del mismo
 * resultado puro.
 */

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import { IngresoDelPeriodoCard } from "@/app/studio/(app)/contabilidad/_components/IngresoDelPeriodoCard";
import { buildEstadoResultadosCsv } from "@/lib/studio/reports/contables/export";
import {
  hrefCuentaReporte,
  hrefPdfEstadoResultados,
  queryFiltrosPeriodo,
  type EstadoResultadosReporte,
  type FilaEstadoCuenta,
} from "@/lib/studio/reports/contables/estados";
import {
  formatearMontoReporte,
  nombreMoneda,
  type Variacion,
} from "@/lib/studio/reports/contables/types";
import { textoPct } from "@/lib/studio/reports/contables/display";
import { FiltrosEstadosReportes } from "../../_components/FiltrosEstadosReportes";

export function EstadoResultadosView({
  resultado,
}: {
  resultado: EstadoResultadosReporte;
}) {
  const f = resultado.filtros;
  const pathname = usePathname();
  const csv = useMemo(() => buildEstadoResultadosCsv(resultado), [resultado]);
  const pdfHref = hrefPdfEstadoResultados(f);
  const volver = `${pathname}?${queryFiltrosPeriodo(f)}`;
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);
  const fmtUsd = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, "USD", null);
  const varTxt = (v: Variacion | null | undefined): { monto: string; pct: string } => {
    if (!v) return { monto: "—", pct: "—" };
    const abs = fmt(Math.abs(v.delta));
    const monto = v.delta > 0 ? `+${abs}` : v.delta < 0 ? `-${abs}` : abs;
    return { monto, pct: textoPct(v.pct) };
  };
  const t = resultado.totales;
  const ant = resultado.anterior;
  const v = resultado.variaciones;
  const monedaQuery = f.moneda !== "USD" ? `&moneda=${f.moneda}${f.tasa != null ? `&tasa=${f.tasa}` : ""}` : "";
  const hrefBalance = `/studio/reportes/balance-general?corte=${encodeURIComponent(f.hasta)}${monedaQuery}`;
  const hrefComprobacion = `/studio/reportes/balance-comprobacion?corte=${encodeURIComponent(f.hasta)}${monedaQuery}`;

  const filasResumen: { label: string; key: keyof typeof t }[] = [
    { label: "Ingresos", key: "ingresos" },
    { label: "Costo de ventas", key: "costoVentas" },
    { label: "Utilidad bruta", key: "utilidadBruta" },
    { label: "Gastos operativos", key: "gastosOperativos" },
    { label: "Utilidad neta", key: "utilidadNeta" },
  ];

  const kpis: { label: string; sub: string; key: keyof typeof t }[] = [
    { label: "Ingresos", sub: "Cuentas tipo I · desde el mayor", key: "ingresos" },
    { label: "Costo de ventas", sub: "Cuentas CGS", key: "costoVentas" },
    { label: "Utilidad bruta", sub: "Ingresos − costo de ventas", key: "utilidadBruta" },
    { label: "Gastos operativos", sub: "Cuentas G", key: "gastosOperativos" },
    { label: "Utilidad neta", sub: "Bruta − gastos operativos", key: "utilidadNeta" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=estado-resultados"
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
          Estado de resultados del período
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "78ch" }}>
          Ingresos, costo de ventas, utilidad bruta, gastos operativos y utilidad neta
          con detalle por cuenta y jerarquía padre-hijo. La cifra oficial de ingreso se
          muestra aparte con su control contra la cuenta 4.5.
        </p>
      </header>

      <nav aria-label="Estados financieros" style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
        <Link href={hrefBalance} className="studio-btn studio-btn-ghost studio-btn-xs">
          Balance general al corte →
        </Link>
        <Link href={hrefComprobacion} className="studio-btn studio-btn-ghost studio-btn-xs">
          Balance de comprobación al corte →
        </Link>
      </nav>

      <FiltrosEstadosReportes
        key={`${f.desde}|${f.hasta}|${f.moneda}|${f.tasa}`}
        action="/studio/reportes/estado-resultados"
        modo="periodo"
        desde={f.desde}
        hasta={f.hasta}
        etiquetaHasta="Hasta"
        moneda={f.moneda}
        tasa={f.tasa}
        csv={csv}
        pdfHref={pdfHref}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        {resultado.advertencias.map((a) => (
          <Aviso key={a} tono="atencion" compacto>{a}</Aviso>
        ))}
        <Aviso tono="info" compacto>
          Base del estado de resultados: mayor en USD funcional (solo asientos asentados y
          vivos) convertido a {nombreMoneda(f.moneda)}. El IVA no forma parte de los
          ingresos. El período comparativo es {resultado.rangoAnterior.desde} a{" "}
          {resultado.rangoAnterior.hasta}.
          {f.moneda !== "USD" &&
            " La cifra oficial de ingreso y su control contra 4.5 se muestran siempre en USD."}
        </Aviso>
      </div>

      <section aria-label="Ingreso oficial del período" style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <div style={{ display: "flex", gap: "var(--s-2)", alignItems: "center", flexWrap: "wrap" }}>
          <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
            Ingreso oficial del período
          </h2>
          <Badge
            tone={
              resultado.controlIngreso.estado === "cuadra"
                ? "success"
                : resultado.controlIngreso.estado === "no_comparable" ||
                    resultado.controlIngreso.estado === "sin_movimiento"
                  ? "neutral"
                  : "warning"
            }
            size="sm"
          >
            Control 4.5: {resultado.controlIngreso.etiqueta}
          </Badge>
        </div>
        <IngresoDelPeriodoCard ingreso={resultado.ingreso} />
        {resultado.ingresoAnterior && (
          <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 12.5px/1.45 var(--f-sans)" }}>
            Período anterior ({resultado.rangoAnterior.desde} a {resultado.rangoAnterior.hasta}):{" "}
            <strong>{fmtUsd(resultado.ingresoAnterior.facturado.total)}</strong>
            {resultado.ingresoAnterior.sinConvertir > 0 &&
              ` · ${resultado.ingresoAnterior.sinConvertir} factura(s) sin tasa fuera del total`}
            {resultado.variacionIngresoOficial && (
              <>
                {" "}· Variación:{" "}
                <strong>
                  {varTxt(resultado.variacionIngresoOficial).monto} (
                  {varTxt(resultado.variacionIngresoOficial).pct})
                </strong>
              </>
            )}
          </p>
        )}
      </section>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 175px), 1fr))",
          gap: "var(--s-3)",
        }}
      >
        {kpis.map((k) => {
          const vt = varTxt(v[k.key]);
          return (
            <KpiCard
              key={k.key}
              value={fmt(t[k.key])}
              label={k.label}
              sub={`${k.sub} · vs. anterior ${vt.monto} (${vt.pct})`}
            />
          );
        })}
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
          Resumen comparativo (desde el mayor)
        </h2>
        <div role="region" aria-label="Resumen comparativo del estado de resultados" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
          <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
            <caption>
              Importes en {f.moneda}. Variación contra {resultado.rangoAnterior.desde} a{" "}
              {resultado.rangoAnterior.hasta}; si la base anterior es 0 el porcentaje es «—».
            </caption>
            <thead>
              <tr>
                <th scope="col">Concepto</th>
                <th scope="col" style={{ textAlign: "right" }}>Actual</th>
                <th scope="col" style={{ textAlign: "right" }}>Anterior</th>
                <th scope="col" style={{ textAlign: "right" }}>Variación</th>
                <th scope="col" style={{ textAlign: "right" }}>Variación %</th>
              </tr>
            </thead>
            <tbody>
              {filasResumen.map((fila) => {
                const vt = varTxt(v[fila.key]);
                const fuerte = fila.key === "utilidadBruta" || fila.key === "utilidadNeta";
                return (
                  <tr key={fila.key}>
                    <th scope="row" style={{ fontWeight: fuerte ? 800 : 600 }}>{fila.label}</th>
                    <td style={{ textAlign: "right", fontWeight: fuerte ? 800 : 600 }}>{fmt(t[fila.key])}</td>
                    <td style={{ textAlign: "right" }}>{fmt(ant[fila.key])}</td>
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
        titulo="Ingresos por cuenta"
        filas={resultado.ingresos}
        moneda={f.moneda}
        fmt={fmt}
        varTxt={varTxt}
        hrefCuenta={(accountId) =>
          hrefCuentaReporte(accountId, {
            desde: f.desde,
            hasta: f.hasta,
            moneda: f.moneda,
            tasa: f.tasa,
            volver,
          })
        }
      />
      <SeccionCuentas
        titulo="Costo de ventas por cuenta"
        filas={resultado.costoVentas}
        moneda={f.moneda}
        fmt={fmt}
        varTxt={varTxt}
        hrefCuenta={(accountId) =>
          hrefCuentaReporte(accountId, {
            desde: f.desde,
            hasta: f.hasta,
            moneda: f.moneda,
            tasa: f.tasa,
            volver,
          })
        }
      />
      <SeccionCuentas
        titulo="Gastos operativos por cuenta"
        filas={resultado.gastosOperativos}
        moneda={f.moneda}
        fmt={fmt}
        varTxt={varTxt}
        hrefCuenta={(accountId) =>
          hrefCuentaReporte(accountId, {
            desde: f.desde,
            hasta: f.hasta,
            moneda: f.moneda,
            tasa: f.tasa,
            volver,
          })
        }
      />

      <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
        Las cuentas grupo muestran su total con hijas; cada cuenta hoja muestra su saldo
        directo. El enlace de cada cuenta abre su mayor con asiento y documento origen.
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
          title="Sin movimiento en el período"
          description="No hay cuentas con movimiento en esta sección para el rango elegido. Cambia las fechas o revisa la contabilidad."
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
                <th scope="col" style={{ textAlign: "right" }}>Anterior</th>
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
