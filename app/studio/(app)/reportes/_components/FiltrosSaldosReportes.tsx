"use client";

/**
 * SDD-0756 · Barra de filtros de Saldos por cliente y por proveedor.
 *
 * Fecha de corte y corte comparativo con `DateField` (atajos QBO), filtro de
 * cliente (Shipping Mark) o proveedor según el lado, contenedor, moneda y tasa
 * explícita con `NumericInput modo="tasa"`. Navega por URL para conservar los
 * filtros en el detalle, el CSV y el PDF. Fechas inválidas, comparativo no
 * anterior al corte o moneda sin tasa se explican y no navegan; el servidor
 * valida de nuevo.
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
import type {
  FiltrosSaldos,
  LadoSaldos,
  OpcionesSaldos,
} from "@/lib/studio/reports/contables/saldos";

export function FiltrosSaldosReportes({
  action,
  limpiarHref,
  lado,
  filtros,
  opciones,
  csv,
  pdfHref,
}: {
  action: string;
  limpiarHref?: string;
  lado: LadoSaldos;
  filtros: FiltrosSaldos;
  opciones: OpcionesSaldos;
  csv?: { filename: string; content: string } | null;
  pdfHref: string;
}) {
  const id = useId();
  const router = useRouter();
  const [corte, setCorte] = useState(filtros.corte);
  const [comparar, setComparar] = useState(filtros.corteAnterior);
  const [cliente, setCliente] = useState(filtros.cliente ?? "");
  const [proveedor, setProveedor] = useState(filtros.proveedor ?? "");
  const [contenedor, setContenedor] = useState(filtros.contenedor ?? "");
  const [moneda, setMoneda] = useState<MonedaReporte>(filtros.moneda);
  const [tasa, setTasa] = useState<number | null>(filtros.tasa);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  const aplicar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!corte) {
      setErrorLocal("Indica la fecha de corte.");
      return;
    }
    if (!comparar) {
      setErrorLocal("Indica la fecha del corte comparativo.");
      return;
    }
    if (comparar >= corte) {
      setErrorLocal("El corte comparativo debe ser anterior a la fecha de corte.");
      return;
    }
    if (moneda !== "USD" && !(typeof tasa === "number" && Number.isFinite(tasa) && tasa > 0)) {
      setErrorLocal(`Indica una tasa explícita mayor que 0 para mostrar en ${moneda}.`);
      return;
    }
    setErrorLocal(null);
    const sp = new URLSearchParams();
    sp.set("corte", corte);
    sp.set("comparar", comparar);
    if (lado === "cliente" && cliente) sp.set("cliente", cliente);
    if (lado === "proveedor" && proveedor) sp.set("proveedor", proveedor);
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
        <label className="studio-label" htmlFor={`${id}-corte`}>Fecha de corte</label>
        <DateField
          id={`${id}-corte`}
          value={corte}
          onChange={setCorte}
          required
          aria-label="Fecha de corte"
        />
      </div>
      <div style={{ display: "grid", gap: 4 }}>
        <label className="studio-label" htmlFor={`${id}-comparar`}>
          Comparar contra (corte anterior)
        </label>
        <DateField
          id={`${id}-comparar`}
          value={comparar}
          onChange={setComparar}
          required
          aria-label="Comparar contra (corte anterior)"
        />
      </div>
      {lado === "cliente" ? (
        <div style={{ display: "grid", gap: 4, minWidth: 190 }}>
          <label className="studio-label" htmlFor={`${id}-cliente`}>Cliente</label>
          <select
            id={`${id}-cliente`}
            className="studio-input"
            value={cliente}
            onChange={(e) => setCliente(e.target.value)}
          >
            <option value="">Todos</option>
            {opciones.clientes.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 4, minWidth: 190 }}>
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
      )}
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
        <Link href={limpiarHref ?? action} className="studio-btn studio-btn-ghost studio-btn-sm">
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
        <p role="alert" style={{ width: "100%", margin: 0, color: "var(--danger)", font: "600 12px/1.4 var(--f-sans)" }}>
          {errorLocal}
        </p>
      )}
    </form>
  );
}
