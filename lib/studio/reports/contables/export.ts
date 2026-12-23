/**
 * SDD-0736 · Exportaciones del módulo Reportes Fase 1 (CSV y contenido PDF).
 *
 * PURO: recibe los resultados ya calculados y aplica la moneda de visualización
 * con la tasa explícita de los filtros. Los CSV llevan la marca y los filtros
 * aplicados en sus primeras líneas; las tablas usan `csvCell` (escape y
 * neutralización de fórmulas). El PDF recibe un `ReporteContablePdfInput`.
 */

import { csvCell } from "../builder-types";
import { reportFilename, rowsToCsv, type CsvValue, type ViewCsv } from "../export-csv";
import { ACCT_TYPE_LABEL } from "@/lib/studio/account-types";
import { enlaceDelDiario } from "@/lib/studio/accounting/libro-control";
import { causaDelControlI2, CUENTA_VENTAS } from "@/lib/studio/accounting/ingreso-periodo";
import type { ReporteContablePdfInput, ReportePdfSeccion } from "./pdf-types";
import type {
  BalanceComprobacionReporte,
  BalanceGeneralReporte,
  EstadoResultadosReporte,
  FilaEstadoCuenta,
  FiltrosBalance,
  FiltrosComprobacion,
  FiltrosPeriodo,
} from "./estados";
import {
  etiquetaTramo,
  filtrosAQuery,
  formatearMontoReporte,
  hrefAsiento,
  hrefConFiltros,
  hrefDocumento,
  montoEnMoneda,
  nombreMoneda,
  TRAMOS_AGING,
  type AgingGrupo,
  type AgingLadoResumen,
  type AgingResultado,
  type ContenedorPyl,
  type DocumentoAging,
  type DocumentoPyl,
  type FiltrosReporte,
  type MonedaReporte,
  type OpcionFiltro,
  type OpcionesReporte,
  type PylResultado,
  type TramoAging,
  type Variacion,
} from "./types";

const MARCA = "DTD Cargo";

function metaFiltros(
  filtros: FiltrosReporte,
  opciones?: OpcionesReporte,
  opts: { corte?: string; corteAnterior?: string; tramo?: TramoAging | null; grupo?: string | null } = {},
): { label: string; value: string }[] {
  const labelCliente =
    filtros.cliente
      ? (opciones?.clientes.find((c) => c.value === filtros.cliente)?.label ?? filtros.cliente)
      : "Todos";
  const labelContenedor =
    filtros.contenedor
      ? (opciones?.contenedores.find((c) => c.value === filtros.contenedor)?.label ?? filtros.contenedor)
      : "Todos";
  const out: { label: string; value: string }[] = [
    { label: "Período", value: `${filtros.desde} a ${filtros.hasta}` },
  ];
  if (opts.corte) out.push({ label: "Corte", value: opts.corte });
  if (opts.corteAnterior) out.push({ label: "Corte comparativo", value: opts.corteAnterior });
  out.push(
    { label: "Cliente", value: labelCliente },
    { label: "Contenedor", value: labelContenedor },
    { label: "Moneda", value: nombreMoneda(filtros.moneda) },
    {
      label: "Tasa explícita",
      value:
        filtros.moneda === "USD"
          ? "No aplica (USD canónico)"
          : `${filtros.tasa ?? "—"} ${filtros.moneda} por 1 USD`,
    },
  );
  if (opts.grupo) out.push({ label: "Grupo", value: opts.grupo });
  if (opts.tramo) out.push({ label: "Tramo", value: etiquetaTramo(opts.tramo) });
  return out;
}

function csvLinea(valores: CsvValue[]): string {
  return valores.map(csvCell).join(",");
}

function csvMeta(
  titulo: string,
  filtros: FiltrosReporte,
  opciones?: OpcionesReporte,
  extra?: { corte?: string; corteAnterior?: string; tramo?: TramoAging | null; grupo?: string | null },
): string[] {
  return [
    csvLinea([`${MARCA} — ${titulo}`]),
    ...metaFiltros(filtros, opciones, extra).map((f) => csvLinea([f.label, f.value])),
    csvLinea(["Nota", "Importes en la moneda elegida; base de cálculo USD con la tasa guardada en cada documento y tasa explícita del reporte."]),
  ];
}

function montoCsv(usd: number | null | undefined, filtros: FiltrosReporte): number | "" {
  const v = montoEnMoneda(usd, filtros.moneda, filtros.tasa);
  return v === null ? "" : v;
}

function valorUsd(usd: number | null | undefined, filtros: FiltrosReporte): string {
  return formatearMontoReporte(usd, filtros.moneda, filtros.tasa);
}

function signo(v: Variacion | null | undefined, filtros: FiltrosReporte): { usd: string; pct: string } {
  if (!v) return { usd: "—", pct: "—" };
  const abs = Math.abs(v.delta);
  const monto = valorUsd(abs, filtros);
  const usd = v.delta > 0 ? `+${monto}` : v.delta < 0 ? `-${monto}` : monto;
  const pct =
    v.pct === null
      ? "—"
      : `${v.pct > 0 ? "+" : ""}${String(v.pct).replace(".", ",")} %`;
  return { usd, pct };
}

function porcentajeTxt(n: number): string {
  return `${String(Math.round(n * 100) / 100).replace(".", ",")} %`;
}

function documentoCsv(d: DocumentoPyl, filtros: FiltrosReporte): CsvValue[] {
  return [
    d.tipo,
    d.codigo,
    d.cliente ?? d.proveedor ?? "",
    d.fecha ?? "",
    d.embarqueCodigo ?? "",
    d.categoria ?? "",
    d.monedaOriginal,
    d.montoOriginal,
    montoCsv(d.montoUsd, filtros),
    Math.round(d.proporcion * 10000) / 100,
    montoCsv(d.montoAtribuidoUsd, filtros),
    montoCsv(d.ivaUsd, filtros),
    d.sinTasa ? "Sí" : "No",
    d.asientoCodigo ?? "",
    d.origenHref,
  ];
}

// ── CSV: P&L por contenedor ────────────────────────────────────

