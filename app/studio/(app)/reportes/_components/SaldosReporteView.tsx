"use client";

/**
 * SDD-0756 · Vista compartida de Saldos por cliente y Saldos por proveedor
 * (resumen y detalle), Fase 4.
 *
 * El saldo al corte sale del Aging CxC/CxP sin recalcular sus reglas. Muestra
 * comparativo contra el corte anterior, clientes fusionados resueltos, tabla
 * resumen, detalle de documentos con enlace a origen y asiento, y separa los
 * documentos sin tasa fuera de los totales en USD.
 */

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import {
  buildSaldosClienteCsv,
  buildSaldosProveedorCsv,
} from "@/lib/studio/reports/contables/export";
import {
  hrefDetalleSaldosCliente,
  hrefDetalleSaldosProveedor,
  hrefPdfSaldosCliente,
  hrefPdfSaldosProveedor,
  queryFiltrosSaldos,
  type GrupoSaldos,
  type OpcionesSaldos,
  type SaldosReporte,
} from "@/lib/studio/reports/contables/saldos";
import {
  etiquetaTramo,
  formatearMontoReporte,
  type DocumentoAging,
  type Variacion,
} from "@/lib/studio/reports/contables/types";
import { textoPct } from "@/lib/studio/reports/contables/display";
import { FiltrosSaldosReportes } from "./FiltrosSaldosReportes";

