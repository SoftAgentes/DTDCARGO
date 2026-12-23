"use client";

/**
 * SDD-0752 · Estado de flujos de efectivo (3 secciones) — Fase 3C.
 *
 * Muestra operación, inversión y financiamiento clasificados por cuenta
 * contraparte sobre el flujo de caja directo, con partidas no clasificadas
 * visibles, cuadre contra el cambio neto de efectivo y conciliación contra el
 * Balance, comparativo contra el período anterior, transferencias internas
 * neteadas, movimientos con drill-down a asiento y documento origen. Etiqueta
 * honesta distinta del «Flujo de caja directo (cuentas de efectivo)».
 */

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { buildEstadoFlujosCsv } from "@/lib/studio/reports/contables/export";
import {
  ETIQUETA_SIN_CONTRAPARTE,
  queryFiltrosFlujo,
  type FiltrosFlujo,
} from "@/lib/studio/reports/contables/flujo";
import {
  hrefPdfEstadoFlujos,
  NOTA_BASE_ESTADO_FLUJOS,
  TITULO_ESTADO_FLUJOS,
  type EstadoFlujosEfectivoReporte,
  type SeccionFlujoResumen,
} from "@/lib/studio/reports/contables/flujo-efectivo";
import {
  formatearMontoReporte,
  nombreMoneda,
  type OpcionFiltro,
  type Variacion,
} from "@/lib/studio/reports/contables/types";
import { FiltrosFlujoCaja } from "../../_components/FiltrosFlujoCaja";

