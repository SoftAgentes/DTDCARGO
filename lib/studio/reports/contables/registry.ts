/**
 * SDD-0736 · Registro de reportes contables del módulo.
 *
 * La Fase 1 publica P&L por contenedor y Aging CxC/CxP con drill-down. Las
 * fases siguientes (P&L general, balance, libro mayor y diario) reutilizan el
 * mismo motor puro (`types.ts`), las consultas (`queries.ts`), las
 * exportaciones (`export.ts`) y el PDF genérico (`lib/studio/pdf`).
 */

export type ReporteContableItem = {
  id: "pl-contenedor" | "aging" | "pl" | "balance" | "libro-mayor" | "diario";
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
    descripcion: "P&L contable con comparación y drill-down al libro mayor.",
    categoria: "Estados financieros",
    fase: 2,
    estado: "planificado",
  },
  {
    id: "balance",
    titulo: "Balance general a una fecha",
    descripcion: "Activo, pasivo y patrimonio con detalle por cuenta y variación.",
    categoria: "Estados financieros",
    fase: 2,
    estado: "planificado",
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
