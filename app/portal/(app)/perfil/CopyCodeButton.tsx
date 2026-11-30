"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "@/components/Icon";
import { PortalFieldError } from "@/app/portal/_components/PortalFieldError";

/**
 * "Copiar código" del card TU CÓDIGO (Norte PortalProfile · SDD-0145). Copia el
 * Shipping Mark al portapapeles con feedback transitorio "Copiado" (1.8s, como
 * el Norte; el código sigue visible arriba, así que el toast no es el único
 * lugar donde está la información: AVS-01 v1.1, regla 8).
 *
 * SDD-0688 fase 10 (rescate de `49c5f6c19`): mientras copia muestra «Copiando…»
 * y no acepta un segundo clic; si el portapapeles está bloqueado o no existe,
 * avisa en línea y ofrece el código seleccionado para copiarlo a mano, en vez
 * de fallar en silencio. `key` por código: si cambia el Shipping Mark, el
 * estado vuelve a empezar.
 */
export function CopyCodeButton({ markbox }: { markbox: string }) {
  return <CopyCode key={markbox} markbox={markbox} />;
}

function CopyCode({ markbox }: { markbox: string }) {
  const [state, setState] = useState<"idle" | "pending" | "copied" | "manual">("idle");
  const waiting = useRef(false);
  const manual = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    if (state === "manual") { manual.current?.focus(); manual.current?.select(); }
  }, [state]);

  async function copy() {
    if (waiting.current) return;
    waiting.current = true;
    if (timer.current) clearTimeout(timer.current);
    setState("pending");
    try {
      await navigator.clipboard.writeText(markbox);
      setState("copied");
      timer.current = setTimeout(() => setState("idle"), 1800);
    } catch {
      setState("manual");
    } finally {
      waiting.current = false;
    }
  }

  return (
    <div>
      {state === "manual" ? (
        <div className="mt-4">
          <PortalFieldError nivel="formulario">
            No pudimos copiar el código. Selecciona el código y usa Ctrl+C o la opción Copiar de tu dispositivo.
          </PortalFieldError>
          <label className="mt-2 flex flex-col gap-1 text-[13px] font-semibold text-ink">
            Código para copiar manualmente
            <input
              ref={manual}
              readOnly
              value={markbox}
              onFocus={(event) => event.currentTarget.select()}
              className="h-11 w-full rounded-[10px] border border-grey-500 bg-white px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
            />
          </label>
        </div>
      ) : null}
      <button type="button" onClick={copy} disabled={state === "pending"} aria-busy={state === "pending"}
        className="btn btn-ghost mt-4 w-full inline-flex items-center justify-center gap-2">
        {/* role="status": el lector de pantalla anuncia el "Copiado" */}
        <span role="status" className="inline-flex items-center gap-2">
          {state === "copied" ? <><CheckIcon size={16} /> Copiado</> : state === "pending" ? "Copiando…" : "Copiar código"}
        </span>
      </button>
    </div>
  );
}