export function EstadoFlujosEfectivoView({
  resultado,
  opciones,
  filtros,
}: {
  resultado: EstadoFlujosEfectivoReporte;
  opciones: { cuentas: OpcionFiltro[] };
  filtros: FiltrosFlujo;
}) {
  const f = resultado.filtros ?? filtros;
  const pathname = usePathname();
  const esInvalido =
    resultado.cuentaFiltradaNoEncontrada || resultado.sinCuentasEfectivo;
  const csv = useMemo(
    () => (esInvalido ? null : buildEstadoFlujosCsv(resultado)),
    [resultado, esInvalido],
  );
  const pdfHref = esInvalido ? null : hrefPdfEstadoFlujos(resultado.filtros);
  const volver = `${pathname}?${queryFiltrosFlujo(f)}`;
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);
  const asientoHref = (entryId: string) =>
    `/studio/reportes/asiento/${encodeURIComponent(entryId)}?volver=${encodeURIComponent(volver)}`;
  const fmtDelta = (v: Variacion) => {
    const abs = fmt(Math.abs(v.delta));
    return v.delta > 0 ? `+${abs}` : v.delta < 0 ? `-${abs}` : abs;
  };
  const fmtPct = (pct: number | null) =>
    pct === null ? "—" : `${String(pct).replace(".", ",")} %`;

  const porSeccion = new Map(resultado.secciones.map((s) => [s.seccion, s]));
  const operacion = porSeccion.get("operacion")!;
  const inversion = porSeccion.get("inversion")!;
  const financiamiento = porSeccion.get("financiamiento")!;
  const noClasificadas = porSeccion.get("no_clasificada")!;
  const seccionesTres = [operacion, inversion, financiamiento];

  const avisos = resultado.advertencias;
  const avisosError = avisos.filter((a) =>
    /no concilia|no cuadra|no coincide|no existe|no hay cuentas|no clasificad|clasificación por secciones/i.test(
      a,
    ),
  );
  const avisosInfo = avisos.filter((a) => !avisosError.includes(a));

  const cuadraTresContraCambio = resultado.cuadre.sumaTresSeccionesIgualCambioNeto;
  const tonoCuadre = !resultado.cuadre.cuadra
    ? "danger"
    : !cuadraTresContraCambio
      ? "warning"
      : "success";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=estado-flujos-efectivo"
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        ← Reportes
      </Link>
      <header>
        <span className="studio-eyebrow">
          Módulo Reportes · Fase 3C · Tesorería
        </span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          {TITULO_ESTADO_FLUJOS}
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "82ch" }}>
          Estado de flujos de efectivo con tres secciones (operación, inversión
          y financiamiento) construido sobre el flujo de caja directo de cuentas
          de efectivo. Cada movimiento de efectivo se clasifica por su cuenta
          contraparte; las partidas sin contraparte o con cuenta sin regla se
          muestran en «Partidas no clasificadas» y nunca se descartan. La suma de
          las tres secciones se concilia contra el cambio neto de efectivo y
          contra la diferencia de saldos de las cuentas de efectivo del Balance.
          Es un reporte distinto del flujo de caja directo ya publicado.
        </p>
        <p
          style={{
            color: "var(--ink-soft)",
            margin: "var(--s-2) 0 0",
            font: "500 12px/1.4 var(--f-sans)",
          }}
        >
          Reglas: operación = resultado (I/CGS/G), activo corriente y pasivo
          corriente operativo, incluidas comisiones bancarias; inversión =
          activo fijo (1.2.* / Fixed Assets); financiamiento = patrimonio (PT) y
          pasivo no corriente o préstamos (2.2.* / Long Term Liabilities).
        </p>
      </header>

      <FiltrosFlujoCaja
        key={`${f.cuenta ?? ""}|${f.desde}|${f.hasta}|${f.moneda}|${f.tasa ?? ""}`}
        action="/studio/reportes/estado-flujos-efectivo"
        filtros={f}
        opciones={opciones}
        csv={csv}
        pdfHref={pdfHref}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        {avisosError.map((a) => (
          <Aviso key={a} tono="error" titulo="Atención en el estado de flujos de efectivo">
            {a}
          </Aviso>
        ))}
        {avisosInfo.map((a) => (
          <Aviso key={a} tono="atencion" compacto>
            {a}
          </Aviso>
        ))}
        <Aviso tono="info" compacto>
          Base: {NOTA_BASE_ESTADO_FLUJOS} Período del {f.desde} al {f.hasta} en{" "}
          {nombreMoneda(f.moneda)}. La moneda es de visualización con tasa
          explícita; los asientos están en USD funcional.
        </Aviso>
      </div>

      {esInvalido ? (
        <EmptyState
          eyebrow="Estado de flujos de efectivo"
          title={
            resultado.cuentaFiltradaNoEncontrada
              ? "La cuenta filtrada no es una cuenta de efectivo"
              : "No hay cuentas de efectivo en el plan"
          }
          description={
            resultado.cuentaFiltradaNoEncontrada
              ? "Elige una cuenta postable con qbo_type Bank o código 1.1.1.*, o limpia el filtro para ver todas las cuentas de efectivo."
              : "El plan de cuentas no tiene cuentas postables con qbo_type Bank o código 1.1.1.*; el estado de flujos de efectivo no puede calcularse sin ellas."
          }
        />
      ) : (
        <>
          <section aria-label="Resumen del estado de flujos de efectivo">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 165px), 1fr))",
                gap: "var(--s-3)",
              }}
            >
              <KpiMini label={`Saldo inicial al ${f.desde}`} value={fmt(resultado.saldoInicialUsd)} />
              <KpiMini label="Operación" value={fmt(operacion.netoUsd)} />
              <KpiMini label="Inversión" value={fmt(inversion.netoUsd)} />
              <KpiMini label="Financiamiento" value={fmt(financiamiento.netoUsd)} />
              <KpiMini
                label="Partidas no clasificadas"
                value={fmt(noClasificadas.netoUsd)}
              />
              <KpiMini label="Cambio neto de efectivo" value={fmt(resultado.cambioNetoUsd)} />
              <KpiMini
                label={`Saldo final al ${f.hasta}`}
                value={fmt(resultado.saldoFinalUsd)}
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
              {resultado.cuentasEfectivo.length === 1
                ? `Cuenta en alcance: ${resultado.cuentasEfectivo[0].code} · ${resultado.cuentasEfectivo[0].name}.`
                : `${resultado.cuentasEfectivo.length} cuenta(s) de efectivo en alcance.`}{" "}
              {resultado.movimientos.length} movimiento(s) de efectivo en el rango.
              El importe en efectivo fuera de banco (caja/USDT) entra cuando su
              asiento usa una cuenta de efectivo identificada.
            </p>
          </section>

          <section
            aria-label="Cuadre de las tres secciones"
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
                Cuadre de las tres secciones
              </h2>
              <Badge tone={tonoCuadre} size="md">
                {resultado.cuadre.cuadra
                  ? cuadraTresContraCambio
                    ? "Cuadra"
                    : "Cuadra con diferencias explicadas"
                  : "No cuadra"}
              </Badge>
            </div>
            <p style={{ margin: 0, color: "var(--ink-soft)" }}>
              Operación {fmt(operacion.netoUsd)} + inversión {fmt(inversion.netoUsd)} +
              financiamiento {fmt(financiamiento.netoUsd)} ={" "}
              <strong style={{ color: "var(--ink)" }}>
                {fmt(resultado.sumaTresSeccionesUsd)}
              </strong>{" "}
              (suma de las tres secciones) · Partidas no clasificadas{" "}
              <strong
                style={{
                  color:
                    noClasificadas.entradasUsd !== 0 || noClasificadas.salidasUsd !== 0
                      ? "var(--danger)"
                      : "var(--ink)",
                }}
              >
                {fmt(resultado.cuadre.partidasNoClasificadasUsd)}
              </strong>{" "}
              · Transferencias netas entre cuentas propias{" "}
              {fmt(resultado.cuadre.transferenciasNetasUsd)} · Cambio neto de
              efectivo{" "}
              <strong style={{ color: "var(--ink)" }}>
                {fmt(resultado.cuadre.cambioNetoUsd)}
              </strong>{" "}
              · Diferencia{" "}
              <strong
                style={{
                  color: cuadraTresContraCambio ? "var(--ink)" : "var(--danger)",
                }}
              >
                {fmt(resultado.cuadre.diferenciaTresSeccionesCambioNetoUsd)}
              </strong>
              .
            </p>
            <p
              style={{
                margin: 0,
                color: "var(--ink-soft)",
                font: "500 12px/1.4 var(--f-sans)",
              }}
            >
              {resultado.cuadre.clasificacionCompleta
                ? "Todos los movimientos operativos del rango se clasificaron en una de las tres secciones."
                : "Hay partidas no clasificadas visibles en su propia sección: su importe explica la diferencia entre la suma de las tres secciones y el cambio neto de efectivo."}{" "}
              Las transferencias entre cuentas propias se netean como en el flujo
              directo y quedan fuera de las tres secciones; con filtro de una sola
              cuenta ajustan la relación con el cambio neto.
            </p>
          </section>

          <section
            aria-label="Conciliación del cambio neto contra el Balance"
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
                Conciliación contra el Balance
              </h2>
              {resultado.conciliacion ? (
                <>
                  <Badge
                    tone={resultado.conciliacion.conciliado ? "success" : "danger"}
                    size="md"
                  >
                    {resultado.conciliacion.conciliado
                      ? "Cambio neto conciliado"
                      : "Cambio neto no concilia"}
                  </Badge>
                  <Badge
                    tone={
                      resultado.conciliacion.conciliadoTresSecciones
                        ? "success"
                        : "danger"
                    }
                    size="md"
                  >
                    {resultado.conciliacion.conciliadoTresSecciones
                      ? "Tres secciones conciliadas"
                      : "Tres secciones no concilian"}
                  </Badge>
                </>
              ) : (
                <Badge tone="neutral" size="md">Sin conciliación</Badge>
              )}
              <Link
                href={`/studio/reportes/balance-general?corte=${encodeURIComponent(f.hasta)}`}
                className="studio-btn studio-btn-ghost studio-btn-sm"
                style={{ marginLeft: "auto" }}
              >
                Ver balance general al {f.hasta}
              </Link>
            </div>
            {resultado.conciliacion ? (
              <>
                <p style={{ margin: 0, color: "var(--ink-soft)" }}>
                  Cambio neto de efectivo del flujo{" "}
                  <strong style={{ color: "var(--ink)" }}>
                    {fmt(resultado.conciliacion.cambioNetoFlujoUsd)}
                  </strong>{" "}
                  vs. cambio neto de saldos de efectivo del Balance{" "}
                  <strong style={{ color: "var(--ink)" }}>
                    {fmt(resultado.conciliacion.cambioNetoBalanceUsd)}
                  </strong>{" "}
                  (al {f.hasta}: {fmt(resultado.conciliacion.saldoBalanceAlHastaUsd)}; día
                  anterior al desde: {fmt(resultado.conciliacion.saldoBalanceAlDiaAnteriorUsd)}).
                  Suma de las tres secciones:{" "}
                  <strong style={{ color: "var(--ink)" }}>
                    {fmt(resultado.conciliacion.sumaTresSeccionesUsd)}
                  </strong>
                  . Diferencia flujo − Balance:{" "}
                  <strong
                    style={{
                      color:
                        Math.abs(resultado.conciliacion.diferenciaUsd) > 0.004
                          ? "var(--danger)"
                          : "var(--ink)",
                    }}
                  >
                    {fmt(resultado.conciliacion.diferenciaUsd)}
                  </strong>
                  . Diferencia tres secciones − Balance:{" "}
                  <strong
                    style={{
                      color:
                        Math.abs(
                          resultado.conciliacion.diferenciaTresSeccionesBalanceUsd,
                        ) > 0.004
                          ? "var(--danger)"
                          : "var(--ink)",
                    }}
                  >
                    {fmt(resultado.conciliacion.diferenciaTresSeccionesBalanceUsd)}
                  </strong>
                  .
                </p>
                <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
                  Base: cuentas de efectivo en alcance (accountBalances al hasta
                  menos el día anterior al desde). Cualquier diferencia se muestra
                  en voz alta arriba y en CSV/PDF; no se oculta. Si hay partidas
                  no clasificadas o transferencias netas con filtro de cuenta, la
                  columna «tres secciones − Balance» recoge esa diferencia
                  explicada.
                </p>
              </>
            ) : (
              <p style={{ margin: 0, color: "var(--ink-soft)" }}>
                No se pudo conciliar contra el Balance para estos filtros.
              </p>
            )}
          </section>

          <section
            aria-label="Comparativo contra el período anterior"
            style={{ overflowX: "auto", maxWidth: "100%" }}
          >
            <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
              <caption>
                Comparativo contra el período anterior ({resultado.rangoAnterior.desde} al{" "}
                {resultado.rangoAnterior.hasta}), igual duración en días naturales. Importes en{" "}
                {f.moneda}. Sin porcentaje cuando la base anterior es 0.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Sección</th>
                  <th scope="col" style={{ textAlign: "right" }}>Entradas actual</th>
                  <th scope="col" style={{ textAlign: "right" }}>Entradas anterior</th>
                  <th scope="col" style={{ textAlign: "right" }}>Salidas actual</th>
                  <th scope="col" style={{ textAlign: "right" }}>Salidas anterior</th>
                  <th scope="col" style={{ textAlign: "right" }}>Neto actual</th>
                  <th scope="col" style={{ textAlign: "right" }}>Neto anterior</th>
                  <th scope="col" style={{ textAlign: "right" }}>Variación neto</th>
                  <th scope="col" style={{ textAlign: "right" }}>Variación %</th>
                </tr>
              </thead>
              <tbody>
                {resultado.secciones.map((s) => (
                  <tr key={s.seccion}>
                    <td>{s.etiqueta}</td>
                    <td style={{ textAlign: "right" }}>{fmt(s.entradasUsd)}</td>
                    <td style={{ textAlign: "right" }}>{fmt(s.anterior.entradasUsd)}</td>
                    <td style={{ textAlign: "right" }}>{fmt(s.salidasUsd)}</td>
                    <td style={{ textAlign: "right" }}>{fmt(s.anterior.salidasUsd)}</td>
                    <td style={{ textAlign: "right" }}>{fmt(s.netoUsd)}</td>
                    <td style={{ textAlign: "right" }}>{fmt(s.anterior.netoUsd)}</td>
                    <td style={{ textAlign: "right" }}>{fmtDelta(s.variaciones.neto)}</td>
                    <td style={{ textAlign: "right" }}>{fmtPct(s.variaciones.neto.pct)}</td>
                  </tr>
                ))}
                <tr>
                  <td><strong>Cambio neto de efectivo</strong></td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.entradasUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.anterior.entradasUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.salidasUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.anterior.salidasUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.cambioNetoUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.anterior.cambioNetoUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmtDelta(resultado.variaciones.cambioNeto)}</td>
                  <td style={{ textAlign: "right" }}>{fmtPct(resultado.variaciones.cambioNeto.pct)}</td>
                </tr>
              </tbody>
            </table>
          </section>

          {seccionesTres.map((s) => (
            <SeccionTabla key={s.seccion} seccion={s} fmt={fmt} moneda={f.moneda} />
          ))}

          <section
            aria-label="Partidas no clasificadas"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "var(--s-2)",
              minWidth: 0,
            }}
          >
            <div style={{ display: "flex", gap: "var(--s-2)", alignItems: "center", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
                {noClasificadas.etiqueta}
              </h2>
              <Badge
                tone={
                  noClasificadas.entradasUsd !== 0 ||
                  noClasificadas.salidasUsd !== 0 ||
                  noClasificadas.movimientos > 0
                    ? "danger"
                    : "neutral"
                }
                size="sm"
              >
                {noClasificadas.filas.length === 0
                  ? "Sin partidas"
                  : "Visibles, no descartadas"}
              </Badge>
            </div>
            {noClasificadas.filas.length === 0 ? (
              <p style={{ margin: 0, color: "var(--ink-soft)" }}>
                Sin partidas no clasificadas: todos los movimientos operativos del
                rango tienen cuenta contraparte con regla de sección.
              </p>
            ) : (
              <div
                role="region"
                aria-label="Tabla de partidas no clasificadas"
                tabIndex={0}
                style={{ overflowX: "auto", maxWidth: "100%" }}
              >
                <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                  <caption>
                    Movimientos sin cuenta contraparte, con cuenta ausente del plan
                    o sin regla de sección. Se muestran aquí para que ninguna
                    partida quede oculta. Importes en {f.moneda}.
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Cuenta</th>
                      <th scope="col">Nombre</th>
                      <th scope="col">Tipo</th>
                      <th scope="col">Regla</th>
                      <th scope="col" style={{ textAlign: "right" }}>Entradas</th>
                      <th scope="col" style={{ textAlign: "right" }}>Salidas</th>
                      <th scope="col" style={{ textAlign: "right" }}>Neto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {noClasificadas.filas.map((fila) => (
                      <tr key={`${fila.cuentaId ?? "sin"}|${fila.code}|${fila.regla}`}>
                        <td style={{ whiteSpace: "nowrap" }}>{fila.code || "—"}</td>
                        <td>{fila.name}</td>
                        <td>{fila.tipoLabel}</td>
                        <td>{fila.regla}</td>
                        <td style={{ textAlign: "right" }}>{fmt(fila.entradasUsd)}</td>
                        <td style={{ textAlign: "right" }}>{fmt(fila.salidasUsd)}</td>
                        <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(fila.netoUsd)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" colSpan={4}>Totales no clasificados</th>
                      <td style={{ textAlign: "right", fontWeight: 800 }}>
                        {fmt(noClasificadas.entradasUsd)}
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 800 }}>
                        {fmt(noClasificadas.salidasUsd)}
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 800 }}>
                        {fmt(noClasificadas.netoUsd)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          <section
            aria-label="Transferencias y saldos por cuenta de efectivo"
            style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}
          >
            <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
              Por cuenta de efectivo
            </h2>
            <div
              role="region"
              aria-label="Tabla por cuenta de efectivo"
              tabIndex={0}
              style={{ overflowX: "auto", maxWidth: "100%" }}
            >
              <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                <caption>
                  Importes en {f.moneda}. Transferencias entre cuentas propias
                  neteadas como en el flujo directo y fuera de las tres secciones.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Cuenta</th>
                    <th scope="col">Nombre</th>
                    <th scope="col" style={{ textAlign: "right" }}>Saldo inicial</th>
                    <th scope="col" style={{ textAlign: "right" }}>Entradas</th>
                    <th scope="col" style={{ textAlign: "right" }}>Salidas</th>
                    <th scope="col" style={{ textAlign: "right" }}>Transf. entrada</th>
                    <th scope="col" style={{ textAlign: "right" }}>Transf. salida</th>
                    <th scope="col" style={{ textAlign: "right" }}>Transf. netas</th>
                    <th scope="col" style={{ textAlign: "right" }}>Saldo final</th>
                    <th scope="col" style={{ textAlign: "right" }}>Cambio neto anterior</th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.porCuenta.map((c) => (
                    <tr key={c.id}>
                      <td style={{ whiteSpace: "nowrap" }}>{c.code}</td>
                      <td>{c.name}</td>
                      <td style={{ textAlign: "right" }}>{fmt(c.saldoInicialUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(c.entradasUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(c.salidasUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(c.transferenciasEntradaUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(c.transferenciasSalidaUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(c.transferenciasNetasUsd)}</td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(c.saldoFinalUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(c.cambioNetoAnteriorUsd)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" colSpan={2}>Totales</th>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.saldoInicialUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.entradasUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.salidasUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.transferenciasEntradaUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.transferenciasSalidaUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.transferenciasNetasUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.saldoFinalUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.anterior.cambioNetoUsd)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          <section
            aria-label="Movimientos de efectivo"
            style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}
          >
            <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
              Movimientos de efectivo y drill-down
            </h2>
            {resultado.movimientos.length === 0 ? (
              <EmptyState
                eyebrow="Estado de flujos de efectivo"
                title="Sin movimientos de efectivo en el rango"
                description={`No hay líneas asentadas y vivas de las cuentas de efectivo entre el ${f.desde} y el ${f.hasta}. El saldo inicial, el saldo final y la conciliación se conservan.`}
              />
            ) : (
              <div
                role="region"
                aria-label="Tabla de movimientos de efectivo"
                tabIndex={0}
                style={{ overflowX: "auto", maxWidth: "100%" }}
              >
                <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                  <caption>
                    {resultado.movimientos.length} movimiento(s) de efectivo del {f.desde} al{" "}
                    {f.hasta}. Importes en {f.moneda}; cada fila enlaza al asiento y
                    a sus documentos origen.
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Fecha</th>
                      <th scope="col">Asiento</th>
                      <th scope="col">Cuenta</th>
                      <th scope="col">Sección</th>
                      <th scope="col">Categoría</th>
                      <th scope="col">Contraparte</th>
                      <th scope="col" style={{ textAlign: "right" }}>Entrada</th>
                      <th scope="col" style={{ textAlign: "right" }}>Salida</th>
                      <th scope="col" style={{ textAlign: "right" }}>Transferencia</th>
                      <th scope="col">Concepto</th>
                      <th scope="col">Documento origen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultado.movimientos.map((m) => {
                      const transferencias: string[] = [];
                      if (m.transferenciaEntradaUsd !== 0) {
                        transferencias.push(`Entra ${fmt(m.transferenciaEntradaUsd)}`);
                      }
                      if (m.transferenciaSalidaUsd !== 0) {
                        transferencias.push(`Sale ${fmt(m.transferenciaSalidaUsd)}`);
                      }
                      return (
                        <tr key={m.lineId}>
                          <td style={{ whiteSpace: "nowrap" }}>{m.entryDate}</td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            <Link
                              href={asientoHref(m.entryId)}
                              style={{ color: "var(--accion-text)", fontWeight: 700 }}
                            >
                              {m.entryCode || "Ver asiento"}
                            </Link>
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {m.cuentaCode}
                            <span style={{ color: "var(--ink-soft)" }}> · {m.cuentaName}</span>
                          </td>
                          <td>
                            {m.esMixta ? (
                              <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                                {m.asignaciones.map((a) => (
                                  <span key={`${a.seccion}|${a.cuentaId ?? ""}|${a.code}`}>
                                    {a.etiqueta}
                                    <span style={{ color: "var(--ink-soft)" }}>
                                      {" "}
                                      · {fmt(a.netoUsd)}
                                    </span>
                                  </span>
                                ))}
                              </span>
                            ) : (
                              m.seccionEtiqueta
                            )}
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>{m.categoriaLabel}</td>
                          <td>{m.contraparte}</td>
                          <td style={{ textAlign: "right" }}>{m.entradaUsd ? fmt(m.entradaUsd) : "—"}</td>
                          <td style={{ textAlign: "right" }}>{m.salidaUsd ? fmt(m.salidaUsd) : "—"}</td>
                          <td style={{ textAlign: "right" }}>
                            {transferencias.length > 0 ? transferencias.join(" · ") : "—"}
                          </td>
                          <td>
                            {m.lineMemo ?? m.memo ?? "—"}
                            <span style={{ color: "var(--ink-soft)" }}> · {m.origenLabel}</span>
                          </td>
                          <td>
                            {m.origenes.length === 0 ? (
                              <span style={{ color: "var(--ink-soft)" }}>Sin documento</span>
                            ) : (
                              <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                                {m.origenes.map((o) => (
                                  <Link
                                    key={o.href + o.label}
                                    href={o.href}
                                    style={{ color: "var(--accion-text)" }}
                                  >
                                    {o.label}
                                  </Link>
                                ))}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" colSpan={6}>Totales operativos del período</th>
                      <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.entradasUsd)}</td>
                      <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.salidasUsd)}</td>
                      <td style={{ textAlign: "right", fontWeight: 800 }}>
                        {fmt(resultado.transferenciasNetasUsd)}
                      </td>
                      <th scope="row" colSpan={2}>
                        Transferencias netas (no incluidas en entradas ni salidas)
                      </th>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
            El CSV y el PDF salen del mismo cálculo puro y conservan los filtros
            aplicados, la clasificación por sección, el cuadre, la conciliación
            contra el Balance, el comparativo y los avisos. Contraparte = cliente
            o proveedor del documento origen (o «{ETIQUETA_SIN_CONTRAPARTE}»);
            no cambia la sección, que se decide por la cuenta contraparte. El
            drill-down de cada movimiento llega al asiento y a su documento origen
            (recibo, orden de pago, gasto, factura o CxP).
          </p>
        </>
      )}
    </div>
  );
}

function SeccionTabla({
  seccion,
  fmt,
  moneda,
}: {
  seccion: SeccionFlujoResumen;
  fmt: (usd: number | null | undefined) => string;
  moneda: string;
}) {
  return (
    <section
      aria-label={seccion.etiqueta}
      style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)", minWidth: 0 }}
    >
      <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
        {seccion.etiqueta}
      </h2>
      {seccion.filas.length === 0 ? (
        <p style={{ margin: 0, color: "var(--ink-soft)" }}>
          Sin movimientos en esta sección en el rango.
        </p>
      ) : (
        <div
          role="region"
          aria-label={`Tabla de ${seccion.etiqueta}`}
          tabIndex={0}
          style={{ overflowX: "auto", maxWidth: "100%" }}
        >
          <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
            <caption>
              Agrupado por cuenta contraparte (categoría) con su regla de
              clasificación. Importes en {moneda}.
            </caption>
            <thead>
              <tr>
                <th scope="col">Cuenta</th>
                <th scope="col">Nombre</th>
                <th scope="col">Tipo</th>
                <th scope="col">Regla</th>
                <th scope="col" style={{ textAlign: "right" }}>Entradas</th>
                <th scope="col" style={{ textAlign: "right" }}>Salidas</th>
                <th scope="col" style={{ textAlign: "right" }}>Neto</th>
              </tr>
            </thead>
            <tbody>
              {seccion.filas.map((fila) => (
                <tr key={`${fila.cuentaId ?? "sin"}|${fila.code}|${fila.regla}`}>
                  <td style={{ whiteSpace: "nowrap" }}>{fila.code || "—"}</td>
                  <td>{fila.name}</td>
                  <td>{fila.tipoLabel}</td>
                  <td>{fila.regla}</td>
                  <td style={{ textAlign: "right" }}>{fmt(fila.entradasUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmt(fila.salidasUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(fila.netoUsd)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={4}>Total {seccion.etiqueta.toLowerCase()}</th>
                <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(seccion.entradasUsd)}</td>
                <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(seccion.salidasUsd)}</td>
                <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(seccion.netoUsd)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}

function KpiMini({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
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
    </div>
  );
}
