"use client";

/**
 * SDD-0757 · Posición IVA del período en el Módulo Reportes.
 *
 * Reutiliza la clasificación fiscal ya publicada; la pantalla, el CSV y el PDF
 * salen del mismo resultado puro. Conserva la base V1 (sin normalizar monedas,
 * compras sin IVA discriminado, retenciones en 0) y lo dice en voz alta.
 */

import { useMemo } from "react";
import Link from "next/link";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { EmptyState } from "@/app/studio/_components/ui/EmptyState";
import { KpiCard } from "@/app/studio/_components/ui/KpiCard";
import { buildPosicionIvaCsv } from "@/lib/studio/reports/contables/export";
import {
  hrefPdfPosicionIva,
  NOTA_BASE_POSICION_IVA,
  NOTA_RETENCIONES_IVA,
  type PosicionIvaReporte,
} from "@/lib/studio/reports/contables/iva";
import { formatearMontoReporte } from "@/lib/studio/reports/contables/types";
import { FiltrosEstadosReportes } from "../../_components/FiltrosEstadosReportes";

export function PosicionIvaView({ resultado }: { resultado: PosicionIvaReporte }) {
  const f = resultado.filtros;
  const csv = useMemo(() => buildPosicionIvaCsv(resultado), [resultado]);
  const pdfHref = hrefPdfPosicionIva(f);
  const fmt = (n: number | null | undefined) =>
    formatearMontoReporte(n, "USD", null);

  if (resultado.salesRows === 0 && resultado.purchaseRows === 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
        <Link
          href="/studio/reportes?cat=mod&rep=posicion-iva"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          ← Reportes
        </Link>
        <header>
          <span className="studio-eyebrow">Módulo Reportes · Contabilidad operativa</span>
          <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
            Posición IVA
          </h1>
        </header>
        <FiltrosEstadosReportes
          key={`${f.desde}|${f.hasta}`}
          action="/studio/reportes/posicion-iva"
          modo="periodo"
          desde={f.desde}
          hasta={f.hasta}
          etiquetaHasta="Hasta"
          moneda="USD"
          tasa={null}
          csv={csv}
          pdfHref={pdfHref}
          ocultarMoneda
        />
        <EmptyState
          eyebrow="Posición IVA"
          title="Sin operaciones en el período"
          description="Cuando haya facturas de venta emitidas o compras registradas en el rango, vas a ver acá el débito y crédito fiscal, la cuota tributaria y el IVA a pagar o el excedente a favor."
        />
      </div>
    );
  }

  const aPagar = resultado.aPagar > 0;
  const outcomeValue = aPagar ? resultado.aPagar : resultado.excedente;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-4)", minWidth: 0 }}>
      <Link
        href="/studio/reportes?cat=mod&rep=posicion-iva"
        className="studio-btn studio-btn-ghost studio-btn-sm"
        style={{ alignSelf: "flex-start" }}
      >
        ← Reportes
      </Link>
      <header>
        <span className="studio-eyebrow">Módulo Reportes · Contabilidad operativa</span>
        <h1 className="studio-display" style={{ margin: "var(--s-2) 0" }}>
          Posición IVA
        </h1>
        <p style={{ color: "var(--ink-soft)", margin: 0, maxWidth: "78ch" }}>
          Débito fiscal de ventas y crédito fiscal de compras del período, cuota
          tributaria, bases y resultado a pagar o excedente a favor. V1 no
          normaliza monedas y las compras todavía no discriminan IVA.
        </p>
      </header>

      <FiltrosEstadosReportes
        key={`${f.desde}|${f.hasta}`}
        action="/studio/reportes/posicion-iva"
        modo="periodo"
        desde={f.desde}
        hasta={f.hasta}
        etiquetaHasta="Hasta"
        moneda="USD"
        tasa={null}
        csv={csv}
        pdfHref={pdfHref}
        ocultarMoneda
      />

      <Aviso tono="info" compacto>
        {NOTA_BASE_POSICION_IVA}
      </Aviso>
      {resultado.advertencias.map((a) => (
        <Aviso key={a} tono="atencion" compacto>{a}</Aviso>
      ))}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))",
          gap: "var(--s-3)",
        }}
      >
        <KpiCard value={fmt(resultado.debito)} label="Débito fiscal" sub="IVA en ventas" />
        <KpiCard value={fmt(resultado.credito)} label="Crédito fiscal" sub="IVA en compras" />
        <KpiCard value={fmt(resultado.cuota)} label="Cuota tributaria" sub="débito − crédito" />
        <KpiCard
          value={fmt(outcomeValue)}
          label={aPagar ? "IVA a pagar" : "Excedente a favor"}
          sub={aPagar ? "luego de retenciones" : "crédito trasladable"}
        />
      </div>

      <section
        aria-label="Resumen de la posición IVA"
        style={{
          border: "1px solid var(--border)",
          borderRadius: "var(--r-lg)",
          background: "var(--bg-surface)",
          padding: "var(--s-4)",
          display: "flex",
          flexDirection: "column",
          gap: "var(--s-3)",
          maxWidth: 760,
        }}
      >
        <h2 style={{ margin: 0, font: "900 18px/1.2 var(--f-display)" }}>
          Resumen del período
        </h2>
        <p style={{ font: "500 12.5px/1.6 var(--f-sans)", color: "var(--ink)", margin: 0 }}>
          En el período <strong style={{ fontWeight: 700 }}>{f.desde} → {f.hasta}</strong> el
          débito fiscal (IVA cobrado en ventas) es{" "}
          <strong style={{ fontWeight: 700 }}>{fmt(resultado.debito)}</strong> y el crédito fiscal
          (IVA soportado en compras) es <strong style={{ fontWeight: 700 }}>{fmt(resultado.credito)}</strong>.
          La cuota tributaria resultante es <strong style={{ fontWeight: 700 }}>{fmt(resultado.cuota)}</strong>
          {aPagar
            ? <>, con <strong style={{ fontWeight: 700 }}>{fmt(resultado.aPagar)}</strong> a pagar.</>
            : <>, con <strong style={{ fontWeight: 700 }}>{fmt(resultado.excedente)}</strong> de excedente a favor.</>}
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 160px), 1fr))",
            gap: "var(--s-3)",
          }}
        >
          <MiniStat label="Base gravada" value={fmt(resultado.baseGravada)} />
          <MiniStat label="Base no gravada" value={fmt(resultado.baseNoGravada)} sub="exenta + tasa cero" />
          <MiniStat label="Facturas de venta" value={String(resultado.salesRows)} />
          <MiniStat label="Compras" value={String(resultado.purchaseRows)} />
        </div>

        <Link
          href="/studio/fiscal"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          style={{ alignSelf: "flex-start" }}
        >
          Ver libros fiscales completos
        </Link>
      </section>

      <p style={{ font: "500 11.5px/1.5 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
        {NOTA_RETENCIONES_IVA}
      </p>
      {resultado.currencies.length > 0 && (
        <p style={{ font: "500 11.5px/1.5 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
          Monedas presentes en el período: {resultado.currencies.join(", ")}.
        </p>
      )}
    </div>
  );
}

function MiniStat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div
      style={{
        padding: "12px 14px",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-md)",
        background: "var(--bg-elevated)",
      }}
    >
      <div
        style={{
          font: "600 10.5px/1 var(--f-sans)",
          color: "var(--ink-soft)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
        }}
      >
        {label}
      </div>
      <div style={{ font: "800 15px/1 var(--f-mono)", color: "var(--ink)", marginTop: 7 }}>
        {value}
      </div>
      {sub && (
        <div style={{ font: "500 10.5px/1 var(--f-sans)", color: "var(--ink-soft)", marginTop: 5 }}>
          {sub}
        </div>
      )}
    </div>
  );
}
