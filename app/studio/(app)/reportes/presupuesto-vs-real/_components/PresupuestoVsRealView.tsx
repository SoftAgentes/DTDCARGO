"use client";

/**
 * SDD-0753 · Presupuesto vs real por cuenta y mes (Fase 4).
 *
 * Pantalla, CSV y PDF salen del mismo resultado puro. Muestra presupuesto,
 * real desde el P&L por cuenta, variación en monto y porcentaje, % de
 * cumplimiento, comparativo contra el período anterior, desglose mensual y
 * drill-down a la cuenta. Sin presupuesto cargado muestra un estado vacío
 * honesto: no simula presupuesto con datos derivados.
 */

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import { buildPresupuestoCsv } from "@/lib/studio/reports/contables/export";
import { hrefCuentaReporte } from "@/lib/studio/reports/contables/estados";
import {
  etiquetaMesCorta,
  hrefCapturaPresupuesto,
  hrefPdfPresupuesto,
  NOTA_BASE_PRESUPUESTO,
  queryFiltrosPresupuesto,
  textoCumplimiento,
  textoVariacionPresupuesto,
  TITULO_PRESUPUESTO,
  type FilaCuentaPresupuesto,
  type PresupuestoReporte,
  type TotalesPresupuesto,
} from "@/lib/studio/reports/contables/presupuesto";
import {
  formatearMontoReporte,
  nombreMoneda,
} from "@/lib/studio/reports/contables/types";
import { FiltrosPresupuesto } from "../../_components/FiltrosPresupuesto";