export function buildPlContenedorCsv(
  resultado: PylResultado,
  opciones?: OpcionesReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const headers = [
    "Contenedor",
    "Número físico",
    "Estado",
    "Embarques",
    `Ingresos (${f.moneda})`,
    `Costos (${f.moneda})`,
    `Utilidad (${f.moneda})`,
    "Margen %",
    `CxP (${f.moneda})`,
    `Gastos (${f.moneda})`,
    `Costos manuales (${f.moneda})`,
    `Ingresos período anterior (${f.moneda})`,
    `Costos período anterior (${f.moneda})`,
    `Utilidad período anterior (${f.moneda})`,
    `Variación utilidad (${f.moneda})`,
    "Variación utilidad %",
    `IVA facturado informativo (${f.moneda})`,
    "Facturas sin tasa",
    "Costos sin tasa",
  ];
  const rows: CsvValue[][] = resultado.contenedores.map((c) => [
    c.ref,
    c.containerNo ?? "",
    c.status,
    c.embarques.length,
    montoCsv(c.ingresosUsd, f),
    montoCsv(c.costosUsd, f),
    montoCsv(c.utilidadUsd, f),
    c.margenPct,
    montoCsv(c.cxpUsd, f),
    montoCsv(c.gastosUsd, f),
    montoCsv(c.costosManualesUsd, f),
    montoCsv(c.anterior?.ingresosUsd, f),
    montoCsv(c.anterior?.costosUsd, f),
    montoCsv(c.anterior?.utilidadUsd, f),
    c.variacionUtilidad ? montoCsv(c.variacionUtilidad.delta, f) : "",
    c.variacionUtilidad?.pct ?? "",
    montoCsv(c.ivaFacturadoUsd, f),
    c.sinTasaIngresos,
    c.sinTasaCostos,
  ]);
  rows.push([
    "TOTAL",
    "",
    "",
    resultado.contenedores.reduce((s, c) => s + c.embarques.length, 0),
    montoCsv(resultado.totales.ingresosUsd, f),
    montoCsv(resultado.totales.costosUsd, f),
    montoCsv(resultado.totales.utilidadUsd, f),
    resultado.totales.margenPct,
    montoCsv(resultado.totales.cxpUsd, f),
    montoCsv(resultado.totales.gastosUsd, f),
    montoCsv(resultado.totales.costosManualesUsd, f),
    montoCsv(resultado.totales.anterior?.ingresosUsd, f),
    montoCsv(resultado.totales.anterior?.costosUsd, f),
    montoCsv(resultado.totales.anterior?.utilidadUsd, f),
    resultado.totales.variacionUtilidad
      ? montoCsv(resultado.totales.variacionUtilidad.delta, f)
      : "",
    resultado.totales.variacionUtilidad?.pct ?? "",
    montoCsv(resultado.totales.ivaFacturadoUsd, f),
    resultado.totales.sinTasaIngresos,
    resultado.totales.sinTasaCostos,
  ]);

  const lineas = [
    ...csvMeta("P&L por contenedor", f, opciones),
    csvLinea(["Período anterior", `${resultado.rangoAnterior.desde} a ${resultado.rangoAnterior.hasta}`]),
    "",
    ...csvMeta("Resumen por contenedor", f).slice(0, 1),
    rowsToCsv(headers, rows),
    "",
    csvLinea(["GASTO EXTERNO MENSUAL (NO ATRIBUIBLE A CONTENEDOR)"]),
    rowsToCsv(
      ["Mes", "Gastos", `Total (${f.moneda})`, "Sin tasa", "Categorías"],
      resultado.gastosExternos.map((m) => [
        m.mes,
        m.count,
        montoCsv(m.totalUsd, f),
        m.sinTasa,
        m.porCategoria.map((c) => `${c.label}: ${montoCsv(c.totalUsd, f)}`).join("; "),
      ]),
    ),
  ];
  return {
    filename: reportFilename("pyl-por-contenedor", hoy),
    content: lineas.join("\r\n"),
  };
}

export function buildPlContenedorDetalleCsv(
  contenedor: ContenedorPyl,
  resultado: PylResultado,
  opciones?: OpcionesReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const resumenHeaders = [
    "Contenedor",
    "Número físico",
    "Estado",
    "Embarques",
    `Ingresos (${f.moneda})`,
    `Costos (${f.moneda})`,
    `Utilidad (${f.moneda})`,
    "Margen %",
    `IVA facturado informativo (${f.moneda})`,
    "Facturas sin tasa",
    "Costos sin tasa",
  ];
  const resumen: CsvValue[][] = [[
    contenedor.ref,
    contenedor.containerNo ?? "",
    contenedor.status,
    contenedor.embarques.length,
    montoCsv(contenedor.ingresosUsd, f),
    montoCsv(contenedor.costosUsd, f),
    montoCsv(contenedor.utilidadUsd, f),
    contenedor.margenPct,
    montoCsv(contenedor.ivaFacturadoUsd, f),
    contenedor.sinTasaIngresos,
    contenedor.sinTasaCostos,
  ]];
  const docHeaders = [
    "Tipo documento",
    "Código",
    "Cliente o proveedor",
    "Fecha",
    "Embarque",
    "Categoría",
    "Moneda",
    "Monto original",
    `Monto USD (${f.moneda})`,
    "Proporción %",
    `Atribuido (${f.moneda})`,
    `IVA informativo (${f.moneda})`,
    "Sin tasa",
    "Asiento",
    "Origen",
  ];
  const lineas = [
    ...csvMeta(`P&L por contenedor · ${contenedor.ref}`, f, opciones, { grupo: contenedor.ref }),
    csvLinea(["Período anterior", `${resultado.rangoAnterior.desde} a ${resultado.rangoAnterior.hasta}`]),
    "",
    csvLinea(["RESUMEN DEL CONTENEDOR"]),
    rowsToCsv(resumenHeaders, resumen),
    "",
    csvLinea(["INGRESOS (BASE SIN IVA)"]),
    rowsToCsv(docHeaders, contenedor.ingresos.map((d) => documentoCsv(d, f))),
    "",
    csvLinea(["COSTOS (SIN DOBLE CONTEO)"]),
    rowsToCsv(docHeaders, contenedor.costos.map((d) => documentoCsv(d, f))),
    "",
    csvLinea(["COSTOS POR CATEGORÍA"]),
    rowsToCsv(
      ["Categoría", `Monto (${f.moneda})`],
      contenedor.costosPorCategoria.map((c) => [c.label, montoCsv(c.montoUsd, f)]),
    ),
    "",
    csvLinea(["EMBARQUES DEL CONTENEDOR"]),
    rowsToCsv(
      ["Embarque", "Cliente", "Shipping Mark", "CBM", "Fracción %", "Origen"],
      contenedor.embarques.map((e) => [
        e.code,
        e.clientName ?? "",
        e.clientMarkbox ?? "",
        e.cbm,
        Math.round(e.fraccion * 10000) / 100,
        e.href,
      ]),
    ),
  ];
  return {
    filename: reportFilename(`pyl-contenedor-${contenedor.ref}`, hoy),
    content: lineas.join("\r\n"),
  };
}

// ── CSV: Aging ─────────────────────────────────────────────────

export function buildAgingCsv(
  resultado: AgingResultado,
  opciones?: OpcionesReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const tramosHeaders = TRAMOS_AGING.map((t) => t.label);
  const filasLado = (lado: AgingLadoResumen): CsvValue[][] => {
    const rows: CsvValue[][] = lado.grupos.map((g) => [
      g.label,
      g.markbox ?? "",
      ...TRAMOS_AGING.map((t) => montoCsv(g.tramos[t.id], f)),
      montoCsv(g.saldoTotalUsd, f),
      montoCsv(g.anteriorTotalUsd, f),
      g.variacion ? montoCsv(g.variacion.delta, f) : "",
      g.variacion?.pct ?? "",
      g.count,
      g.sinTasaCount,
    ]);
    rows.push([
      "TOTAL",
      "",
      ...TRAMOS_AGING.map((t) => montoCsv(lado.totales.tramos[t.id], f)),
      montoCsv(lado.totales.saldoTotalUsd, f),
      montoCsv(lado.anterior?.saldoTotalUsd, f),
      lado.variacion ? montoCsv(lado.variacion.delta, f) : "",
      lado.variacion?.pct ?? "",
      lado.totales.count,
      lado.totales.sinTasaCount,
    ]);
    return rows;
  };
  const headers = [
    "Contraparte",
    "Shipping Mark / id",
    ...tramosHeaders.map((t) => `${t} (${f.moneda})`),
    `Total (${f.moneda})`,
    `Anterior (${f.moneda})`,
    `Variación (${f.moneda})`,
    "Variación %",
    "Documentos",
    "Sin tasa",
  ];
  const lineas = [
    ...csvMeta("Aging CxC / CxP", f, opciones, {
      corte: resultado.corte,
      corteAnterior: resultado.corteAnterior,
    }),
    "",
    csvLinea([resultado.cxc.etiqueta.toUpperCase()]),
    rowsToCsv(headers, filasLado(resultado.cxc)),
    "",
    csvLinea([resultado.cxp.etiqueta.toUpperCase()]),
    rowsToCsv(headers, filasLado(resultado.cxp)),
  ];
  return {
    filename: reportFilename("aging-cxc-cxp", hoy),
    content: lineas.join("\r\n"),
  };
}

