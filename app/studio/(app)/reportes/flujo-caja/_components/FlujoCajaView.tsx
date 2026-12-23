"use client";

/**
 * SDD-0751 · Flujo de caja directo (cuentas de efectivo) — Fase 3B inicial.
 *
 * Muestra saldo inicial, entradas, salidas, transferencias internas neteadas,
 * saldo final, verificación de la ecuación, conciliación del cambio neto
 * contra el Balance, comparativo contra el período anterior, agrupaciones por
 * cuenta de efectivo, categoría y contraparte, y movimientos con drill-down a
 * asiento y documento origen. No se presenta como estado de flujo de efectivo
 * de 3 secciones.
 */

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import {
  buildFlujoCajaCsv,
} from "@/lib/studio/reports/contables/export";
import {
  ETIQUETA_SIN_CONTRAPARTE,
  hrefPdfFlujo,
  NOTA_BASE_FLUJO_CAJA,
  queryFiltrosFlujo,
  TITULO_FLUJO_CAJA,
  type FiltrosFlujo,
  type FlujoCajaReporte,
} from "@/lib/studio/reports/contables/flujo";
import {
  formatearMontoReporte,
  nombreMoneda,
  type OpcionFiltro,
  type Variacion,
} from "@/lib/studio/reports/contables/types";
import { FiltrosFlujoCaja } from "../../_components/FiltrosFlujoCaja";

