"use client";

/**
 * SDD-0750 · Libro diario / lista de transacciones (Fase 3A).
 *
 * Asientos asentados y vivos del rango con sus líneas, filtros de cuenta y
 * origen, totales de debe y haber, drill-down a asiento y documento origen.
 * El tope de líneas en pantalla es declarado y visible: los totales, el CSV y
 * el PDF incluyen todas las líneas filtradas, y se enlaza al CSV completo
 * existente de Contabilidad.
 */

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { enlaceDelDiario } from "@/lib/studio/accounting/libro-control";
import { buildLibroDiarioCsv } from "@/lib/studio/reports/contables/export";
import {
  DIARIO_LINEAS_PANTALLA_MAX,
  hrefPdfDiario,
  queryFiltrosDiario,
  textoTruncadoDiario,
  type LibroDiarioReporte,
} from "@/lib/studio/reports/contables/libros";
import {
  formatearMontoReporte,
  nombreMoneda,
  type OpcionFiltro,
} from "@/lib/studio/reports/contables/types";
import { FiltrosLibrosReportes } from "../../_components/FiltrosLibrosReportes";

export function LibroDiarioView({
  resultado,
  opciones,
}: {
  resultado: LibroDiarioReporte;
  opciones: { cuentas: OpcionFiltro[]; origenes: OpcionFiltro[] };
}) {
  const f = resultado.filtros;
  const pathname = usePathname();
  const csv = useMemo(() => buildLibroDiarioCsv(resultado), [resultado]);
  const pdfHref = hrefPdfDiario(f);
  const volver = `${pathname}?${queryFiltrosDiario(f)}`;
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);
  const asientoHref = (entryId: string) =>
    `/studio/reportes/asiento/${encodeURIComponent(entryId)}?volver=${encodeURIComponent(volver)}`;
  const visibles = resultado.lineas.slice(0, DIARIO_LINEAS_PANTALLA_MAX);
  const avisoTruncado = textoTruncadoDiario(resultado.totalLineas, visibles.length);
  const enlaceCompleto = enlaceDelDiario({ from: f.desde, to: f.hasta });
  const cuadreLabel = resultado.cuadra
    ? "Cuadra"
    : f.cuenta
      ? "Diferencia informativa (filtro de cuenta)"
      : "Descuadre";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=libro-diario"
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        ← Reportes
      </Link>
      <header>
        <span className="studio-eyebrow">
          Módulo Reportes · Fase 3A · Libros contables
        </span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          Libro diario / lista de transacciones
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "80ch" }}>
          Asientos asentados y vivos del rango con sus líneas, filtrables por
          cuenta y origen o tipo de documento. Totales de debe y haber en USD
          funcional; excluye borradores, anulados y borrados.
        </p>
      </header>

      <FiltrosLibrosReportes
        key={`${f.cuenta ?? ""}|${f.origen ?? ""}|${f.desde}|${f.hasta}|${f.moneda}|${f.tasa ?? ""}`}
        action="/studio/reportes/libro-diario"
        modo="diario"
        filtros={f}
        opciones={opciones}
        csv={csv}
        pdfHref={pdfHref}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        {resultado.advertencias.map((a) => (
          <Aviso key={a} tono={/no cuadra/i.test(a) ? "error" : "atencion"} compacto>
            {a}
          </Aviso>
        ))}
        <Aviso tono="info" compacto>
          Base: mayor en USD funcional (solo asientos asentados y vivos), del{" "}
          {f.desde} al {f.hasta}, expresado en {nombreMoneda(f.moneda)}.{" "}
          {resultado.filtroCuenta
            ? `Filtrado por la cuenta ${resultado.filtroCuenta.code} · ${resultado.filtroCuenta.name} (incluye subcuentas): los totales son solo de sus líneas.`
            : "Sin filtro de cuenta, el total de debe coincide con el de haber."}
        </Aviso>
      </div>

      <section
        aria-label="Resumen del libro diario"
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
            Totales del {f.desde} al {f.hasta}
          </h2>
          <Badge tone={resultado.cuadra ? "success" : f.cuenta ? "neutral" : "warning"} size="md">
            {cuadreLabel}
          </Badge>
          <a
            className="studio-btn studio-btn-ghost studio-btn-sm"
            href={enlaceCompleto}
            title="CSV completo del diario asentado desde Contabilidad (sin filtros de cuenta ni origen)"
          >
            Diario CSV completo (Contabilidad)
          </a>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s-4)", color: "var(--ink-soft)" }}>
          <span>Debe: <strong style={{ color: "var(--ink)" }}>{fmt(resultado.totalDebeUsd)}</strong></span>
          <span>Haber: <strong style={{ color: "var(--ink)" }}>{fmt(resultado.totalHaberUsd)}</strong></span>
          <span>Diferencia Debe − Haber: <strong style={{ color: "var(--ink)" }}>{fmt(resultado.diferenciaUsd)}</strong></span>
          <span>Asientos: <strong style={{ color: "var(--ink)" }}>{resultado.totalAsientos}</strong></span>
          <span>Líneas: <strong style={{ color: "var(--ink)" }}>{resultado.totalLineas}</strong></span>
        </div>
        <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
          El CSV y el PDF de este reporte incluyen todas las líneas filtradas.
          El CSV completo de Contabilidad no aplica filtros de cuenta ni origen
          y conserva su permiso de Contabilidad.
        </p>
      </section>

      {avisoTruncado && (
        <Aviso tono="atencion" titulo="Tope de pantalla del libro diario">
          {avisoTruncado}{" "}
          <a href={enlaceCompleto} style={{ color: "var(--accion-text)", fontWeight: 700 }}>
            Descargar el diario completo de Contabilidad
          </a>
          .
        </Aviso>
      )}

      {resultado.totalLineas === 0 ? (
        <EmptyState
          eyebrow="Libro diario"
          title="Sin asientos asentados en el rango"
          description={
            f.cuenta || f.origen
              ? `No hay líneas asentadas y vivas del ${f.desde} al ${f.hasta} con los filtros de cuenta y origen aplicados.`
              : `No hay asientos asentados y vivos del ${f.desde} al ${f.hasta}. Los borradores, anulados y borrados quedan fuera.`
          }
        />
      ) : (
        <div
          role="region"
          aria-label="Asientos del libro diario"
          tabIndex={0}
          style={{ overflowX: "auto", maxWidth: "100%" }}
        >
          <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
            <caption>
              Importes en {f.moneda}. {resultado.totalAsientos} asiento(s) y{" "}
              {resultado.totalLineas} línea(s) filtradas; se muestran{" "}
              {visibles.length} línea(s).
            </caption>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Asiento</th>
                <th scope="col">Origen</th>
                <th scope="col">Cuenta</th>
                <th scope="col">Concepto</th>
                <th scope="col" style={{ textAlign: "right" }}>Debe</th>
                <th scope="col" style={{ textAlign: "right" }}>Haber</th>
                <th scope="col">Documento origen</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((l) => (
                <tr key={l.lineId}>
                  <td style={{ whiteSpace: "nowrap" }}>{l.entryDate}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <Link
                      href={asientoHref(l.entryId)}
                      style={{ color: "var(--accion-text)", fontWeight: 700 }}
                    >
                      {l.entryCode || "Ver asiento"}
                    </Link>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>{l.origenLabel}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {l.cuentaCode}
                    <span style={{ color: "var(--ink-soft)" }}> · {l.cuentaName}</span>
                  </td>
                  <td>
                    {l.lineMemo ?? l.memo ?? "—"}
                  </td>
                  <td style={{ textAlign: "right" }}>{l.debit ? fmt(l.debit) : "—"}</td>
                  <td style={{ textAlign: "right" }}>{l.credit ? fmt(l.credit) : "—"}</td>
                  <td>
                    {l.origenes.length === 0 ? (
                      <span style={{ color: "var(--ink-soft)" }}>Sin documento</span>
                    ) : (
                      <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                        {l.origenes.map((o) => (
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
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={5}>
                  Totales {avisoTruncado ? "de todas las líneas filtradas" : "del período"}
                </th>
                <td style={{ textAlign: "right", fontWeight: 800 }}>
                  {fmt(resultado.totalDebeUsd)}
                </td>
                <td style={{ textAlign: "right", fontWeight: 800 }}>
                  {fmt(resultado.totalHaberUsd)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
