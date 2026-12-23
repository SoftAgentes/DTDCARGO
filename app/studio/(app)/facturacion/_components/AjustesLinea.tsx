"use client";

import { tramoAplicado } from "@/lib/studio/tarifa-volumen";
import { NumericInput } from "@/app/studio/_components/ui/NumericInput";
import { descuentoDeGrupo, type DraftInvoiceLine, type InvoiceCurrency } from "@/lib/studio/invoice-types";
import { cantidadPorCarga, type CargaNota } from "@/lib/studio/carga-nota";
import { fmtMontoEnMoneda } from "@/lib/studio/montos-por-moneda";
import { fmtNumero } from "@/lib/shared/cifras";

export function AjustesLinea({ filas, indice, moneda, carga, bloqueado, cambiar }: {
  filas: DraftInvoiceLine[];
  indice: number;
  moneda: InvoiceCurrency;
  carga?: CargaNota;
  bloqueado: boolean;
  cambiar: (patch: Partial<DraftInvoiceLine>) => void;
}) {
  const linea = filas[indice];
  const { cierre } = linea;
  if (!linea.desc) return null;
  const n = indice + 1;
  const formato = (v: number) => fmtMontoEnMoneda(v, moneda);
  const importe = (l: DraftInvoiceLine) => Number(l.qty) * Number(l.unitPrice);
  let inicio = indice;
  while (cierre && inicio > 0 && !filas[inicio - 1].cierre) inicio--;
  const bruto = filas.slice(inicio, n).reduce((v, l) => v + importe(l), 0);
  const descuento = cierre && cierre.tipo !== "subtotal" ? descuentoDeGrupo(bruto, cierre) : 0;
  const medida = cantidadPorCarga(linea.unit, linea.shipmentCode, carga);
  const tramo = linea.tarifaVolumen?.tramos.length ? tramoAplicado(linea.tarifaVolumen, Number(linea.qty)) : null;
  // SDD-0726 / SDD-0740 · con ajuste se anuncia el precio manual, no la tarifa como
  // si estuviera activa; se ve también en líneas libres y cuando la línea cierra un grupo.
  const etiquetaTarifa = linea.precioManual
    ? "Precio ajustado"
    : tramo
      ? `${tramo.desde ? `Desde ${fmtNumero(tramo.desde, { max: 4 })} m³` : "Tarifa base"} · ${formato(tramo.precio)}/m³`
      : null;
  const control = "studio-btn studio-btn-ghost studio-btn-xs";
  return (
    <div style={{ gridColumn: "1 / -1", display: "grid", gap: "var(--s-2)", font: "600 var(--t-caption)/1.4 var(--f-sans)" }}>
      {(!cierre || linea.carga || linea.precioManual || tramo || inicio !== indice || (medida != null && medida !== Number(linea.qty))) && (
      <div style={{ display: "flex", alignItems: "center", gap: "var(--s-2)", flexWrap: "wrap" }}>
        {linea.carga && <span style={{ color: "var(--ink-soft)" }}>{linea.carga}</span>}
        {etiquetaTarifa && <span aria-live="polite" style={{ color: "var(--accion-text)", fontWeight: 700 }}>
          {etiquetaTarifa}
        </span>}
        {medida != null && medida !== Number(linea.qty) && (
          <button type="button" className={control} disabled={bloqueado}
            onClick={() => cambiar({ qty: String(medida), carga: "Carga del cliente" })}>
            Usar {fmtNumero(medida, { max: 4 })} {linea.unit}
          </button>
        )}
        {!cierre && (
          <>
            <button type="button" className={control} disabled={bloqueado}
              aria-label={`Subtotal hasta la línea ${n}`} onClick={() => cambiar({ cierre: { tipo: "subtotal" } })}>
              + Subtotal
            </button>
            <button type="button" className={control} disabled={bloqueado}
              aria-label={`Descuento hasta la línea ${n}`} onClick={() => cambiar({ cierre: { tipo: "porcentaje", valor: 0 } })}>
              + Descuento
            </button>
          </>
        )}
        {(!cierre || inicio !== indice) &&
          <span style={{ marginLeft: "auto", fontFamily: "var(--f-mono)" }}>{formato(importe(linea))}</span>}
      </div>
      )}
      {cierre && (
        <div style={{ background: "var(--bg-elevated)", borderRadius: "var(--r-md)", padding: "var(--s-3)",
          display: "flex", gap: "var(--s-2)", alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ flex: "1 1 150px" }}>
            {inicio === indice ? `Subtotal de línea ${n}` : `Subtotal de líneas ${inicio + 1}–${n}`}
            <strong style={{ display: "block" }}>{formato(bruto)}</strong>
          </span>
          <select aria-label={`Ajuste de grupo ${n}`} className="studio-input" disabled={bloqueado}
            style={{ width: "auto", maxWidth: "100%" }} value={cierre.tipo} onChange={e => {
              const tipo = e.target.value;
              cambiar({ cierre: tipo === "subtotal" ? { tipo } : { tipo: tipo === "fijo" ? "fijo" : "porcentaje", valor: 0 } });
            }}>
            <option value="subtotal">Solo subtotal</option>
            <option value="porcentaje">Descuento %</option>
            <option value="fijo">Descuento {moneda}</option>
          </select>
          {cierre.tipo !== "subtotal" && (
            <div style={{ flex: "0 1 120px" }}>
              <NumericInput key={cierre.tipo} {...(cierre.tipo === "fijo" ? { type: "currency" as const, currency: moneda }
                  : { type: "decimal" as const, modo: "porcentaje" as const, unit: "%" })}
                decimales={2} min={0} max={cierre.tipo === "fijo" ? undefined : 100} disabled={bloqueado}
                aria-label={`Valor del descuento ${n}`} value={cierre.valor || null}
                onChange={valor => cambiar({ cierre: { ...cierre, valor: valor ?? 0 } })} />
            </div>
          )}
          <button type="button" className={control} disabled={bloqueado} aria-label={`Quitar ajuste ${n}`}
            onClick={() => cambiar({ cierre: undefined })}>Quitar</button>
          {cierre.tipo !== "subtotal" && <span style={{ flexBasis: "100%", textAlign: "right" }} aria-live="polite">
            {descuento > 0 ? `Descuento −${formato(descuento)} · Neto ${formato(bruto - descuento)}` :
              "Indica un descuento positivo que no exceda el subtotal."}
          </span>}
        </div>
      )}
    </div>
  );
}
