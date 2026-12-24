"use client";

/**
 * SDD-0748 · Balance de comprobación al corte (Fase 2A).
 *
 * Por cuenta: Debe, Haber, saldo deudor y saldo acreedor con totales, cuadre
 * visible, enlace al diario CSV hasta el corte, comparativo opcional contra
 * otro corte y todas las filas sin recortes silenciosos.
 */

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { Icon } from "@/app/studio/_components/icons";
import { enlaceDelDiario } from "@/lib/studio/accounting/libro-control";
import { buildBalanceComprobacionCsv } from "@/lib/studio/reports/contables/export";
import {
  hrefCuentaReporte,
  hrefPdfBalanceComprobacion,
  queryFiltrosComprobacion,
  type BalanceComprobacionReporte,
} from "@/lib/studio/reports/contables/estados";
import {
  formatearMontoReporte,
  nombreMoneda,
} from "@/lib/studio/reports/contables/types";
import { textoPct } from "@/lib/studio/reports/contables/display";
import { FiltrosEstadosReportes } from "../../_components/FiltrosEstadosReportes";

export function BalanceComprobacionView({
  resultado,
}: {
  resultado: BalanceComprobacionReporte;
}) {
  const f = resultado.filtros;
  const pathname = usePathname();
  const csv = useMemo(() => buildBalanceComprobacionCsv(resultado), [resultado]);
  const pdfHref = hrefPdfBalanceComprobacion(f);
  const volver = `${pathname}?${queryFiltrosComprobacion(f)}`;
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);
  const comparar = resultado.comparar;
  const ant = resultado.anterior;
  const variacionTotal = resultado.variacionTotales?.saldoNeto;
  const diarioHref = enlaceDelDiario({ to: resultado.corte });
  const hrefCuenta = (accountId: string) =>
    hrefCuentaReporte(accountId, {
      hasta: f.corte,
      moneda: f.moneda,
      tasa: f.tasa,
      volver,
    });
  const monedaQuery = f.moneda !== "USD" ? `&moneda=${f.moneda}${f.tasa != null ? `&tasa=${f.tasa}` : ""}` : "";
  const hrefBalance = `/studio/reportes/balance-general?corte=${encodeURIComponent(f.corte)}${monedaQuery}`;
  const hrefEstado = `/studio/reportes/estado-resultados?hasta=${encodeURIComponent(f.corte)}${monedaQuery}`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=balance-comprobacion"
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
          Balance de comprobación al corte
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "78ch" }}>
          Movimientos acumulados por cuenta hasta el corte: Debe, Haber, saldo deudor,
          saldo acreedor y totales. Incluye las cuentas de resultado porque es antes del
          cierre.
        </p>
      </header>

      <nav aria-label="Estados financieros" style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
        <Link href={hrefEstado} className="studio-btn studio-btn-ghost studio-btn-xs">
          Estado de resultados →
        </Link>
        <Link href={hrefBalance} className="studio-btn studio-btn-ghost studio-btn-xs">
          Balance general al corte →
        </Link>
      </nav>

      <FiltrosEstadosReportes
        key={`${f.corte}|${f.comparar ?? ""}|${f.moneda}|${f.tasa}`}
        action="/studio/reportes/balance-comprobacion"
        modo="corte"
        hasta={f.corte}
        comparar={resultado.comparar}
        etiquetaHasta="Fecha de corte"
        etiquetaComparar="Comparar contra (opcional)"
        compararOpcional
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
          Base: mayor en USD funcional (solo asientos asentados y vivos), acumulado hasta
          el {f.corte}, expresado en {nombreMoneda(f.moneda)}. {resultado.notaCuentasResultado}
        </Aviso>
      </div>

      <section
        aria-label="Resumen del balance de comprobación"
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
            Cuadre al {resultado.corte}
          </h2>
          <Badge tone={resultado.cuadra ? "success" : "warning"} size="md">
            {resultado.cuadra
              ? "Cuadra"
              : `Descuadre ${fmt(Math.abs(resultado.diferencia))}`}
          </Badge>
          <a
            className="studio-btn studio-btn-ghost studio-btn-sm"
            href={diarioHref}
            title="Todos los asientos asentados hasta el corte: suma lo mismo que esta tabla"
          >
            {Icon.download(14)}
            Diario CSV hasta el corte
          </a>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s-4)", color: "var(--ink-soft)" }}>
          <span>Debe: <strong style={{ color: "var(--ink)" }}>{fmt(resultado.totalDebe)}</strong></span>
          <span>Haber: <strong style={{ color: "var(--ink)" }}>{fmt(resultado.totalHaber)}</strong></span>
          <span>Saldo deudor: <strong style={{ color: "var(--ink)" }}>{fmt(resultado.totalDeudor)}</strong></span>
          <span>Saldo acreedor: <strong style={{ color: "var(--ink)" }}>{fmt(resultado.totalAcreedor)}</strong></span>
          <span>Diferencia Debe − Haber: <strong style={{ color: "var(--ink)" }}>{fmt(resultado.diferencia)}</strong></span>
          <span>Cuentas con movimiento al corte: <strong style={{ color: "var(--ink)" }}>{resultado.cuentasCorteActual}</strong></span>
          {comparar && resultado.cuentasSoloComparativo > 0 && (
            <span>Solo en el corte comparativo: <strong style={{ color: "var(--ink)" }}>{resultado.cuentasSoloComparativo}</strong></span>
          )}
          <span>Filas en la tabla: <strong style={{ color: "var(--ink)" }}>{resultado.cantidadFilas}</strong></span>
        </div>
        <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
          Se muestran todas las cuentas con movimiento al corte o al corte comparativo; las
          que solo tienen movimiento en el comparativo aparecen con importes actuales en
          cero y cuentan en los totales del comparativo. No se recortan filas en pantalla ni
          en las exportaciones.
        </p>
      </section>

      {resultado.filas.length === 0 ? (
        <EmptyState
          eyebrow="Balance de comprobación"
          title="Sin movimientos asentados hasta el corte"
          description="Cuando haya asientos asentados hasta esa fecha, la tabla muestra el debe, el haber y el saldo de cada cuenta."
        />
      ) : (
        <div
          role="region"
          aria-label="Balance de comprobación por cuenta"
          tabIndex={0}
          style={{ overflowX: "auto", maxWidth: "100%" }}
        >
          <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
            <caption>
              Importes en {f.moneda}. {resultado.cantidadFilas} fila(s) en la tabla:{" "}
              {resultado.cuentasCorteActual} cuenta(s) con movimiento al {resultado.corte}
              {comparar
                ? ` y ${resultado.cuentasSoloComparativo} cuenta(s) solo con movimiento al ${comparar}`
                : ""}.
            </caption>
            <thead>
              <tr>
                <th scope="col">Cuenta</th>
                <th scope="col">Nombre</th>
                <th scope="col" style={{ textAlign: "right" }}>Debe</th>
                <th scope="col" style={{ textAlign: "right" }}>Haber</th>
                <th scope="col" style={{ textAlign: "right" }}>Saldo deudor</th>
                <th scope="col" style={{ textAlign: "right" }}>Saldo acreedor</th>
                {comparar && (
                  <>
                    <th scope="col" style={{ textAlign: "right" }}>Saldo neto anterior</th>
                    <th scope="col" style={{ textAlign: "right" }}>Variación</th>
                    <th scope="col" style={{ textAlign: "right" }}>Variación %</th>
                  </>
                )}
                <th scope="col">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {resultado.filas.map((r) => {
                const delta = r.variacionSaldoNeto?.delta ?? 0;
                const abs = fmt(Math.abs(delta));
                const varMonto = delta > 0 ? `+${abs}` : delta < 0 ? `-${abs}` : abs;
                return (
                  <tr key={r.accountId}>
                    <th scope="row" style={{ whiteSpace: "nowrap", fontWeight: 700 }}>
                      <Link href={hrefCuenta(r.accountId)} style={{ color: "var(--accion-text)" }}>
                        {r.code}
                      </Link>
                    </th>
                    <td>
                      {r.name}
                      <span style={{ color: "var(--ink-soft)" }}> · {r.type}</span>
                    </td>
                    <td style={{ textAlign: "right" }}>{fmt(r.debe)}</td>
                    <td style={{ textAlign: "right" }}>{fmt(r.haber)}</td>
                    <td style={{ textAlign: "right" }}>{r.saldoDeudor ? fmt(r.saldoDeudor) : "—"}</td>
                    <td style={{ textAlign: "right" }}>{r.saldoAcreedor ? fmt(r.saldoAcreedor) : "—"}</td>
                    {comparar && (
                      <>
                        <td style={{ textAlign: "right" }}>{fmt(r.anterior?.saldoNeto ?? 0)}</td>
                        <td style={{ textAlign: "right" }}>{varMonto}</td>
                        <td style={{ textAlign: "right" }}>{textoPct(r.variacionSaldoNeto?.pct)}</td>
                      </>
                    )}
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
            <tfoot>
              <tr>
                <th scope="row" colSpan={2}>Totales</th>
                <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.totalDebe)}</td>
                <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.totalHaber)}</td>
                <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.totalDeudor)}</td>
                <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.totalAcreedor)}</td>
                {comparar && (
                  <>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(ant?.saldoNeto ?? 0)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>
                      {(() => {
                        const delta = variacionTotal?.delta ?? 0;
                        const abs = fmt(Math.abs(delta));
                        return delta > 0 ? `+${abs}` : delta < 0 ? `-${abs}` : abs;
                      })()}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{textoPct(variacionTotal?.pct)}</td>
                  </>
                )}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
        El enlace de cada cuenta abre su mayor hasta el corte con asiento y documento
        origen. El diario CSV sale del endpoint de Contabilidad con el mismo corte.
      </p>
    </div>
  );
}