export function buildAgingDetalleCsv(
  lado: AgingLadoResumen,
  grupo: AgingGrupo,
  docs: readonly DocumentoAging[],
  resultado: AgingResultado,
  opciones?: OpcionesReporte,
  opts: { tramo?: TramoAging | null } = {},
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const headers = [
    "Documento",
    "Contraparte",
    "Emisión",
    "Vence",
    "Días vencido",
    "Tramo",
    "Moneda",
    "Total original",
    "Saldo documento",
    "Fracción contenedor",
    "Saldo atribuido",
    `Saldo (${f.moneda})`,
    "Contenedores",
    "Sin tasa",
    "Pagos",
    "Asiento",
    "Origen",
  ];
  const rows: CsvValue[][] = docs.map((d) => [
    d.codigo,
    d.contraparteNombre,
    d.fechaEmision ?? "",
    d.fechaVence ?? "",
    d.diasVencido ?? "",
    etiquetaTramo(d.tramo),
    d.monedaOriginal,
    d.montoTotalOriginal,
    d.saldoOriginalDocumento,
    Math.round(d.fraccionContenedor * 10000) / 100,
    d.saldoOriginal,
    montoCsv(d.saldoUsd, f),
    d.contenedores.map((c) => `${c.ref} (${Math.round(c.fraccion * 10000) / 100} %)`).join("; "),
    d.sinTasa ? "Sí" : "No",
    d.pagos
      .map((p) => `${p.codigo} ${p.fecha} ${p.montoOriginal} ${p.moneda}`)
      .join("; "),
    d.asientoCodigo ?? "",
    d.origenHref,
  ]);
  const lineas = [
    ...csvMeta(`${lado.etiqueta} · ${grupo.label}`, f, opciones, {
      corte: resultado.corte,
      corteAnterior: resultado.corteAnterior,
      grupo: grupo.label,
      tramo: opts.tramo ?? null,
    }),
    "",
    rowsToCsv(headers, rows),
  ];
  return {
    filename: reportFilename(`aging-${lado.lado}-${grupo.key}`, hoy),
    content: lineas.join("\r\n"),
  };
}

// ── Contenido PDF ──────────────────────────────────────────────

function seccionContenedores(resultado: PylResultado, titulo = "Resumen por contenedor"): ReportePdfSeccion {
  const f = resultado.filtros;
  return {
    titulo,
    columnas: [
      { label: "Contenedor", width: 1.6 },
      { label: "Embarques", width: 0.7, align: "right" },
      { label: `Ingresos ${f.moneda}`, width: 1.1, align: "right" },
      { label: `Costos ${f.moneda}`, width: 1.1, align: "right" },
      { label: `Utilidad ${f.moneda}`, width: 1.1, align: "right" },
      { label: "Margen", width: 0.7, align: "right" },
    ],
    filas: resultado.contenedores.map((c) => [
      `${c.ref}${c.containerNo ? ` · ${c.containerNo}` : ""}`,
      String(c.embarques.length),
      valorUsd(c.ingresosUsd, f),
      valorUsd(c.costosUsd, f),
      valorUsd(c.utilidadUsd, f),
      porcentajeTxt(c.margenPct),
    ]),
    totales: [
      "TOTAL",
      String(resultado.contenedores.reduce((s, c) => s + c.embarques.length, 0)),
      valorUsd(resultado.totales.ingresosUsd, f),
      valorUsd(resultado.totales.costosUsd, f),
      valorUsd(resultado.totales.utilidadUsd, f),
      porcentajeTxt(resultado.totales.margenPct),
    ],
    nota:
      resultado.totales.sinTasaIngresos > 0 || resultado.totales.sinTasaCostos > 0
        ? `Conversión incompleta: ${resultado.totales.sinTasaIngresos} factura(s) y ${resultado.totales.sinTasaCostos} costo(s) sin tasa quedaron fuera de los totales en USD.`
        : "Ingresos = base sin IVA de facturas emitidas (sin borradores ni anuladas). Costos = CxP vivas, gastos y costos manuales sin doble conteo.",
  };
}

function seccionGastosExternos(resultado: PylResultado): ReportePdfSeccion {
  const f = resultado.filtros;
  return {
    titulo: "Gasto externo mensual (no atribuible a contenedor)",
    columnas: [
      { label: "Mes", width: 1 },
      { label: "Gastos", width: 0.8, align: "right" },
      { label: `Total ${f.moneda}`, width: 1.2, align: "right" },
      { label: "Sin tasa", width: 0.7, align: "right" },
      { label: "Categorías", width: 3 },
    ],
    filas: resultado.gastosExternos.map((m) => [
      m.mes,
      String(m.count),
      valorUsd(m.totalUsd, f),
      String(m.sinTasa),
      m.porCategoria.map((c) => `${c.label}: ${valorUsd(c.totalUsd, f)}`).join(" · ") || "—",
    ]),
    totales: [
      "TOTAL",
      String(resultado.totales.gastoExternoCount),
      valorUsd(resultado.totales.gastoExternoUsd, f),
      String(resultado.totales.gastoExternoSinTasa),
      "",
    ],
  };
}

function seccionDocumentosPyl(
  titulo: string,
  docs: readonly DocumentoPyl[],
  filtros: FiltrosReporte,
): ReportePdfSeccion {
  return {
    titulo,
    columnas: [
      { label: "Documento", width: 1.2 },
      { label: "Tipo", width: 0.9 },
      { label: "Fecha", width: 0.8 },
      { label: "Embarque", width: 1 },
      { label: "Categoría / contraparte", width: 1.5 },
      { label: `Atribuido ${filtros.moneda}`, width: 1.1, align: "right" },
      { label: "%", width: 0.5, align: "right" },
      { label: "Sin tasa", width: 0.6 },
    ],
    filas: docs.map((d) => [
      d.codigo,
      d.tipo === "factura"
        ? "Factura"
        : d.tipo === "cxp"
          ? "CxP"
          : d.tipo === "gasto_contenedor"
            ? "Gasto cont."
            : d.tipo === "gasto_embarque"
              ? "Gasto emb."
              : d.tipo === "costo_manual"
                ? "Costo manual"
                : "Gasto externo",
      d.fecha ?? "—",
      d.embarqueCodigo ?? "—",
      d.detalle,
      valorUsd(d.montoAtribuidoUsd, filtros),
      porcentajeTxt(d.proporcion * 100),
      d.sinTasa ? "Sí" : "No",
    ]),
  };
}

export function buildPlContenedorPdf(
  resultado: PylResultado,
  opciones?: OpcionesReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const secciones: ReportePdfSeccion[] = [seccionContenedores(resultado)];
  secciones.push(seccionGastosExternos(resultado));
  if (f.contenedor && resultado.contenedores.length === 1) {
    const c = resultado.contenedores[0];
    secciones.push(seccionDocumentosPyl("Ingresos del contenedor (base sin IVA)", c.ingresos, f));
    secciones.push(seccionDocumentosPyl("Costos del contenedor", c.costos, f));
  }
  return {
    titulo: "P&L por contenedor",
    subtitulo: `Ingresos sin IVA, costos sin doble conteo y gasto externo separado · ${f.moneda}`,
    generadoEl,
    filtros: [
      ...metaFiltros(f, opciones),
      { label: "Período anterior", value: `${resultado.rangoAnterior.desde} a ${resultado.rangoAnterior.hasta}` },
    ],
    avisos: resultado.advertencias,
    secciones,
  };
}

