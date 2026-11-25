"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "@/components/Icon";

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
        <div>
          <p role="alert">No pudimos copiar el código. Selecciona el código y usa Ctrl+C o la opción Copiar de tu dispositivo.</p>
          <label>Código para copiar manualmente
            <input ref={manual} readOnly value={markbox} onFocus={(event) => event.currentTarget.select()} />
          </label>
        </div>
      ) : null}
      <button type="button" onClick={copy} disabled={state === "pending"} aria-busy={state === "pending"}
        className="btn btn-ghost mt-4 w-full inline-flex items-center justify-center gap-2">
        <span role="status" className="inline-flex items-center gap-2">
          {state === "copied" ? <><CheckIcon size={16} /> Copiado</> : state === "pending" ? "Copiando…" : "Copiar código"}
        </span>
      </button>
    </div>
  );
}
