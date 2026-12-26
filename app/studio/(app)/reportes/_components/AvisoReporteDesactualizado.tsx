"use client";

/**
 * SDD-0760 · Aviso de reporte desactualizado (aprobado por Sam).
 *
 * Cuando la pantalla de un reporte lleva un tiempo abierta sin recargarse,
 * avisa que los datos pueden estar desactualizados. «Actualizar datos» pide
 * refrescar la MISMA ruta del servidor (`router.refresh()`), sin navegar ni
 * reescribir la URL: los filtros vigentes (fechas, cuenta, moneda, tasa,
 * comparación) se conservan intactos.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Aviso } from "@/app/studio/_components/ui/Aviso";

export const UMBRAL_DESACTUALIZADO_MS = 5 * 60 * 1000;

export function AvisoReporteDesactualizado({
  cargadoEn,
  umbralMs = UMBRAL_DESACTUALIZADO_MS,
}: {
  /** Momento (epoch ms) en que se cargó la vista actual. */
  cargadoEn: number;
  umbralMs?: number;
}) {
  const router = useRouter();
  const [revisadoEn, setRevisadoEn] = useState<number | null>(null);
  const [visible, setVisible] = useState(false);

  const desde = Math.max(cargadoEn, revisadoEn ?? 0);

  useEffect(() => {
    const revisar = () => {
      if (Date.now() - desde >= umbralMs) setVisible(true);
    };
    revisar();
    const restante = Math.max(0, umbralMs - (Date.now() - desde));
    const timer = setTimeout(revisar, restante);
    const alVolver = () => {
      if (document.visibilityState === "visible") revisar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [desde, umbralMs]);

  if (!visible) return null;

  return (
    <div style={{ marginBottom: "var(--s-3)" }}>
      <Aviso
        tono="atencion"
        compacto
        titulo="Este reporte puede estar desactualizado"
        accion={{
          etiqueta: "Actualizar datos",
          onClick: () => {
            setRevisadoEn(Date.now());
            setVisible(false);
            router.refresh();
          },
        }}
      >
        Actualiza sin perder tus filtros: la vista se recarga con la misma fecha,
        cuenta, moneda y comparación.
      </Aviso>
    </div>
  );
}