export function FlujoCajaView({
  resultado,
  opciones,
  filtros,
}: {
  resultado: FlujoCajaReporte;
  opciones: { cuentas: OpcionFiltro[] };
  filtros: FiltrosFlujo;
}) {
  const f = resultado.filtros ?? filtros;
  const pathname = usePathname();
  const esInvalido = resultado.cuentaFiltradaNoEncontrada || resultado.sinCuentasEfectivo;
  const csv = useMemo(
    () => (esInvalido ? null : buildFlujoCajaCsv(resultado)),
    [resultado, esInvalido],
  );
  const pdfHref = esInvalido ? null : hrefPdfFlujo(resultado.filtros);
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

  const avisos = resultado.advertencias;
  const avisosError = avisos.filter((a) =>
    /no concilia|no cuadra|no existe|no hay cuentas/i.test(a),
  );
  const avisosInfo = avisos.filter((a) => !avisosError.includes(a));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=flujo-caja"
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        ← Reportes
      </Link>
      <header>
        <span className="studio-eyebrow">
          Módulo Reportes · Fase 3B inicial · Tesorería
        </span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          {TITULO_FLUJO_CAJA}
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "82ch" }}>
          Saldo inicial, entradas y salidas del período agrupadas por cuenta de
          efectivo, categoría contable y contraparte, y saldo final. Las
          transferencias entre cuentas propias se netean para no inflar entradas
          ni salidas. El cambio neto se concilia contra la diferencia de saldos
          de las cuentas de efectivo del Balance. No es el estado de flujo de
          efectivo de 3 secciones (operación/inversión/financiamiento), que
          queda para una fase posterior.
        </p>
      </header>

      <FiltrosFlujoCaja
        key={`${f.cuenta ?? ""}|${f.desde}|${f.hasta}|${f.moneda}|${f.tasa ?? ""}`}
        action="/studio/reportes/flujo-caja"
        filtros={f}
        opciones={opciones}
        csv={csv}
        pdfHref={pdfHref}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        {avisosError.map((a) => (
          <Aviso key={a} tono="error" titulo="Atención en el flujo de caja">
            {a}
          </Aviso>
        ))}
        {avisosInfo.map((a) => (
          <Aviso key={a} tono="atencion" compacto>
            {a}
          </Aviso>
        ))}
        <Aviso tono="info" compacto>
          Base: {NOTA_BASE_FLUJO_CAJA} Período del {f.desde} al {f.hasta} en{" "}
          {nombreMoneda(f.moneda)}. La moneda es de visualización con tasa
          explícita; los asientos están en USD funcional.
        </Aviso>
      </div>

      {esInvalido ? (
        <EmptyState
          eyebrow="Flujo de caja directo"
          title={
            resultado.cuentaFiltradaNoEncontrada
              ? "La cuenta filtrada no es una cuenta de efectivo"
              : "No hay cuentas de efectivo en el plan"
          }
          description={
            resultado.cuentaFiltradaNoEncontrada
              ? "Elige una cuenta postable con qbo_type Bank o código 1.1.1.*, o limpia el filtro para ver todas las cuentas de efectivo."
              : "El plan de cuentas no tiene cuentas postables con qbo_type Bank o código 1.1.1.*; el reporte no puede calcular un flujo de efectivo sin ellas."
          }
        />
      ) : (
        <>
          <section aria-label="Resumen del flujo de caja directo">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 170px), 1fr))",
                gap: "var(--s-3)",
              }}
            >
              <KpiMini label={`Saldo inicial al ${f.desde}`} value={fmt(resultado.saldoInicialUsd)} />
              <KpiMini label="Entradas del período" value={fmt(resultado.entradasUsd)} />
              <KpiMini label="Salidas del período" value={fmt(resultado.salidasUsd)} />
              <KpiMini
                label="Transferencias netas"
                value={fmt(resultado.transferenciasNetasUsd)}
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
            </p>
          </section>

          <section
            aria-label="Verificación de la ecuación del flujo"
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
                Verificación de la ecuación
              </h2>
              <Badge tone={resultado.verificacion.cuadra ? "success" : "danger"} size="md">
                {resultado.verificacion.cuadra ? "Cuadra" : "Descuadre"}
              </Badge>
            </div>
            <p style={{ margin: 0, color: "var(--ink-soft)" }}>
              Saldo inicial {fmt(resultado.verificacion.saldoInicialUsd)} + entradas{" "}
              {fmt(resultado.verificacion.entradasUsd)} − salidas{" "}
              {fmt(resultado.verificacion.salidasUsd)} + transferencias netas{" "}
              {fmt(resultado.verificacion.transferenciasNetasUsd)} ={" "}
              <strong style={{ color: "var(--ink)" }}>
                {fmt(resultado.verificacion.resultadoUsd)}
              </strong>{" "}
              · Saldo final {fmt(resultado.verificacion.saldoFinalUsd)} · Diferencia{" "}
              {fmt(resultado.verificacion.diferenciaUsd)}.
            </p>
            <p
              style={{
                margin: 0,
                color: "var(--ink-soft)",
                font: "500 12px/1.4 var(--f-sans)",
              }}
            >
              {resultado.cuentaFiltro
                ? "Con filtro de una sola cuenta, las transferencias netas ajustan la ecuación (entradas y salidas operativas no las incluyen)."
                : "Sin filtro de cuenta las transferencias netas suman 0, así que saldo inicial + entradas − salidas = saldo final."}{" "}
              {resultado.verificacion.sinTransferenciasCuadra
                ? "La forma sin transferencias también cuadra."
                : "La forma sin transferencias no cuadra porque hay transferencias internas netas en el alcance."}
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
                <Badge
                  tone={resultado.conciliacion.conciliado ? "success" : "danger"}
                  size="md"
                >
                  {resultado.conciliacion.conciliado ? "Conciliado" : "No concilia"}
                </Badge>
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
                  Cambio neto del flujo{" "}
                  <strong style={{ color: "var(--ink)" }}>
                    {fmt(resultado.conciliacion.cambioNetoFlujoUsd)}
                  </strong>{" "}
                  vs. cambio neto de saldos de efectivo del Balance{" "}
                  <strong style={{ color: "var(--ink)" }}>
                    {fmt(resultado.conciliacion.cambioNetoBalanceUsd)}
                  </strong>{" "}
                  (al {f.hasta}: {fmt(resultado.conciliacion.saldoBalanceAlHastaUsd)}; día
                  anterior al desde: {fmt(resultado.conciliacion.saldoBalanceAlDiaAnteriorUsd)}).{" "}
                  Diferencia:{" "}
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
                  .
                </p>
                <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
                  La base del Balance son las cuentas de efectivo en alcance
                  (accountBalances al hasta menos el día anterior al desde). Si
                  no coincide, la diferencia se muestra arriba en voz alta y en
                  CSV/PDF; no se oculta.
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
                {f.moneda}.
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
                <tr>
                  <td>Entradas</td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.entradasUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.anterior.entradasUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmtDelta(resultado.variaciones.entradas)}</td>
                  <td style={{ textAlign: "right" }}>{fmtPct(resultado.variaciones.entradas.pct)}</td>
                </tr>
                <tr>
                  <td>Salidas</td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.salidasUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.anterior.salidasUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmtDelta(resultado.variaciones.salidas)}</td>
                  <td style={{ textAlign: "right" }}>{fmtPct(resultado.variaciones.salidas.pct)}</td>
                </tr>
                <tr>
                  <td><strong>Cambio neto de efectivo</strong></td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.cambioNetoUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmt(resultado.anterior.cambioNetoUsd)}</td>
                  <td style={{ textAlign: "right" }}>{fmtDelta(resultado.variaciones.cambioNeto)}</td>
                  <td style={{ textAlign: "right" }}>{fmtPct(resultado.variaciones.cambioNeto.pct)}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section aria-label="Flujo por cuenta de efectivo" style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
            <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
              Por cuenta de efectivo
            </h2>
            <div role="region" aria-label="Tabla por cuenta de efectivo" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
              <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                <caption>Importes en {f.moneda}. Transferencias internas neteadas en columna aparte.</caption>
                <thead>
                  <tr>
                    <th scope="col">Cuenta</th>
                    <th scope="col">Nombre</th>
                    <th scope="col" style={{ textAlign: "right" }}>Saldo inicial</th>
                    <th scope="col" style={{ textAlign: "right" }}>Entradas</th>
                    <th scope="col" style={{ textAlign: "right" }}>Salidas</th>
                    <th scope="col" style={{ textAlign: "right" }}>Transferencias netas</th>
                    <th scope="col" style={{ textAlign: "right" }}>Saldo final</th>
                    <th scope="col" style={{ textAlign: "right" }}>Entradas anterior</th>
                    <th scope="col" style={{ textAlign: "right" }}>Salidas anterior</th>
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
                      <td style={{ textAlign: "right" }}>{fmt(c.transferenciasNetasUsd)}</td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(c.saldoFinalUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(c.entradasAnteriorUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(c.salidasAnteriorUsd)}</td>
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
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.transferenciasNetasUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.saldoFinalUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.anterior.entradasUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.anterior.salidasUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.anterior.cambioNetoUsd)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))",
              gap: "var(--s-4)",
            }}
          >
            <section aria-label="Flujo por categoría" style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)", minWidth: 0 }}>
              <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
                Por categoría (cuenta contraparte)
              </h2>
              {resultado.porCategoria.length === 0 ? (
                <EmptyState
                  eyebrow="Categorías"
                  title="Sin entradas ni salidas operativas en el rango"
                  description="No hay movimientos operativos de efectivo (las transferencias internas no cuentan como entrada ni salida)."
                />
              ) : (
                <div role="region" aria-label="Tabla por categoría" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
                  <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                    <caption>Categoría = cuenta contraparte del movimiento de efectivo. Importes en {f.moneda}.</caption>
                    <thead>
                      <tr>
                        <th scope="col">Cuenta</th>
                        <th scope="col">Nombre</th>
                        <th scope="col">Tipo</th>
                        <th scope="col" style={{ textAlign: "right" }}>Entradas</th>
                        <th scope="col" style={{ textAlign: "right" }}>Salidas</th>
                        <th scope="col" style={{ textAlign: "right" }}>Neto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resultado.porCategoria.map((c) => (
                        <tr key={c.cuentaId ?? c.code}>
                          <td style={{ whiteSpace: "nowrap" }}>{c.code || "—"}</td>
                          <td>{c.name}</td>
                          <td>{c.tipoLabel}</td>
                          <td style={{ textAlign: "right" }}>{fmt(c.entradasUsd)}</td>
                          <td style={{ textAlign: "right" }}>{fmt(c.salidasUsd)}</td>
                          <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(c.netoUsd)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th scope="row" colSpan={3}>Totales</th>
                        <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.entradasUsd)}</td>
                        <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.salidasUsd)}</td>
                        <td style={{ textAlign: "right", fontWeight: 800 }}>
                          {fmt(resultado.entradasUsd - resultado.salidasUsd)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </section>

            <section aria-label="Flujo por contraparte" style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)", minWidth: 0 }}>
              <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
                Por contraparte
              </h2>
              {resultado.porContraparte.length === 0 ? (
                <EmptyState
                  eyebrow="Contrapartes"
                  title="Sin contrapartes con movimientos operativos"
                  description="No hay entradas ni salidas operativas en el rango; las transferencias internas no se agrupan por contraparte."
                />
              ) : (
                <div role="region" aria-label="Tabla por contraparte" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
                  <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                    <caption>
                      Contraparte = cliente o proveedor del documento origen; «{ETIQUETA_SIN_CONTRAPARTE}» para asientos manuales o sin tercero visible. Importes en {f.moneda}.
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Contraparte</th>
                        <th scope="col" style={{ textAlign: "right" }}>Entradas</th>
                        <th scope="col" style={{ textAlign: "right" }}>Salidas</th>
                        <th scope="col" style={{ textAlign: "right" }}>Neto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resultado.porContraparte.map((c) => (
                        <tr key={c.contraparte}>
                          <td>{c.contraparte}</td>
                          <td style={{ textAlign: "right" }}>{fmt(c.entradasUsd)}</td>
                          <td style={{ textAlign: "right" }}>{fmt(c.salidasUsd)}</td>
                          <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(c.netoUsd)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th scope="row">Totales</th>
                        <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.entradasUsd)}</td>
                        <td style={{ textAlign: "right", fontWeight: 800 }}>{fmt(resultado.salidasUsd)}</td>
                        <td style={{ textAlign: "right", fontWeight: 800 }}>
                          {fmt(resultado.entradasUsd - resultado.salidasUsd)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </section>
          </div>

          <section aria-label="Movimientos de efectivo" style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
            <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
              Movimientos de efectivo
            </h2>
            {resultado.movimientos.length === 0 ? (
              <EmptyState
                eyebrow="Flujo de caja directo"
                title="Sin movimientos de efectivo en el rango"
                description={`No hay líneas asentadas y vivas de las cuentas de efectivo entre el ${f.desde} y el ${f.hasta}. El saldo inicial y el saldo final se conservan.`}
              />
            ) : (
              <div role="region" aria-label="Tabla de movimientos de efectivo" tabIndex={0} style={{ overflowX: "auto", maxWidth: "100%" }}>
                <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                  <caption>
                    {resultado.movimientos.length} movimiento(s) de efectivo del {f.desde} al {f.hasta}. Importes en {f.moneda}; el asiento y el documento origen se enlazan.
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Fecha</th>
                      <th scope="col">Asiento</th>
                      <th scope="col">Cuenta</th>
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
                      <th scope="row" colSpan={5}>Totales operativos del período</th>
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
            aplicados, la verificación, la conciliación contra el Balance y los
            avisos. El drill-down de cada movimiento llega al asiento y a su
            documento origen (recibo, orden de pago, gasto, factura o CxP).
          </p>
        </>
      )}
    </div>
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