export function PresupuestoVsRealView({
  resultado,
}: {
  resultado: PresupuestoReporte;
}) {
  const f = resultado.filtros;
  const pathname = usePathname();
  const invalido = resultado.cuentaFiltradaNoEncontrada;
  const csv = useMemo(
    () => (invalido ? null : buildPresupuestoCsv(resultado)),
    [resultado, invalido],
  );
  const pdfHref = invalido ? null : hrefPdfPresupuesto(f);
  const volver = `${pathname}?${queryFiltrosPresupuesto(f)}`;
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);

  const avisosError = resultado.advertencias.filter((a) =>
    /no existe|no hay presupuesto|todavía no está disponible/i.test(a),
  );
  const avisosInfo = resultado.advertencias.filter((a) => !avisosError.includes(a));

  const kpis: { label: string; sub: string; key: keyof TotalesPresupuesto }[] = [
    { label: "Presupuesto", sub: `Versión ${resultado.versionSeleccionada ?? "—"}`, key: "presupuestoUsd" },
    { label: "Real", sub: "Estado de resultados por cuenta", key: "realUsd" },
    {
      label: "Variación",
      sub: "Real − presupuesto",
      key: "variacion",
    },
    {
      label: "% de cumplimiento",
      sub: "Real / presupuesto × 100",
      key: "cumplimientoPct",
    },
    {
      label: "Real período anterior",
      sub: `${resultado.rangoAnterior.desde} a ${resultado.rangoAnterior.hasta}`,
      key: "realAnteriorUsd",
    },
  ];

  const valorKpi = (key: keyof TotalesPresupuesto): string => {
    const t = resultado.totales;
    if (key === "variacion") {
      const vt = textoVariacionPresupuesto(t.variacion, f.moneda, f.tasa);
      return `${vt.monto} (${vt.pct})`;
    }
    if (key === "cumplimientoPct") return textoCumplimiento(t.cumplimientoPct);
    if (key === "variacionPct") return textoCumplimiento(t.variacionPct);
    if (key === "variacionAnterior") {
      const vt = textoVariacionPresupuesto(t.variacionAnterior, f.moneda, f.tasa);
      return `${vt.monto} (${vt.pct})`;
    }
    if (key === "presupuestoUsd" || key === "realUsd" || key === "presupuestoAnteriorUsd" || key === "realAnteriorUsd") {
      return fmt(t[key]);
    }
    return "—";
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=presupuesto-vs-real"
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        ← Reportes
      </Link>
      <header>
        <span className="studio-eyebrow">
          Módulo Reportes · Fase 4 · Presupuesto
        </span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          {TITULO_PRESUPUESTO}
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "82ch" }}>
          Presupuesto mensual por cuenta contra el real del estado de resultados
          por cuenta del mayor. Muestra variación en monto y porcentaje, % de
          cumplimiento y comparativo contra el período anterior de igual duración.
        </p>
        <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap", marginTop: "var(--s-3)" }}>
          <Link
            href={hrefCapturaPresupuesto({
              version: resultado.versionSeleccionada,
              mes: f.desde.slice(0, 7),
            })}
            className="studio-btn studio-btn-primary studio-btn-sm"
          >
            Cargar o importar presupuesto
          </Link>
        </div>
      </header>

      <FiltrosPresupuesto
        key={`${f.cuenta ?? ""}|${f.version ?? ""}|${f.desde}|${f.hasta}|${f.moneda}|${f.tasa ?? ""}`}
        action="/studio/reportes/presupuesto-vs-real"
        filtros={f}
        cuentas={resultado.cuentasOpciones}
        versiones={resultado.versionesDisponibles}
        csv={csv}
        pdfHref={pdfHref}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        {avisosError.map((a) => (
          <Aviso key={a} tono="error" titulo="Revisa el presupuesto">
            {a}
          </Aviso>
        ))}
        {avisosInfo.map((a) => (
          <Aviso key={a} tono="atencion" compacto>
            {a}
          </Aviso>
        ))}
        <Aviso tono="info" compacto>
          Base: {NOTA_BASE_PRESUPUESTO} Moneda de visualización: {nombreMoneda(f.moneda)}
          {f.moneda !== "USD" && ` con tasa explícita ${f.tasa} ${f.moneda} por 1 USD.`}
          {resultado.versionSeleccionada && (
            <> Versión seleccionada: {resultado.versionSeleccionada}
              {resultado.responsable ? ` · Responsable: ${resultado.responsable}` : ""}.
            </>
          )}
        </Aviso>
      </div>

      {invalido ? (
        <EmptyState
          eyebrow="Cuenta inválida"
          title="La cuenta filtrada no existe o no es de resultado"
          description="Elige una cuenta de ingreso, costo de ventas o gasto en los filtros para calcular el presupuesto vs real."
          action={
            <Link href="/studio/reportes/presupuesto-vs-real" className="studio-btn studio-btn-primary studio-btn-sm">
              Ver todas las cuentas
            </Link>
          }
        />
      ) : resultado.sinPresupuesto ? (
        <EmptyState
          eyebrow="Sin presupuesto"
          title="No hay presupuesto cargado para estos filtros"
          description={
            <>
              No se muestra presupuesto estimado ni derivado del real.
              {resultado.cuentasConRealSinPresupuesto > 0 &&
                ` Hay ${resultado.cuentasConRealSinPresupuesto} cuenta(s) con movimiento real sin presupuesto en el período.`}{" "}
              Carga o importa el presupuesto de la versión para comparar contra el real.
            </>
          }
          action={
            <Link
              href={hrefCapturaPresupuesto({ mes: f.desde.slice(0, 7) })}
              className="studio-btn studio-btn-primary studio-btn-sm"
            >
              Cargar o importar presupuesto
            </Link>
          }
        />
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 185px), 1fr))",
              gap: "var(--s-3)",
            }}
          >
            {kpis.map((k) => (
              <KpiCard
                key={k.key}
                value={valorKpi(k.key)}
                label={k.label}
                sub={k.sub}
              />
            ))}
          </div>

          <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
            <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
              Resumen por sección
            </h2>
            <div role="region" aria-label="Resumen por sección del presupuesto" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
              <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                <caption>
                  Importes en {f.moneda}. Variación = real − presupuesto. Si el presupuesto es 0 el porcentaje es «—».
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Sección</th>
                    <th scope="col" style={{ textAlign: "right" }}>Presupuesto</th>
                    <th scope="col" style={{ textAlign: "right" }}>Real</th>
                    <th scope="col" style={{ textAlign: "right" }}>Variación</th>
                    <th scope="col" style={{ textAlign: "right" }}>Variación %</th>
                    <th scope="col" style={{ textAlign: "right" }}>% cumplimiento</th>
                    <th scope="col" style={{ textAlign: "right" }}>Real anterior</th>
                    <th scope="col" style={{ textAlign: "right" }}>Var. anterior %</th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.secciones.map((s) => {
                    const v = textoVariacionPresupuesto(s.variacion, f.moneda, f.tasa);
                    const va = textoVariacionPresupuesto(s.variacionAnterior, f.moneda, f.tasa);
                    return (
                      <tr key={s.tipo}>
                        <th scope="row">{s.etiqueta}</th>
                        <td style={{ textAlign: "right" }}>{fmt(s.presupuestoUsd)}</td>
                        <td style={{ textAlign: "right" }}>{fmt(s.realUsd)}</td>
                        <td style={{ textAlign: "right" }}>{v.monto}</td>
                        <td style={{ textAlign: "right" }}>{v.pct}</td>
                        <td style={{ textAlign: "right" }}>{textoCumplimiento(s.cumplimientoPct)}</td>
                        <td style={{ textAlign: "right" }}>{fmt(s.realAnteriorUsd)}</td>
                        <td style={{ textAlign: "right" }}>{va.pct}</td>
                      </tr>
                    );
                  })}
                  <tr>
                    <th scope="row" style={{ fontWeight: 800 }}>Total</th>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.totales.presupuestoUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.totales.realUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>
                      {textoVariacionPresupuesto(resultado.totales.variacion, f.moneda, f.tasa).monto}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>
                      {textoVariacionPresupuesto(resultado.totales.variacion, f.moneda, f.tasa).pct}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>
                      {textoCumplimiento(resultado.totales.cumplimientoPct)}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.totales.realAnteriorUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>
                      {textoVariacionPresupuesto(resultado.totales.variacionAnterior, f.moneda, f.tasa).pct}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
            <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
              Por cuenta en el período
            </h2>
            {resultado.filas.length === 0 ? (
              <EmptyState
                eyebrow="Presupuesto vs real"
                title="Sin cuentas para mostrar"
                description="No hay cuentas de resultado con presupuesto o movimiento en el rango."
              />
            ) : (
              <div role="region" aria-label="Presupuesto vs real por cuenta" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
                <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                  <caption>
                    Importes en {f.moneda}. Las cuentas grupo muestran el rollup de sus hijas; cada hoja su saldo directo.
                    El enlace de la cuenta abre su mayor con asiento y documento origen.
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Cuenta</th>
                      <th scope="col">Nombre</th>
                      <th scope="col" style={{ textAlign: "right" }}>Presupuesto</th>
                      <th scope="col" style={{ textAlign: "right" }}>Real</th>
                      <th scope="col" style={{ textAlign: "right" }}>Variación</th>
                      <th scope="col" style={{ textAlign: "right" }}>Variación %</th>
                      <th scope="col" style={{ textAlign: "right" }}>% cumplimiento</th>
                      <th scope="col" style={{ textAlign: "right" }}>Real anterior</th>
                      <th scope="col" style={{ textAlign: "right" }}>Var. anterior %</th>
                      <th scope="col">Detalle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultado.filas.map((r) => (
                      <FilaCuentaPresupuestoView
                        key={r.accountId}
                        r={r}
                        fmt={fmt}
                        moneda={f.moneda}
                        tasa={f.tasa}
                        hrefCuenta={hrefCuentaReporte(r.accountId, {
                          desde: f.desde,
                          hasta: f.hasta,
                          moneda: f.moneda,
                          tasa: f.tasa,
                          volver,
                        })}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
            <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
              Detalle por cuenta y mes
            </h2>
            <div role="region" aria-label="Detalle por cuenta y mes del presupuesto" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
              <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                <caption>
                  Presupuesto mensual completo de la versión contra el real del rango dentro de cada mes,
                  en {f.moneda}.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Cuenta</th>
                    <th scope="col">Nombre</th>
                    <th scope="col">Mes</th>
                    <th scope="col" style={{ textAlign: "right" }}>Presupuesto</th>
                    <th scope="col" style={{ textAlign: "right" }}>Real</th>
                    <th scope="col" style={{ textAlign: "right" }}>Variación</th>
                    <th scope="col" style={{ textAlign: "right" }}>Variación %</th>
                    <th scope="col" style={{ textAlign: "right" }}>% cumplimiento</th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.filas.flatMap((r) =>
                    r.meses.map((m) => {
                      const v = textoVariacionPresupuesto(m.variacion, f.moneda, f.tasa);
                      return (
                        <tr key={`${r.accountId}-${m.mes}`}>
                          <th scope="row" style={{ paddingLeft: 12 + Math.min(r.nivel, 5) * 14, whiteSpace: "nowrap" }}>
                            {r.code}
                          </th>
                          <td>{r.name}</td>
                          <td style={{ whiteSpace: "nowrap" }}>{etiquetaMesCorta(m.mes)}</td>
                          <td style={{ textAlign: "right" }}>{fmt(m.presupuestoUsd)}</td>
                          <td style={{ textAlign: "right" }}>{fmt(m.realUsd)}</td>
                          <td style={{ textAlign: "right" }}>{v.monto}</td>
                          <td style={{ textAlign: "right" }}>{v.pct}</td>
                          <td style={{ textAlign: "right" }}>{textoCumplimiento(m.cumplimientoPct)}</td>
                        </tr>
                      );
                    }),
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
            Período comparativo: {resultado.rangoAnterior.desde} a {resultado.rangoAnterior.hasta}.
            {resultado.cuentasConRealSinPresupuesto > 0 &&
              ` ${resultado.cuentasConRealSinPresupuesto} cuenta(s) tienen real sin línea de presupuesto en el período; se muestran con presupuesto 0 y porcentajes «—».`}
          </p>
        </>
      )}
    </div>
  );
}

function FilaCuentaPresupuestoView({
  r,
  fmt,
  moneda,
  tasa,
  hrefCuenta,
}: {
  r: FilaCuentaPresupuesto;
  fmt: (usd: number | null | undefined) => string;
  moneda: "USD" | "VES" | "CNY";
  tasa: number | null;
  hrefCuenta: string;
}) {
  const v = textoVariacionPresupuesto(r.variacion, moneda, tasa);
  const va = textoVariacionPresupuesto(r.variacionAnterior, moneda, tasa);
  return (
    <tr>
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
        {r.sinPresupuesto && (
          <> <Badge tone="warning" size="xs">Sin presupuesto</Badge></>
        )}
      </td>
      <td style={{ textAlign: "right", fontWeight: r.esGrupo ? 800 : 600 }}>{fmt(r.presupuestoUsd)}</td>
      <td style={{ textAlign: "right", fontWeight: r.esGrupo ? 800 : 600 }}>{fmt(r.realUsd)}</td>
      <td style={{ textAlign: "right" }}>{v.monto}</td>
      <td style={{ textAlign: "right" }}>{v.pct}</td>
      <td style={{ textAlign: "right" }}>{textoCumplimiento(r.cumplimientoPct)}</td>
      <td style={{ textAlign: "right" }}>{fmt(r.realAnteriorUsd)}</td>
      <td style={{ textAlign: "right" }}>{va.pct}</td>
      <td>
        <Link href={hrefCuenta} className="studio-btn studio-btn-ghost studio-btn-xs">
          Ver mayor →
        </Link>
      </td>
    </tr>
  );
}
