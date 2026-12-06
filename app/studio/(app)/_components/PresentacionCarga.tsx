"use client";

import { Suspense, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { EsqueletoOperacion, type FormaCarga } from "./EsqueletoOperacion";

type Espera = { promise: Promise<void>; forma: FormaCarga };

/** Control de presentación fuera del fallback: React puede no hidratar un
 * fallback SSR pendiente. El ámbito observa únicamente sus marcadores privados.
 */
export function PresentacionCarga({ children }: { children: ReactNode }) {
  const [espera, setEspera] = useState<Espera | null>(null);
  const scope = useRef<HTMLDivElement>(null);
  const iniciadas = useRef(new WeakSet<HTMLElement>());
  const activa = useRef<{ frame: number; resolver: () => void } | null>(null);
  const iniciar = useCallback((forma: FormaCarga, primerFrame: number, duracion: number) => {
    if (activa.current) return;
    let resolver!: () => void;
    const promise = new Promise<void>(resolve => { resolver = resolve; });
    const control = { frame: 0, resolver };
    activa.current = control;
    // El rAF que modifica DOM aún precede a su pintura. Se conceden dos
    // oportunidades al compositor antes de empezar el mínimo visible.
    let oportunidades = 2;
    let referencia = primerFrame;
    const completar = (frame: number) => {
      if (oportunidades > 0) {
        oportunidades--;
        referencia = frame;
        control.frame = requestAnimationFrame(completar);
        return;
      }
      if (frame - referencia < duracion) {
        control.frame = requestAnimationFrame(completar);
        return;
      }
      activa.current = null;
      flushSync(() => { setEspera(null); resolver(); });
    };
    control.frame = requestAnimationFrame(completar);
    setEspera({ promise, forma });
  }, []);
  useEffect(() => {
    const scopeNode = scope.current;
    if (scopeNode) scopeNode.dataset.loadingController = "ready";
    let frame = 0;
    function ocultoPorReact(node: HTMLElement) {
      if (node.hidden || getComputedStyle(node).display === "none") return true;
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return true;
      }
      return false;
    }
    function candidato() {
      if (document.visibilityState !== "visible") return;
      return [...(scopeNode?.querySelectorAll<HTMLElement>("[data-loading-mounted]") ?? [])].find(node => {
        return !iniciadas.current.has(node) && !ocultoPorReact(node);
      });
    }
    function revisar() {
      if (frame || activa.current) return;
      for (const node of scopeNode?.querySelectorAll<HTMLElement>("[data-loading-mounted]") ?? []) {
        if (iniciadas.current.has(node) && ocultoPorReact(node)) {
          node.style.visibility = "hidden";
          iniciadas.current.delete(node);
        }
      }
      if (!candidato()) return;
      frame = requestAnimationFrame(time => {
        frame = 0;
        const node = candidato();
        if (!node) return;
        const token = getComputedStyle(node).getPropertyValue("--dur").trim();
        const duracion = parseFloat(token) * (token.endsWith("ms") ? 1 : 1000);
        if (!Number.isFinite(duracion)) return;
        iniciadas.current.add(node);
        flushSync(() => {
          // Solo se cambia la presentación del marcador privado, no datos.
          node.style.visibility = "visible";
          iniciar(node.dataset.loadingMounted as FormaCarga, time, duracion);
        });
      });
    }
    const observer = new MutationObserver(revisar);
    if (scopeNode) observer.observe(scopeNode, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "style", "class"] });
    document.addEventListener("visibilitychange", revisar);
    revisar();
    return () => {
      observer.disconnect();
      if (scopeNode) scopeNode.dataset.loadingController = "stopped";
      document.removeEventListener("visibilitychange", revisar);
      cancelAnimationFrame(frame);
      for (const node of scopeNode?.querySelectorAll<HTMLElement>("[data-loading-mounted]") ?? []) node.style.visibility = "hidden";
      iniciadas.current = new WeakSet();
      if (activa.current) {
        cancelAnimationFrame(activa.current.frame);
        activa.current.resolver();
        activa.current = null;
      }
    };
  }, [iniciar]);
  return (
    <div ref={scope} style={{ display: "contents" }} data-loading-scope data-loading-controller="ssr">
      <div style={{ display: espera ? "none" : "contents" }} data-loading-primary>
        <Suspense fallback={null}>
          <Contenido espera={espera}>{children}</Contenido>
        </Suspense>
      </div>
      {espera && <EsqueletoOperacion forma={espera.forma} />}
    </div>
  );
}

function Contenido({ espera, children }: { espera: Espera | null; children: ReactNode }) {
  if (espera) use(espera.promise);
  return children;
}

/** El atributo privado es controlado por el ámbito una vez hidratado. */
export function CargaVisible({ forma }: { forma: FormaCarga }) {
  return <div style={{ visibility: "hidden" }} data-loading-mounted={forma} suppressHydrationWarning><EsqueletoOperacion forma={forma} /></div>;
}
