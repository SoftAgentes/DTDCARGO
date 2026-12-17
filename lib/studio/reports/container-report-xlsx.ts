import ExcelJS from "exceljs";
import { CARACAS_TIME_ZONE, fechaCaracas, isCalendarDate, validInstant } from "@/lib/shared/fechas-caracas";

export type ContainerReportCell = string | number | null;
export type ContainerReportColumn = {
  key: string;
  label: string;
  type: "text" | "number" | "money";
};
export type ContainerReportTable = {
  columns: readonly ContainerReportColumn[];
  rows: readonly Readonly<Record<string, ContainerReportCell>>[];
  /** Pie calculado por el mismo modelo que muestra la pantalla. No se vuelve a sumar. */
  totals?: Readonly<Record<string, ContainerReportCell>>;
};
export type ContainerReportCriterion = { label: string; value: string };
export type ContainerReportXlsxInput = {
  resumen: ContainerReportTable;
  detalle: ContainerReportTable;
  criterios: readonly ContainerReportCriterion[];
  filtros: readonly ContainerReportCriterion[];
  advertencias: readonly string[];
  /** Día de corte del modelo en Caracas, sin reinterpretarlo como un instante UTC. */
  fechaCorte: string;
  generadoEn?: Date | string;
};

function numericValue(value: ContainerReportCell, column: ContainerReportColumn): ContainerReportCell {
  if (value === null) return null;
  if (column.type === "text") return String(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new RangeError(`Número inválido en ${column.key}.`);
    return value;
  }
  // Los decimales exactos grandes se conservan como texto: Excel limita su precisión
  // numérica a 15 dígitos. Nunca se redondea silenciosamente el importe recibido.
  if (column.type === "money" && /^-?\d+\.\d{2}$/.test(value)
    && value.replace(/[-.]/g, "").replace(/^0+/, "").length <= 15
    && Number(value).toFixed(2) === value) return Number(value);
  return value;
}

function addTable(workbook: ExcelJS.Workbook, name: string, table: ContainerReportTable) {
  if (!table.columns.length || new Set(table.columns.map(c => c.key)).size !== table.columns.length) {
    throw new RangeError("El reporte requiere columnas distintas y al menos una columna.");
  }
  const sheet = workbook.addWorksheet(name);
  sheet.columns = table.columns.map(c => ({ width: c.type === "text" ? 28 : 20 }));
  sheet.addRow(table.columns.map(c => c.label));
  const writeRow = (row: Readonly<Record<string, ContainerReportCell>>) => {
    const result = sheet.addRow(table.columns.map(c => numericValue(row[c.key] ?? null, c)));
    table.columns.forEach((column, index) => {
      const cell = result.getCell(index + 1);
      cell.numFmt = typeof cell.value === "string" ? "@" : column.type === "money" ? "#,##0.00" : "General";
    });
    return result;
  };
  for (const row of table.rows) writeRow(row);
  // El filtro abarca solo las filas del modelo; el pie queda fuera del filtro.
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(1, table.rows.length + 1), column: table.columns.length } };
  if (table.totals) writeRow(table.totals).font = { bold: true };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  return sheet;
}

/** Exporta una instantánea ya filtrada: no consulta DB, no reclasifica y no suma.
 * El consumidor debe importar este módulo dinámicamente al pulsar Descargar.
 * Solo se asignan primitivos: ExcelJS serializa textos como cadenas, incluso
 * cuando comienzan con =, +, -, @ o parecen un vínculo. No genera fórmulas.
 */
export async function exportContainerReportXlsx(input: ContainerReportXlsxInput): Promise<Uint8Array> {
  if (!isCalendarDate(input.fechaCorte)) throw new RangeError("Fecha de corte inválida (YYYY-MM-DD).");
  const generatedAt = validInstant(input.generadoEn ?? new Date());
  const clock = new Intl.DateTimeFormat("es-VE", {
    timeZone: CARACAS_TIME_ZONE, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).format(generatedAt);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "DTD Cargo";
  workbook.created = generatedAt;
  addTable(workbook, "Resumen", input.resumen);
  addTable(workbook, "Detalle", input.detalle);
  const criteria = workbook.addWorksheet("Criterios");
  criteria.columns = [{ width: 32 }, { width: 100 }];
  criteria.addRows([
    ["Reporte", "Cobertura documental por contenedor"],
    ["Fecha de corte (Caracas)", input.fechaCorte],
    ["Generado (Caracas)", `${fechaCaracas(generatedAt)} ${clock}`],
    ["Zona horaria", CARACAS_TIME_ZONE],
    ["Criterio", "Valor"],
    ...input.criterios.map(c => [c.label, c.value]),
    ["Filtro", "Valor"],
    ...input.filtros.map(c => [c.label, c.value]),
    ["Advertencias", ""],
    ...(input.advertencias.length ? input.advertencias.map(w => ["Advertencia", w]) : [["Advertencia", "Sin advertencias informadas"]]),
  ]);
  for (const sheet of workbook.worksheets) {
    sheet.getRow(1).font = { bold: true };
    sheet.eachRow(row => { row.alignment = { vertical: "top", wrapText: true }; });
  }
  return new Uint8Array(await workbook.xlsx.writeBuffer());
}
