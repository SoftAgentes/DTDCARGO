/**
 * SDD-0736 · Contrato de contenido del PDF del módulo Reportes Fase 1.
 *
 * El contenido se arma en funciones puras (`export.ts`) y el componente de
 * @react-pdf/renderer solo pinta. Así la pantalla, el CSV y el PDF salen del
 * mismo cálculo.
 */

export type ReportePdfColumna = {
  label: string;
  /** Peso relativo de la columna (flex). Default 1. */
  width?: number;
  align?: "left" | "right";
};

export type ReportePdfFila = string[];

export type ReportePdfSeccion = {
  titulo: string;
  columnas: ReportePdfColumna[];
  filas: ReportePdfFila[];
  totales?: ReportePdfFila;
  nota?: string;
};

export type ReporteContablePdfInput = {
  titulo: string;
  subtitulo?: string;
  generadoEl: string;
  filtros: { label: string; value: string }[];
  avisos?: string[];
  secciones: ReportePdfSeccion[];
};
