/**
 * SDD-0736 · Registro de reportes contables del módulo.
 *
 * La Fase 1 publica P&L por contenedor y Aging CxC/CxP con drill-down. La
 * Fase 2A (SDD-0748) publica estado de resultados del período, balance general
 * y balance de comprobación. Las fases siguientes (libro mayor y diario)
 * reutilizan el mismo motor puro (`types.ts` / `estados.ts`), las consultas
 * (`queries.ts`), las exportaciones (`export.ts`) y el PDF genérico
 * (`lib/studio/pdf`).
 */

export type ReporteContableItem = {
  id: "pl-contenedor" | "aging" | "pl" | "balance" | "comprobacion" | "libro-mayor" | "diario";
  titulo: string;
  descripcion: string;
  categoria: "Contabilidad operativa" | "Estados financieros" | "Libros contables";
  fase: 1 | 2 | 3;
  estado: "disponible" | "planificado";
  href?: string;
};

export const REPORTES_CONTABLES: readonly ReporteContableItem[] = [
  {
    id: "pl-contenedor",
    titulo: "P&L por contenedor",
    descripcion:
      "Ingresos sin IVA, costos sin doble conteo, utilidad y margen por contenedor; gasto externo mensual aparte.",
    categoria: "Contabilidad operativa",
    fase: 1,
    estado: "disponible",
    href: "/studio/reportes/pl-contenedor",
  },
  {
    id: "aging",
    titulo: "Aging CxC / CxP detallado",
    descripcion:
      "Resumen y detalle por cliente y proveedor con tramos, pagos, asiento y documento origen.",
    categoria: "Contabilidad operativa",
    fase: 1,
    estado: "disponible",
    href: "/studio/reportes/aging",
  },
  {
    id: "pl",
    titulo: "Estado de resultados (P&L) del período",
    descripcion:
      "Detalle por cuenta con jerarquía, ingreso oficial contra 4.5, comparación y drill-down al mayor.",
    categoria: "Estados financieros",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/estado-resultados",
  },
  {
    id: "balance",
    titulo: "Balance general a una fecha",
    descripcion:
      "Activo, pasivo, patrimonio y resultado acumulado con verificación, comparación y detalle por cuenta.",
    categoria: "Estados financieros",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/balance-general",
  },
  {
    id: "comprobacion",
    titulo: "Balance de comprobación al corte",
    descripcion:
      "Debe, haber y saldos por cuenta con cuadre, comparativo opcional y enlace al diario CSV.",
    categoria: "Estados financieros",
    fase: 2,
    estado: "disponible",
    href: "/studio/reportes/balance-comprobacion",
  },
  {
    id: "libro-mayor",
    titulo: "Libro mayor por cuenta",
    descripcion: "Movimientos, saldo corrido y enlaces al asiento y al documento origen.",
    categoria: "Libros contables",
    fase: 3,
    estado: "planificado",
  },
  {
    id: "diario",
    titulo: "Libro diario exportable",
    descripcion: "Asientos asentados con líneas, filtros y exportación con marca.",
    categoria: "Libros contables",
    fase: 3,
    estado: "planificado",
  },
];

export function reporteContablePorId(id: ReporteContableItem["id"]): ReporteContableItem | undefined {
  return REPORTES_CONTABLES.find((r) => r.id === id);
}
