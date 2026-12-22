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
import type { ReporteContablePdfInput, ReportePdfSeccion } from "./pdf-types";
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
