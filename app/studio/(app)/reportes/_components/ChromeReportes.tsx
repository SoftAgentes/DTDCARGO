"use client";

/**
 * SDD-0760 · Chrome común de las pantallas de reportes.
 *
 * - Identifica el reporte del catálogo según la URL actual (página propia de
 *   un reporte formal o central con `?cat=...&rep=...` de un análisis).
 * - Ofrece «← Centro de reportes» y «Metodología» bajo demanda (DrawerShell).
 * - Registra la visita en los recientes del usuario (misma clave por usuario
 *   que usa el Centro de Reportes).
 * - Monta el aviso de reporte desactualizado del reporte activo.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Icon } from "@/app/studio/_components/icons";
import type { ReporteDef } from "@/lib/studio/reportes/catalogo-reportes";
import {
  guardarPreferenciasCentro,
  leerPreferenciasCentro,
  registrarReciente,
} from "./centro-reportes-preferencias";
import { AvisoReporteDesactualizado } from "./AvisoReporteDesactualizado";
import { MetodologiaDrawer } from "./MetodologiaDrawer";

/** Resuelve el reporte del catálogo para la ubicación actual (null si no aplica). */
export function reporteDeUbicacion(
  pathname: string,
  searchParams: URLSearchParams,
  reportes: readonly ReporteDef[],
): ReporteDef | null {
  const search = searchParams.toString();
  const full = search ? `${pathname}?${search}` : pathname;
  const exacto = reportes.find((r) => r.ruta === full);
  if (exacto) return exacto;

  if (pathname === "/studio/reportes") {
    const cat = searchParams.get("cat");
    if (cat === "op" || cat === "com" || cat === "mix") {
      const porDefecto = cat === "op" ? "overview" : cat === "com" ? "by-client" : "rent-route";
      const rep = searchParams.get("rep") ?? porDefecto;
      const prefijo = `/studio/reportes?cat=${cat}&rep=${rep}`;
      return (
        reportes.find((r) => r.tipo === "analisis" && r.ruta === prefijo) ?? null
      );
    }
    return null;
  }

  // Reportes formales con parámetro fijo (p. ej. Aging CxC por lado).
  if (pathname === "/studio/reportes/aging") {
    const lado = searchParams.get("lado");
    if (lado === "cxc") return reportes.find((r) => r.id === "aging-cxc") ?? null;
    if (lado === "cxp") return reportes.find((r) => r.id === "aging-cxp") ?? null;
  }

  return (
    reportes.find(
      (r) => r.tipo === "formal" && !r.ruta.includes("?") && r.ruta === pathname,
    ) ?? null
  );
}

export function ChromeReportes({
  usuarioId,
  reportes,
}: {
  usuarioId: string | null;
  /** Catálogo YA filtrado por el permiso vigente del usuario (nunca el completo). */
  reportes: readonly ReporteDef[];
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const ubicacion = `${pathname}?${search}`;

  const reporte = useMemo(
    () =>
      reporteDeUbicacion(
        pathname,
        new URLSearchParams(search),
        reportes,
      ),
    [pathname, search, reportes],
  );

  const [cargadoEn, setCargadoEn] = useState(() => Date.now());
  const [metodo, setMetodo] = useState<ReporteDef | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCargadoEn(Date.now());
    if (!usuarioId || !reporte) return;
    // Sanitiza solo contra el catálogo permitido: ids ajenos al permiso se
    // descartan también en favoritos y recientes.
    const ids = reportes.map((r) => r.id);
    const prefs = leerPreferenciasCentro(usuarioId, ids);
    guardarPreferenciasCentro(usuarioId, registrarReciente(prefs, reporte.id));
  }, [ubicacion, usuarioId, reporte, reportes]);

  return (
    <>
      {reporte && cargadoEn > 0 && (
        <AvisoReporteDesactualizado key={ubicacion} cargadoEn={cargadoEn} />
      )}
      {reporte && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "var(--s-2)",
            alignItems: "center",
            marginBottom: "var(--s-3)",
          }}
        >
          <Link href="/studio/reportes" className="studio-btn studio-btn-ghost studio-btn-xs">
            {Icon.arrowL(13)} Centro de reportes
          </Link>
          <button
            type="button"
            className="studio-btn studio-btn-ghost studio-btn-xs"
            onClick={() => setMetodo(reporte)}
          >
            {Icon.info(13)} Metodología
          </button>
        </div>
      )}
      <MetodologiaDrawer reporte={metodo} onClose={() => setMetodo(null)} />
    </>
  );
}
