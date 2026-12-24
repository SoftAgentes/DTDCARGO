"use client";

/**
 * SDD-0754 · Barra de filtros de Compras por proveedor y Compras por producto
 * (Fase 4). Fechas con `DateField`, tasa con `NumericInput modo="tasa"`,
 * proveedor/producto/contenedor por URL y exportación CSV/PDF con los mismos
 * filtros.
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
import type { FiltrosCompras, OpcionesCompras } from "@/lib/studio/reports/contables/compras";

export function FiltrosComprasReportes({
  action,
  filtros,
  opciones,
  csv,
  pdfHref,
}: {
  action: string;
  filtros: FiltrosCompras;
  opciones: OpcionesCompras;
  csv?: { filename: string; content: string } | null;
  pdfHref: string;
}) {
  const id = useId();
  const router = useRouter();
  const [desde, setDesde] = useState(filtros.desde);
  const [hasta, setHasta] = useState(filtros.hasta);
  const [proveedor, setProveedor] = useState(filtros.proveedor ?? "");
  const [producto, setProducto] = useState(filtros.producto ?? "");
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
    if (proveedor) sp.set("proveedor", proveedor);
    if (producto) sp.set("producto", producto);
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
        <label className="studio-label" htmlFor={`${id}-desde`}>Desde</label>
        <DateField
          id={`${id}-desde`}
          value={desde}
          onChange={setDesde}
          required
          aria-label="Período desde"
        />
      </div>
      <div style={{ display: "grid", gap: 4 }}>
        <label className="studio-label" htmlFor={`${id}-hasta`}>Hasta</label>
        <DateField
          id={`${id}-hasta`}
          value={hasta}
          onChange={setHasta}
          required
          aria-label="Período hasta"
        />
      </div>
      <div style={{ display: "grid", gap: 4, minWidth: 180 }}>
        <label className="studio-label" htmlFor={`${id}-proveedor`}>Proveedor</label>
        <select
          id={`${id}-proveedor`}
          className="studio-input"
          value={proveedor}
          onChange={(e) => setProveedor(e.target.value)}
        >
          <option value="">Todos</option>
          {opciones.proveedores.map((p) => (
            <option key={p.value} value={p.value}>{p.label}</option>
          ))}
        </select>
      </div>
      <div style={{ display: "grid", gap: 4, minWidth: 180 }}>
        <label className="studio-label" htmlFor={`${id}-producto`}>Producto / servicio</label>
        <select
          id={`${id}-producto`}
          className="studio-input"
          value={producto}
          onChange={(e) => setProducto(e.target.value)}
        >
          <option value="">Todos</option>
          {opciones.productos.map((p) => (
            <option key={p.value} value={p.value}>{p.label}</option>
          ))}
        </select>
      </div>
      <div style={{ display: "grid", gap: 4, minWidth: 180 }}>
        <label className="studio-label" htmlFor={`${id}-contenedor`}>Contenedor</label>
        <select
          id={`${id}-contenedor`}
          className="studio-input"
          value={contenedor}
          onChange={(e) => setContenedor(e.target.value)}
        >
          <option value="">Todos</option>
          {opciones.contenedores.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </div>
      <div style={{ display: "grid", gap: 4, minWidth: 190 }}>
        <label className="studio-label" htmlFor={`${id}-moneda`}>Moneda</label>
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
            <option key={m.value} value={m.value}>{m.label}</option>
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
