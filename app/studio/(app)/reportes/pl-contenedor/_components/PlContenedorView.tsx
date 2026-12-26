"use client";

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import {
  buildPlContenedorCsv,
  hrefAsientoFiltrado,
  hrefDetallePyl,
  hrefExportPdf,
} from "@/lib/studio/reports/contables/export";
import {
  filtrosAQuery,
  formatearMontoReporte,
  hrefConFiltros,
  type OpcionesReporte,
  type PylResultado,
} from "@/lib/studio/reports/contables/types";
import { margenTexto, textoVariacion } from "@/lib/studio/reports/contables/display";
import { ReportesContablesFiltros } from "../../_components/ReportesContablesFiltros";

export function PlContenedorView({
  resultado,
  opciones,
}: {
  resultado: PylResultado;
  opciones: OpcionesReporte;
}) {
  const pathname = usePathname();
  const f = resultado.filtros;
  const fmt = (usd: number | null | undefined) =>
    formatearMontoReporte(usd, f.moneda, f.tasa);
  const csv = useMemo(
    () => buildPlContenedorCsv(resultado, opciones),
    [resultado, opciones],
  );
  const pdfHref = hrefExportPdf("/studio/reportes/pl-contenedor/pdf", f);
  const volver = `${pathname}?${filtrosAQuery(f)}`;
  const t = resultado.totales;
  const varIng = textoVariacion(t.variacionIngresos, f);
  const varCos = textoVariacion(t.variacionCostos, f);
  const varUtil = textoVariacion(t.variacionUtilidad, f);
  const varExt = textoVariacion(t.variacionGastoExterno, f);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=pl-contenedor"
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        ← Reportes
      </Link>
      <header>
        <span className="studio-eyebrow">Módulo Reportes · Fase 1 · Contabilidad operativa</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>P&amp;L por contenedor</h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "78ch" }}>
          Ingresos por facturas emitidas (base sin IVA, sin borradores ni anuladas), costos reales por
          CxP, gastos y costos manuales sin doble conteo, utilidad y margen por contenedor. El gasto
          externo mensual se muestra aparte porque no pertenece a ningún contenedor.
        </p>
      </header>

      <ReportesContablesFiltros
        action="/studio/reportes/pl-contenedor"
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
          Base de ingresos: <strong>sin IVA</strong> (se toma `base_amount` de la factura y se convierte
          con la tasa guardada en el documento). El IVA facturado se informa aparte y no suma a la
          utilidad. Las CxP no discriminan IVA en el modelo: su total se toma como costo.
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
          value={fmt(t.ingresosUsd)}
          label="Ingresos (sin IVA)"
          sub="Facturas emitidas del período"
        />
        <KpiCard value={fmt(t.costosUsd)} label="Costos" sub="CxP + gastos + costos manuales" />
        <KpiCard
          value={fmt(t.utilidadUsd)}
          label="Utilidad"
          sub={`Margen ${margenTexto(t.margenPct)}`}
        />
        <KpiCard
          value={fmt(t.gastoExternoUsd)}
          label="Gasto externo del período"
          sub={`${t.gastoExternoCount} gasto${t.gastoExternoCount === 1 ? "" : "s"} · no atribuible a contenedor`}
        />
        <KpiCard
          value={fmt(t.ivaFacturadoUsd)}
          label="IVA facturado (informativo)"
          sub="Fuera de ingresos y utilidad"
        />
      </div>

      {t.anterior && (
        <section
          aria-label="Comparación con el período anterior"
          style={{
            border: "1px solid var(--border)",
            borderRadius: "var(--r-lg)",
            background: "var(--bg-surface)",
            padding: "var(--s-3) var(--s-4)",
          }}
        >
          <div className="studio-eyebrow" style={{ marginBottom: "var(--s-2)" }}>
            Comparación contra período anterior ({resultado.rangoAnterior.desde} a {resultado.rangoAnterior.hasta})
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s-4)" }}>
            <span>Ingresos: <strong>{varIng.monto}</strong> ({varIng.pct})</span>
            <span>Costos: <strong>{varCos.monto}</strong> ({varCos.pct})</span>
            <span>Utilidad: <strong>{varUtil.monto}</strong> ({varUtil.pct})</span>
            <span>Gasto externo: <strong>{varExt.monto}</strong> ({varExt.pct})</span>
          </div>
        </section>
      )}

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>Contenedores</h2>
        {resultado.contenedores.length === 0 ? (
          <EmptyState
            title="Sin contenedores con actividad en el período"
            description="Cambia el rango de fechas o los filtros. Un contenedor sin facturas ni costos en el rango no aparece."
          />
        ) : (
          <div
            role="region"
            aria-label="P&L por contenedor"
            tabIndex={0}
            style={{ overflowX: "auto", maxWidth: "100%" }}
          >
            <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
              <caption>
                Importes en {f.moneda}. La variación compara contra el período anterior de igual duración.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Contenedor</th>
                  <th scope="col">Embarques</th>
                  <th scope="col" style={{ textAlign: "right" }}>Ingresos</th>
                  <th scope="col" style={{ textAlign: "right" }}>Costos</th>
                  <th scope="col" style={{ textAlign: "right" }}>Utilidad</th>
                  <th scope="col" style={{ textAlign: "right" }}>Margen</th>
                  <th scope="col" style={{ textAlign: "right" }}>Utilidad vs. anterior</th>
                  <th scope="col">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {resultado.contenedores.map((c) => {
                  const v = textoVariacion(c.variacionUtilidad, f);
                  return (
                    <tr key={c.id}>
                      <th scope="row">
                        <Link
                          href={hrefDetallePyl(c.id, f)}
                          style={{ color: "var(--accion-text)", fontWeight: 700 }}
                        >
                          {c.label}
                        </Link>
                        <div style={{ font: "500 11px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
                          {c.containerNo ?? "Sin número físico"} · {c.status || "—"}
                        </div>
                        {(!c.completo || c.sinTasaIngresos > 0 || c.sinTasaCostos > 0) && (
                          <Badge tone="warning" size="xs">Conversión incompleta</Badge>
                        )}
                      </th>
                      <td>{c.embarques.length}</td>
                      <td style={{ textAlign: "right" }}>{fmt(c.ingresosUsd)}</td>
                      <td style={{ textAlign: "right" }}>{fmt(c.costosUsd)}</td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(c.utilidadUsd)}</td>
                      <td style={{ textAlign: "right" }}>{margenTexto(c.margenPct)}</td>
                      <td style={{ textAlign: "right" }}>
                        {c.anterior ? `${v.monto} (${v.pct})` : "—"}
                      </td>
                      <td>
                        <Link
                          href={hrefDetallePyl(c.id, f)}
                          className="studio-btn studio-btn-ghost studio-btn-xs"
                        >
                          Ver detalle →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td>{resultado.contenedores.reduce((s, c) => s + c.embarques.length, 0)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.ingresosUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.costosUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.utilidadUsd)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{margenTexto(t.margenPct)}</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>
                    {t.variacionUtilidad ? `${varUtil.monto} (${varUtil.pct})` : "—"}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {(t.sinTasaIngresos > 0 || t.sinTasaCostos > 0) && (
          <Aviso tono="atencion" compacto>
            Documentos fuera de los totales por falta de tasa: {t.sinTasaIngresos} factura(s) y{" "}
            {t.sinTasaCostos} costo(s). Entran al detalle marcados como “Sin tasa”.
          </Aviso>
        )}
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
        <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
          Gasto externo mensual (no atribuible a contenedor)
        </h2>
        <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 12.5px/1.4 var(--f-sans)" }}>
          Gastos con ámbito externo (oficina/bodega y overhead). Se separan del margen de cada
          contenedor para que veas cuánto deja cada contenedor y cuánto es tu gasto no contenedor.
        </p>
        {resultado.gastosExternos.length === 0 ? (
          <EmptyState
            title="Sin gasto externo en el período"
            description="No hay gastos de ámbito externo registrados en el rango elegido."
          />
        ) : (
          <>
            <div
              role="region"
              aria-label="Gasto externo mensual"
              tabIndex={0}
              style={{ overflowX: "auto", maxWidth: "100%" }}
            >
              <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                <thead>
                  <tr>
                    <th scope="col">Mes</th>
                    <th scope="col" style={{ textAlign: "right" }}>Gastos</th>
                    <th scope="col" style={{ textAlign: "right" }}>Total</th>
                    <th scope="col" style={{ textAlign: "right" }}>Sin tasa</th>
                    <th scope="col">Categorías</th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.gastosExternos.map((m) => (
                    <tr key={m.mes}>
                      <th scope="row">{m.mes}</th>
                      <td style={{ textAlign: "right" }}>{m.count}</td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(m.totalUsd)}</td>
                      <td style={{ textAlign: "right" }}>{m.sinTasa}</td>
                      <td>
                        {m.porCategoria.length === 0
                          ? "—"
                          : m.porCategoria
                              .map((c) => `${c.label}: ${fmt(c.totalUsd)}`)
                              .join(" · ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Total</th>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>{t.gastoExternoCount}</td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(t.gastoExternoUsd)}</td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>{t.gastoExternoSinTasa}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
            <details>
              <summary>Ver documentos del gasto externo ({t.gastoExternoCount})</summary>
              <div
                role="region"
                aria-label="Documentos de gasto externo"
                tabIndex={0}
                style={{ overflowX: "auto", maxWidth: "100%", marginTop: "var(--s-2)" }}
              >
                <table className="studio-table" style={{ width: "100%", textAlign: "left" }}>
                  <thead>
                    <tr>
                      <th scope="col">Mes</th>
                      <th scope="col">Fecha</th>
                      <th scope="col">Gasto</th>
                      <th scope="col">Categoría</th>
                      <th scope="col" style={{ textAlign: "right" }}>Monto</th>
                      <th scope="col">Asiento</th>
                      <th scope="col">Origen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultado.gastosExternos.flatMap((m) =>
                      m.documentos.map((d) => {
                        const asientoHref = hrefAsientoFiltrado(d.asientoId, f, volver);
                        return (
                          <tr key={`${m.mes}-${d.id}`}>
                            <td>{d.fecha?.slice(0, 7) ?? m.mes}</td>
                            <td>{d.fecha ?? "—"}</td>
                            <td>
                              {d.codigo}
                              {d.sinTasa && <> <Badge tone="warning" size="xs">Sin tasa</Badge></>}
                            </td>
                            <td>{d.detalle}</td>
                            <td style={{ textAlign: "right" }}>
                              {d.sinTasa ? `${d.monedaOriginal} ${d.montoOriginal.toFixed(2)}` : fmt(d.montoAtribuidoUsd)}
                            </td>
                            <td>
                              {asientoHref ? (
                                <Link href={asientoHref}>{d.asientoCodigo ?? "Ver asiento"}</Link>
                              ) : "Sin asiento"}
                            </td>
                            <td>
                              <Link href={d.origenHref}>{d.origenLabel}</Link>
                            </td>
                          </tr>
                        );
                      }),
                    )}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </section>

      <p style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
        Enlaces con filtros: los detalles y el asiento conservan este rango, cliente, contenedor y
        moneda. Actividad actual: {hrefConFiltros("/studio/reportes/pl-contenedor", f)}
      </p>
    </div>
  );
}
