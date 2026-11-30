"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { EsqueletoOperacion, type FormaCarga } from "./EsqueletoOperacion";

type Espera = { forma: FormaCarga };

/** Control de presentación fuera del fallback: React puede no hidratar un
 * fallback SSR pendiente. El ámbito observa únicamente sus marcadores privados.
 *
 * SDD-0688 (esqueleto de carga, v2): el ámbito NO mete `children` en ningún
 * `Suspense`. Va en el layout del Studio, por encima de todas las páginas, y un
 * `redirect()`/`notFound()` dentro de un `Suspense` deja de dar 307/404: sale
 * 200 con la redirección en el cliente. El mínimo visible del esqueleto se
 * logra solo ocultando el contenido con `display: none` mientras dura; el
 * contenido sigue montado (no se remonta ni pierde estado).
 */
export function PresentacionCarga({ children }: { children: ReactNode }) {
  const [espera, setEspera] = useState<Espera | null>(null);
  const scope = useRef<HTMLDivElement>(null);
  const iniciadas = useRef(new WeakSet<HTMLElement>());
  const activa = useRef<{ frame: number } | null>(null);
  const iniciar = useCallback((forma: FormaCarga, primerFrame: number, duracion: number) => {
    if (activa.current) return;
    const control = { frame: 0 };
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
      flushSync(() => { setEspera(null); });
    };
    control.frame = requestAnimationFrame(completar);
    setEspera({ forma });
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
        activa.current = null;
      }
    };
  }, [iniciar]);
  return (
    <div ref={scope} style={{ display: "contents" }} data-loading-scope data-loading-controller="ssr">
      <div style={{ display: espera ? "none" : "contents" }} data-loading-primary>
        {children}
      </div>
      {espera && <EsqueletoOperacion forma={espera.forma} />}
    </div>
  );
}

/** El atributo privado es controlado por el ámbito una vez hidratado. */
export function CargaVisible({ forma }: { forma: FormaCarga }) {
  return <div style={{ visibility: "hidden" }} data-loading-mounted={forma} suppressHydrationWarning><EsqueletoOperacion forma={forma} /></div>;
}
