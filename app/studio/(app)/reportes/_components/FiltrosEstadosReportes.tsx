"use client";

/**
 * SDD-0748 · Barra de filtros de los estados financieros de Fase 2A
 * (estado de resultados, balance general y balance de comprobación).
 *
 * Fechas con `DateField` (atajos QBO), tasa con `NumericInput modo="tasa"` y
 * navegación por URL para conservar los filtros en el drill-down, el CSV y el
 * PDF. Fechas inválidas, rango invertido o comparativo no anterior al corte se
 * explican y no navegan; el servidor valida de nuevo.
 */

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DateField } from "@/app/studio/_components/ui/DateField";
import { NumericInput } from "@/app/studio/_components/ui/NumericInput";
import { ActionButton } from "@/app/studio/_components/ui/ActionButton";
import { downloadTextFile } from "@/app/studio/_components/ui/download";
import { Icon } from "@/app/studio/_components/icons";
import {
  MONEDAS_REPORTE,
  type MonedaReporte,
} from "@/lib/studio/reports/contables/types";

export function FiltrosEstadosReportes({
  action,
  modo,
  desde,
  hasta,
  comparar,
  etiquetaHasta,
  etiquetaComparar = "Comparar contra (corte anterior)",
  compararOpcional = false,
  moneda,
  tasa,
  csv,
  pdfHref,
  ocultarMoneda = false,
}: {
  action: string;
  modo: "periodo" | "corte";
  desde?: string;
  hasta: string;
  comparar?: string | null;
  etiquetaHasta: string;
  etiquetaComparar?: string;
  compararOpcional?: boolean;
  moneda: MonedaReporte;
  tasa: number | null;
  csv?: { filename: string; content: string } | null;
  pdfHref: string;
  /** Reportes que no normalizan monedas (Posición IVA): no ofrecen tasa. */
  ocultarMoneda?: boolean;
}) {
  const id = useId();
  const router = useRouter();
  const [desdeValor, setDesdeValor] = useState(desde ?? "");
  const [hastaValor, setHastaValor] = useState(hasta);
  const [compararValor, setCompararValor] = useState(comparar ?? "");
  const [monedaValor, setMonedaValor] = useState<MonedaReporte>(moneda);
  const [tasaValor, setTasaValor] = useState<number | null>(tasa);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  const aplicar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (modo === "periodo") {
      if (!desdeValor || !hastaValor) {
        setErrorLocal("Completa las fechas desde y hasta.");
        return;
      }
      if (desdeValor > hastaValor) {
        setErrorLocal("La fecha desde no puede ser posterior a la fecha hasta.");
        return;
      }
    } else {
      if (!hastaValor) {
        setErrorLocal("Indica la fecha de corte.");
        return;
      }
      if (!compararOpcional && !compararValor) {
        setErrorLocal("Indica la fecha del corte comparativo.");
        return;
      }
      if (compararValor && compararValor >= hastaValor) {
        setErrorLocal("El corte comparativo debe ser anterior a la fecha de corte.");
        return;
      }
    }
    if (
      !ocultarMoneda &&
      monedaValor !== "USD" &&
      !(typeof tasaValor === "number" && Number.isFinite(tasaValor) && tasaValor > 0)
    ) {
      setErrorLocal(`Indica una tasa explícita mayor que 0 para mostrar en ${monedaValor}.`);
      return;
    }
    setErrorLocal(null);
    const sp = new URLSearchParams();
    if (modo === "periodo") {
      sp.set("desde", desdeValor);
      sp.set("hasta", hastaValor);
    } else {
      sp.set("corte", hastaValor);
      if (compararValor) sp.set("comparar", compararValor);
    }
    if (!ocultarMoneda && monedaValor !== "USD") {
      sp.set("moneda", monedaValor);
      sp.set("tasa", String(tasaValor));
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
      {modo === "periodo" && (
        <div style={{ display: "grid", gap: 4 }}>
          <label className="studio-label" htmlFor={`${id}-desde`}>Desde</label>
          <DateField
            id={`${id}-desde`}
            value={desdeValor}
            onChange={setDesdeValor}
            required
            aria-label="Período desde"
          />
        </div>
      )}
      <div style={{ display: "grid", gap: 4 }}>
        <label className="studio-label" htmlFor={`${id}-hasta`}>{etiquetaHasta}</label>
        <DateField
          id={`${id}-hasta`}
          value={hastaValor}
          onChange={setHastaValor}
          required
          aria-label={etiquetaHasta}
        />
      </div>
      {modo === "corte" && (
        <div style={{ display: "grid", gap: 4 }}>
          <label className="studio-label" htmlFor={`${id}-comparar`}>{etiquetaComparar}</label>
          <DateField
            id={`${id}-comparar`}
            value={compararValor}
            onChange={setCompararValor}
            required={!compararOpcional}
            aria-label={etiquetaComparar}
          />
        </div>
      )}
      {!ocultarMoneda && (
        <div style={{ display: "grid", gap: 4, minWidth: 190 }}>
          <label className="studio-label" htmlFor={`${id}-moneda`}>Moneda</label>
          <select
            id={`${id}-moneda`}
            className="studio-input"
            value={monedaValor}
            onChange={(e) => {
              const m = e.target.value as MonedaReporte;
              setMonedaValor(m);
              if (m === "USD") setTasaValor(null);
            }}
          >
            {MONEDAS_REPORTE.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>
      )}
      {!ocultarMoneda && monedaValor !== "USD" && (
        <div style={{ display: "grid", gap: 4, minWidth: 170 }}>
          <label className="studio-label" htmlFor={`${id}-tasa`}>
            Tasa explícita ({monedaValor} / USD)
          </label>
          <NumericInput
            id={`${id}-tasa`}
            type="decimal"
            modo="tasa"
            value={tasaValor}
            onChange={setTasaValor}
            required
            min={0}
            aria-label={`Tasa explícita ${monedaValor} por USD`}
          />
        </div>
      )}
      <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap", marginLeft: "auto" }}>
        <button type="submit" className="studio-btn studio-btn-primary studio-btn-sm">
          Aplicar filtros
        </button>
        <Link href={action} className="studio-btn studio-btn-ghost studio-btn-sm">
          Limpiar
        </Link>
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
        <p
          role="alert"
          style={{
            width: "100%",
            margin: 0,
            color: "var(--danger)",
            font: "600 12px/1.4 var(--f-sans)",
          }}
        >
          {errorLocal}
        </p>
      )}
    </form>
  );
}