export function buildPlContenedorDetallePdf(
  contenedor: ContenedorPyl,
  resultado: PylResultado,
  opciones?: OpcionesReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const secciones: ReportePdfSeccion[] = [
    {
      titulo: "Resumen del contenedor",
      columnas: [
        { label: "Contenedor", width: 1.8 },
        { label: "Embarques", width: 0.7, align: "right" },
        { label: `Ingresos ${f.moneda}`, width: 1.1, align: "right" },
        { label: `Costos ${f.moneda}`, width: 1.1, align: "right" },
        { label: `Utilidad ${f.moneda}`, width: 1.1, align: "right" },
        { label: "Margen", width: 0.7, align: "right" },
      ],
      filas: [[
        `${contenedor.ref}${contenedor.containerNo ? ` · ${contenedor.containerNo}` : ""}`,
        String(contenedor.embarques.length),
        valorUsd(contenedor.ingresosUsd, f),
        valorUsd(contenedor.costosUsd, f),
        valorUsd(contenedor.utilidadUsd, f),
        porcentajeTxt(contenedor.margenPct),
      ]],
    },
    seccionDocumentosPyl("Ingresos (base sin IVA)", contenedor.ingresos, f),
    seccionDocumentosPyl("Costos (sin doble conteo)", contenedor.costos, f),
  ];
  return {
    titulo: `P&L por contenedor · ${contenedor.ref}`,
    subtitulo: `${contenedor.containerNo ?? "Sin número físico"} · ${contenedor.status} · ${f.moneda}`,
    generadoEl,
    filtros: [
      ...metaFiltros(f, opciones, { grupo: contenedor.ref }),
      { label: "Período anterior", value: `${resultado.rangoAnterior.desde} a ${resultado.rangoAnterior.hasta}` },
    ],
    avisos: resultado.advertencias,
    secciones,
  };
}

function seccionLadoAging(lado: AgingLadoResumen, filtros: FiltrosReporte): ReportePdfSeccion {
  return {
    titulo: lado.etiqueta,
    columnas: [
      { label: "Contraparte", width: 2 },
      ...TRAMOS_AGING.map((t) => ({ label: t.label, width: 0.9, align: "right" as const })),
      { label: `Total ${filtros.moneda}`, width: 1.1, align: "right" as const },
      { label: `Vs. anterior`, width: 1, align: "right" as const },
    ],
    filas: lado.grupos.map((g) => [
      g.label,
      ...TRAMOS_AGING.map((t) => valorUsd(g.tramos[t.id], filtros)),
      valorUsd(g.saldoTotalUsd, filtros),
      g.variacion ? `${signo(g.variacion, filtros).usd} (${signo(g.variacion, filtros).pct})` : "—",
    ]),
    totales: [
      "TOTAL",
      ...TRAMOS_AGING.map((t) => valorUsd(lado.totales.tramos[t.id], filtros)),
      valorUsd(lado.totales.saldoTotalUsd, filtros),
      lado.variacion
        ? `${signo(lado.variacion, filtros).usd} (${signo(lado.variacion, filtros).pct})`
        : "—",
    ],
    nota:
      lado.totales.sinTasaCount > 0
        ? `${lado.totales.sinTasaCount} documento(s) con saldo sin tasa quedaron fuera de los tramos en USD.`
        : undefined,
  };
}

export function buildAgingPdf(
  resultado: AgingResultado,
  opciones?: OpcionesReporte,
  opts: { lado?: "cxc" | "cxp" | null; grupo?: string | null; tramo?: TramoAging | null } = {},
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const secciones: ReportePdfSeccion[] = [];
  const lados: AgingLadoResumen[] = [];
  if (!opts.lado || opts.lado === "cxc") lados.push(resultado.cxc);
  if (!opts.lado || opts.lado === "cxp") lados.push(resultado.cxp);
  for (const lado of lados) {
    if (opts.grupo) {
      const grupos = lado.grupos.filter((g) => g.key === opts.grupo);
      if (grupos.length === 0) continue;
      const grupo = grupos[0];
      const docs = opts.tramo
        ? grupo.documentos.filter((d) => d.tramo === opts.tramo)
        : grupo.documentos;
      secciones.push({
        titulo: `${lado.etiqueta} · ${grupo.label}`,
        columnas: [
          { label: "Documento", width: 1.2 },
          { label: "Emisión", width: 0.9 },
          { label: "Vence", width: 0.9 },
          { label: "Días", width: 0.5, align: "right" },
          { label: "Tramo", width: 0.7 },
          { label: "Saldo original", width: 1 },
          { label: "Contenedores", width: 1.3 },
          { label: `Saldo ${f.moneda}`, width: 1.1, align: "right" },
          { label: "Pagos", width: 1.5 },
        ],
        filas: docs.map((d) => [
          d.codigo,
          d.fechaEmision ?? "—",
          d.fechaVence ?? "—",
          d.diasVencido == null ? "—" : String(d.diasVencido),
          etiquetaTramo(d.tramo),
          `${d.monedaOriginal} ${d.saldoOriginal.toFixed(2)}${
            d.fraccionContenedor < 1
              ? ` (de ${d.monedaOriginal} ${d.saldoOriginalDocumento.toFixed(2)} · ${Math.round(d.fraccionContenedor * 10000) / 100} %)`
              : ""
          }`,
          d.contenedores.map((c) => c.ref).join("; ") || "—",
          valorUsd(d.saldoUsd, f),
          d.pagos.length
            ? d.pagos.map((p) => `${p.codigo} ${p.fecha}`).join("; ")
            : "Sin pagos",
        ]),
      });
    } else {
      secciones.push(seccionLadoAging(lado, f));
    }
  }
  return {
    titulo: "Aging CxC / CxP",
    subtitulo: `Saldos por tramos a la fecha de corte · ${f.moneda}`,
    generadoEl,
    filtros: metaFiltros(f, opciones, {
      corte: resultado.corte,
      corteAnterior: resultado.corteAnterior,
      grupo: opts.grupo ?? null,
      tramo: opts.tramo ?? null,
    }),
    avisos: resultado.advertencias,
    secciones,
  };
}

// ── Enlaces de exportación ─────────────────────────────────────

export function hrefExportPdf(
  base: "/studio/reportes/pl-contenedor/pdf" | "/studio/reportes/aging/pdf",
  filtros: FiltrosReporte,
  extra?: Record<string, string | null | undefined>,
): string {
  return hrefConFiltros(base, filtros, extra);
}

export function hrefDetallePyl(contenedorId: string, filtros: FiltrosReporte): string {
  return hrefConFiltros(`/studio/reportes/pl-contenedor/${encodeURIComponent(contenedorId)}`, filtros);
}

export function hrefDetalleAging(
  lado: "cxc" | "cxp",
  grupoKey: string,
  filtros: FiltrosReporte,
  tramo?: TramoAging | null,
): string {
  return hrefConFiltros(
    `/studio/reportes/aging/${lado}/${encodeURIComponent(grupoKey)}`,
    filtros,
    tramo ? { tramo } : undefined,
  );
}

export function hrefAsientoFiltrado(
  asientoId: string | null | undefined,
  filtros: FiltrosReporte,
  volver: string,
): string | null {
  return hrefAsiento(asientoId, filtros, volver);
}

export { hrefDocumento, filtrosAQuery };
export type { DocumentoAging, OpcionFiltro };

// ── SDD-0748 · Fase 2A: estados financieros base ───────────────

function montoCsvMoneda(
  usd: number | null | undefined,
  moneda: MonedaReporte,
  tasa: number | null,
): number | "" {
  const v = montoEnMoneda(usd, moneda, tasa);
  return v === null ? "" : v;
}

function valorMoneda(
  usd: number | null | undefined,
  moneda: MonedaReporte,
  tasa: number | null,
): string {
  return formatearMontoReporte(usd, moneda, tasa);
}

function pctFirmado(pct: number | null | undefined): string {
  if (pct == null || !Number.isFinite(pct)) return "—";
  return `${pct > 0 ? "+" : ""}${String(Math.round(pct * 100) / 100).replace(".", ",")} %`;
}

