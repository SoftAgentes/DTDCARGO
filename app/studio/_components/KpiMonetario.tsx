import type { ReactNode } from "react";
import { KpiCard, type KpiStatus } from "./ui/KpiCard";
import { formatoImportePantalla } from "@/lib/shared/importe-pantalla";
import type { ResumenMonetarioPantalla } from "@/lib/shared/resumen-monetario-pantalla";

/** Composición de lectura, con detalle nativo operable por teclado y tacto. */
export function KpiMonetario({ label, resumen, sub, status, enLinea = false }: {
  label: string;
  resumen?: ResumenMonetarioPantalla;
  sub?: ReactNode;
  status?: KpiStatus;
  enLinea?: boolean;
}) {
  const completo = resumen != null && resumen.totalUsd !== null;
  const valor = completo ? formatoImportePantalla(resumen.totalUsd) : "—";
  const detalle = (
    <>
      {sub && <div>{sub}</div>}
      {!completo && <p>Importe no disponible como total completo.</p>}
      {resumen?.totalFueraDeRango && <p>El total supera el rango que conserva centavos exactos.</p>}
      {!completo && resumen?.parcialUsd != null && (
        <p>Subtotal parcial convertido a USD: {formatoImportePantalla(resumen.parcialUsd)}
          {" · "}{resumen.convertidos} de {cantidad(resumen.documentos, "documento")}.</p>
      )}
      <details>
        <summary aria-label={`Desglose por moneda de ${label}`} style={{ cursor: "pointer", paddingBlock: "var(--s-2)" }}>
          Desglose por moneda
        </summary>
        {resumen == null ? <p>Desglose no disponible.</p> : resumen.documentos === 0 ? (
          <p>Sin documentos en este indicador.</p>
        ) : (
          <dl>
            {resumen.grupos.map(grupo => (
              <div key={grupo.moneda} style={{ marginBlock: "var(--s-3)" }}>
                <dt style={{ fontWeight: 700 }}>{grupo.moneda}</dt>
                <dd style={{ margin: 0 }}>
                  {formatoImportePantalla(grupo.totalNativo, grupo.moneda, false, false)}
                  {grupo.totalNativo === null && grupo.parcialNativo != null && (
                    <div>Subtotal nativo parcial: {formatoImportePantalla(grupo.parcialNativo, grupo.moneda, false, false)}</div>
                  )}
                  <div>{cantidad(grupo.documentos, "documento")}</div>
                  {grupo.sinTasa > 0 && <div>{cantidad(grupo.sinTasa, "documento")} sin tasa disponible.</div>}
                  {grupo.importesNoDisponibles > 0 && <div>{cantidad(grupo.importesNoDisponibles, "importe")} sin dato válido.</div>}
                  {grupo.monedaNoAdmitida > 0 && <div>{cantidad(grupo.monedaNoAdmitida, "documento")} con moneda no admitida.</div>}
                  {grupo.fueraDeRango > 0 && <div>{cantidad(grupo.fueraDeRango, "importe")} fuera del rango de conversión.</div>}
                  {grupo.agregadoNativoFueraDeRango && <div>El agregado nativo está fuera del rango de presentación exacta.</div>}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </details>
    </>
  );
  if (enLinea) return (
    <section aria-label={`${label} · equivalente USD`} style={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <div style={{ font: "800 20px/1.3 var(--f-mono)" }}>{valor}</div>
      <div style={{ font: "500 12px/1.5 var(--f-sans)" }}>{detalle}</div>
    </section>
  );
  return <KpiCard
    label={`${label} · equivalente USD`}
    value={valor}
    sub={detalle}
    status={status}
    style={{ minWidth: 0, overflowWrap: "anywhere" }}
  />;
}

function cantidad(numero: number, nombre: string): string {
  return `${numero} ${nombre}${numero === 1 ? "" : "s"}`;
}
