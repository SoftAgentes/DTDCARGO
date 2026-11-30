import type { ReactNode } from "react";

/** Props para el control VISIBLE, nunca para un input hidden de serialización. */
export interface ControlCampo {
  id: string;
  required: boolean;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

/** SDD-0688 F8 · propuesta CMP-01. No gestiona valor, nombre, validación ni foco.
 * El consumidor debe pasar las props al control visible. NumericInput ya las
 * reenvía y suma su preview a aria-describedby; Campo no lo sustituye.
 */
export function Campo({ id, etiqueta, obligatorio = false, ayuda, error, children }: {
  id: string;
  etiqueta: string;
  obligatorio?: boolean;
  ayuda?: string;
  error?: string;
  children: (control: ControlCampo) => ReactNode;
}) {
  const descripcion = [ayuda ? `${id}-ayuda` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label className="studio-label" htmlFor={id}>
        {etiqueta}<span style={{ color: "var(--ink-soft)" }}>{obligatorio ? " *" : " (opcional)"}</span>
      </label>
      {children({ id, required: obligatorio, ...(error ? { "aria-invalid": true as const } : {}), ...(descripcion ? { "aria-describedby": descripcion } : {}) })}
      {ayuda && <p id={`${id}-ayuda`} style={{ font: "500 11px/1.3 var(--f-sans)", color: "var(--ink-soft)", margin: "var(--s-1) 0 0" }}>{ayuda}</p>}
      {error && <CampoError id={`${id}-error`} msg={error} />}
    </div>
  );
}

export function CampoError({ msg, id }: { msg: string; id?: string }) {
  return <p id={id} style={{ font: "500 11px/1.3 var(--f-sans)", color: "var(--danger)", margin: "var(--s-1) 0 0" }}>{msg}</p>;
}