function signoMoneda(
  v: Variacion | null | undefined,
  moneda: MonedaReporte,
  tasa: number | null,
): { usd: string; pct: string } {
  if (!v) return { usd: "—", pct: "—" };
  const abs = valorMoneda(Math.abs(v.delta), moneda, tasa);
  const usd = v.delta > 0 ? `+${abs}` : v.delta < 0 ? `-${abs}` : abs;
  return { usd, pct: pctFirmado(v.pct) };
}

function metaMoneda(moneda: MonedaReporte, tasa: number | null): { label: string; value: string }[] {
  return [
    { label: "Moneda", value: nombreMoneda(moneda) },
    {
      label: "Tasa explícita",
      value:
        moneda === "USD"
          ? "No aplica (USD canónico)"
          : `${tasa ?? "—"} ${moneda} por 1 USD`,
    },
  ];
}

function metaPeriodo(f: FiltrosPeriodo, rangoAnterior: { desde: string; hasta: string }): { label: string; value: string }[] {
  return [
    { label: "Período", value: `${f.desde} a ${f.hasta}` },
    { label: "Período anterior", value: `${rangoAnterior.desde} a ${rangoAnterior.hasta}` },
    ...metaMoneda(f.moneda, f.tasa),
  ];
}

function metaBalance(f: FiltrosBalance, etiquetaResultado: string): { label: string; value: string }[] {
  return [
    { label: "Corte", value: f.corte },
    { label: "Corte comparativo", value: f.corteAnterior },
    ...metaMoneda(f.moneda, f.tasa),
    { label: "Resultado", value: etiquetaResultado },
  ];
}

function metaComprobacion(f: FiltrosComprobacion, nota: string): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [
    { label: "Corte", value: f.corte },
  ];
  if (f.comparar) out.push({ label: "Corte comparativo", value: f.comparar });
  out.push(...metaMoneda(f.moneda, f.tasa));
  out.push({ label: "Base", value: nota });
  return out;
}

function csvMetaDesde(titulo: string, meta: { label: string; value: string }[], nota: string, avisos: readonly string[]): string[] {
  const lineas: string[] = [
    csvLinea([`${MARCA} — ${titulo}`]),
    ...meta.map((m) => csvLinea([m.label, m.value])),
    csvLinea(["Nota", nota]),
  ];
  for (const a of avisos) lineas.push(csvLinea(["Aviso", a]));
  return lineas;
}

function filaCuentaCsv(r: FilaEstadoCuenta, moneda: MonedaReporte, tasa: number | null): CsvValue[] {
  return [
    r.code,
    r.name,
    r.tipoLabel,
    r.nivel,
    r.esGrupo ? "Sí" : "No",
    montoCsvMoneda(r.montoDirectoUsd, moneda, tasa),
    montoCsvMoneda(r.montoTotalUsd, moneda, tasa),
    montoCsvMoneda(r.montoDirectoAnteriorUsd, moneda, tasa),
    montoCsvMoneda(r.montoTotalAnteriorUsd, moneda, tasa),
    montoCsvMoneda(r.variacion.delta, moneda, tasa),
    r.variacion.pct ?? "",
  ];
}

function headersCuentaCsv(moneda: MonedaReporte): string[] {
  return [
    "Cuenta",
    "Nombre",
    "Tipo",
    "Nivel",
    "Es grupo",
    `Saldo directo (${moneda})`,
    `Total con hijas (${moneda})`,
    `Directo anterior (${moneda})`,
    `Total anterior (${moneda})`,
    `Variación (${moneda})`,
    "Variación %",
  ];
}

function filaCuentaPdf(
  r: FilaEstadoCuenta,
  moneda: MonedaReporte,
  tasa: number | null,
): string[] {
  const prefijo = r.nivel > 0 ? `${"— ".repeat(Math.min(r.nivel, 4))}` : "";
  const v = signoMoneda(r.variacion, moneda, tasa);
  return [
    `${prefijo}${r.code}`,
    r.name,
    valorMoneda(r.montoActualUsd, moneda, tasa),
    valorMoneda(r.montoAnteriorUsd, moneda, tasa),
    v.usd,
    v.pct,
  ];
}

function seccionCuentasPdf(
  titulo: string,
  filas: readonly FilaEstadoCuenta[],
  moneda: MonedaReporte,
  tasa: number | null,
  total: { actual: number; anterior: number; variacion: Variacion },
): ReportePdfSeccion {
  const v = signoMoneda(total.variacion, moneda, tasa);
  return {
    titulo,
    columnas: [
      { label: "Cuenta", width: 0.9 },
      { label: "Nombre", width: 2.4 },
      { label: `Saldo ${moneda}`, width: 1.1, align: "right" },
      { label: "Anterior", width: 1.1, align: "right" },
      { label: "Variación", width: 1.1, align: "right" },
      { label: "%", width: 0.7, align: "right" },
    ],
    filas: filas.map((f) => filaCuentaPdf(f, moneda, tasa)),
    totales: [
      "Total",
      "",
      valorMoneda(total.actual, moneda, tasa),
      valorMoneda(total.anterior, moneda, tasa),
      v.usd,
      v.pct,
    ],
    nota:
      "Las cuentas grupo muestran su total con hijas; cada cuenta hoja muestra su saldo directo (saldo con rollup menos hijas).",
  };
}

// ── Estado de resultados: CSV y PDF ────────────────────────────

