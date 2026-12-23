"use client";

/**
 * SDD-0750 · Barra de filtros de los libros contables (libro mayor y libro
 * diario). Fechas con `DateField`, tasa con `NumericInput modo="tasa"`, cuenta
 * y origen por URL, y exportación CSV/PDF con los mismos filtros.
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
  type OpcionFiltro,
} from "@/lib/studio/reports/contables/types";
import type { FiltrosDiario, FiltrosLibroMayor } from "@/lib/studio/reports/contables/libros";

export function FiltrosLibrosReportes({
  action,
  modo,
  filtros,
  opciones,
  csv,
  pdfHref,
}: {
  action: string;
  modo: "mayor" | "diario";
  filtros: FiltrosLibroMayor | FiltrosDiario;
  opciones: { cuentas: OpcionFiltro[]; origenes?: OpcionFiltro[] };
  csv?: { filename: string; content: string } | null;
  pdfHref: string | null;
}) {
  const id = useId();
  const router = useRouter();
  const filtrosMayor = modo === "mayor" ? (filtros as FiltrosLibroMayor) : null;
  const filtrosDiario = modo === "diario" ? (filtros as FiltrosDiario) : null;
  const [desde, setDesde] = useState(filtros.desde);
  const [hasta, setHasta] = useState(filtros.hasta);
  const [cuenta, setCuenta] = useState(
    filtrosMayor ? (filtrosMayor.cuentaId ?? "") : (filtrosDiario?.cuenta ?? ""),
  );
  const [origen, setOrigen] = useState(filtrosDiario?.origen ?? "");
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
    if (cuenta) sp.set("cuenta", cuenta);
    if (modo === "diario" && origen) sp.set("origen", origen);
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
      <div style={{ display: "grid", gap: 4, minWidth: 210 }}>
        <label className="studio-label" htmlFor={`${id}-cuenta`}>
          Cuenta
        </label>
        <select
          id={`${id}-cuenta`}
          className="studio-input"
          value={cuenta}
          onChange={(e) => setCuenta(e.target.value)}
        >
          <option value="">
            {modo === "mayor" ? "— Elige una cuenta —" : "Todas"}
          </option>
          {opciones.cuentas.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      {modo === "diario" && (
        <div style={{ display: "grid", gap: 4, minWidth: 190 }}>
          <label className="studio-label" htmlFor={`${id}-origen`}>
            Origen / tipo de documento
          </label>
          <select
            id={`${id}-origen`}
            className="studio-input"
            value={origen}
            onChange={(e) => setOrigen(e.target.value)}
          >
            <option value="">Todos</option>
            {(opciones.origenes ?? []).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      )}
      <div style={{ display: "grid", gap: 4 }}>
        <label className="studio-label" htmlFor={`${id}-desde`}>
          Desde
        </label>
        <DateField
          id={`${id}-desde`}
          value={desde}
          onChange={setDesde}
          required
          aria-label="Período desde"
        />
      </div>
      <div style={{ display: "grid", gap: 4 }}>
        <label className="studio-label" htmlFor={`${id}-hasta`}>
          Hasta
        </label>
        <DateField
          id={`${id}-hasta`}
          value={hasta}
          onChange={setHasta}
          required
          aria-label="Período hasta"
        />
      </div>
      <div style={{ display: "grid", gap: 4, minWidth: 190 }}>
        <label className="studio-label" htmlFor={`${id}-moneda`}>
          Moneda
        </label>
        <select
          id={`${id}-moneda`}
          className="studio-input"
          value={moneda}
          onChange={(e) => {
            const m = e.target.value as MonedaReporte;
            setMoneda(m);
            if (m === "USD") setTasa(null);
          }}
        >
          {MONEDAS_REPORTE.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>
      {moneda !== "USD" && (
        <div style={{ display: "grid", gap: 4, minWidth: 170 }}>
          <label className="studio-label" htmlFor={`${id}-tasa`}>
            Tasa explícita ({moneda} / USD)
          </label>
          <NumericInput
            id={`${id}-tasa`}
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
        {pdfHref ? (
          <a
            href={pdfHref}
            className="studio-btn studio-btn-ghost studio-btn-sm"
            target="_blank"
            rel="noreferrer"
          >
            Exportar PDF
          </a>
        ) : (
          <span
            className="studio-btn studio-btn-ghost studio-btn-sm"
            aria-disabled="true"
            title="Elige una cuenta para exportar el PDF"
            style={{ opacity: 0.55, pointerEvents: "none" }}
          >
            Exportar PDF
          </span>
        )}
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