export function SaldosReporteView({
  resultado,
  opciones,
  modo = "resumen",
  grupoKey,
}: {
  resultado: SaldosReporte;
  opciones: OpcionesSaldos;
  modo?: "resumen" | "detalle";
  grupoKey?: string;
}) {
  const f = resultado.filtros;
  const esCliente = resultado.lado === "cliente";
  const detalle = modo === "detalle";
  const pathname = usePathname();
  const basePath = esCliente
    ? "/studio/reportes/saldos-cliente"
    : "/studio/reportes/saldos-proveedor";
  const repId = esCliente ? "saldos-cliente" : "saldos-proveedor";
  const titulo = esCliente ? "Saldos por cliente" : "Saldos por proveedor";

  const csv = useMemo(
    () =>
      esCliente
        ? buildSaldosClienteCsv(resultado, opciones, undefined, { detalle })
        : buildSaldosProveedorCsv(resultado, opciones, undefined, { detalle }),
    [resultado, opciones, detalle, esCliente],
  );
  const pdfHref = esCliente ? hrefPdfSaldosCliente(f) : hrefPdfSaldosProveedor(f);
  const volver = `${pathname}?${queryFiltrosSaldos(f)}`;
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);
  const varTxt = (v: Variacion | null | undefined) => {
    if (!v) return { monto: "—", pct: "—" };
    const abs = fmt(Math.abs(v.delta));
    return {
      monto: v.delta > 0 ? `+${abs}` : v.delta < 0 ? `-${abs}` : abs,
      pct: textoPct(v.pct),
    };
  };
  const hrefAsientoDe = (id: string | null) =>
    id
      ? `/studio/reportes/asiento/${encodeURIComponent(id)}?volver=${encodeURIComponent(volver)}`
      : null;
  const hrefDetalle = (key: string) =>
    esCliente
      ? hrefDetalleSaldosCliente(key, f)
      : hrefDetalleSaldosProveedor(key, f);

  const urlResumen = `${basePath}?${queryFiltrosSaldos({
    ...f,
    cliente: esCliente ? null : f.cliente,
    proveedor: esCliente ? f.proveedor : null,
  })}`;

  const t = resultado.totales;
  const grupoDetalle: GrupoSaldos | null = detalle
    ? resultado.grupos.find((g) => g.key === grupoKey) ??
      resultado.grupos[0] ??
      null
    : null;

  const filaDocumento = (d: DocumentoAging) => (
    <tr key={`${d.lado}-${d.id}`}>
      <th scope="row" style={{ fontWeight: 700 }}>{d.codigo}</th>
      <td>{d.fechaEmision ?? "—"}</td>
      <td>{d.fechaVence ?? "—"}</td>
      <td style={{ textAlign: "right" }}>{d.diasVencido ?? "—"}</td>
      <td>{etiquetaTramo(d.tramo)}</td>
      <td>{d.monedaOriginal}</td>
      <td style={{ textAlign: "right" }}>
        {d.saldoOriginalDocumento}
        {d.fraccionContenedor < 1 && (
          <div style={{ font: "500 11px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
            atribuido {d.saldoOriginal} · {Math.round(d.fraccionContenedor * 10000) / 100} %
          </div>
        )}
      </td>
      <td style={{ textAlign: "right", fontWeight: 600 }}>
        {d.sinTasa ? <Badge tone="warning" size="xs">Sin tasa</Badge> : fmt(d.saldoUsd)}
      </td>
      <td>
        {d.contenedores.length > 0
          ? d.contenedores
              .map((c) => `${c.ref} (${Math.round(c.fraccion * 10000) / 100} %)`)
              .join("; ")
          : "—"}
      </td>
      <td>
        {d.pagos.length === 0 ? (
          "Sin pagos"
        ) : (
          <ul style={{ margin: 0, paddingLeft: 16, lineHeight: 1.5 }}>
            {d.pagos.map((p) => (
              <li key={p.id}>
                <Link href={p.origenHref} style={{ color: "var(--accion-text)", fontWeight: 600 }}>
                  {p.codigo}
                </Link>{" "}
                {p.fecha} · {p.montoOriginal} {p.moneda}
              </li>
            ))}
          </ul>
        )}
      </td>
      <td>
        <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
          <Link href={d.origenHref} className="studio-btn studio-btn-ghost studio-btn-xs">
            {d.origenLabel}
          </Link>
          {d.asientoId && (
            <Link
              href={hrefAsientoDe(d.asientoId) ?? "#"}
              className="studio-btn studio-btn-ghost studio-btn-xs"
            >
              Asiento {d.asientoCodigo ?? d.asientoId}
            </Link>
          )}
        </div>
      </td>
    </tr>
  );

  const tablaDocumentos = (docs: readonly DocumentoAging[], etiqueta: string) => (
    <div
      role="region"
      aria-label={etiqueta}
      tabIndex={0}
      style={{ overflowX: "auto", maxWidth: "100%" }}
    >
      <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
        <caption>
          Saldos por documento en su moneda original; la última columna convierte a {f.moneda}.
          El saldo atribuido aplica la fracción del contenedor cuando el filtro lo pide.
        </caption>
        <thead>
          <tr>
            <th scope="col">Documento</th>
            <th scope="col">Emisión</th>
            <th scope="col">Vence</th>
            <th scope="col" style={{ textAlign: "right" }}>Días</th>
            <th scope="col">Tramo</th>
            <th scope="col">Moneda</th>
            <th scope="col" style={{ textAlign: "right" }}>Saldo documento</th>
            <th scope="col" style={{ textAlign: "right" }}>Saldo ({f.moneda})</th>
            <th scope="col">Contenedores</th>
            <th scope="col">Pagos</th>
            <th scope="col">Drill-down</th>
          </tr>
        </thead>
        <tbody>{docs.map(filaDocumento)}</tbody>
      </table>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href={detalle ? urlResumen : `/studio/reportes?cat=mod&rep=${repId}`}
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        ← {detalle ? titulo : "Reportes"}
      </Link>
      <header>
        <span className="studio-eyebrow">Módulo Reportes · Fase 4 · Contabilidad operativa</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          {detalle ? `${titulo} · detalle` : titulo}
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "78ch" }}>
          Saldo {esCliente ? "por cobrar (CxC)" : "por pagar (CxP)"} a una fecha de corte
          derivado del Aging, con comparativo contra el corte anterior, documentos sin tasa
          aparte y drill-down a documento y asiento.
          {esCliente ? " Clientes fusionados resueltos al cliente vigente." : ""}
        </p>
      </header>

      <FiltrosSaldosReportes
        key={`${f.corte}|${f.corteAnterior}|${f.cliente ?? ""}|${f.proveedor ?? ""}|${f.contenedor ?? ""}|${f.moneda}|${f.tasa}|${modo}`}
        action={detalle ? pathname : basePath}
        limpiarHref={basePath}
        lado={resultado.lado}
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
          {resultado.notaBase} Corte: {resultado.corte} · corte comparativo:{" "}
          {resultado.corteAnterior}. El comparativo se recalcula con los estados actuales
          de los documentos y el saldo a una fecha resta los pagos registrados después de
          ese corte.
        </Aviso>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))",
          gap: "var(--s-3)",
        }}
      >
        <KpiCard
          value={fmt(t.saldoUsd)}
          label="Saldo al corte"
          sub={`${t.count} documento${t.count === 1 ? "" : "s"} · ${t.sinTasaCount} sin tasa`}
        />
        <KpiCard value={fmt(t.anteriorUsd)} label="Saldo corte anterior" sub={resultado.corteAnterior} />
        <KpiCard
          value={varTxt(t.variacion).monto}
          label="Variación"
          sub={`${varTxt(t.variacion).pct} contra el corte anterior`}
        />
        <KpiCard
          value={String(t.sinTasaCount)}
          label="Documentos sin tasa"
          sub="Fuera de los totales en USD"
        />
      </div>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
          {esCliente ? "Resumen por cliente" : "Resumen por proveedor"}
        </h2>
        {resultado.grupos.length === 0 ? (
          <EmptyState
            eyebrow={titulo}
            title="Sin saldos al corte"
            description={
              esCliente
                ? "No hay facturas con saldo (CxC) a la fecha de corte para los filtros elegidos."
                : "No hay CxP con saldo (CxP) a la fecha de corte para los filtros elegidos."
            }
          />
        ) : (
          <div
            role="region"
            aria-label={titulo}
            tabIndex={0}
            style={{ overflowX: "auto", maxWidth: "100%" }}
          >
            <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
              <caption>
                Importes en {f.moneda}. Comparación contra el corte {resultado.corteAnterior};
                si la base anterior es 0 el porcentaje es «—».
              </caption>
              <thead>
                <tr>
                  <th scope="col">{esCliente ? "Cliente" : "Proveedor"}</th>
                  <th scope="col" style={{ textAlign: "right" }}>Saldo al corte</th>
                  <th scope="col" style={{ textAlign: "right" }}>Corte anterior</th>
                  <th scope="col" style={{ textAlign: "right" }}>Variación</th>
                  <th scope="col" style={{ textAlign: "right" }}>Var. %</th>
                  <th scope="col" style={{ textAlign: "right" }}>Documentos</th>
                  <th scope="col" style={{ textAlign: "right" }}>Sin tasa</th>
                  <th scope="col">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {resultado.grupos.map((g) => {
                  const vt = varTxt(g.variacion);
                  return (
                    <tr key={g.key}>
                      <th scope="row">
                        <Link
                          href={hrefDetalle(g.key)}
                          style={{ color: "var(--accion-text)", fontWeight: 700 }}
                        >
                          {g.nombre}
                        </Link>
                        {g.markbox && g.markbox !== g.nombre && (
                          <div style={{ font: "500 11px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
                            {g.markbox}
                          </div>
                        )}
                        {g.sinTasaCount > 0 && (
                          <div>
                            <Badge tone="warning" size="xs">
                              {g.sinTasaCount} sin tasa
                            </Badge>
                          </div>
                        )}
                        {g.documentos.length === 0 && g.anteriorUsd !== 0 && (
                          <div>
                            <Badge tone="neutral" size="xs">Solo saldo anterior</Badge>
                          </div>
                        )}
                      </th>
                      <td style={{ textAlign: "right", fontWeight: 600 }}>{fmt(g.saldoUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(g.anteriorUsd)}</td>
                      <td style={{ textAlign: "right" }}>{vt.monto}</td>
                      <td style={{ textAlign: "right" }}>{vt.pct}</td>
                      <td style={{ textAlign: "right" }}>{g.count}</td>
                      <td style={{ textAlign: "right" }}>{g.sinTasaCount}</td>
                      <td>
                        <Link
                          href={hrefDetalle(g.key)}
                          className="studio-btn studio-btn-ghost studio-btn-xs"
                        >
                          Ver documentos
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.saldoUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.anteriorUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{varTxt(t.variacion).monto}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{varTxt(t.variacion).pct}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{t.count}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{t.sinTasaCount}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {detalle && grupoDetalle && (
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)" }}>
          <div>
            <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
              Documentos de {grupoDetalle.nombre}
            </h2>
            <p style={{ margin: "var(--s-1) 0 0", color: "var(--ink-soft)" }}>
              Saldo al corte {fmt(grupoDetalle.saldoUsd)} · corte anterior{" "}
              {fmt(grupoDetalle.anteriorUsd)} · variación {varTxt(grupoDetalle.variacion).monto}{" "}
              ({varTxt(grupoDetalle.variacion).pct})
            </p>
          </div>

          {grupoDetalle.documentos.length === 0 ? (
            <EmptyState
              eyebrow={titulo}
              title="Sin documentos con saldo al corte"
              description={`Esta contraparte no tiene documentos abiertos al ${resultado.corte} con los filtros aplicados. El saldo del corte anterior (${resultado.corteAnterior}) era ${fmt(grupoDetalle.anteriorUsd)}.`}
            />
          ) : (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
                <h3 style={{ margin: 0, font: "800 15px/1.2 var(--f-sans)" }}>
                  Documentos con saldo al corte
                </h3>
                {grupoDetalle.documentosConTasa.length === 0 ? (
                  <p style={{ margin: 0, color: "var(--ink-soft)" }}>
                    No hay documentos con tasa que sumen a los totales en USD.
                  </p>
                ) : (
                  tablaDocumentos(grupoDetalle.documentosConTasa, `Documentos de ${grupoDetalle.nombre}`)
                )}
              </div>

              {grupoDetalle.documentosSinTasa.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
                  <h3 style={{ margin: 0, font: "800 15px/1.2 var(--f-sans)" }}>
                    Documentos sin tasa (fuera de los totales en USD)
                  </h3>
                  <Aviso tono="atencion" compacto>
                    {grupoDetalle.documentosSinTasa.length} documento
                    {grupoDetalle.documentosSinTasa.length === 1 ? "" : "s"} sin tasa no suma
                    {grupoDetalle.documentosSinTasa.length === 1 ? "" : "n"} a los totales en USD.
                    Se muestran aparte para que el saldo no parezca incompleto.
                  </Aviso>
                  {tablaDocumentos(
                    grupoDetalle.documentosSinTasa,
                    `Documentos sin tasa de ${grupoDetalle.nombre}`,
                  )}
                </div>
              )}
            </>
          )}
        </section>
      )}

      <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
        Drill-down: contraparte → documento → pagos → asiento contable → ficha de origen.
        Los filtros se conservan en cada paso.
      </p>
    </div>
  );
}