export function buildEstadoResultadosCsv(
  resultado: EstadoResultadosReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const t = resultado.totales;
  const ant = resultado.anterior;
  const v = resultado.variaciones;
  const ing = resultado.ingreso;
  const control = resultado.controlIngreso;
  const d = control.descripcion;

  const lineas: string[] = [
    ...csvMetaDesde(
      "Estado de resultados del período",
      metaPeriodo(f, resultado.rangoAnterior),
      "Estado de resultados calculado desde el mayor en USD funcional y expresado en la moneda elegida. La cifra oficial de ingreso y su control contra la cuenta 4.5 se muestran aparte, en USD.",
      resultado.advertencias,
    ),
    "",
    csvLinea(["INGRESO OFICIAL DEL PERÍODO (USD)"]),
    rowsToCsv(
      ["Concepto", "Valor"],
      [
        ["Facturado sin IVA (total)", ing.facturado.total],
        ["Facturado sin IVA (propio)", ing.facturado.propio],
        ["Facturado sin IVA (terceros)", ing.facturado.terceros],
        ["Facturas que suman", ing.facturas],
        ["Facturas sin tasa (fuera de totales)", ing.sinConvertir],
        ["Control contra cuenta 4.5", control.etiqueta],
        [`Saldo mayor cuenta ${CUENTA_VENTAS} (asientos de factura, USD)`, ing.mayor?.ventas ?? ""],
        ["Ingresos del mayor (USD)", ing.mayor?.ingresos ?? ""],
        ["Otros ingresos del mayor (USD)", ing.mayor?.otrosIngresos ?? ""],
        ["Ajuste documental por anulaciones (USD)", ing.ajusteAnulacionesUsd ?? ""],
        ["Base comparada (USD)", ing.baseComparacionUsd ?? ""],
        ["Diferencia base − mayor (USD)", ing.diferenciaUsd ?? ""],
        ["Descripción del control", d.diferenciaTexto ?? ""],
        ["Causa del control I2", causaDelControlI2(ing) ?? ""],
      ],
    ),
    ...(resultado.ingresoAnterior
      ? [
          "",
          rowsToCsv(
            ["Concepto", "Valor"],
            [
              ["Facturado oficial período anterior (USD)", resultado.ingresoAnterior.facturado.total],
              ["Facturas período anterior", resultado.ingresoAnterior.facturas],
              ["Facturas sin tasa período anterior", resultado.ingresoAnterior.sinConvertir],
            ],
          ),
        ]
      : []),
    ...(resultado.variacionIngresoOficial
      ? [
          "",
          rowsToCsv(
            ["Ingreso oficial", "Variación (USD)", "Variación %"],
            [[
              "Actual vs período anterior",
              resultado.variacionIngresoOficial.delta,
              resultado.variacionIngresoOficial.pct ?? "",
            ]],
          ),
        ]
      : []),
    "",
    csvLinea(["RESUMEN DEL ESTADO DE RESULTADOS"]),
    rowsToCsv(
      [
        "Concepto",
        `Actual (${f.moneda})`,
        `Anterior (${f.moneda})`,
        `Variación (${f.moneda})`,
        "Variación %",
      ],
      [
        ["Ingresos", montoCsvMoneda(t.ingresos, f.moneda, f.tasa), montoCsvMoneda(ant.ingresos, f.moneda, f.tasa), montoCsvMoneda(v.ingresos.delta, f.moneda, f.tasa), v.ingresos.pct ?? ""],
        ["Costo de ventas", montoCsvMoneda(t.costoVentas, f.moneda, f.tasa), montoCsvMoneda(ant.costoVentas, f.moneda, f.tasa), montoCsvMoneda(v.costoVentas.delta, f.moneda, f.tasa), v.costoVentas.pct ?? ""],
        ["Utilidad bruta", montoCsvMoneda(t.utilidadBruta, f.moneda, f.tasa), montoCsvMoneda(ant.utilidadBruta, f.moneda, f.tasa), montoCsvMoneda(v.utilidadBruta.delta, f.moneda, f.tasa), v.utilidadBruta.pct ?? ""],
        ["Gastos operativos", montoCsvMoneda(t.gastosOperativos, f.moneda, f.tasa), montoCsvMoneda(ant.gastosOperativos, f.moneda, f.tasa), montoCsvMoneda(v.gastosOperativos.delta, f.moneda, f.tasa), v.gastosOperativos.pct ?? ""],
        ["Utilidad neta", montoCsvMoneda(t.utilidadNeta, f.moneda, f.tasa), montoCsvMoneda(ant.utilidadNeta, f.moneda, f.tasa), montoCsvMoneda(v.utilidadNeta.delta, f.moneda, f.tasa), v.utilidadNeta.pct ?? ""],
      ],
    ),
    "",
    csvLinea(["INGRESOS POR CUENTA"]),
    rowsToCsv(headersCuentaCsv(f.moneda), resultado.ingresos.map((r) => filaCuentaCsv(r, f.moneda, f.tasa))),
    "",
    csvLinea(["COSTO DE VENTAS POR CUENTA"]),
    rowsToCsv(headersCuentaCsv(f.moneda), resultado.costoVentas.map((r) => filaCuentaCsv(r, f.moneda, f.tasa))),
    "",
    csvLinea(["GASTOS OPERATIVOS POR CUENTA"]),
    rowsToCsv(headersCuentaCsv(f.moneda), resultado.gastosOperativos.map((r) => filaCuentaCsv(r, f.moneda, f.tasa))),
  ];
  return {
    filename: reportFilename("estado-resultados", hoy),
    content: lineas.join("\r\n"),
  };
}

export function buildEstadoResultadosPdf(
  resultado: EstadoResultadosReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const t = resultado.totales;
  const ant = resultado.anterior;
  const v = resultado.variaciones;
  const ing = resultado.ingreso;
  const control = resultado.controlIngreso;
  const d = control.descripcion;

  const filasOficial: string[][] = [
    ["Facturado sin IVA (total, USD)", valorMoneda(ing.facturado.total, "USD", null)],
    ["Facturado sin IVA (propio, USD)", valorMoneda(ing.facturado.propio, "USD", null)],
    ["Facturado sin IVA (terceros, USD)", valorMoneda(ing.facturado.terceros, "USD", null)],
    ["Facturas que suman", String(ing.facturas)],
    ["Facturas sin tasa (fuera de totales)", String(ing.sinConvertir)],
    ["Control contra cuenta 4.5", control.etiqueta],
    [`Saldo mayor cuenta ${CUENTA_VENTAS} (USD)`, valorMoneda(ing.mayor?.ventas ?? null, "USD", null)],
    ["Ingresos del mayor (USD)", valorMoneda(ing.mayor?.ingresos ?? null, "USD", null)],
    ["Otros ingresos del mayor (USD)", valorMoneda(ing.mayor?.otrosIngresos ?? null, "USD", null)],
    ["Ajuste documental por anulaciones (USD)", valorMoneda(ing.ajusteAnulacionesUsd, "USD", null)],
    ["Base comparada (USD)", valorMoneda(ing.baseComparacionUsd, "USD", null)],
    ["Diferencia base − mayor (USD)", valorMoneda(ing.diferenciaUsd, "USD", null)],
  ];
  if (d.diferenciaTexto) filasOficial.push(["Descripción del control", d.diferenciaTexto]);
  const causa = causaDelControlI2(ing);
  if (causa) filasOficial.push(["Causa del control I2", causa]);
  if (resultado.ingresoAnterior) {
    filasOficial.push([
      "Facturado oficial período anterior (USD)",
      valorMoneda(resultado.ingresoAnterior.facturado.total, "USD", null),
    ]);
  }
  if (resultado.variacionIngresoOficial) {
    const sv = signoMoneda(resultado.variacionIngresoOficial, "USD", null);
    filasOficial.push([
      "Variación del ingreso oficial vs período anterior",
      `${sv.usd} (${sv.pct})`,
    ]);
  }

  const seccionResumen: ReportePdfSeccion = {
    titulo: "Resumen del estado de resultados (desde el mayor)",
    columnas: [
      { label: "Concepto", width: 1.8 },
      { label: `Actual ${f.moneda}`, width: 1.2, align: "right" },
      { label: "Anterior", width: 1.2, align: "right" },
      { label: "Variación", width: 1.2, align: "right" },
      { label: "%", width: 0.7, align: "right" },
    ],
    filas: [
      ["Ingresos", "ingresos"],
      ["Costo de ventas", "costoVentas"],
      ["Utilidad bruta", "utilidadBruta"],
      ["Gastos operativos", "gastosOperativos"],
      ["Utilidad neta", "utilidadNeta"],
    ].map(([label, key]) => {
      const k = key as keyof typeof t;
      const sv = signoMoneda(v[k], f.moneda, f.tasa);
      return [
        label,
        valorMoneda(t[k], f.moneda, f.tasa),
        valorMoneda(ant[k], f.moneda, f.tasa),
        sv.usd,
        sv.pct,
      ];
    }),
  };

  return {
    titulo: "Estado de resultados del período",
    subtitulo: `Detalle por cuenta desde el mayor · ${f.moneda} · cifra oficial de ingreso en USD`,
    generadoEl,
    filtros: metaPeriodo(f, resultado.rangoAnterior),
    avisos: [
      ...resultado.advertencias,
      "El estado de resultados sale del mayor en USD funcional y se expresa en la moneda elegida; la cifra oficial de ingreso y su control contra la cuenta 4.5 se muestran en USD y no se reemplazan por el mayor.",
    ],
    secciones: [
      {
        titulo: "Ingreso oficial del período (USD) — control contra cuenta 4.5",
        columnas: [
          { label: "Concepto", width: 2.2 },
          { label: "Valor", width: 2.8 },
        ],
        filas: filasOficial,
      },
      seccionResumen,
      seccionCuentasPdf("Ingresos por cuenta", resultado.ingresos, f.moneda, f.tasa, {
        actual: t.ingresos,
        anterior: ant.ingresos,
        variacion: v.ingresos,
      }),
      seccionCuentasPdf("Costo de ventas por cuenta", resultado.costoVentas, f.moneda, f.tasa, {
        actual: t.costoVentas,
        anterior: ant.costoVentas,
        variacion: v.costoVentas,
      }),
      seccionCuentasPdf("Gastos operativos por cuenta", resultado.gastosOperativos, f.moneda, f.tasa, {
        actual: t.gastosOperativos,
        anterior: ant.gastosOperativos,
        variacion: v.gastosOperativos,
      }),
    ],
  };
}

