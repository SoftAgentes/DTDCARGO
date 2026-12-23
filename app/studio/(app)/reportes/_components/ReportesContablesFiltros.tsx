"use client";

/**
 * SDD-0736 · Barra de filtros de los reportes contables (P&L por contenedor y
 * Aging). Fechas con DateField, tasa con NumericInput y navegación por URL para
 * que los filtros sobrevivan al drill-down y al refresh.
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DateField } from "@/app/studio/_components/ui/DateField";
import { NumericInput } from "@/app/studio/_components/ui/NumericInput";
import { ActionButton } from "@/app/studio/_components/ui/ActionButton";
import { downloadTextFile } from "@/app/studio/_components/ui/download";
import { Icon } from "@/app/studio/_components/icons";
import {
  MONEDAS_REPORTE,
  type FiltrosReporte,
  type MonedaReporte,
  type OpcionesReporte,
} from "@/lib/studio/reports/contables/types";

export function ReportesContablesFiltros({
  action,
  filtros,
  opciones,
  csv,
  pdfHref,
  etiquetaPeriodo = "Período",
  ocultarContenedor = false,
}: {
  action: string;
  filtros: FiltrosReporte;
  opciones: OpcionesReporte;
  csv?: { filename: string; content: string } | null;
  pdfHref: string;
  etiquetaPeriodo?: string;
  ocultarContenedor?: boolean;
}) {
  const router = useRouter();
  const [desde, setDesde] = useState(filtros.desde);
  const [hasta, setHasta] = useState(filtros.hasta);
  const [cliente, setCliente] = useState(filtros.cliente ?? "");
  const [contenedor, setContenedor] = useState(filtros.contenedor ?? "");
  const [moneda, setMoneda] = useState<MonedaReporte>(filtros.moneda);
  const [tasa, setTasa] = useState<number | null>(filtros.tasa);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  const aplicar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!desde || !hasta) {
      setErrorLocal("Completa las fechas desde y hasta.");
      return;
    }
    if (desde > hasta) {
      setErrorLocal("La fecha desde no puede ser posterior a la fecha hasta.");
      return;
    }
    if (moneda !== "USD" && !(typeof tasa === "number" && Number.isFinite(tasa) && tasa > 0)) {
      setErrorLocal(`Indica una tasa explícita mayor que 0 para mostrar en ${moneda}.`);
      return;
    }
    setErrorLocal(null);
    const sp = new URLSearchParams();
    sp.set("desde", desde);
    sp.set("hasta", hasta);
    if (cliente) sp.set("cliente", cliente);
    if (contenedor) sp.set("contenedor", contenedor);
    if (moneda !== "USD") {
      sp.set("moneda", moneda);
      sp.set("tasa", String(tasa));
    }
    router.push(`${action}?${sp.toString()}`);
  };

  return (
    <form
      onSubmit={aplicar}
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "flex-end",
        gap: "var(--s-3)",
        padding: "var(--s-4)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        background: "var(--bg-surface)",
        marginBottom: "var(--s-4)",
      }}
    >
      <div style={{ display: "grid", gap: 4 }}>
        <label className="studio-label" htmlFor="rc-desde">{etiquetaPeriodo} · desde</label>
        <DateField id="rc-desde" value={desde} onChange={setDesde} required aria-label={`${etiquetaPeriodo} desde`} />
      </div>
      <div style={{ display: "grid", gap: 4 }}>
        <label className="studio-label" htmlFor="rc-hasta">Hasta</label>
        <DateField id="rc-hasta" value={hasta} onChange={setHasta} required aria-label={`${etiquetaPeriodo} hasta`} />
      </div>
      <div style={{ display: "grid", gap: 4, minWidth: 180 }}>
        <label className="studio-label" htmlFor="rc-cliente">Cliente</label>
        <select id="rc-cliente" className="studio-input" value={cliente} onChange={(e) => setCliente(e.target.value)}>
          <option value="">Todos</option>
          {opciones.clientes.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </div>
      {!ocultarContenedor && (
        <div style={{ display: "grid", gap: 4, minWidth: 180 }}>
          <label className="studio-label" htmlFor="rc-contenedor">Contenedor</label>
          <select id="rc-contenedor" className="studio-input" value={contenedor} onChange={(e) => setContenedor(e.target.value)}>
            <option value="">Todos</option>
            {opciones.contenedores.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>
      )}
      <div style={{ display: "grid", gap: 4, minWidth: 190 }}>
        <label className="studio-label" htmlFor="rc-moneda">Moneda</label>
        <select
          id="rc-moneda"
          className="studio-input"
          value={moneda}
          onChange={(e) => {
            const m = e.target.value as MonedaReporte;
            setMoneda(m);
            if (m === "USD") setTasa(null);
          }}
        >
          {MONEDAS_REPORTE.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
      </div>
      {moneda !== "USD" && (
        <div style={{ display: "grid", gap: 4, minWidth: 170 }}>
          <label className="studio-label" htmlFor="rc-tasa">Tasa explícita ({moneda} / USD)</label>
          <NumericInput
            id="rc-tasa"
            type="decimal"
            modo="tasa"
            value={tasa}
            onChange={setTasa}
            required
            min={0}
            aria-label={`Tasa explícita ${moneda} por USD`}
          />
        </div>
      )}
      <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap", marginLeft: "auto" }}>
        <button type="submit" className="studio-btn studio-btn-primary studio-btn-sm">Aplicar filtros</button>
        <Link href={action} className="studio-btn studio-btn-ghost studio-btn-sm">Limpiar</Link>
        <ActionButton
          variant="ghost"
          size="sm"
          idleLabel="Exportar CSV"
          idleIcon={Icon.download(14)}
          successLabel="Descargado"
          successIcon={Icon.check(14)}
          disabled={!csv}
          title={csv ? "Descargar CSV con los filtros aplicados" : "No hay datos para exportar"}
          onAction={async () => {
            if (!csv) return { error: "No hay datos para exportar." };
            downloadTextFile(csv.filename, csv.content);
          }}
        />
        <a
          href={pdfHref}
          className="studio-btn studio-btn-ghost studio-btn-sm"
          target="_blank"
          rel="noreferrer"
        >
          Exportar PDF
        </a>
      </div>
      {errorLocal && (
        <p role="alert" style={{ width: "100%", margin: 0, color: "var(--danger)", font: "600 12px/1.4 var(--f-sans)" }}>
          {errorLocal}
        </p>
      )}
    </form>
  );
}
