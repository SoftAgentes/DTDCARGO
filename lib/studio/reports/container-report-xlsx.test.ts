// @vitest-environment node
import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { strFromU8, unzipSync } from "fflate";
import { exportContainerReportXlsx, type ContainerReportXlsxInput } from "./container-report-xlsx";

function fixture(): ContainerReportXlsxInput {
  return {
    resumen: {
      columns: [{ key: "category", label: "Cobertura", type: "text" }, { key: "count", label: "Cantidad", type: "number" }],
      rows: [{ category: "Solo borrador", count: 2 }, { category: "Sin documento", count: 1 }],
      totals: { category: "Total filtrado", count: 3 },
    },
    detalle: {
      columns: [
        { key: "code", label: "Contenedor", type: "text" },
        { key: "mark", label: "Shipping Mark", type: "text" },
        { key: "origin", label: "Origen", type: "text" },
        { key: "documents", label: "Documentos", type: "text" },
        { key: "count", label: "Cantidad", type: "number" },
      ],
      rows: [
        { code: "000123", mark: "00100", origin: "original", documents: "=HYPERLINK(\"https://example.invalid\",\"x\")", count: 2 },
        { code: "000123", mark: "12345678901234567890", origin: "adicional", documents: "+CMD|' /C calc'!A0", count: 0 },
        { code: "000123", mark: null, origin: "sin_cotejar", documents: "@SUM(A1)", count: 1 },
      ],
    },
    criterios: [{ label: "Documento vigente", value: "Borradores y otros documentos vivos" }],
    filtros: [{ label: "Contenedor", value: "000123" }, { label: "Cliente", value: "https://example.invalid" }],
    advertencias: ["Lectura parcial: las cifras corresponden a lo observado.", "-2+3"],
    fechaCorte: "2026-12-16",
    generadoEn: "2026-12-17T02:30:05Z",
  };
}

async function read(input: ContainerReportXlsxInput) {
  const binary = await exportContainerReportXlsx(input);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(binary) as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  return { binary, workbook };
}

describe("XLSX de cobertura por contenedor", () => {
  it("reabre el binario y conserva las mismas filas filtradas, su orden y los totales recibidos", async () => {
    const input = fixture();
    const before = structuredClone(input);
    const { binary, workbook } = await read(input);
    expect(binary.slice(0, 2)).toEqual(new Uint8Array([0x50, 0x4b]));
    expect(workbook.worksheets.map(s => s.name)).toEqual(["Resumen", "Detalle", "Criterios"]);
    const summary = workbook.getWorksheet("Resumen")!;
    expect(summary.getSheetValues().slice(1)).toEqual([
      [undefined, "Cobertura", "Cantidad"],
      [undefined, "Solo borrador", 2],
      [undefined, "Sin documento", 1],
      [undefined, "Total filtrado", 3],
    ]);
    expect(summary.autoFilter).toBe("A1:B3");
    const detail = workbook.getWorksheet("Detalle")!;
    expect(detail.rowCount).toBe(4);
    expect(detail.getColumn(3).values.slice(2)).toEqual(["original", "adicional", "sin_cotejar"]);
    expect(detail.getCell("E2").type).toBe(ExcelJS.ValueType.Number);
    expect(detail.getCell("E3").value).toBe(0);
    expect(detail.getCell("B4").value).toBeNull();
    expect(input).toEqual(before);
  });

  it("preserva ceros e identificadores largos como texto y neutraliza textos no confiables en el XLSX real", async () => {
    const { binary, workbook } = await read(fixture());
    const detail = workbook.getWorksheet("Detalle")!;
    expect(detail.getCell("A2").value).toBe("000123");
    expect(detail.getCell("B2").value).toBe("00100");
    expect(detail.getCell("B3").value).toBe("12345678901234567890");
    for (const sheet of workbook.worksheets) sheet.eachRow(row => row.eachCell(cell => {
      expect(cell.type).not.toBe(ExcelJS.ValueType.Formula);
      expect(cell.type).not.toBe(ExcelJS.ValueType.Hyperlink);
    }));
    expect(detail.getCell("D2").value).toBe(fixture().detalle.rows[0].documents);
    const files = unzipSync(binary);
    for (const [name, contents] of Object.entries(files)) {
      if (!name.endsWith(".xml") && !name.endsWith(".rels")) continue;
      const xml = strFromU8(contents);
      expect(xml, name).not.toMatch(/<f(?:\s|>)/);
      expect(xml, name).not.toContain("<hyperlink");
      expect(xml, name).not.toContain('TargetMode="External"');
    }
  });

  it("escribe criterios, filtros, advertencias y generación en Caracas durante el cambio de día UTC", async () => {
    const { workbook } = await read(fixture());
    const rows = workbook.getWorksheet("Criterios")!.getSheetValues();
    expect(rows).toContainEqual([undefined, "Fecha de corte (Caracas)", "2026-12-16"]);
    expect(rows).toContainEqual([undefined, "Generado (Caracas)", "2026-12-16 22:30:05"]);
    expect(rows).toContainEqual([undefined, "Zona horaria", "America/Caracas"]);
    expect(rows).toContainEqual([undefined, "Contenedor", "000123"]);
    expect(rows).toContainEqual([undefined, "Advertencia", fixture().advertencias[0]]);
  });

  it("conserva cabeceras y criterios cuando el filtro no encuentra filas", async () => {
    const input = fixture();
    input.detalle.rows = [];
    input.resumen.rows = [];
    input.resumen.totals = { category: "Total filtrado", count: 0 };
    input.advertencias = [];
    const { workbook } = await read(input);
    expect(workbook.getWorksheet("Detalle")!.rowCount).toBe(1);
    expect(workbook.getWorksheet("Detalle")!.autoFilter).toBe("A1:E1");
    expect(workbook.getWorksheet("Resumen")!.getCell("B2").value).toBe(0);
    expect(workbook.getWorksheet("Criterios")!.getSheetValues()).toContainEqual([undefined, "Advertencia", "Sin advertencias informadas"]);
  });

  it("rechaza números no finitos, columnas ambiguas y fechas inválidas sin producir un archivo engañoso", async () => {
    const input = fixture();
    input.detalle.rows = [{ count: Number.NaN }];
    await expect(exportContainerReportXlsx(input)).rejects.toThrow("Número inválido");
    input.detalle.rows = [];
    input.fechaCorte = "2026-02-30";
    await expect(exportContainerReportXlsx(input)).rejects.toThrow("Fecha de corte inválida");
    input.fechaCorte = "2026-12-16";
    input.generadoEn = "2026-12-17T02:30:05";
    await expect(exportContainerReportXlsx(input)).rejects.toThrow("Instante inválido");
    input.generadoEn = "2026-12-17T02:30:05Z";
    input.detalle.columns = [];
    await expect(exportContainerReportXlsx(input)).rejects.toThrow("columnas distintas");
  });

  it("conserva decimales monetarios exactos como texto cuando exceden la precisión de Excel", async () => {
    const input = fixture();
    input.resumen = {
      columns: [{ key: "amount", label: "Importe", type: "money" }],
      rows: [{ amount: "1234.50" }, { amount: "1234567890123456.78" }, { amount: null }],
    };
    const { workbook } = await read(input);
    expect(workbook.getWorksheet("Resumen")!.getCell("A2").value).toBe(1234.5);
    expect(workbook.getWorksheet("Resumen")!.getCell("A3").value).toBe("1234567890123456.78");
    expect(workbook.getWorksheet("Resumen")!.getCell("A4").value).toBeNull();
  });
});
