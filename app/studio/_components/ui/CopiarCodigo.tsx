"use client";

import { useEffect, useId, useRef, useState } from "react";

export type TipoCodigo = "factura" | "envío" | "Shipping Mark" | "contenedor";

/** Proposed F17: el caller entrega solo el literal que ya permite ver. */
export function CopiarCodigo({ codigo, tipo }: { codigo: string | null | undefined; tipo: TipoCodigo }) {
  if (!codigo?.trim()) return null;
  return <CopiaActual key={codigo} codigo={codigo} tipo={tipo} />;
}

function CopiaActual({ codigo, tipo }: { codigo: string; tipo: TipoCodigo }) {
  const [state, setState] = useState<"idle" | "pending" | "copied" | "manual">("idle");
  const busy = useRef(false);
  const attempt = useRef(0);
  const helpId = useId();
  useEffect(() => () => { attempt.current += 1; }, []);
  const copy = async () => {
    if (busy.current) return;
    busy.current = true;
    const current = ++attempt.current;
    setState("pending");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard no disponible");
      await navigator.clipboard.writeText(codigo);
      if (current === attempt.current) setState("copied");
    } catch {
      if (current === attempt.current) setState("manual");
    } finally {
      busy.current = false;
    }
  };
  return <span style={{ display: "inline-flex", alignItems: "center", flexWrap: "wrap", gap: "var(--s-2)", minWidth: 0, maxWidth: "100%" }}
    onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") e.stopPropagation(); }}>
    <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm" style={{ minHeight: 44, minWidth: 44 }} aria-label={`Copiar ${tipo}`}
      aria-disabled={state === "pending"} aria-busy={state === "pending"} aria-describedby={helpId} onClick={copy}>Copiar</button>
    <span id={helpId} role="status" aria-live="polite" style={{ font: "500 12px/1.4 var(--f-sans)", color: "var(--ink-soft)", overflowWrap: "anywhere" }}>
      {state === "copied" ? "Copiado" : state === "pending" ? "Copiando…" : state === "manual" ? "No se pudo copiar. Selecciona el código para copiarlo manualmente." : ""}
    </span>
    {state === "manual" && <input readOnly value={codigo} aria-label={`Código de ${tipo} para copiar manualmente`}
      onFocus={e => e.currentTarget.select()} style={{ minWidth: 0, width: "100%", font: "500 12px var(--f-mono)", userSelect: "text",
        color: "var(--ink)", background: "var(--bg-surface)", border: "1px solid var(--ctl-border)", borderRadius: "var(--r-sm)", padding: "var(--s-2)" }} />}
  </span>;
}
