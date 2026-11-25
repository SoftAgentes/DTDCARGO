"use client";

import { createContext, Suspense, use, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { EsqueletoOperacion, type FormaCarga } from "./EsqueletoOperacion";

type Espera = { promise: Promise<void>; forma: FormaCarga };
type Control = { iniciar: (forma: FormaCarga, frame: number, duracion: number) => void };
const Contexto = createContext<Control | null>(null);

/** Solo retiene presentación cuando un fallback está a punto de pintarse.
 * Las lecturas y RSC continúan; el shell y los slots quedan fuera del límite.
 */
export function PresentacionCarga({ children }: { children: ReactNode }) {
  const [espera, setEspera] = useState<Espera | null>(null);
  const activa = useRef<{ frame: number; resolver: () => void } | null>(null);
  const iniciar = useCallback((forma: FormaCarga, primerFrame: number, duracion: number) => {
    if (activa.current) return;
    let resolver!: () => void;
    const promise = new Promise<void>(resolve => { resolver = resolve; });
    const control = { frame: 0, resolver };
    activa.current = control;
    const completar = (frame: number) => {
      if (frame - primerFrame < duracion) {
        control.frame = requestAnimationFrame(completar);
        return;
      }
      activa.current = null;
      resolver();
    };
    control.frame = requestAnimationFrame(completar);
    setEspera({ promise, forma });
  }, []);
  useEffect(() => () => {
    if (activa.current) {
      cancelAnimationFrame(activa.current.frame);
      activa.current.resolver();
      activa.current = null;
    }
  }, []);
  const control = useMemo(() => ({ iniciar }), [iniciar]);
  return (
    <Contexto.Provider value={control}>
      <Suspense fallback={espera ? <EsqueletoOperacion forma={espera.forma} /> : null}>
        <Contenido espera={espera}>{children}</Contenido>
      </Suspense>
    </Contexto.Provider>
  );
}

function Contenido({ espera, children }: { espera: Espera | null; children: ReactNode }) {
  if (espera) use(espera.promise);
  return children;
}

/** SSR y montaje oculto no cuentan como exposición visual. */
export function CargaVisible({ forma }: { forma: FormaCarga }) {
  const control = useContext(Contexto);
  const [pintada, setPintada] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (pintada) return;
    let frame = 0;
    function mostrar(time: number) {
      const node = ref.current;
      if (!node || !control) return;
      // Una carga en un árbol oculto o en pestaña oculta no inicia el mínimo.
      if (document.visibilityState !== "visible" || !node.parentElement?.getClientRects().length) {
        frame = requestAnimationFrame(mostrar);
        return;
      }
      const token = getComputedStyle(node).getPropertyValue("--dur").trim();
      const duracion = parseFloat(token) * (token.endsWith("ms") ? 1 : 1000);
      if (!Number.isFinite(duracion)) return;
      flushSync(() => {
        setPintada(true);
        control?.iniciar(forma, time, duracion);
      });
    }
    frame = requestAnimationFrame(mostrar);
    return () => cancelAnimationFrame(frame);
  }, [control, forma, pintada]);
  return <div ref={ref} hidden={!pintada} data-loading-mounted={forma}><EsqueletoOperacion forma={forma} /></div>;
}
