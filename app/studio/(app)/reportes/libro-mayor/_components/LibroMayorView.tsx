"use client";

/**
 * SDD-0750 · Libro mayor por cuenta (Fase 3A).
 *
 * Saldo inicial anterior al desde, movimientos del rango con saldo corrido
 * natural, totales y saldo final; enlaces al asiento y al documento origen;
 * estado vacío honesto cuando la cuenta no tiene movimientos en el rango.
 */

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { buildLibroMayorCsv } from "@/lib/studio/reports/contables/export";
import {
  hrefPdfLibroMayor,
  queryFiltrosLibroMayor,
  type FiltrosLibroMayor,
  type LibroMayorReporte,
} from "@/lib/studio/reports/contables/libros";
import {
  formatearMontoReporte,
  nombreMoneda,
  type OpcionFiltro,
} from "@/lib/studio/reports/contables/types";
import { FiltrosLibrosReportes } from "../../_components/FiltrosLibrosReportes";

export function LibroMayorView({
  resultado,
  opciones,
  filtros,
}: {
  resultado: LibroMayorReporte | null;
  opciones: { cuentas: OpcionFiltro[] };
  filtros: FiltrosLibroMayor;
}) {
  const f = resultado?.filtros ?? filtros;
  const pathname = usePathname();
  const csv = useMemo(
    () => (resultado ? buildLibroMayorCsv(resultado) : null),
    [resultado],
  );
  const pdfHref = resultado ? hrefPdfLibroMayor(resultado.filtros) : null;
  const volver = `${pathname}?${queryFiltrosLibroMayor(f)}`;
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);
  const asientoHref = (entryId: string) =>
    `/studio/reportes/asiento/${encodeURIComponent(entryId)}?volver=${encodeURIComponent(volver)}`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=libro-mayor"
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
          Libro mayor por cuenta
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "78ch" }}>
          Saldo inicial anterior al desde, movimientos del rango con saldo
          corrido y saldo final de la cuenta y sus subcuentas. Solo asientos
          asentados y vivos; los importes están en USD funcional.
        </p>
      </header>

      <FiltrosLibrosReportes
        key={`${f.cuentaId ?? ""}|${f.desde}|${f.hasta}|${f.moneda}|${f.tasa ?? ""}`}
        action="/studio/reportes/libro-mayor"
        modo="mayor"
        filtros={f}
        opciones={opciones}
        csv={csv}
        pdfHref={pdfHref}
      />

      {resultado && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
          {resultado.advertencias.map((a) => (
            <Aviso key={a} tono="atencion" compacto>
              {a}
            </Aviso>
          ))}
          <Aviso tono="info" compacto>
            Base: mayor en USD funcional (solo asientos asentados y vivos), del{" "}
            {f.desde} al {f.hasta}, expresado en {nombreMoneda(f.moneda)}. El saldo
            corrido usa el signo natural de la cuenta ({resultado.cuenta.tipoLabel}).
          </Aviso>
        </div>
      )}

      {!resultado ? (
        !f.cuentaId ? (
          <EmptyState
            eyebrow="Libro mayor"
            title="Elige una cuenta para ver su libro mayor"
            description="Selecciona una cuenta del plan de cuentas y un rango de fechas para ver su saldo inicial, movimientos con saldo corrido y saldo final."
          />
        ) : (
          <Aviso tono="atencion" titulo="Cuenta no disponible">
            La cuenta no existe, no pertenece a tu empresa o no está en el plan
            de cuentas.
          </Aviso>
        )
      ) : (
        <>
          <section aria-label="Resumen del libro mayor">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))",
                gap: "var(--s-3)",
              }}
            >
              <KpiMini
                label={`Saldo inicial al ${f.desde}`}
                value={fmt(resultado.saldoInicialUsd)}
              />
              <KpiMini label="Debe del período" value={fmt(resultado.totalDebeUsd)} />
              <KpiMini label="Haber del período" value={fmt(resultado.totalHaberUsd)} />
              <KpiMini
                label={`Saldo final al ${f.hasta}`}
                value={fmt(resultado.saldoFinalUsd)}
                strong
              />
            </div>
            <p style={{ margin: "var(--s-2) 0 0", color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
              {resultado.cuenta.code} · {resultado.cuenta.name}
              {resultado.incluyeSubcuentas
                ? ` · incluye ${resultado.cuentasIncluidas.length - 1} subcuenta(s): ${resultado.cuentasIncluidas
                    .filter((c) => c.id !== resultado.cuenta.id)
                    .map((c) => c.code)
                    .join(", ")}`
                : ""}
              {" · "}
              {resultado.cantidadMovimientos} movimiento(s) asentado(s) en el rango.
            </p>
          </section>

          {resultado.sinMovimiento ? (
            <EmptyState
              eyebrow={`${resultado.cuenta.code} · ${resultado.cuenta.tipoLabel}`}
              title="Sin movimientos asentados en el rango"
              description={
                Math.abs(resultado.saldoInicialUsd) > 0.004 ||
                Math.abs(resultado.saldoFinalUsd) > 0.004
                  ? `La cuenta no tuvo movimientos asentados entre el ${f.desde} y el ${f.hasta}. Su saldo se mantiene en ${fmt(resultado.saldoFinalUsd)}.`
                  : `No hay líneas asentadas y vivas para esta cuenta (ni sus subcuentas) entre el ${f.desde} y el ${f.hasta}.`
              }
            />
          ) : (
            <div
              role="region"
              aria-label="Movimientos del libro mayor"
              tabIndex={0}
              style={{ overflowX: "auto", maxWidth: "100%" }}
            >
              <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                <caption>
                  Importes en {f.moneda}. {resultado.cantidadMovimientos} movimiento(s)
                  asentado(s) del {f.desde} al {f.hasta}.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Fecha</th>
                    <th scope="col">Asiento</th>
                    <th scope="col">Cuenta</th>
                    <th scope="col">Documento origen</th>
                    <th scope="col">Concepto</th>
                    <th scope="col" style={{ textAlign: "right" }}>Debe</th>
                    <th scope="col" style={{ textAlign: "right" }}>Haber</th>
                    <th scope="col" style={{ textAlign: "right" }}>Saldo corrido</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={7} style={{ color: "var(--ink-soft)", fontWeight: 600 }}>
                      Saldo inicial al {f.desde}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>
                      {fmt(resultado.saldoInicialUsd)}
                    </td>
                  </tr>
                  {resultado.movimientos.map((m) => (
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
                      <td>
                        {m.lineMemo ?? m.memo ?? "—"}
                        <span style={{ color: "var(--ink-soft)" }}> · {m.origenLabel}</span>
                      </td>
                      <td style={{ textAlign: "right" }}>{m.debit ? fmt(m.debit) : "—"}</td>
                      <td style={{ textAlign: "right" }}>{m.credit ? fmt(m.credit) : "—"}</td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>
                        {fmt(m.saldoCorrienteUsd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" colSpan={5}>Totales del período</th>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>
                      {fmt(resultado.totalDebeUsd)}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>
                      {fmt(resultado.totalHaberUsd)}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 800 }}>
                      {fmt(resultado.saldoFinalUsd)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
            <Link
              href={`/studio/contabilidad?tab=mayor&cuenta=${encodeURIComponent(resultado.cuenta.id)}`}
              className="studio-btn studio-btn-ghost studio-btn-sm"
            >
              Abrir libro mayor en Contabilidad
            </Link>
          </div>
          <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
            El saldo inicial suma las líneas anteriores al {f.desde}; el saldo
            final = saldo inicial + movimientos del rango. El CSV y el PDF salen
            del mismo cálculo y conservan los filtros aplicados.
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
