"use client";

import { useEffect, useRef } from "react";
import { fmtNumeroPantalla } from "@/lib/shared/cifras";
import { leerNumeroGasto } from "../entrada-gasto";

/** Conserva texto humano, muestra lo entendido y transporta solo decimal canónico. */
export function CampoNumeroGasto({ id, name, value, onChange, grande = false, ariaDescribedBy }: {
  id: string; name: "amount" | "fx_rate"; value: string;
  onChange: (value: string) => void; grande?: boolean; ariaDescribedBy?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const numero = leerNumeroGasto(value, name);
  const error = !numero.ok ? numero.mensaje : numero.valor <= 0 ? "Escribe un número mayor que cero." : "";
  useEffect(() => { input.current?.setCustomValidity(error); }, [error]);
  return <>
    <input ref={input} id={id} type="text" inputMode="decimal" required
      value={value} onChange={event => onChange(event.target.value)}
      placeholder="0,00" aria-invalid={value !== "" && !!error}
      aria-describedby={[`${id}-numero`, ariaDescribedBy].filter(Boolean).join(" ")} className="studio-input studio-input-mono"
      style={{ width: "100%", height: grande ? 52 : 48, fontSize: grande ? 22 : 18, textAlign: "right", paddingRight: 14 }} />
    <input type="hidden" name={name} value={numero.ok && !error ? numero.canonico : ""} />
    <span id={`${id}-numero`} role={value && error ? "alert" : undefined} style={{ display: "block", marginTop: 4 }}>
      {value && error ? error : numero.ok ? `= ${fmtNumeroPantalla(numero.valor, { minimumFractionDigits: 2, maximumFractionDigits: name === "amount" ? 2 : 8 })}` : ""}
    </span>
  </>;
}
