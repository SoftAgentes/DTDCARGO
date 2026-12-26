"use client";

/**
 * SDD-0760 · Metodología bajo demanda de un reporte del catálogo.
 * Reutiliza DrawerShell (gobernanza de drawers del Studio); no duplica
 * métricas ni cálculos: solo explica fuente, permisos, moneda y exportación.
 */

import Link from "next/link";
import { DrawerShell } from "@/app/studio/_components/ui/drawer/DrawerShell";
import type { ReporteDef } from "@/lib/studio/reportes/catalogo-reportes";

export function MetodologiaDrawer({
  reporte,
  onClose,
}: {
  reporte: ReporteDef | null;
  onClose: () => void;
}) {
  if (!reporte) return null;

  return (
    <DrawerShell
      title={`Metodología · ${reporte.titulo}`}
      subtitle={`${reporte.area} · ${reporte.tipo === "formal" ? "Reporte formal" : "Análisis"}`}
      onClose={onClose}
      pending={false}
      tamano="md"
    >
      <div
        style={{
          padding: "20px 22px",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: "var(--s-4)",
          color: "var(--ink)",
          font: "400 13px/1.55 var(--f-sans)",
        }}
      >
        {reporte.descripcion && (
          <p style={{ margin: 0, color: "var(--ink-soft)" }}>{reporte.descripcion}</p>
        )}
        <section>
          <h3
            style={{
              margin: "0 0 var(--s-2)",
              font: "700 11px/1 var(--f-sans)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--ink-soft)",
            }}
          >
            Cómo se calcula
          </h3>
          <p style={{ margin: 0 }}>{reporte.metodologia}</p>
        </section>
        <section>
          <h3
            style={{
              margin: "0 0 var(--s-2)",
              font: "700 11px/1 var(--f-sans)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--ink-soft)",
            }}
          >
            Reglas comunes
          </h3>
          <ul style={{ margin: 0, paddingLeft: 18, color: "var(--ink-soft)", lineHeight: 1.6 }}>
            <li>Un único motor de cálculo por reporte, con los filtros y permisos vigentes de DTD.</li>
            <li>La exportación (CSV/PDF) usa la misma base y los mismos filtros que la vista.</li>
            <li>
              El detalle de cada importe lleva al documento original (factura, asiento,
              contenedor, movimiento o cuenta) cuando la vista lo permite y el permiso lo autoriza.
            </li>
          </ul>
        </section>
        <div style={{ borderTop: "1px solid var(--border)", paddingTop: "var(--s-3)" }}>
          <Link
            href={reporte.ruta}
            className="studio-btn studio-btn-ghost studio-btn-sm"
            onClick={onClose}
          >
            Abrir reporte →
          </Link>
        </div>
      </div>
    </DrawerShell>
  );
}