// ── Balance general: CSV y PDF ─────────────────────────────────

export function buildBalanceGeneralCsv(
  resultado: BalanceGeneralReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const e = resultado.ecuacion;
  const t = resultado.totales;
  const ant = resultado.anterior;
  const comp = resultado.comparativo;
  const lineas: string[] = [
    ...csvMetaDesde(
      "Balance general a una fecha",
      metaBalance(f, resultado.etiquetaResultado),
      `${resultado.notaResultado} Saldos en USD funcional convertidos a la moneda elegida.`,
      resultado.advertencias,
    ),
    "",
    csvLinea(["VERIFICACIÓN A = P + PT + R"]),
    rowsToCsv(
      ["Concepto", `Actual (${f.moneda})`, `Anterior (${f.moneda})`, `Variación (${f.moneda})`, "Variación %"],
      [
        ["Activo", montoCsvMoneda(t.assets, f.moneda, f.tasa), montoCsvMoneda(ant.assets, f.moneda, f.tasa), montoCsvMoneda(comp.activos.delta, f.moneda, f.tasa), comp.activos.pct ?? ""],
        ["Pasivo", montoCsvMoneda(t.liabilities, f.moneda, f.tasa), montoCsvMoneda(ant.liabilities, f.moneda, f.tasa), montoCsvMoneda(comp.pasivos.delta, f.moneda, f.tasa), comp.pasivos.pct ?? ""],
        ["Patrimonio", montoCsvMoneda(t.equity, f.moneda, f.tasa), montoCsvMoneda(ant.equity, f.moneda, f.tasa), montoCsvMoneda(comp.patrimonio.delta, f.moneda, f.tasa), comp.patrimonio.pct ?? ""],
        [resultado.etiquetaResultado, montoCsvMoneda(t.netIncome, f.moneda, f.tasa), montoCsvMoneda(ant.netIncome, f.moneda, f.tasa), montoCsvMoneda(comp.resultadoAcumulado.delta, f.moneda, f.tasa), comp.resultadoAcumulado.pct ?? ""],
        ["Pasivo + Patrimonio + Resultado", montoCsvMoneda(e.totalDerecho, f.moneda, f.tasa), montoCsvMoneda(totalDerechoBalance(ant), f.moneda, f.tasa), montoCsvMoneda(comp.totalDerecho.delta, f.moneda, f.tasa), comp.totalDerecho.pct ?? ""],
        ["Diferencia Activo − derecho", montoCsvMoneda(e.diferencia, f.moneda, f.tasa), montoCsvMoneda(ant.difference, f.moneda, f.tasa), "", ""],
      ],
    ),
    csvLinea(["Estado del cuadre", e.cuadra ? "Cuadra" : "Descuadre"]),
    "",
    csvLinea(["ACTIVO"]),
    rowsToCsv(headersCuentaCsv(f.moneda), resultado.activos.map((r) => filaCuentaCsv(r, f.moneda, f.tasa))),
    "",
    csvLinea(["PASIVO"]),
    rowsToCsv(headersCuentaCsv(f.moneda), resultado.pasivos.map((r) => filaCuentaCsv(r, f.moneda, f.tasa))),
    "",
    csvLinea(["PATRIMONIO"]),
    rowsToCsv(headersCuentaCsv(f.moneda), resultado.patrimonio.map((r) => filaCuentaCsv(r, f.moneda, f.tasa))),
  ];
  return {
    filename: reportFilename("balance-general", hoy),
    content: lineas.join("\r\n"),
  };
}

function totalDerechoBalance(b: { liabilities: number; equity: number; netIncome: number }): number {
  return Math.round((b.liabilities + b.equity + b.netIncome + Number.EPSILON) * 100) / 100;
}

export function buildBalanceGeneralPdf(
  resultado: BalanceGeneralReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const e = resultado.ecuacion;
  const t = resultado.totales;
  const ant = resultado.anterior;
  const comp = resultado.comparativo;

  const filaResumen = (
    label: string,
    actual: number,
    anterior: number,
    v: Variacion,
  ): string[] => {
    const sv = signoMoneda(v, f.moneda, f.tasa);
    return [
      label,
      valorMoneda(actual, f.moneda, f.tasa),
      valorMoneda(anterior, f.moneda, f.tasa),
      sv.usd,
      sv.pct,
    ];
  };

  return {
    titulo: "Balance general a una fecha",
    subtitulo: `Activo, Pasivo, Patrimonio y resultado acumulado sin cierre contra 3.4 · ${f.moneda}`,
    generadoEl,
    filtros: metaBalance(f, resultado.etiquetaResultado),
    avisos: [
      ...resultado.advertencias,
      resultado.notaResultado,
    ],
    secciones: [
      {
        titulo: "Verificación A = P + PT + R",
        columnas: [
          { label: "Concepto", width: 2.1 },
          { label: `Actual ${f.moneda}`, width: 1.2, align: "right" },
          { label: "Anterior", width: 1.2, align: "right" },
          { label: "Variación", width: 1.2, align: "right" },
          { label: "%", width: 0.7, align: "right" },
        ],
        filas: [
          filaResumen("Activo", t.assets, ant.assets, comp.activos),
          filaResumen("Pasivo", t.liabilities, ant.liabilities, comp.pasivos),
          filaResumen("Patrimonio", t.equity, ant.equity, comp.patrimonio),
          filaResumen(resultado.etiquetaResultado, t.netIncome, ant.netIncome, comp.resultadoAcumulado),
          filaResumen(
            "Pasivo + Patrimonio + Resultado",
            e.totalDerecho,
            totalDerechoBalance(ant),
            comp.totalDerecho,
          ),
        ],
        totales: [
          e.cuadra ? "Cuadra: A = P + PT + R" : "Descuadre",
          valorMoneda(e.diferencia, f.moneda, f.tasa),
          "",
          "",
          "",
        ],
        nota: "El resultado acumulado no se cierra contra la cuenta 3.4; se muestra como resultado del ejercicio acumulado.",
      },
      seccionCuentasPdf("Activo", resultado.activos, f.moneda, f.tasa, {
        actual: t.assets,
        anterior: ant.assets,
        variacion: comp.activos,
      }),
      seccionCuentasPdf("Pasivo", resultado.pasivos, f.moneda, f.tasa, {
        actual: t.liabilities,
        anterior: ant.liabilities,
        variacion: comp.pasivos,
      }),
      seccionCuentasPdf("Patrimonio", resultado.patrimonio, f.moneda, f.tasa, {
        actual: t.equity,
        anterior: ant.equity,
        variacion: comp.patrimonio,
      }),
    ],
  };
}

// ── Balance de comprobación: CSV y PDF ─────────────────────────

export function buildBalanceComprobacionCsv(
  resultado: BalanceComprobacionReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const comparar = resultado.comparar;
  const headers = [
    "Cuenta",
    "Nombre",
    "Tipo",
    "Debe",
    "Haber",
    "Saldo deudor",
    "Saldo acreedor",
    "Saldo neto",
    ...(comparar
      ? [
          "Debe anterior",
          "Haber anterior",
          "Saldo deudor anterior",
          "Saldo acreedor anterior",
          "Saldo neto anterior",
          "Variación saldo neto",
          "Variación %",
        ]
      : []),
  ];
  const fila = (r: (typeof resultado.filas)[number]): CsvValue[] => [
    r.code,
    r.name,
    ACCT_TYPE_LABEL[r.type] ?? r.type,
    montoCsvMoneda(r.debe, f.moneda, f.tasa),
    montoCsvMoneda(r.haber, f.moneda, f.tasa),
    montoCsvMoneda(r.saldoDeudor, f.moneda, f.tasa),
    montoCsvMoneda(r.saldoAcreedor, f.moneda, f.tasa),
    montoCsvMoneda(r.saldoNeto, f.moneda, f.tasa),
    ...(comparar
      ? [
          montoCsvMoneda(r.anterior?.debe ?? 0, f.moneda, f.tasa),
          montoCsvMoneda(r.anterior?.haber ?? 0, f.moneda, f.tasa),
          montoCsvMoneda(r.anterior?.saldoDeudor ?? 0, f.moneda, f.tasa),
          montoCsvMoneda(r.anterior?.saldoAcreedor ?? 0, f.moneda, f.tasa),
          montoCsvMoneda(r.anterior?.saldoNeto ?? 0, f.moneda, f.tasa),
          montoCsvMoneda(r.variacionSaldoNeto?.delta ?? 0, f.moneda, f.tasa),
          r.variacionSaldoNeto?.pct ?? "",
        ]
      : []),
  ];
  const filas: CsvValue[][] = resultado.filas.map(fila);
  const filaTotal: CsvValue[] = [
    "TOTAL",
    `${resultado.cantidadFilas} fila(s) en la tabla`,
    "",
    montoCsvMoneda(resultado.totalDebe, f.moneda, f.tasa),
    montoCsvMoneda(resultado.totalHaber, f.moneda, f.tasa),
    montoCsvMoneda(resultado.totalDeudor, f.moneda, f.tasa),
    montoCsvMoneda(resultado.totalAcreedor, f.moneda, f.tasa),
    montoCsvMoneda(resultado.saldoNeto, f.moneda, f.tasa),
    ...(comparar && resultado.anterior
      ? [
          montoCsvMoneda(resultado.anterior.debe, f.moneda, f.tasa),
          montoCsvMoneda(resultado.anterior.haber, f.moneda, f.tasa),
          montoCsvMoneda(resultado.anterior.saldoDeudor, f.moneda, f.tasa),
          montoCsvMoneda(resultado.anterior.saldoAcreedor, f.moneda, f.tasa),
          montoCsvMoneda(resultado.anterior.saldoNeto, f.moneda, f.tasa),
          montoCsvMoneda(resultado.variacionTotales?.saldoNeto.delta ?? 0, f.moneda, f.tasa),
          resultado.variacionTotales?.saldoNeto.pct ?? "",
        ]
      : []),
  ];
  filas.push(filaTotal);

  const lineas: string[] = [
    ...csvMetaDesde(
      "Balance de comprobación al corte",
      metaComprobacion(f, resultado.notaCuentasResultado),
      `Saldos en USD funcional convertidos a la moneda elegida. ${resultado.notaCuentasResultado} Diario CSV hasta el corte: ${enlaceDelDiario({ to: resultado.corte })}`,
      resultado.advertencias,
    ),
    csvLinea(["Cuadre", resultado.cuadra ? "Cuadra" : "Descuadre"]),
    csvLinea(["Diferencia Debe − Haber", montoCsvMoneda(resultado.diferencia, f.moneda, f.tasa)]),
    csvLinea(["Cuentas con movimiento al corte", resultado.cuentasCorteActual]),
    ...(comparar
      ? [
          csvLinea(["Cuentas solo en corte comparativo", resultado.cuentasSoloComparativo]),
          csvLinea([
            "Criterio comparativo",
            `Las cuentas con movimiento solo en ${comparar} aparecen con importes actuales en cero y suman en los totales de ese corte.`,
          ]),
        ]
      : []),
    csvLinea(["Filas exportadas", resultado.cantidadFilas]),
    "",
    rowsToCsv(headers, filas),
  ];
  return {
    filename: reportFilename(`balance-comprobacion-${resultado.corte}`, hoy),
    content: lineas.join("\r\n"),
  };
}

export function buildBalanceComprobacionPdf(
  resultado: BalanceComprobacionReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const comparar = resultado.comparar;
  const columnas: ReportePdfSeccion["columnas"] = [
    { label: "Cuenta", width: 0.8 },
    { label: "Nombre", width: 2.3 },
    { label: `Debe ${f.moneda}`, width: 1, align: "right" },
    { label: "Haber", width: 1, align: "right" },
    { label: "Saldo deudor", width: 1, align: "right" },
    { label: "Saldo acreedor", width: 1, align: "right" },
    ...(comparar
      ? [
          { label: "Saldo neto ant.", width: 1, align: "right" as const },
          { label: "Var. neto", width: 1, align: "right" as const },
          { label: "%", width: 0.6, align: "right" as const },
        ]
      : []),
  ];
  const fila = (r: (typeof resultado.filas)[number]): string[] => {
    const sv = signoMoneda(r.variacionSaldoNeto, f.moneda, f.tasa);
    return [
      r.code,
      r.name,
      valorMoneda(r.debe, f.moneda, f.tasa),
      valorMoneda(r.haber, f.moneda, f.tasa),
      r.saldoDeudor ? valorMoneda(r.saldoDeudor, f.moneda, f.tasa) : "—",
      r.saldoAcreedor ? valorMoneda(r.saldoAcreedor, f.moneda, f.tasa) : "—",
      ...(comparar
        ? [
            valorMoneda(r.anterior?.saldoNeto ?? 0, f.moneda, f.tasa),
            sv.usd,
            sv.pct,
          ]
        : []),
    ];
  };
  const svTotal = signoMoneda(resultado.variacionTotales?.saldoNeto, f.moneda, f.tasa);
  const totales = [
    "Totales",
    `${resultado.cantidadFilas} fila(s) en la tabla`,
    valorMoneda(resultado.totalDebe, f.moneda, f.tasa),
    valorMoneda(resultado.totalHaber, f.moneda, f.tasa),
    valorMoneda(resultado.totalDeudor, f.moneda, f.tasa),
    valorMoneda(resultado.totalAcreedor, f.moneda, f.tasa),
    ...(comparar
      ? [
          valorMoneda(resultado.anterior?.saldoNeto ?? 0, f.moneda, f.tasa),
          svTotal.usd,
          svTotal.pct,
        ]
      : []),
  ];

  return {
    titulo: "Balance de comprobación al corte",
    subtitulo: `Movimientos acumulados por cuenta hasta el corte, antes del cierre · ${f.moneda}`,
    generadoEl,
    filtros: [
      ...metaComprobacion(f, resultado.notaCuentasResultado),
      { label: "Diario CSV hasta el corte", value: enlaceDelDiario({ to: resultado.corte }) },
    ],
    avisos: [
      ...resultado.advertencias,
      `${resultado.cuadra ? "Cuadra" : "Descuadre"}: Debe − Haber = ${valorMoneda(resultado.diferencia, f.moneda, f.tasa)}.`,
      `${resultado.cantidadFilas} fila(s) en la tabla (${resultado.cuentasCorteActual} con movimiento al corte${
        comparar
          ? `, ${resultado.cuentasSoloComparativo} solo en el comparativo`
          : ""
      }); no se recortan filas en la exportación.`,
    ],
    secciones: [
      {
        titulo: "Balance de comprobación por cuenta",
        columnas,
        filas: resultado.filas.map(fila),
        totales,
        nota: comparar
          ? `${resultado.notaCuentasResultado} Las cuentas con movimiento solo en ${comparar} aparecen con importes actuales en cero y suman en los totales de ese corte.`
          : resultado.notaCuentasResultado,
      },
    ],
  };
}
