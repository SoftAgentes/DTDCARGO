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
import { enlaceDelDiario, origenDelAsiento } from "@/lib/studio/accounting/libro-control";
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
  ETIQUETA_SIN_CLIENTE,
  type FiltrosVentas,
  type GrupoVentasProducto,
  type IngresosPorClienteReporte,
  type VentasPorClienteReporte,
  type VentasPorProductoReporte,
} from "./ventas";
import type {
  LibroDiarioReporte,
  LibroMayorReporte,
} from "./libros";
import {
  NOTA_BASE_FLUJO_CAJA,
  TITULO_FLUJO_CAJA,
  type FlujoCajaReporte,
} from "./flujo";
import {
  NOTA_BASE_ESTADO_FLUJOS,
  TITULO_ESTADO_FLUJOS,
  type EstadoFlujosEfectivoReporte,
} from "./flujo-efectivo";
import {
  NOTA_BASE_POSICION_IVA,
  NOTA_RETENCIONES_IVA,
  type PosicionIvaReporte,
} from "./iva";
import {
  NOTA_BASE_FACTURADO_CONTRA_COBRADO,
  type FacturadoContraCobradoReporte,
} from "./facturado";
import {
  documentosUnicosGastos,
  type FiltrosGastos,
  type GastosReporte,
  type GrupoGastos,
  type OpcionesGastos,
} from "./gastos";
import {
  documentosUnicosCompras,
  type ComprasReporte,
  type FiltrosCompras,
  type GrupoCompras,
  type OpcionesCompras,
} from "./compras";
import type {
  GrupoSaldos,
  OpcionesSaldos,
  SaldosReporte,
} from "./saldos";
import {
  etiquetaMesCorta,
  NOTA_BASE_PRESUPUESTO,
  textoCumplimiento,
  textoVariacionPresupuesto,
  TITULO_PRESUPUESTO,
  type FilaCuentaPresupuesto,
  type PresupuestoReporte,
  type SeccionPresupuesto,
  type TotalesPresupuesto,
} from "./presupuesto";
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
      ? (opciones?.contenedores.find((c) => c.value === filtros.contenedor)?.label ?? "Contenedor seleccionado")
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

function textoContenedorPyl(contenedor: ContenedorPyl): string {
  const iso = contenedor.containerNo?.trim();
  return iso && !contenedor.label.includes(iso)
    ? `${contenedor.label} · ${iso}`
    : contenedor.label;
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
    c.label,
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
    contenedor.label,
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
    ...csvMeta(`P&L por contenedor · ${contenedor.label}`, f, opciones, { grupo: contenedor.label }),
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
    filename: reportFilename(`pyl-contenedor-${contenedor.label}`, hoy),
    content: lineas.join("\r\n"),
  };
}

// ── CSV: Aging ─────────────────────────────────────────────────

export function buildAgingCsv(
  resultado: AgingResultado,
  opciones?: OpcionesReporte,
  hoy: Date = new Date(),
  opts: { lado?: "cxc" | "cxp" | null } = {},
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
  const lado = opts.lado ?? null;
  const lineas = [
    ...csvMeta("Aging CxC / CxP", f, opciones, {
      corte: resultado.corte,
      corteAnterior: resultado.corteAnterior,
    }),
    ...(lado !== "cxp"
      ? [
          "",
          csvLinea([resultado.cxc.etiqueta.toUpperCase()]),
          rowsToCsv(headers, filasLado(resultado.cxc)),
        ]
      : []),
    ...(lado !== "cxc"
      ? [
          "",
          csvLinea([resultado.cxp.etiqueta.toUpperCase()]),
          rowsToCsv(headers, filasLado(resultado.cxp)),
        ]
      : []),
  ];
  return {
    filename: reportFilename(lado ? `aging-${lado}` : "aging-cxc-cxp", hoy),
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
    d.contenedores.map((c) => `${c.label} (${Math.round(c.fraccion * 10000) / 100} %)`).join("; "),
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
      textoContenedorPyl(c),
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
        textoContenedorPyl(contenedor),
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
    titulo: `P&L por contenedor · ${contenedor.label}`,
    subtitulo: `${contenedor.containerNo ?? "Sin número físico"} · ${contenedor.status} · ${f.moneda}`,
    generadoEl,
    filtros: [
      ...metaFiltros(f, opciones, { grupo: contenedor.label }),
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
          d.contenedores.map((c) => c.label).join("; ") || "—",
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

// ── SDD-0749 · Fase 2B: ventas y gastos ────────────────────────

function etiquetaOpcion(
  opciones: readonly OpcionFiltro[] | undefined,
  value: string | null | undefined,
): string {
  if (!value) return "Todos";
  return opciones?.find((o) => o.value === value)?.label ?? value;
}

function metaVentas(
  f: FiltrosVentas,
  rangoAnteriorVentas: { desde: string; hasta: string },
  opciones?: OpcionesReporte,
): { label: string; value: string }[] {
  return [
    { label: "Período", value: `${f.desde} a ${f.hasta}` },
    { label: "Período anterior", value: `${rangoAnteriorVentas.desde} a ${rangoAnteriorVentas.hasta}` },
    { label: "Cliente", value: etiquetaOpcion(opciones?.clientes, f.cliente) },
    { label: "Contenedor", value: etiquetaOpcion(opciones?.contenedores, f.contenedor) },
    ...metaMoneda(f.moneda, f.tasa),
    { label: "Fecha de referencia", value: "Emisión issued_at ?? created_at (día ISO)" },
  ];
}

function metaGastos(
  f: FiltrosGastos,
  rangoAnteriorGastos: { desde: string; hasta: string },
  opciones?: OpcionesGastos,
): { label: string; value: string }[] {
  return [
    { label: "Período", value: `${f.desde} a ${f.hasta}` },
    { label: "Período anterior", value: `${rangoAnteriorGastos.desde} a ${rangoAnteriorGastos.hasta}` },
    { label: "Proveedor", value: etiquetaOpcion(opciones?.proveedores, f.proveedor) },
    { label: "Cuenta / categoría", value: etiquetaOpcion(opciones?.cuentas, f.cuenta) },
    { label: "Contenedor", value: etiquetaOpcion(opciones?.contenedores, f.contenedor) },
    ...metaMoneda(f.moneda, f.tasa),
    { label: "Fechas de referencia", value: "CxP issue_date · pagos paid_at · gastos occurred_at (día Caracas)" },
  ];
}

function csvVentasCliente(
  resultado: VentasPorClienteReporte,
  opciones: OpcionesReporte | undefined,
  detalle: boolean,
  hoy: Date,
): ViewCsv {
  const f = resultado.filtros;
  const headers = [
    "Cliente",
    "Shipping Mark",
    `Facturado base (${f.moneda})`,
    `IVA informativo (${f.moneda})`,
    `Total facturado (${f.moneda})`,
    `Cobrado (${f.moneda})`,
    `Saldo por cobrar (${f.moneda})`,
    `Facturado base anterior (${f.moneda})`,
    `Cobrado anterior (${f.moneda})`,
    `Variación facturado (${f.moneda})`,
    "Variación %",
    "Facturas",
    "Sin tasa",
    "Recibos",
    "Recibos sin tasa",
  ];
  const fila = (g: VentasPorClienteReporte["grupos"][number]): CsvValue[] => [
    g.nombre,
    g.markbox ?? "",
    montoCsvMoneda(g.actual.facturadoBaseUsd, f.moneda, f.tasa),
    montoCsvMoneda(g.actual.ivaUsd, f.moneda, f.tasa),
    montoCsvMoneda(g.actual.totalFacturadoUsd, f.moneda, f.tasa),
    montoCsvMoneda(g.actual.cobradoUsd, f.moneda, f.tasa),
    montoCsvMoneda(g.actual.saldoUsd, f.moneda, f.tasa),
    montoCsvMoneda(g.anterior.facturadoBaseUsd, f.moneda, f.tasa),
    montoCsvMoneda(g.anterior.cobradoUsd, f.moneda, f.tasa),
    montoCsvMoneda(g.variaciones.facturadoBase.delta, f.moneda, f.tasa),
    g.variaciones.facturadoBase.pct ?? "",
    g.actual.facturas,
    g.actual.sinTasa,
    g.actual.recibos,
    g.actual.recibosSinTasa,
  ];
  const totales: CsvValue[] = [
    "TOTAL",
    "",
    montoCsvMoneda(resultado.totales.facturadoBaseUsd, f.moneda, f.tasa),
    montoCsvMoneda(resultado.totales.ivaUsd, f.moneda, f.tasa),
    montoCsvMoneda(resultado.totales.totalFacturadoUsd, f.moneda, f.tasa),
    montoCsvMoneda(resultado.totales.cobradoUsd, f.moneda, f.tasa),
    montoCsvMoneda(resultado.totales.saldoUsd, f.moneda, f.tasa),
    montoCsvMoneda(resultado.totalesAnterior.facturadoBaseUsd, f.moneda, f.tasa),
    montoCsvMoneda(resultado.totalesAnterior.cobradoUsd, f.moneda, f.tasa),
    montoCsvMoneda(resultado.variaciones.facturadoBase.delta, f.moneda, f.tasa),
    resultado.variaciones.facturadoBase.pct ?? "",
    resultado.totales.facturas,
    resultado.totales.sinTasa,
    resultado.totales.recibos,
    resultado.totales.recibosSinTasa,
  ];
  const lineas: string[] = [
    ...csvMetaDesde(
      "Ventas por cliente",
      metaVentas(f, resultado.rangoAnterior, opciones),
      resultado.notaBase,
      resultado.advertencias,
    ),
    "",
    csvLinea(["RESUMEN POR CLIENTE"]),
    rowsToCsv(headers, [...resultado.grupos.map(fila), totales]),
  ];
  if (detalle) {
    const docsHeaders = [
      "Factura",
      "Fecha",
      "Estado",
      "Cliente",
      "Moneda",
      "Base original",
      "IVA original",
      "Total original",
      `Base (${f.moneda})`,
      `IVA (${f.moneda})`,
      `Total (${f.moneda})`,
      `Cobrado (${f.moneda})`,
      `Saldo (${f.moneda})`,
      "Fracción contenedor %",
      "Contenedores",
      "Sin tasa",
      "Asiento",
      "Origen",
      "Recibos",
    ];
    const docs: CsvValue[][] = resultado.grupos.flatMap((g) =>
      g.documentos.map((d) => [
        d.codigo,
        d.fecha ?? "",
        d.estado,
        d.clienteNombre,
        d.monedaOriginal,
        d.baseOriginal,
        d.ivaOriginal,
        d.totalOriginal,
        montoCsvMoneda(d.baseUsd, f.moneda, f.tasa),
        montoCsvMoneda(d.ivaUsd, f.moneda, f.tasa),
        montoCsvMoneda(d.totalUsd, f.moneda, f.tasa),
        montoCsvMoneda(d.cobradoUsd, f.moneda, f.tasa),
        montoCsvMoneda(d.saldoUsd, f.moneda, f.tasa),
        Math.round(d.fraccionContenedor * 10000) / 100,
        d.contenedores.map((c) => c.ref).join("; "),
        d.sinTasa ? "Sí" : "No",
        d.asientoCodigo ?? "",
        d.origenHref,
        d.recibos.map((r) => `${r.codigo} ${r.fecha ?? ""} ${r.montoOriginal} ${r.moneda}`).join("; "),
      ]),
    );
    const recibosHeaders = [
      "Factura",
      "Recibo",
      "Fecha",
      "Moneda",
      "Monto original",
      `Monto (${f.moneda})`,
      "Sin tasa",
      "Asiento",
      "Origen",
    ];
    const recibosRows: CsvValue[][] = resultado.grupos.flatMap((g) =>
      g.documentos.flatMap((d) =>
        d.recibos.map((r) => [
          d.codigo,
          r.codigo,
          r.fecha ?? "",
          r.moneda,
          r.montoOriginal,
          montoCsvMoneda(r.montoUsd, f.moneda, f.tasa),
          r.sinTasa ? "Sí" : "No",
          r.asientoCodigo ?? "",
          r.origenHref,
        ]),
      ),
    );
    lineas.push(
      "",
      csvLinea(["FACTURAS DEL PERÍODO"]),
      rowsToCsv(docsHeaders, docs),
      "",
      csvLinea(["RECIBOS DE LAS FACTURAS"]),
      rowsToCsv(recibosHeaders, recibosRows),
    );
  }
  return {
    filename: reportFilename(detalle ? "ventas-por-cliente-detalle" : "ventas-por-cliente", hoy),
    content: lineas.join("\r\n"),
  };
}

export function buildVentasClienteCsv(
  resultado: VentasPorClienteReporte,
  opciones?: OpcionesReporte,
  hoy: Date = new Date(),
  opts: { detalle?: boolean } = {},
): ViewCsv {
  return csvVentasCliente(
    resultado,
    opciones,
    opts.detalle ?? Boolean(resultado.filtros.cliente),
    hoy,
  );
}

export function buildVentasClientePdf(
  resultado: VentasPorClienteReporte,
  opciones?: OpcionesReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
  opts: { detalle?: boolean } = {},
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const detalle = opts.detalle ?? Boolean(f.cliente);
  const seccionResumen: ReportePdfSeccion = {
    titulo: "Resumen por cliente",
    columnas: [
      { label: "Cliente", width: 2 },
      { label: `Base ${f.moneda}`, width: 1.1, align: "right" },
      { label: "IVA", width: 0.9, align: "right" },
      { label: "Cobrado", width: 1.1, align: "right" },
      { label: "Saldo", width: 1.1, align: "right" },
      { label: "Anterior", width: 1.1, align: "right" },
      { label: "Var.", width: 1, align: "right" },
      { label: "%", width: 0.6, align: "right" },
    ],
    filas: resultado.grupos.map((g) => {
      const v = signoMoneda(g.variaciones.facturadoBase, f.moneda, f.tasa);
      return [
        g.nombre,
        valorMoneda(g.actual.facturadoBaseUsd, f.moneda, f.tasa),
        valorMoneda(g.actual.ivaUsd, f.moneda, f.tasa),
        valorMoneda(g.actual.cobradoUsd, f.moneda, f.tasa),
        valorMoneda(g.actual.saldoUsd, f.moneda, f.tasa),
        valorMoneda(g.anterior.facturadoBaseUsd, f.moneda, f.tasa),
        v.usd,
        v.pct,
      ];
    }),
    totales: (() => {
      const v = signoMoneda(resultado.variaciones.facturadoBase, f.moneda, f.tasa);
      return [
        "Total",
        valorMoneda(resultado.totales.facturadoBaseUsd, f.moneda, f.tasa),
        valorMoneda(resultado.totales.ivaUsd, f.moneda, f.tasa),
        valorMoneda(resultado.totales.cobradoUsd, f.moneda, f.tasa),
        valorMoneda(resultado.totales.saldoUsd, f.moneda, f.tasa),
        valorMoneda(resultado.totalesAnterior.facturadoBaseUsd, f.moneda, f.tasa),
        v.usd,
        v.pct,
      ];
    })(),
    nota: resultado.notaBase,
  };
  const secciones: ReportePdfSeccion[] = [seccionResumen];
  if (detalle) {
    const docs = resultado.grupos.flatMap((g) => g.documentos);
    secciones.push({
      titulo: "Facturas del período",
      columnas: [
        { label: "Factura", width: 1.2 },
        { label: "Fecha", width: 0.9 },
        { label: "Cliente", width: 1.6 },
        { label: "Base", width: 1, align: "right" },
        { label: "IVA", width: 0.9, align: "right" },
        { label: "Cobrado", width: 1, align: "right" },
        { label: "Saldo", width: 1, align: "right" },
      ],
      filas: docs.map((d) => [
        d.codigo,
        d.fecha ?? "—",
        d.clienteNombre,
        d.sinTasa ? "Sin tasa" : valorMoneda(d.baseUsd, f.moneda, f.tasa),
        d.sinTasa ? "—" : valorMoneda(d.ivaUsd, f.moneda, f.tasa),
        d.sinTasa ? "—" : valorMoneda(d.cobradoUsd, f.moneda, f.tasa),
        d.sinTasa ? "—" : valorMoneda(d.saldoUsd, f.moneda, f.tasa),
      ]),
      nota: "Los importes de cada factura usan su moneda y tasa guardada; el IVA es informativo.",
    });
    const recibos = docs.flatMap((d) => d.recibos.map((r) => ({ d, r })));
    secciones.push({
      titulo: "Recibos de las facturas",
      columnas: [
        { label: "Factura", width: 1.2 },
        { label: "Recibo", width: 1.2 },
        { label: "Fecha", width: 0.9 },
        { label: "Monto orig.", width: 1.1, align: "right" },
        { label: `Monto ${f.moneda}`, width: 1.1, align: "right" },
        { label: "Sin tasa", width: 0.7 },
      ],
      filas: recibos.map(({ d, r }) => [
        d.codigo,
        r.codigo,
        r.fecha ?? "—",
        `${r.montoOriginal} ${r.moneda}`,
        r.sinTasa ? "Sin tasa" : valorMoneda(r.montoUsd, f.moneda, f.tasa),
        r.sinTasa ? "Sí" : "No",
      ]),
    });
  }
  return {
    titulo: detalle ? "Ventas por cliente · detalle" : "Ventas por cliente",
    subtitulo: `Facturado base sin IVA, IVA informativo, cobrado y saldo por cobrar · ${f.moneda}`,
    generadoEl,
    filtros: metaVentas(f, resultado.rangoAnterior, opciones),
    avisos: resultado.advertencias,
    secciones,
  };
}

export function buildIngresosClienteCsv(
  resultado: IngresosPorClienteReporte,
  opciones?: OpcionesReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const headers = [
    "Cliente",
    "Shipping Mark",
    `Base sin IVA (${f.moneda})`,
    `Base anterior (${f.moneda})`,
    `Variación (${f.moneda})`,
    "Variación %",
    "Facturas",
    "Sin tasa",
  ];
  const rows: CsvValue[][] = resultado.grupos.map((g) => [
    g.nombre,
    g.markbox ?? "",
    montoCsvMoneda(g.facturadoBaseUsd, f.moneda, f.tasa),
    montoCsvMoneda(g.facturadoBaseAnteriorUsd, f.moneda, f.tasa),
    montoCsvMoneda(g.variacion.delta, f.moneda, f.tasa),
    g.variacion.pct ?? "",
    g.facturas,
    g.sinTasa,
  ]);
  if (resultado.conciliado && resultado.sinClienteUsd !== null && resultado.sinClienteUsd > 0.004) {
    const anterior = resultado.sinClienteAnteriorUsd ?? 0;
    rows.push([
      ETIQUETA_SIN_CLIENTE,
      "",
      montoCsvMoneda(resultado.sinClienteUsd, f.moneda, f.tasa),
      montoCsvMoneda(resultado.sinClienteAnteriorUsd, f.moneda, f.tasa),
      montoCsvMoneda(resultado.sinClienteUsd - anterior, f.moneda, f.tasa),
      "",
      "",
      "",
    ]);
  }
  rows.push([
    "TOTAL ATRIBUIBLE",
    "",
    montoCsvMoneda(resultado.totalAtribuidoUsd, f.moneda, f.tasa),
    montoCsvMoneda(resultado.totalAtribuidoAnteriorUsd, f.moneda, f.tasa),
    montoCsvMoneda(resultado.variacionAtribuido.delta, f.moneda, f.tasa),
    resultado.variacionAtribuido.pct ?? "",
    "",
    "",
  ]);
  const filasConciliacion: CsvValue[][] = resultado.conciliado
    ? [
        ["Ingreso del P&L (mayor, cuentas tipo I)", montoCsvMoneda(resultado.ingresoPnlUsd, f.moneda, f.tasa), montoCsvMoneda(resultado.ingresoPnlAnteriorUsd, f.moneda, f.tasa)],
        ["Total atribuido por cliente", montoCsvMoneda(resultado.totalAtribuidoUsd, f.moneda, f.tasa), montoCsvMoneda(resultado.totalAtribuidoAnteriorUsd, f.moneda, f.tasa)],
        [ETIQUETA_SIN_CLIENTE, montoCsvMoneda(resultado.sinClienteUsd, f.moneda, f.tasa), montoCsvMoneda(resultado.sinClienteAnteriorUsd, f.moneda, f.tasa)],
        ["Total conciliado", montoCsvMoneda(resultado.totalConciliadoUsd, f.moneda, f.tasa), ""],
        ["Diferencia P&L − conciliado", montoCsvMoneda(resultado.diferenciaUsd, f.moneda, f.tasa), ""],
      ]
    : [["No aplica con filtros activos (cliente o contenedor)", "", ""]];
  const lineas: string[] = [
    ...csvMetaDesde(
      "Ingresos por cliente",
      metaVentas(f, resultado.rangoAnterior, opciones),
      resultado.notaBase,
      resultado.advertencias,
    ),
    "",
    csvLinea(["INGRESOS POR CLIENTE (BASE SIN IVA)"]),
    rowsToCsv(headers, rows),
    "",
    csvLinea(["CONCILIACIÓN CONTRA EL INGRESO DEL P&L"]),
    rowsToCsv(
      ["Concepto", `Actual (${f.moneda})`, `Anterior (${f.moneda})`],
      filasConciliacion,
    ),
  ];
  return {
    filename: reportFilename("ingresos-por-cliente", hoy),
    content: lineas.join("\r\n"),
  };
}

export function buildIngresosClientePdf(
  resultado: IngresosPorClienteReporte,
  opciones?: OpcionesReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const filas: string[][] = resultado.grupos.map((g) => {
    const v = signoMoneda(g.variacion, f.moneda, f.tasa);
    return [
      g.nombre,
      valorMoneda(g.facturadoBaseUsd, f.moneda, f.tasa),
      valorMoneda(g.facturadoBaseAnteriorUsd, f.moneda, f.tasa),
      v.usd,
      v.pct,
    ];
  });
  if (resultado.conciliado && resultado.sinClienteUsd !== null && resultado.sinClienteUsd > 0.004) {
    filas.push([
      ETIQUETA_SIN_CLIENTE,
      valorMoneda(resultado.sinClienteUsd, f.moneda, f.tasa),
      valorMoneda(resultado.sinClienteAnteriorUsd, f.moneda, f.tasa),
      "—",
      "—",
    ]);
  }
  const reconciliacion: string[][] = resultado.conciliado
    ? [
        ["Ingreso del P&L (mayor, cuentas tipo I)", valorMoneda(resultado.ingresoPnlUsd, f.moneda, f.tasa), valorMoneda(resultado.ingresoPnlAnteriorUsd, f.moneda, f.tasa)],
        ["Total atribuido por cliente", valorMoneda(resultado.totalAtribuidoUsd, f.moneda, f.tasa), valorMoneda(resultado.totalAtribuidoAnteriorUsd, f.moneda, f.tasa)],
        [ETIQUETA_SIN_CLIENTE, valorMoneda(resultado.sinClienteUsd, f.moneda, f.tasa), valorMoneda(resultado.sinClienteAnteriorUsd, f.moneda, f.tasa)],
        ["Total conciliado", valorMoneda(resultado.totalConciliadoUsd, f.moneda, f.tasa), "—"],
        ["Diferencia P&L − conciliado", valorMoneda(resultado.diferenciaUsd, f.moneda, f.tasa), "—"],
      ]
    : [["No aplica con filtros activos (cliente o contenedor)", "—", "—"]];
  return {
    titulo: "Ingresos por cliente",
    subtitulo: `Base sin IVA por cliente conciliada contra el ingreso del P&L · ${f.moneda}`,
    generadoEl,
    filtros: metaVentas(f, resultado.rangoAnterior, opciones),
    avisos: resultado.advertencias,
    secciones: [
      {
        titulo: "Ingresos por cliente (base sin IVA)",
        columnas: [
          { label: "Cliente", width: 2.4 },
          { label: `Actual ${f.moneda}`, width: 1.2, align: "right" },
          { label: "Anterior", width: 1.2, align: "right" },
          { label: "Variación", width: 1.2, align: "right" },
          { label: "%", width: 0.7, align: "right" },
        ],
        filas,
        totales: (() => {
          const v = signoMoneda(resultado.variacionAtribuido, f.moneda, f.tasa);
          return [
            "Total atribuido",
            valorMoneda(resultado.totalAtribuidoUsd, f.moneda, f.tasa),
            valorMoneda(resultado.totalAtribuidoAnteriorUsd, f.moneda, f.tasa),
            v.usd,
            v.pct,
          ];
        })(),
        nota: resultado.notaBase,
      },
      {
        titulo: "Conciliación contra el ingreso del P&L",
        columnas: [
          { label: "Concepto", width: 2.6 },
          { label: `Actual ${f.moneda}`, width: 1.4, align: "right" },
          { label: "Anterior", width: 1.4, align: "right" },
        ],
        filas: reconciliacion,
      },
    ],
  };
}

function grupoProductoDetalle(g: GrupoVentasProducto, f: FiltrosVentas): string[][] {
  return g.lineas.map((l) => [
    l.facturaCodigo,
    l.fecha ?? "—",
    l.clienteNombre,
    l.desc,
    l.esDescuento ? "Descuento" : l.itemCodigo ?? l.itemId ?? "Sin ítem",
    String(l.qty),
    `${l.unitPrice}`,
    l.sinTasa ? "Sin tasa" : valorMoneda(l.montoAtribuidoUsd, f.moneda, f.tasa),
  ]);
}

export function buildVentasProductoCsv(
  resultado: VentasPorProductoReporte,
  opciones?: OpcionesReporte,
  hoy: Date = new Date(),
  opts: { grupo?: string | null } = {},
): ViewCsv {
  const f = resultado.filtros;
  const grupoFiltrado = opts.grupo
    ? resultado.grupos.filter((g) => g.key === opts.grupo)
    : resultado.grupos;
  const headers = [
    "Grupo",
    "Código",
    "Tipo",
    `Base sin IVA (${f.moneda})`,
    "Cantidad",
    `Base anterior (${f.moneda})`,
    `Variación (${f.moneda})`,
    "Variación %",
    "Líneas",
    "Facturas",
    "Sin tasa",
  ];
  const rows: CsvValue[][] = grupoFiltrado.map((g) => [
    g.nombre,
    g.codigo ?? "",
    g.tipo === "item" ? "Ítem de catálogo" : g.tipo === "descuento" ? "Descuento" : "Sin ítem",
    montoCsvMoneda(g.actual.baseUsd, f.moneda, f.tasa),
    g.actual.cantidad,
    montoCsvMoneda(g.anterior.baseUsd, f.moneda, f.tasa),
    montoCsvMoneda(g.variaciones.base.delta, f.moneda, f.tasa),
    g.variaciones.base.pct ?? "",
    g.actual.lineas,
    g.actual.facturas,
    g.actual.sinTasa,
  ]);
  rows.push([
    "TOTAL",
    "",
    "",
    montoCsvMoneda(resultado.totales.baseUsd, f.moneda, f.tasa),
    resultado.totales.cantidad,
    montoCsvMoneda(resultado.totalesAnterior.baseUsd, f.moneda, f.tasa),
    montoCsvMoneda(resultado.variaciones.base.delta, f.moneda, f.tasa),
    resultado.variaciones.base.pct ?? "",
    resultado.totales.lineas,
    resultado.totales.facturas,
    resultado.totales.sinTasa,
  ]);
  const lineas: string[] = [
    ...csvMetaDesde(
      "Ventas por producto / servicio",
      metaVentas(f, resultado.rangoAnterior, opciones),
      resultado.notaBase,
      resultado.advertencias,
    ),
    "",
    csvLinea(["RESUMEN POR PRODUCTO / SERVICIO"]),
    rowsToCsv(headers, rows),
    "",
    csvLinea(["RECONCILIACIÓN CON LA BASE FACTURADA"]),
    rowsToCsv(
      ["Concepto", `Valor (${f.moneda})`],
      [
        ["Suma de líneas (incluye descuentos)", montoCsvMoneda(resultado.sumaLineasUsd, f.moneda, f.tasa)],
        ["Base facturada (base_amount)", montoCsvMoneda(resultado.baseFacturasUsd, f.moneda, f.tasa)],
        ["Diferencia (base − líneas)", montoCsvMoneda(resultado.diferenciaReconciliacionUsd, f.moneda, f.tasa)],
        ["Conciliado", resultado.conciliado ? "Sí" : "No"],
        ["Líneas con marca subtotal (cierre)", resultado.lineasConMarcaSubtotal],
        ["Líneas sin ítem", resultado.lineasSinItem],
        ["Líneas de descuento", resultado.lineasDescuento],
      ],
    ),
  ];
  if (opts.grupo) {
    const grupo = grupoFiltrado[0];
    if (grupo) {
      lineas.push(
        "",
        csvLinea([`DETALLE DEL GRUPO: ${grupo.nombre}`]),
        rowsToCsv(
          ["Factura", "Fecha", "Cliente", "Descripción", "Ítem / tipo", "Cantidad", "Precio unitario", `Monto (${f.moneda})`],
          grupo.lineas.map((l) => [
            l.facturaCodigo,
            l.fecha ?? "",
            l.clienteNombre,
            l.desc,
            l.esDescuento ? "Descuento" : l.itemCodigo ?? l.itemId ?? "Sin ítem",
            l.qty,
            l.unitPrice,
            montoCsvMoneda(l.montoAtribuidoUsd, f.moneda, f.tasa),
          ]),
        ),
      );
    }
  }
  return {
    filename: reportFilename(
      opts.grupo ? `ventas-por-producto-${opts.grupo}` : "ventas-por-producto",
      hoy,
    ),
    content: lineas.join("\r\n"),
  };
}

export function buildVentasProductoPdf(
  resultado: VentasPorProductoReporte,
  opciones?: OpcionesReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
  opts: { grupo?: string | null } = {},
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const grupoFiltrado = opts.grupo
    ? resultado.grupos.filter((g) => g.key === opts.grupo)
    : resultado.grupos;
  const secciones: ReportePdfSeccion[] = [
    {
      titulo: "Resumen por producto / servicio",
      columnas: [
        { label: "Producto / servicio", width: 2.2 },
        { label: `Base ${f.moneda}`, width: 1.1, align: "right" },
        { label: "Cant.", width: 0.7, align: "right" },
        { label: "Anterior", width: 1.1, align: "right" },
        { label: "Variación", width: 1, align: "right" },
        { label: "%", width: 0.6, align: "right" },
      ],
      filas: grupoFiltrado.map((g) => {
        const v = signoMoneda(g.variaciones.base, f.moneda, f.tasa);
        return [
          g.nombre,
          valorMoneda(g.actual.baseUsd, f.moneda, f.tasa),
          String(g.actual.cantidad),
          valorMoneda(g.anterior.baseUsd, f.moneda, f.tasa),
          v.usd,
          v.pct,
        ];
      }),
      totales: (() => {
        const v = signoMoneda(resultado.variaciones.base, f.moneda, f.tasa);
        return [
          "Total",
          valorMoneda(resultado.totales.baseUsd, f.moneda, f.tasa),
          String(resultado.totales.cantidad),
          valorMoneda(resultado.totalesAnterior.baseUsd, f.moneda, f.tasa),
          v.usd,
          v.pct,
        ];
      })(),
      nota: resultado.notaBase,
    },
    {
      titulo: "Reconciliación con la base facturada",
      columnas: [
        { label: "Concepto", width: 2.2 },
        { label: `Valor ${f.moneda}`, width: 1.4, align: "right" },
      ],
      filas: [
        ["Suma de líneas (incluye descuentos)", valorMoneda(resultado.sumaLineasUsd, f.moneda, f.tasa)],
        ["Base facturada (base_amount)", valorMoneda(resultado.baseFacturasUsd, f.moneda, f.tasa)],
        ["Diferencia (base − líneas)", valorMoneda(resultado.diferenciaReconciliacionUsd, f.moneda, f.tasa)],
        ["Conciliado", resultado.conciliado ? "Sí" : "No"],
        ["Líneas con marca subtotal (cierre)", String(resultado.lineasConMarcaSubtotal)],
        ["Líneas sin ítem", String(resultado.lineasSinItem)],
        ["Líneas de descuento", String(resultado.lineasDescuento)],
      ],
    },
  ];
  if (opts.grupo) {
    const grupo = grupoFiltrado[0];
    if (grupo) {
      secciones.push({
        titulo: `Detalle · ${grupo.nombre}`,
        columnas: [
          { label: "Factura", width: 1.2 },
          { label: "Fecha", width: 0.8 },
          { label: "Cliente", width: 1.5 },
          { label: "Descripción", width: 2 },
          { label: "Cant.", width: 0.5, align: "right" },
          { label: "Precio", width: 0.8, align: "right" },
          { label: `Monto ${f.moneda}`, width: 1, align: "right" },
        ],
        filas: grupoProductoDetalle(grupo, f),
      });
    }
  }
  return {
    titulo: opts.grupo ? "Ventas por producto / servicio · detalle" : "Ventas por producto / servicio",
    subtitulo: `Agrupación por ítem de catálogo, «Sin ítem» y descuentos · ${f.moneda}`,
    generadoEl,
    filtros: metaVentas(f, resultado.rangoAnterior, opciones),
    avisos: resultado.advertencias,
    secciones,
  };
}

function filaGastosCsv(g: GrupoGastos): CsvValue[] {
  const codigo = g.cuentaCodigo ?? g.proveedorClave ?? g.key;
  return [
    g.esGrupo ? "Sí" : "No",
    g.nivel,
    codigo,
    g.label,
    g.actual.causadoUsd,
    g.actual.pagadoUsd,
    g.actual.gastoDirectoUsd,
    g.actual.vinculadosExcluidosUsd,
    g.actual.costoUsd,
    g.anterior.causadoUsd,
    g.anterior.pagadoUsd,
    g.anterior.costoUsd,
    g.variaciones.costo.delta,
    g.variaciones.costo.pct ?? "",
    g.actual.cxpDocs,
    g.actual.pagosDocs,
    g.actual.gastosDocs,
    g.actual.vinculadosDocs,
    g.actual.sinTasaCxp + g.actual.sinTasaPagos + g.actual.sinTasaGastos,
  ];
}

function gastosResumenCsv(
  reporte: GastosReporte,
  opciones: OpcionesGastos | undefined,
  hoy: Date,
  detalle: boolean,
): ViewCsv {
  const f = reporte.filtros;
  const esCuenta = reporte.dimension === "cuenta";
  const headers = [
    "Es grupo",
    "Nivel",
    esCuenta ? "Cuenta / categoría" : "Proveedor",
    "Nombre",
    `Causado CxP (${f.moneda})`,
    `Pagado (${f.moneda})`,
    `Gasto directo (${f.moneda})`,
    `Vinculados excluidos (${f.moneda})`,
    `Costo (causado + directo) (${f.moneda})`,
    `Causado anterior (${f.moneda})`,
    `Pagado anterior (${f.moneda})`,
    `Costo anterior (${f.moneda})`,
    `Variación costo (${f.moneda})`,
    "Variación %",
    "CxP",
    "Pagos",
    "Gastos directos",
    "Vinculados",
    "Sin tasa",
  ];
  const convertir = (val: number): number | "" => montoCsvMoneda(val, f.moneda, f.tasa);
  const fila = (g: GrupoGastos): CsvValue[] => {
    const base = filaGastosCsv(g);
    for (let i = 4; i <= 13; i += 1) {
      const v = base[i];
      base[i] = typeof v === "number" ? convertir(v) : v;
    }
    return base;
  };
  const totalFila: CsvValue[] = [
    "TOTAL",
    "",
    "",
    "",
    convertir(reporte.totales.causadoUsd),
    convertir(reporte.totales.pagadoUsd),
    convertir(reporte.totales.gastoDirectoUsd),
    convertir(reporte.totales.vinculadosExcluidosUsd),
    convertir(reporte.totales.costoUsd),
    convertir(reporte.totalesAnterior.causadoUsd),
    convertir(reporte.totalesAnterior.pagadoUsd),
    convertir(reporte.totalesAnterior.costoUsd),
    convertir(reporte.variaciones.costo.delta),
    reporte.variaciones.costo.pct ?? "",
    reporte.totales.cxpDocs,
    reporte.totales.pagosDocs,
    reporte.totales.gastosDocs,
    reporte.totales.vinculadosDocs,
    reporte.totales.sinTasaCxp + reporte.totales.sinTasaPagos + reporte.totales.sinTasaGastos,
  ];
  const lineas: string[] = [
    ...csvMetaDesde(
      esCuenta ? "Gastos por cuenta / categoría" : "Gastos por proveedor",
      metaGastos(f, reporte.rangoAnterior, opciones),
      `${reporte.notaBase} ${reporte.notaSinIva}`,
      reporte.advertencias,
    ),
    "",
    csvLinea([esCuenta ? "RESUMEN POR CUENTA / CATEGORÍA" : "RESUMEN POR PROVEEDOR"]),
    rowsToCsv(headers, [...reporte.grupos.map(fila), totalFila]),
  ];
  if (detalle) {
    const { cxp, pagos, gastosDirectos, vinculados } = documentosUnicosGastos(reporte.grupos);
    lineas.push(
      "",
      csvLinea(["CAUSADO (CxP)"]),
      rowsToCsv(
        ["CxP", "Fecha", "Proveedor", "Cuenta", "Concepto", "Estado", "Moneda", "Total original", `Total (${f.moneda})`, `Saldo (${f.moneda})`, "Sin tasa", "Asiento", "Origen"],
        cxp.map((d) => [
          d.codigo,
          d.fecha ?? "",
          d.proveedorNombre,
          d.cuentaTexto,
          d.concepto ?? "",
          d.estado,
          d.moneda,
          d.totalOriginal,
          montoCsvMoneda(d.totalUsd, f.moneda, f.tasa),
          montoCsvMoneda(d.saldoUsd, f.moneda, f.tasa),
          d.sinTasa ? "Sí" : "No",
          d.asientoCodigo ?? "",
          d.origenHref,
        ]),
      ),
      "",
      csvLinea(["PAGADO (ÓRDENES DE PAGO)"]),
      rowsToCsv(
        ["Orden de pago", "Fecha", "CxP", "Proveedor", "Cuenta", "Moneda", "Monto original", `Monto (${f.moneda})`, "Sin tasa", "Asiento", "Origen"],
        pagos.map((d) => [
          d.codigo,
          d.fecha ?? "",
          d.billCodigo ?? "",
          d.proveedorNombre,
          d.cuentaTexto,
          d.moneda,
          d.montoOriginal,
          montoCsvMoneda(d.montoUsd, f.moneda, f.tasa),
          d.sinTasa ? "Sí" : "No",
          d.asientoCodigo ?? "",
          d.origenHref,
        ]),
      ),
      "",
      csvLinea(["GASTO DIRECTO (NO VINCULADO A CxP)"]),
      rowsToCsv(
        ["Gasto", "Fecha", "Proveedor", "Cuenta / categoría", "Modo", "Moneda", "Monto original", `Monto (${f.moneda})`, "Sin tasa", "Asiento", "Origen"],
        gastosDirectos.map((d) => [
          d.codigo,
          d.fecha ?? "",
          d.proveedorNombre,
          d.cuentaTexto,
          d.billingMode ?? "paid",
          d.moneda,
          d.montoOriginal,
          montoCsvMoneda(d.montoUsd, f.moneda, f.tasa),
          d.sinTasa ? "Sí" : "No",
          d.asientoCodigo ?? "",
          d.origenHref,
        ]),
      ),
      "",
      csvLinea(["GASTOS VINCULADOS A CxP (EXCLUIDOS DEL GASTO DIRECTO)"]),
      rowsToCsv(
        ["Gasto", "Fecha", "Proveedor", "Cuenta / categoría", "Modo", "CxP vinculada", "Moneda", "Monto original", `Monto (${f.moneda})`, "Sin tasa", "Asiento", "Origen"],
        vinculados.map((d) => [
          d.codigo,
          d.fecha ?? "",
          d.proveedorNombre,
          d.cuentaTexto,
          d.billingMode ?? "",
          d.billId ?? "",
          d.moneda,
          d.montoOriginal,
          montoCsvMoneda(d.montoUsd, f.moneda, f.tasa),
          d.sinTasa ? "Sí" : "No",
          d.asientoCodigo ?? "",
          d.origenHref,
        ]),
      ),
    );
  }
  return {
    filename: reportFilename(
      `${esCuenta ? "gastos-por-cuenta" : "gastos-por-proveedor"}${detalle ? "-detalle" : ""}`,
      hoy,
    ),
    content: lineas.join("\r\n"),
  };
}

function gastosPdf(
  reporte: GastosReporte,
  opciones: OpcionesGastos | undefined,
  generadoEl: string,
  detalle: boolean,
): ReporteContablePdfInput {
  const f = reporte.filtros;
  const esCuenta = reporte.dimension === "cuenta";
  const secciones: ReportePdfSeccion[] = [
    {
      titulo: esCuenta ? "Resumen por cuenta / categoría" : "Resumen por proveedor",
      columnas: [
        { label: esCuenta ? "Cuenta / categoría" : "Proveedor", width: 2.2 },
        { label: `Causado ${f.moneda}`, width: 1.1, align: "right" },
        { label: "Pagado", width: 1.1, align: "right" },
        { label: "Gasto directo", width: 1.1, align: "right" },
        { label: "Costo", width: 1.1, align: "right" },
        { label: "Anterior", width: 1.1, align: "right" },
        { label: "Var. %", width: 0.7, align: "right" },
      ],
      filas: reporte.grupos.map((g) => {
        const prefijo = g.nivel > 0 ? "— ".repeat(Math.min(g.nivel, 4)) : "";
        const v = signoMoneda(g.variaciones.costo, f.moneda, f.tasa);
        return [
          `${prefijo}${g.label}`,
          valorMoneda(g.actual.causadoUsd, f.moneda, f.tasa),
          valorMoneda(g.actual.pagadoUsd, f.moneda, f.tasa),
          valorMoneda(g.actual.gastoDirectoUsd, f.moneda, f.tasa),
          valorMoneda(g.actual.costoUsd, f.moneda, f.tasa),
          valorMoneda(g.anterior.costoUsd, f.moneda, f.tasa),
          v.pct,
        ];
      }),
      totales: (() => {
        const v = signoMoneda(reporte.variaciones.costo, f.moneda, f.tasa);
        return [
          "Total",
          valorMoneda(reporte.totales.causadoUsd, f.moneda, f.tasa),
          valorMoneda(reporte.totales.pagadoUsd, f.moneda, f.tasa),
          valorMoneda(reporte.totales.gastoDirectoUsd, f.moneda, f.tasa),
          valorMoneda(reporte.totales.costoUsd, f.moneda, f.tasa),
          valorMoneda(reporte.totalesAnterior.costoUsd, f.moneda, f.tasa),
          v.pct,
        ];
      })(),
      nota: `${reporte.notaBase} ${reporte.notaSinIva}`,
    },
  ];
  if (detalle) {
    const { cxp, pagos, gastosDirectos, vinculados } = documentosUnicosGastos(reporte.grupos);
    const gastos = gastosDirectos;
    secciones.push(
      {
        titulo: "Causado (CxP)",
        columnas: [
          { label: "CxP", width: 1.3 },
          { label: "Fecha", width: 0.8 },
          { label: "Proveedor", width: 1.6 },
          { label: "Cuenta", width: 1.6 },
          { label: "Total orig.", width: 1, align: "right" },
          { label: `Total ${f.moneda}`, width: 1, align: "right" },
          { label: "Saldo", width: 1, align: "right" },
        ],
        filas: cxp.map((d) => [
          d.codigo,
          d.fecha ?? "—",
          d.proveedorNombre,
          d.cuentaTexto,
          `${d.totalOriginal} ${d.moneda}`,
          d.sinTasa ? "Sin tasa" : valorMoneda(d.totalUsd, f.moneda, f.tasa),
          d.sinTasa ? "—" : valorMoneda(d.saldoUsd, f.moneda, f.tasa),
        ]),
      },
      {
        titulo: "Pagado (órdenes de pago)",
        columnas: [
          { label: "Orden", width: 1.3 },
          { label: "Fecha", width: 0.8 },
          { label: "CxP", width: 1.2 },
          { label: "Proveedor", width: 1.7 },
          { label: "Monto orig.", width: 1.1, align: "right" },
          { label: `Monto ${f.moneda}`, width: 1.1, align: "right" },
        ],
        filas: pagos.map((d) => [
          d.codigo,
          d.fecha ?? "—",
          d.billCodigo ?? "—",
          d.proveedorNombre,
          `${d.montoOriginal} ${d.moneda}`,
          d.sinTasa ? "Sin tasa" : valorMoneda(d.montoUsd, f.moneda, f.tasa),
        ]),
      },
      {
        titulo: "Gasto directo (no vinculado a CxP)",
        columnas: [
          { label: "Gasto", width: 1.2 },
          { label: "Fecha", width: 0.8 },
          { label: "Proveedor", width: 1.5 },
          { label: "Cuenta / categoría", width: 1.8 },
          { label: "Monto orig.", width: 1, align: "right" },
          { label: `Monto ${f.moneda}`, width: 1, align: "right" },
        ],
        filas: gastos.map((d) => [
          d.codigo,
          d.fecha ?? "—",
          d.proveedorNombre,
          d.cuentaTexto,
          `${d.montoOriginal} ${d.moneda}`,
          d.sinTasa ? "Sin tasa" : valorMoneda(d.montoUsd, f.moneda, f.tasa),
        ]),
      },
      {
        titulo: "Gastos vinculados a CxP (excluidos del gasto directo)",
        columnas: [
          { label: "Gasto", width: 1.2 },
          { label: "Fecha", width: 0.8 },
          { label: "Proveedor", width: 1.5 },
          { label: "Cuenta / categoría", width: 1.8 },
          { label: "Modo", width: 0.9 },
          { label: `Monto ${f.moneda}`, width: 1, align: "right" },
        ],
        filas: vinculados.map((d) => [
          d.codigo,
          d.fecha ?? "—",
          d.proveedorNombre,
          d.cuentaTexto,
          d.billingMode ?? "—",
          d.sinTasa ? "Sin tasa" : valorMoneda(d.montoUsd, f.moneda, f.tasa),
        ]),
      },
    );
  }
  return {
    titulo: esCuenta ? "Gastos por cuenta / categoría" : "Gastos por proveedor",
    subtitulo: `Causado (CxP), pagado y gasto directo con deduplicación gasto–CxP · ${f.moneda}`,
    generadoEl,
    filtros: metaGastos(f, reporte.rangoAnterior, opciones),
    avisos: [reporte.notaSinIva, ...reporte.advertencias],
    secciones,
  };
}

export function buildGastosProveedorCsv(
  resultado: GastosReporte,
  opciones?: OpcionesGastos,
  hoy: Date = new Date(),
  opts: { detalle?: boolean } = {},
): ViewCsv {
  return gastosResumenCsv(resultado, opciones, hoy, opts.detalle ?? Boolean(resultado.filtros.proveedor));
}

export function buildGastosProveedorPdf(
  resultado: GastosReporte,
  opciones?: OpcionesGastos,
  generadoEl: string = new Date().toISOString().slice(0, 10),
  opts: { detalle?: boolean } = {},
): ReporteContablePdfInput {
  return gastosPdf(resultado, opciones, generadoEl, opts.detalle ?? Boolean(resultado.filtros.proveedor));
}

export function buildGastosCuentaCsv(
  resultado: GastosReporte,
  opciones?: OpcionesGastos,
  hoy: Date = new Date(),
  opts: { detalle?: boolean } = {},
): ViewCsv {
  return gastosResumenCsv(resultado, opciones, hoy, opts.detalle ?? Boolean(resultado.filtros.cuenta));
}

export function buildGastosCuentaPdf(
  resultado: GastosReporte,
  opciones?: OpcionesGastos,
  generadoEl: string = new Date().toISOString().slice(0, 10),
  opts: { detalle?: boolean } = {},
): ReporteContablePdfInput {
  return gastosPdf(resultado, opciones, generadoEl, opts.detalle ?? Boolean(resultado.filtros.cuenta));
}

// ── SDD-0750 · Fase 3A: libros contables ───────────────────────

function metaLibroMayor(r: LibroMayorReporte): { label: string; value: string }[] {
  const f = r.filtros;
  const out: { label: string; value: string }[] = [
    { label: "Cuenta", value: `${r.cuenta.code} · ${r.cuenta.name}` },
  ];
  if (r.incluyeSubcuentas) {
    out.push({
      label: "Subcuentas incluidas",
      value: r.cuentasIncluidas.map((c) => c.code).join(", "),
    });
  }
  out.push(
    { label: "Período", value: `${f.desde} a ${f.hasta}` },
    ...metaMoneda(f.moneda, f.tasa),
    {
      label: "Base",
      value:
        "Mayor en USD funcional (solo asientos asentados y vivos; incluye subcuentas por código).",
    },
  );
  return out;
}

function metaDiario(r: LibroDiarioReporte): { label: string; value: string }[] {
  const f = r.filtros;
  const cuenta = r.filtroCuenta
    ? `${r.filtroCuenta.code} · ${r.filtroCuenta.name}`
    : f.cuenta
      ? f.cuenta
      : "Todas";
  const origen = f.origen
    ? `${origenDelAsiento(f.origen)} (${f.origen})`
    : "Todos";
  return [
    { label: "Período", value: `${f.desde} a ${f.hasta}` },
    { label: "Cuenta", value: cuenta },
    { label: "Origen / tipo de documento", value: origen },
    ...metaMoneda(f.moneda, f.tasa),
    {
      label: "Base",
      value:
        "Libro diario en USD funcional (solo asientos asentados y vivos, sin borradores, anulados ni borrados).",
    },
  ];
}

/** CSV del libro mayor por cuenta, con resumen, movimientos y saldo corrido. */
export function buildLibroMayorCsv(
  resultado: LibroMayorReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const r = resultado;
  const headers = [
    "Fecha",
    "Asiento",
    "Cuenta",
    "Nombre de la cuenta",
    "Origen",
    `Debe (${f.moneda})`,
    `Haber (${f.moneda})`,
    `Saldo corrido (${f.moneda})`,
    "Concepto",
    "Detalle",
    "Documento origen",
    "Enlaces de origen",
  ];
  const rows: CsvValue[][] = r.movimientos.map((m) => [
    m.entryDate,
    m.entryCode,
    m.cuentaCode,
    m.cuentaName,
    m.origenLabel,
    montoCsvMoneda(m.debit, f.moneda, f.tasa),
    montoCsvMoneda(m.credit, f.moneda, f.tasa),
    montoCsvMoneda(m.saldoCorrienteUsd, f.moneda, f.tasa),
    m.memo ?? "",
    m.lineMemo ?? "",
    m.origenes.map((o) => o.label).join("; "),
    m.origenes.map((o) => o.href).join("; "),
  ]);
  if (r.movimientos.length > 0) {
    rows.push([
      "TOTALES",
      "",
      "",
      "",
      "",
      montoCsvMoneda(r.totalDebeUsd, f.moneda, f.tasa),
      montoCsvMoneda(r.totalHaberUsd, f.moneda, f.tasa),
      montoCsvMoneda(r.saldoFinalUsd, f.moneda, f.tasa),
      "",
      "",
      "",
      "",
    ]);
  }
  const lineas: string[] = [
    ...csvMetaDesde(
      "Libro mayor por cuenta",
      metaLibroMayor(r),
      "Saldo inicial = líneas anteriores al desde; saldo corrido con el signo natural de la cuenta. Importes en USD funcional convertidos a la moneda elegida.",
      r.advertencias,
    ),
    "",
    csvLinea(["RESUMEN DEL LIBRO MAYOR"]),
    rowsToCsv(
      ["Cuenta", "Nombre", "Tipo", `Saldo inicial (${f.moneda})`, `Debe (${f.moneda})`, `Haber (${f.moneda})`, `Saldo final (${f.moneda})`, "Movimientos"],
      [[
        r.cuenta.code,
        r.cuenta.name,
        r.cuenta.tipoLabel,
        montoCsvMoneda(r.saldoInicialUsd, f.moneda, f.tasa),
        montoCsvMoneda(r.totalDebeUsd, f.moneda, f.tasa),
        montoCsvMoneda(r.totalHaberUsd, f.moneda, f.tasa),
        montoCsvMoneda(r.saldoFinalUsd, f.moneda, f.tasa),
        r.cantidadMovimientos,
      ]],
    ),
    "",
    csvLinea(["MOVIMIENTOS DEL PERÍODO"]),
    rowsToCsv(headers, rows),
  ];
  return {
    filename: reportFilename(
      `libro-mayor-${r.cuenta.code}-${f.desde}-a-${f.hasta}`,
      hoy,
    ),
    content: lineas.join("\r\n"),
  };
}

/** Contenido PDF del libro mayor por cuenta. */
export function buildLibroMayorPdf(
  resultado: LibroMayorReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const r = resultado;
  const filaMovimiento = (m: LibroMayorReporte["movimientos"][number]): string[] => [
    m.entryDate,
    m.entryCode,
    m.cuentaCode,
    m.lineMemo ?? m.memo ?? "—",
    valorMoneda(m.debit, f.moneda, f.tasa),
    valorMoneda(m.credit, f.moneda, f.tasa),
    valorMoneda(m.saldoCorrienteUsd, f.moneda, f.tasa),
  ];
  const seccionResumen: ReportePdfSeccion = {
    titulo: "Resumen del libro mayor",
    columnas: [
      { label: "Concepto", width: 2.2 },
      { label: `Valor (${f.moneda})`, width: 2.8, align: "right" },
    ],
    filas: [
      ["Cuenta", `${r.cuenta.code} · ${r.cuenta.name}`],
      ["Tipo", r.cuenta.tipoLabel],
      ["Período", `${f.desde} a ${f.hasta}`],
      ["Saldo inicial", valorMoneda(r.saldoInicialUsd, f.moneda, f.tasa)],
      ["Debe del período", valorMoneda(r.totalDebeUsd, f.moneda, f.tasa)],
      ["Haber del período", valorMoneda(r.totalHaberUsd, f.moneda, f.tasa)],
      ["Saldo final", valorMoneda(r.saldoFinalUsd, f.moneda, f.tasa)],
      ["Movimientos", String(r.cantidadMovimientos)],
    ],
  };
  const seccionMovimientos: ReportePdfSeccion = {
    titulo: "Movimientos del libro mayor",
    columnas: [
      { label: "Fecha", width: 0.8 },
      { label: "Asiento", width: 1.2 },
      { label: "Cuenta", width: 0.8 },
      { label: "Concepto", width: 2.6 },
      { label: `Debe ${f.moneda}`, width: 1, align: "right" },
      { label: "Haber", width: 1, align: "right" },
      { label: "Saldo", width: 1.1, align: "right" },
    ],
    filas: r.movimientos.map(filaMovimiento),
    totales:
      r.movimientos.length > 0
        ? [
            "Totales",
            "",
            "",
            "",
            valorMoneda(r.totalDebeUsd, f.moneda, f.tasa),
            valorMoneda(r.totalHaberUsd, f.moneda, f.tasa),
            valorMoneda(r.saldoFinalUsd, f.moneda, f.tasa),
          ]
        : undefined,
    nota:
      r.movimientos.length === 0
        ? "Sin movimientos asentados en el rango. El saldo inicial y final se conserva."
        : "Saldo corrido con el signo natural de la cuenta; solo asientos asentados y no borrados.",
  };
  return {
    titulo: "Libro mayor por cuenta",
    subtitulo: `${r.cuenta.code} · ${r.cuenta.name} · movimientos y saldo corrido · ${f.moneda}`,
    generadoEl,
    filtros: metaLibroMayor(r),
    avisos: r.advertencias,
    secciones: [seccionResumen, seccionMovimientos],
  };
}

/** CSV del libro diario / lista de transacciones con todas las líneas filtradas. */
export function buildLibroDiarioCsv(
  resultado: LibroDiarioReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const headers = [
    "Fecha",
    "Asiento",
    "Origen",
    "Concepto",
    "Cuenta",
    "Nombre de la cuenta",
    `Debe (${f.moneda})`,
    `Haber (${f.moneda})`,
    "Detalle",
    "Enlace al asiento",
    "Documento origen",
    "Enlaces de origen",
  ];
  const rows: CsvValue[][] = resultado.lineas.map((l) => [
    l.entryDate,
    l.entryCode,
    l.origenLabel,
    l.memo ?? "",
    l.cuentaCode,
    l.cuentaName,
    montoCsvMoneda(l.debit, f.moneda, f.tasa),
    montoCsvMoneda(l.credit, f.moneda, f.tasa),
    l.lineMemo ?? "",
    `/studio/reportes/asiento/${encodeURIComponent(l.entryId)}`,
    l.origenes.map((o) => o.label).join("; "),
    l.origenes.map((o) => o.href).join("; "),
  ]);
  if (resultado.lineas.length > 0) {
    rows.push([
      "TOTALES",
      "",
      "",
      "",
      "",
      "",
      montoCsvMoneda(resultado.totalDebeUsd, f.moneda, f.tasa),
      montoCsvMoneda(resultado.totalHaberUsd, f.moneda, f.tasa),
      "",
      "",
      "",
      "",
    ]);
  }
  const enlaceCompleto = enlaceDelDiario({ from: f.desde, to: f.hasta });
  const lineas: string[] = [
    ...csvMetaDesde(
      "Libro diario / lista de transacciones",
      metaDiario(resultado),
      `Importes en USD funcional convertidos a la moneda elegida. Incluye todas las líneas filtradas. El CSV completo de Contabilidad (sin filtros de cuenta ni origen y con su permiso de Contabilidad) está en: ${enlaceCompleto}`,
      resultado.advertencias,
    ),
    "",
    csvLinea(["TOTALES DEL LIBRO DIARIO"]),
    rowsToCsv(
      ["Concepto", "Valor"],
      [
        ["Debe", montoCsvMoneda(resultado.totalDebeUsd, f.moneda, f.tasa)],
        ["Haber", montoCsvMoneda(resultado.totalHaberUsd, f.moneda, f.tasa)],
        ["Diferencia Debe − Haber", montoCsvMoneda(resultado.diferenciaUsd, f.moneda, f.tasa)],
        [
          "Cuadre",
          resultado.cuadra
            ? "Cuadra"
            : f.cuenta
              ? "Diferencia informativa (filtro de cuenta)"
              : "Descuadre",
        ],
        ["Asientos", resultado.totalAsientos],
        ["Líneas", resultado.totalLineas],
        ["Diario completo de Contabilidad", enlaceCompleto],
      ],
    ),
    "",
    csvLinea(["ASIENTOS DEL PERÍODO"]),
    rowsToCsv(headers, rows),
  ];
  return {
    filename: reportFilename(
      `libro-diario-${f.desde}-a-${f.hasta}`,
      hoy,
    ),
    content: lineas.join("\r\n"),
  };
}

/** Contenido PDF del libro diario / lista de transacciones. */
export function buildLibroDiarioPdf(
  resultado: LibroDiarioReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const enlaceCompleto = enlaceDelDiario({ from: f.desde, to: f.hasta });
  const seccionTotales: ReportePdfSeccion = {
    titulo: "Totales del libro diario",
    columnas: [
      { label: "Concepto", width: 2.2 },
      { label: `Valor (${f.moneda})`, width: 2.8, align: "right" },
    ],
    filas: [
      ["Debe", valorMoneda(resultado.totalDebeUsd, f.moneda, f.tasa)],
      ["Haber", valorMoneda(resultado.totalHaberUsd, f.moneda, f.tasa)],
      ["Diferencia Debe − Haber", valorMoneda(resultado.diferenciaUsd, f.moneda, f.tasa)],
      [
        "Cuadre",
        resultado.cuadra
          ? "Cuadra"
          : f.cuenta
            ? "Diferencia informativa (filtro de cuenta)"
            : "Descuadre",
      ],
      ["Asientos", String(resultado.totalAsientos)],
      ["Líneas", String(resultado.totalLineas)],
      ["Diario completo de Contabilidad", enlaceCompleto],
    ],
  };
  const seccionAsientos: ReportePdfSeccion = {
    titulo: "Asientos del período",
    columnas: [
      { label: "Fecha", width: 0.8 },
      { label: "Asiento", width: 1.2 },
      { label: "Origen", width: 1.1 },
      { label: "Cuenta", width: 1.6 },
      { label: "Concepto", width: 2.1 },
      { label: `Debe ${f.moneda}`, width: 0.9, align: "right" },
      { label: "Haber", width: 0.9, align: "right" },
    ],
    filas: resultado.lineas.map((l) => [
      l.entryDate,
      l.entryCode,
      l.origenLabel,
      `${l.cuentaCode} · ${l.cuentaName}`,
      l.lineMemo ?? l.memo ?? "—",
      valorMoneda(l.debit, f.moneda, f.tasa),
      valorMoneda(l.credit, f.moneda, f.tasa),
    ]),
    totales:
      resultado.lineas.length > 0
        ? [
            "Totales",
            "",
            "",
            "",
            "",
            valorMoneda(resultado.totalDebeUsd, f.moneda, f.tasa),
            valorMoneda(resultado.totalHaberUsd, f.moneda, f.tasa),
          ]
        : undefined,
    nota:
      resultado.lineas.length === 0
        ? "Sin asientos asentados y vivos para los filtros aplicados."
        : "Una fila por línea; asientos ordenados por fecha, código e id. Solo asientos asentados y no borrados.",
  };
  return {
    titulo: "Libro diario / lista de transacciones",
    subtitulo: `Asientos asentados y vivos del período con sus líneas · ${f.moneda}`,
    generadoEl,
    filtros: [
      ...metaDiario(resultado),
      { label: "Diario CSV completo (Contabilidad)", value: enlaceCompleto },
    ],
    avisos: [
      ...resultado.advertencias,
      "El CSV completo de Contabilidad no aplica filtros de cuenta ni origen y conserva su permiso de Contabilidad.",
    ],
    secciones: [seccionTotales, seccionAsientos],
  };
}

// ── SDD-0751 · Flujo de caja directo (cuentas de efectivo) ─────

function metaFlujo(r: FlujoCajaReporte): { label: string; value: string }[] {
  const f = r.filtros;
  const cuenta = r.cuentaFiltro
    ? `${r.cuentaFiltro.code} · ${r.cuentaFiltro.name}`
    : "Todas las cuentas de efectivo";
  return [
    { label: "Período", value: `${f.desde} a ${f.hasta}` },
    { label: "Período anterior", value: `${r.rangoAnterior.desde} a ${r.rangoAnterior.hasta}` },
    { label: "Cuenta", value: cuenta },
    ...metaMoneda(f.moneda, f.tasa),
    {
      label: "Base",
      value: "Flujo de caja directo en USD funcional (solo asientos asentados y vivos).",
    },
  ];
}

/** CSV del flujo de caja directo con marca, resumen, conciliación y detalle. */
export function buildFlujoCajaCsv(
  resultado: FlujoCajaReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const r = resultado;
  const m = (usd: number | null | undefined) => montoCsvMoneda(usd, f.moneda, f.tasa);
  const lineas: string[] = [
    ...csvMetaDesde(
      TITULO_FLUJO_CAJA,
      metaFlujo(r),
      `${NOTA_BASE_FLUJO_CAJA} Importes en USD funcional convertidos a la moneda elegida.`,
      r.advertencias,
    ),
    "",
    csvLinea(["RESUMEN DEL FLUJO DE CAJA DIRECTO"]),
    rowsToCsv(
      ["Concepto", `Valor (${f.moneda})`],
      [
        ["Saldo inicial", m(r.saldoInicialUsd)],
        ["Entradas", m(r.entradasUsd)],
        ["Salidas", m(r.salidasUsd)],
        ["Transferencias de entrada", m(r.transferenciasEntradaUsd)],
        ["Transferencias de salida", m(r.transferenciasSalidaUsd)],
        ["Transferencias netas", m(r.transferenciasNetasUsd)],
        ["Cambio neto de efectivo", m(r.cambioNetoUsd)],
        ["Saldo final", m(r.saldoFinalUsd)],
        ["Verificación saldo inicial + entradas − salidas + transferencias netas", r.verificacion.cuadra ? "Cuadra" : "Descuadre"],
        ["Diferencia de verificación", m(r.verificacion.diferenciaUsd)],
      ],
    ),
    "",
    csvLinea(["COMPARATIVO CONTRA EL PERÍODO ANTERIOR"]),
    rowsToCsv(
      ["Concepto", `Actual (${f.moneda})`, `Anterior (${f.moneda})`, `Variación (${f.moneda})`, "Variación %"],
      [
        ["Entradas", m(r.entradasUsd), m(r.anterior.entradasUsd), m(r.variaciones.entradas.delta), r.variaciones.entradas.pct ?? ""],
        ["Salidas", m(r.salidasUsd), m(r.anterior.salidasUsd), m(r.variaciones.salidas.delta), r.variaciones.salidas.pct ?? ""],
        ["Cambio neto de efectivo", m(r.cambioNetoUsd), m(r.anterior.cambioNetoUsd), m(r.variaciones.cambioNeto.delta), r.variaciones.cambioNeto.pct ?? ""],
      ],
    ),
    "",
    csvLinea(["CONCILIACIÓN CONTRA EL BALANCE"]),
  ];

  if (r.conciliacion) {
    const c = r.conciliacion;
    lineas.push(
      rowsToCsv(
        ["Concepto", `Valor (${f.moneda})`],
        [
          [`Saldo de efectivo del Balance al ${sumarDiasRango(f.desde)}`, m(c.saldoBalanceAlDiaAnteriorUsd)],
          [`Saldo de efectivo del Balance al ${f.hasta}`, m(c.saldoBalanceAlHastaUsd)],
          ["Cambio neto de efectivo del Balance", m(c.cambioNetoBalanceUsd)],
          ["Cambio neto de efectivo del flujo", m(c.cambioNetoFlujoUsd)],
          ["Diferencia flujo − Balance", m(c.diferenciaUsd)],
          ["Conciliado", c.conciliado ? "Sí" : "No"],
        ],
      ),
    );
  } else {
    lineas.push(rowsToCsv(["Concepto", "Valor"], [["Conciliación", "No disponible (cuenta filtrada no válida o sin cuentas de efectivo)"]]));
  }

  lineas.push(
    "",
    csvLinea(["POR CUENTA DE EFECTIVO"]),
    rowsToCsv(
      [
        "Cuenta",
        "Nombre",
        `Saldo inicial (${f.moneda})`,
        `Entradas (${f.moneda})`,
        `Salidas (${f.moneda})`,
        `Transferencias entrada (${f.moneda})`,
        `Transferencias salida (${f.moneda})`,
        `Transferencias netas (${f.moneda})`,
        `Saldo final (${f.moneda})`,
        `Entradas anterior (${f.moneda})`,
        `Salidas anterior (${f.moneda})`,
        `Cambio neto anterior (${f.moneda})`,
      ],
      [
        ...r.porCuenta.map((c) => [
          c.code,
          c.name,
          m(c.saldoInicialUsd),
          m(c.entradasUsd),
          m(c.salidasUsd),
          m(c.transferenciasEntradaUsd),
          m(c.transferenciasSalidaUsd),
          m(c.transferenciasNetasUsd),
          m(c.saldoFinalUsd),
          m(c.entradasAnteriorUsd),
          m(c.salidasAnteriorUsd),
          m(c.cambioNetoAnteriorUsd),
        ]),
        ...(r.porCuenta.length > 0
          ? [[
              "TOTALES",
              "",
              m(r.saldoInicialUsd),
              m(r.entradasUsd),
              m(r.salidasUsd),
              m(r.transferenciasEntradaUsd),
              m(r.transferenciasSalidaUsd),
              m(r.transferenciasNetasUsd),
              m(r.saldoFinalUsd),
              m(r.anterior.entradasUsd),
              m(r.anterior.salidasUsd),
              m(r.anterior.cambioNetoUsd),
            ]]
          : []),
      ],
    ),
    "",
    csvLinea(["POR CATEGORÍA (CUENTA CONTRAPARTE)"]),
    rowsToCsv(
      ["Cuenta", "Nombre", "Tipo", `Entradas (${f.moneda})`, `Salidas (${f.moneda})`, `Neto (${f.moneda})`],
      [
        ...r.porCategoria.map((c) => [
          c.code,
          c.name,
          c.tipoLabel,
          m(c.entradasUsd),
          m(c.salidasUsd),
          m(c.netoUsd),
        ]),
        ...(r.porCategoria.length > 0
          ? [[
              "TOTALES",
              "",
              "",
              m(r.entradasUsd),
              m(r.salidasUsd),
              m(r.entradasUsd - r.salidasUsd),
            ]]
          : []),
      ],
    ),
    "",
    csvLinea(["POR CONTRAPARTE"]),
    rowsToCsv(
      ["Contraparte", `Entradas (${f.moneda})`, `Salidas (${f.moneda})`, `Neto (${f.moneda})`],
      [
        ...r.porContraparte.map((c) => [
          c.contraparte,
          m(c.entradasUsd),
          m(c.salidasUsd),
          m(c.netoUsd),
        ]),
        ...(r.porContraparte.length > 0
          ? [[
              "TOTALES",
              m(r.entradasUsd),
              m(r.salidasUsd),
              m(r.entradasUsd - r.salidasUsd),
            ]]
          : []),
      ],
    ),
    "",
    csvLinea(["MOVIMIENTOS DE EFECTIVO"]),
    rowsToCsv(
      [
        "Fecha",
        "Asiento",
        "Cuenta",
        "Nombre de la cuenta",
        "Categoría",
        "Contraparte",
        `Entrada (${f.moneda})`,
        `Salida (${f.moneda})`,
        `Transferencia entrada (${f.moneda})`,
        `Transferencia salida (${f.moneda})`,
        "Concepto",
        "Detalle",
        "Documento origen",
        "Enlaces de origen",
        "Enlace al asiento",
      ],
      r.movimientos.map((mv) => [
        mv.entryDate,
        mv.entryCode,
        mv.cuentaCode,
        mv.cuentaName,
        mv.categoriaLabel,
        mv.contraparte,
        m(mv.entradaUsd),
        m(mv.salidaUsd),
        m(mv.transferenciaEntradaUsd),
        m(mv.transferenciaSalidaUsd),
        mv.memo ?? "",
        mv.lineMemo ?? "",
        mv.origenes.map((o) => o.label).join("; "),
        mv.origenes.map((o) => o.href).join("; "),
        `/studio/reportes/asiento/${encodeURIComponent(mv.entryId)}`,
      ]),
    ),
  );

  return {
    filename: reportFilename(
      `flujo-caja-${f.desde}-a-${f.hasta}`,
      hoy,
    ),
    content: lineas.join("\r\n"),
  };
}

function sumarDiasRango(desde: string): string {
  const d = new Date(`${desde}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Contenido PDF del flujo de caja directo de cuentas de efectivo. */
export function buildFlujoCajaPdf(
  resultado: FlujoCajaReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const r = resultado;
  const v = (usd: number | null | undefined) => valorMoneda(usd, f.moneda, f.tasa);

  const seccionResumen: ReportePdfSeccion = {
    titulo: "Resumen del flujo de caja directo",
    columnas: [
      { label: "Concepto", width: 2.4 },
      { label: `Valor (${f.moneda})`, width: 2.6, align: "right" },
    ],
    filas: [
      ["Saldo inicial", v(r.saldoInicialUsd)],
      ["Entradas", v(r.entradasUsd)],
      ["Salidas", v(r.salidasUsd)],
      ["Transferencias de entrada", v(r.transferenciasEntradaUsd)],
      ["Transferencias de salida", v(r.transferenciasSalidaUsd)],
      ["Transferencias netas", v(r.transferenciasNetasUsd)],
      ["Cambio neto de efectivo", v(r.cambioNetoUsd)],
      ["Saldo final", v(r.saldoFinalUsd)],
      [
        "Verificación saldo inicial + entradas − salidas + transferencias netas",
        r.verificacion.cuadra ? "Cuadra" : "Descuadre",
      ],
      ["Diferencia de verificación", v(r.verificacion.diferenciaUsd)],
    ],
    nota:
      "Sin filtro de cuenta las transferencias netas suman 0 y la ecuación queda saldo inicial + entradas − salidas = saldo final.",
  };

  const seccionConciliacion: ReportePdfSeccion = {
    titulo: "Conciliación contra el Balance",
    columnas: [
      { label: "Concepto", width: 2.6 },
      { label: `Valor (${f.moneda})`, width: 2.4, align: "right" },
    ],
    filas: r.conciliacion
      ? [
          [
            `Saldo de efectivo del Balance al ${sumarDiasRango(f.desde)}`,
            v(r.conciliacion.saldoBalanceAlDiaAnteriorUsd),
          ],
          [`Saldo de efectivo del Balance al ${f.hasta}`, v(r.conciliacion.saldoBalanceAlHastaUsd)],
          ["Cambio neto de efectivo del Balance", v(r.conciliacion.cambioNetoBalanceUsd)],
          ["Cambio neto de efectivo del flujo", v(r.conciliacion.cambioNetoFlujoUsd)],
          ["Conciliado", r.conciliacion.conciliado ? "Sí" : "No"],
        ]
      : [["Conciliación", "No disponible"]],
    totales: r.conciliacion
      ? ["Diferencia flujo − Balance", v(r.conciliacion.diferenciaUsd)]
      : undefined,
    nota:
      "Diferencia de saldos de las cuentas de efectivo del Balance general (accountBalances al hasta menos el día anterior al desde).",
  };

  const variacionFila = (
    label: string,
    actual: number,
    anterior: number,
    va: Variacion,
  ): string[] => {
    const s = signoMoneda(va, f.moneda, f.tasa);
    return [label, v(actual), v(anterior), s.usd, s.pct];
  };

  const seccionComparativo: ReportePdfSeccion = {
    titulo: "Comparativo contra el período anterior",
    columnas: [
      { label: "Concepto", width: 1.8 },
      { label: `Actual ${f.moneda}`, width: 1.2, align: "right" },
      { label: "Anterior", width: 1.2, align: "right" },
      { label: "Variación", width: 1.2, align: "right" },
      { label: "%", width: 0.7, align: "right" },
    ],
    filas: [
      variacionFila("Entradas", r.entradasUsd, r.anterior.entradasUsd, r.variaciones.entradas),
      variacionFila("Salidas", r.salidasUsd, r.anterior.salidasUsd, r.variaciones.salidas),
      variacionFila(
        "Cambio neto de efectivo",
        r.cambioNetoUsd,
        r.anterior.cambioNetoUsd,
        r.variaciones.cambioNeto,
      ),
    ],
    nota: `Período anterior: ${r.rangoAnterior.desde} a ${r.rangoAnterior.hasta} (igual duración en días naturales).`,
  };

  const seccionCuentas: ReportePdfSeccion = {
    titulo: "Por cuenta de efectivo",
    columnas: [
      { label: "Cuenta", width: 0.9 },
      { label: "Nombre", width: 1.8 },
      { label: `Saldo inicial ${f.moneda}`, width: 1.1, align: "right" },
      { label: "Entradas", width: 1, align: "right" },
      { label: "Salidas", width: 1, align: "right" },
      { label: "Transf. netas", width: 1.1, align: "right" },
      { label: "Saldo final", width: 1.1, align: "right" },
      { label: "Cambio neto ant.", width: 1.2, align: "right" },
    ],
    filas: r.porCuenta.map((c) => [
      c.code,
      c.name,
      v(c.saldoInicialUsd),
      v(c.entradasUsd),
      v(c.salidasUsd),
      v(c.transferenciasNetasUsd),
      v(c.saldoFinalUsd),
      v(c.cambioNetoAnteriorUsd),
    ]),
    totales:
      r.porCuenta.length > 0
        ? [
            "Totales",
            "",
            v(r.saldoInicialUsd),
            v(r.entradasUsd),
            v(r.salidasUsd),
            v(r.transferenciasNetasUsd),
            v(r.saldoFinalUsd),
            v(r.anterior.cambioNetoUsd),
          ]
        : undefined,
    nota:
      r.cuentaFiltradaNoEncontrada
        ? "La cuenta filtrada no existe o no es una cuenta de efectivo."
        : "Cuentas postables con qbo_type Bank o código 1.1.1.*; transferencias entre cuentas propias neteadas.",
  };

  const seccionCategorias: ReportePdfSeccion = {
    titulo: "Por categoría (cuenta contraparte)",
    columnas: [
      { label: "Cuenta", width: 0.9 },
      { label: "Nombre", width: 2.1 },
      { label: "Tipo", width: 1 },
      { label: `Entradas ${f.moneda}`, width: 1.1, align: "right" },
      { label: "Salidas", width: 1.1, align: "right" },
      { label: "Neto", width: 1.1, align: "right" },
    ],
    filas: r.porCategoria.map((c) => [
      c.code || "—",
      c.name,
      c.tipoLabel,
      v(c.entradasUsd),
      v(c.salidasUsd),
      v(c.netoUsd),
    ]),
    totales:
      r.porCategoria.length > 0
        ? [
            "Totales",
            "",
            "",
            v(r.entradasUsd),
            v(r.salidasUsd),
            v(r.entradasUsd - r.salidasUsd),
          ]
        : undefined,
    nota: "Categoría = cuenta contraparte del movimiento de efectivo; excluye transferencias internas.",
  };

  const seccionContrapartes: ReportePdfSeccion = {
    titulo: "Por contraparte",
    columnas: [
      { label: "Contraparte", width: 2.6 },
      { label: `Entradas ${f.moneda}`, width: 1.2, align: "right" },
      { label: "Salidas", width: 1.2, align: "right" },
      { label: "Neto", width: 1.2, align: "right" },
    ],
    filas: r.porContraparte.map((c) => [
      c.contraparte,
      v(c.entradasUsd),
      v(c.salidasUsd),
      v(c.netoUsd),
    ]),
    totales:
      r.porContraparte.length > 0
        ? [
            "Totales",
            v(r.entradasUsd),
            v(r.salidasUsd),
            v(r.entradasUsd - r.salidasUsd),
          ]
        : undefined,
    nota: "Contraparte = cliente o proveedor del documento origen; «Sin contraparte» cuando el asiento es manual o no tiene tercero visible.",
  };

  const seccionMovimientos: ReportePdfSeccion = {
    titulo: "Movimientos de efectivo",
    columnas: [
      { label: "Fecha", width: 0.8 },
      { label: "Asiento", width: 1.1 },
      { label: "Cuenta", width: 0.8 },
      { label: "Categoría", width: 1.5 },
      { label: "Contraparte", width: 1.2 },
      { label: `Entrada ${f.moneda}`, width: 0.9, align: "right" },
      { label: "Salida", width: 0.9, align: "right" },
      { label: "Transferencia", width: 1, align: "right" },
      { label: "Documento origen", width: 1.4 },
    ],
    filas: r.movimientos.map((mv) => {
      const transferenciaCents =
        Math.round(mv.transferenciaEntradaUsd * 100) -
        Math.round(mv.transferenciaSalidaUsd * 100);
      return [
        mv.entryDate,
        mv.entryCode,
        mv.cuentaCode,
        mv.categoriaLabel,
        mv.contraparte,
        mv.entradaUsd !== 0 ? v(mv.entradaUsd) : "—",
        mv.salidaUsd !== 0 ? v(mv.salidaUsd) : "—",
        transferenciaCents !== 0 ? v(transferenciaCents / 100) : "—",
        mv.origenes.length > 0
          ? mv.origenes.map((o) => o.label).join("; ")
          : "Sin documento",
      ];
    }),
    totales:
      r.movimientos.length > 0
        ? [
            "Totales",
            "",
            "",
            "",
            "",
            v(r.entradasUsd),
            v(r.salidasUsd),
            v(r.transferenciasNetasUsd),
            "",
          ]
        : undefined,
    nota:
      r.movimientos.length === 0
        ? "Sin movimientos de efectivo en el rango."
        : "Una fila por línea de efectivo; el asiento y los documentos origen se enlazan en la pantalla y en el CSV.",
  };

  return {
    titulo: TITULO_FLUJO_CAJA,
    subtitulo: `Entradas y salidas por cuenta, categoría y contraparte · USD funcional · ${f.moneda}`,
    generadoEl,
    filtros: metaFlujo(r),
    avisos: [...r.advertencias, NOTA_BASE_FLUJO_CAJA],
    secciones: [
      seccionResumen,
      seccionConciliacion,
      seccionComparativo,
      seccionCuentas,
      seccionCategorias,
      seccionContrapartes,
      seccionMovimientos,
    ],
  };
}

// ── SDD-0752 · Estado de flujos de efectivo (3 secciones) ──────

function sumaMontos(...valores: number[]): number {
  return Number(
    (valores.reduce((s, v) => s + Math.round(v * 100), 0) / 100).toFixed(2),
  );
}

function metaEstadoFlujos(r: EstadoFlujosEfectivoReporte): { label: string; value: string }[] {
  const f = r.filtros;
  const cuenta = r.cuentaFiltro
    ? `${r.cuentaFiltro.code} · ${r.cuentaFiltro.name}`
    : "Todas las cuentas de efectivo";
  return [
    { label: "Período", value: `${f.desde} a ${f.hasta}` },
    { label: "Período anterior", value: `${r.rangoAnterior.desde} a ${r.rangoAnterior.hasta}` },
    { label: "Cuenta", value: cuenta },
    ...metaMoneda(f.moneda, f.tasa),
    {
      label: "Base",
      value: "Estado de flujos de efectivo en USD funcional (solo asientos asentados y vivos).",
    },
  ];
}

/** CSV del estado de flujos de efectivo de 3 secciones con marca y conciliación. */
export function buildEstadoFlujosCsv(
  resultado: EstadoFlujosEfectivoReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const r = resultado;
  const m = (usd: number | null | undefined) => montoCsvMoneda(usd, f.moneda, f.tasa);
  const pct = (p: number | null) => (p === null ? "" : p);
  const porSeccion = new Map(r.secciones.map((s) => [s.seccion, s]));
  const op = porSeccion.get("operacion")!;
  const inv = porSeccion.get("inversion")!;
  const fin = porSeccion.get("financiamiento")!;
  const noClas = porSeccion.get("no_clasificada")!;
  const entradasTres = sumaMontos(op.entradasUsd, inv.entradasUsd, fin.entradasUsd);
  const salidasTres = sumaMontos(op.salidasUsd, inv.salidasUsd, fin.salidasUsd);

  const lineas: string[] = [
    ...csvMetaDesde(
      TITULO_ESTADO_FLUJOS,
      metaEstadoFlujos(r),
      `${NOTA_BASE_ESTADO_FLUJOS} Importes en USD funcional convertidos a la moneda elegida.`,
      r.advertencias,
    ),
    "",
    csvLinea(["ESTADO DE FLUJOS DE EFECTIVO (3 SECCIONES)"]),
    rowsToCsv(
      ["Sección", `Entradas (${f.moneda})`, `Salidas (${f.moneda})`, `Neto (${f.moneda})`],
      [
        [op.etiqueta, m(op.entradasUsd), m(op.salidasUsd), m(op.netoUsd)],
        [inv.etiqueta, m(inv.entradasUsd), m(inv.salidasUsd), m(inv.netoUsd)],
        [fin.etiqueta, m(fin.entradasUsd), m(fin.salidasUsd), m(fin.netoUsd)],
        ["Suma de las tres secciones", m(entradasTres), m(salidasTres), m(r.sumaTresSeccionesUsd)],
        [noClas.etiqueta, m(noClas.entradasUsd), m(noClas.salidasUsd), m(noClas.netoUsd)],
        [
          "Transferencias entre cuentas propias (netas, fuera de secciones)",
          "",
          "",
          m(r.cuadre.transferenciasNetasUsd),
        ],
        ["Cambio neto de efectivo", "", "", m(r.cuadre.cambioNetoUsd)],
        [
          "Diferencia suma de las tres secciones − cambio neto de efectivo",
          "",
          "",
          m(r.cuadre.diferenciaTresSeccionesCambioNetoUsd),
        ],
      ],
    ),
    "",
    csvLinea(["CUADRE DE LAS TRES SECCIONES"]),
    rowsToCsv(
      ["Concepto", `Valor (${f.moneda})`],
      [
        ["Suma de las tres secciones", m(r.cuadre.sumaTresSeccionesUsd)],
        ["Partidas no clasificadas", m(r.cuadre.partidasNoClasificadasUsd)],
        ["Transferencias netas entre cuentas propias", m(r.cuadre.transferenciasNetasUsd)],
        ["Entradas − salidas del flujo directo", m(r.cuadre.entradasMenosSalidasUsd)],
        ["Cambio neto de efectivo", m(r.cuadre.cambioNetoUsd)],
        ["Diferencia de clasificación", m(r.cuadre.diferenciaClasificacionUsd)],
        [
          "Diferencia tres secciones − cambio neto",
          m(r.cuadre.diferenciaTresSeccionesCambioNetoUsd),
        ],
        [
          "Suma de las tres secciones = cambio neto de efectivo",
          r.cuadre.sumaTresSeccionesIgualCambioNeto ? "Sí" : "No",
        ],
        ["Clasificación completa", r.cuadre.clasificacionCompleta ? "Sí" : "No"],
        ["Cuadre", r.cuadre.cuadra ? "Sí" : "No"],
      ],
    ),
    "",
  ];

  for (const s of r.secciones) {
    lineas.push(
      csvLinea([
        s.seccion === "no_clasificada"
          ? "PARTIDAS NO CLASIFICADAS (VISIBLES, NO DESCARTADAS)"
          : `SECCIÓN · ${s.etiqueta.toUpperCase()}`,
      ]),
      rowsToCsv(
        [
          "Cuenta",
          "Nombre",
          "Tipo",
          "Regla de clasificación",
          `Entradas (${f.moneda})`,
          `Salidas (${f.moneda})`,
          `Neto (${f.moneda})`,
        ],
        [
          ...s.filas.map((fila) => [
            fila.code,
            fila.name,
            fila.tipoLabel,
            fila.regla,
            m(fila.entradasUsd),
            m(fila.salidasUsd),
            m(fila.netoUsd),
          ]),
          ...(s.filas.length > 0
            ? [[
                "TOTALES",
                s.etiqueta,
                "",
                "",
                m(s.entradasUsd),
                m(s.salidasUsd),
                m(s.netoUsd),
              ]]
            : [["Sin movimientos en esta sección", "", "", "", "", "", ""]]),
        ],
      ),
      "",
    );
  }

  lineas.push(
    csvLinea(["COMPARATIVO CONTRA EL PERÍODO ANTERIOR"]),
    rowsToCsv(
      [
        "Sección",
        `Entradas actual (${f.moneda})`,
        `Entradas anterior (${f.moneda})`,
        `Salidas actual (${f.moneda})`,
        `Salidas anterior (${f.moneda})`,
        `Neto actual (${f.moneda})`,
        `Neto anterior (${f.moneda})`,
        `Variación neto (${f.moneda})`,
        "Variación neto %",
      ],
      [
        ...r.secciones.map((s) => [
          s.etiqueta,
          m(s.entradasUsd),
          m(s.anterior.entradasUsd),
          m(s.salidasUsd),
          m(s.anterior.salidasUsd),
          m(s.netoUsd),
          m(s.anterior.netoUsd),
          m(s.variaciones.neto.delta),
          pct(s.variaciones.neto.pct),
        ]),
        [
          "Cambio neto de efectivo",
          m(r.entradasUsd),
          m(r.anterior.entradasUsd),
          m(r.salidasUsd),
          m(r.anterior.salidasUsd),
          m(r.cambioNetoUsd),
          m(r.anterior.cambioNetoUsd),
          m(r.variaciones.cambioNeto.delta),
          pct(r.variaciones.cambioNeto.pct),
        ],
      ],
    ),
    "",
    csvLinea(["CONCILIACIÓN CONTRA EL BALANCE"]),
  );

  if (r.conciliacion) {
    const c = r.conciliacion;
    lineas.push(
      rowsToCsv(
        ["Concepto", `Valor (${f.moneda})`],
        [
          [`Saldo de efectivo del Balance al ${sumarDiasRango(f.desde)}`, m(c.saldoBalanceAlDiaAnteriorUsd)],
          [`Saldo de efectivo del Balance al ${f.hasta}`, m(c.saldoBalanceAlHastaUsd)],
          ["Cambio neto de efectivo del Balance", m(c.cambioNetoBalanceUsd)],
          ["Cambio neto de efectivo del flujo", m(c.cambioNetoFlujoUsd)],
          ["Suma de las tres secciones", m(c.sumaTresSeccionesUsd)],
          ["Partidas no clasificadas", m(c.partidasNoClasificadasUsd)],
          ["Transferencias netas entre cuentas propias", m(c.transferenciasNetasUsd)],
          ["Diferencia flujo − Balance", m(c.diferenciaUsd)],
          ["Diferencia suma de las tres secciones − Balance", m(c.diferenciaTresSeccionesBalanceUsd)],
          ["Conciliado (cambio neto del flujo)", c.conciliado ? "Sí" : "No"],
          ["Conciliado (suma de las tres secciones)", c.conciliadoTresSecciones ? "Sí" : "No"],
        ],
      ),
    );
  } else {
    lineas.push(
      rowsToCsv(["Concepto", "Valor"], [
        ["Conciliación", "No disponible (cuenta filtrada no válida o sin cuentas de efectivo)"],
      ]),
    );
  }

  lineas.push(
    "",
    csvLinea(["POR CUENTA DE EFECTIVO"]),
    rowsToCsv(
      [
        "Cuenta",
        "Nombre",
        `Saldo inicial (${f.moneda})`,
        `Entradas (${f.moneda})`,
        `Salidas (${f.moneda})`,
        `Transferencias entrada (${f.moneda})`,
        `Transferencias salida (${f.moneda})`,
        `Transferencias netas (${f.moneda})`,
        `Saldo final (${f.moneda})`,
        `Entradas anterior (${f.moneda})`,
        `Salidas anterior (${f.moneda})`,
        `Cambio neto anterior (${f.moneda})`,
      ],
      [
        ...r.porCuenta.map((c) => [
          c.code,
          c.name,
          m(c.saldoInicialUsd),
          m(c.entradasUsd),
          m(c.salidasUsd),
          m(c.transferenciasEntradaUsd),
          m(c.transferenciasSalidaUsd),
          m(c.transferenciasNetasUsd),
          m(c.saldoFinalUsd),
          m(c.entradasAnteriorUsd),
          m(c.salidasAnteriorUsd),
          m(c.cambioNetoAnteriorUsd),
        ]),
        ...(r.porCuenta.length > 0
          ? [[
              "TOTALES",
              "",
              m(r.saldoInicialUsd),
              m(r.entradasUsd),
              m(r.salidasUsd),
              m(r.transferenciasEntradaUsd),
              m(r.transferenciasSalidaUsd),
              m(r.transferenciasNetasUsd),
              m(r.saldoFinalUsd),
              m(r.anterior.entradasUsd),
              m(r.anterior.salidasUsd),
              m(r.anterior.cambioNetoUsd),
            ]]
          : []),
      ],
    ),
    "",
    csvLinea(["MOVIMIENTOS DE EFECTIVO"]),
    rowsToCsv(
      [
        "Fecha",
        "Asiento",
        "Cuenta",
        "Nombre de la cuenta",
        "Sección",
        "Asignaciones de sección",
        "Categoría principal",
        "Contraparte",
        `Entrada (${f.moneda})`,
        `Salida (${f.moneda})`,
        `Transferencia entrada (${f.moneda})`,
        `Transferencia salida (${f.moneda})`,
        "Concepto",
        "Detalle",
        "Documento origen",
        "Enlaces de origen",
        "Enlace al asiento",
      ],
      r.movimientos.map((mv) => [
        mv.entryDate,
        mv.entryCode,
        mv.cuentaCode,
        mv.cuentaName,
        mv.seccionEtiqueta,
        mv.asignaciones
          .map((a) => `${a.seccion}: ${a.code || "sin cuenta"} ${m(a.entradasUsd - a.salidasUsd)}`)
          .join("; "),
        mv.categoriaLabel,
        mv.contraparte,
        m(mv.entradaUsd),
        m(mv.salidaUsd),
        m(mv.transferenciaEntradaUsd),
        m(mv.transferenciaSalidaUsd),
        mv.memo ?? "",
        mv.lineMemo ?? "",
        mv.origenes.map((o) => o.label).join("; "),
        mv.origenes.map((o) => o.href).join("; "),
        `/studio/reportes/asiento/${encodeURIComponent(mv.entryId)}`,
      ]),
    ),
  );

  return {
    filename: reportFilename(
      `estado-flujos-efectivo-${f.desde}-a-${f.hasta}`,
      hoy,
    ),
    content: lineas.join("\r\n"),
  };
}

/** Contenido PDF del estado de flujos de efectivo de 3 secciones. */
export function buildEstadoFlujosPdf(
  resultado: EstadoFlujosEfectivoReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const r = resultado;
  const v = (usd: number | null | undefined) => valorMoneda(usd, f.moneda, f.tasa);
  const porSeccion = new Map(r.secciones.map((s) => [s.seccion, s]));
  const op = porSeccion.get("operacion")!;
  const inv = porSeccion.get("inversion")!;
  const fin = porSeccion.get("financiamiento")!;
  const noClas = porSeccion.get("no_clasificada")!;
  const entradasTres = sumaMontos(op.entradasUsd, inv.entradasUsd, fin.entradasUsd);
  const salidasTres = sumaMontos(op.salidasUsd, inv.salidasUsd, fin.salidasUsd);

  const seccionResumen: ReportePdfSeccion = {
    titulo: "Estado de flujos de efectivo · 3 secciones",
    columnas: [
      { label: "Sección", width: 2.6 },
      { label: `Entradas (${f.moneda})`, width: 1.2, align: "right" },
      { label: `Salidas (${f.moneda})`, width: 1.2, align: "right" },
      { label: `Neto (${f.moneda})`, width: 1.2, align: "right" },
    ],
    filas: [
      [op.etiqueta, v(op.entradasUsd), v(op.salidasUsd), v(op.netoUsd)],
      [inv.etiqueta, v(inv.entradasUsd), v(inv.salidasUsd), v(inv.netoUsd)],
      [fin.etiqueta, v(fin.entradasUsd), v(fin.salidasUsd), v(fin.netoUsd)],
      [noClas.etiqueta, v(noClas.entradasUsd), v(noClas.salidasUsd), v(noClas.netoUsd)],
    ],
    totales: [
      "Suma de las tres secciones",
      v(entradasTres),
      v(salidasTres),
      v(r.sumaTresSeccionesUsd),
    ],
    nota:
      "Suma de las tres secciones = operación + inversión + financiamiento. Las partidas no clasificadas se muestran aparte y nunca se descartan en silencio.",
  };

  const seccionCuadre: ReportePdfSeccion = {
    titulo: "Cuadre de las tres secciones",
    columnas: [
      { label: "Concepto", width: 2.8 },
      { label: `Valor (${f.moneda})`, width: 2.2, align: "right" },
    ],
    filas: [
      ["Suma de las tres secciones", v(r.cuadre.sumaTresSeccionesUsd)],
      ["Partidas no clasificadas", v(r.cuadre.partidasNoClasificadasUsd)],
      ["Transferencias netas entre cuentas propias", v(r.cuadre.transferenciasNetasUsd)],
      ["Entradas − salidas del flujo directo", v(r.cuadre.entradasMenosSalidasUsd)],
      ["Cambio neto de efectivo", v(r.cuadre.cambioNetoUsd)],
      ["Diferencia de clasificación", v(r.cuadre.diferenciaClasificacionUsd)],
      ["Diferencia tres secciones − cambio neto", v(r.cuadre.diferenciaTresSeccionesCambioNetoUsd)],
      [
        "Suma de las tres secciones = cambio neto de efectivo",
        r.cuadre.sumaTresSeccionesIgualCambioNeto ? "Sí" : "No",
      ],
      ["Clasificación completa", r.cuadre.clasificacionCompleta ? "Sí" : "No"],
      ["Cuadre", r.cuadre.cuadra ? "Sí" : "No"],
    ],
    nota:
      "Las transferencias entre cuentas propias se netean como en el flujo directo y quedan fuera de las tres secciones; si hay partidas no clasificadas o transferencias netas, la diferencia se muestra en voz alta.",
  };

  const seccionesDetalle: ReportePdfSeccion[] = r.secciones.map((s) => ({
    titulo: s.etiqueta,
    columnas: [
      { label: "Cuenta", width: 0.8 },
      { label: "Nombre", width: 1.9 },
      { label: "Tipo", width: 0.9 },
      { label: "Regla", width: 1.7 },
      { label: `Entradas ${f.moneda}`, width: 1.1, align: "right" },
      { label: "Salidas", width: 1.1, align: "right" },
      { label: "Neto", width: 1.1, align: "right" },
    ],
    filas: s.filas.map((fila) => [
      fila.code || "—",
      fila.name,
      fila.tipoLabel,
      fila.regla,
      v(fila.entradasUsd),
      v(fila.salidasUsd),
      v(fila.netoUsd),
    ]),
    totales:
      s.filas.length > 0
        ? ["Totales", "", "", "", v(s.entradasUsd), v(s.salidasUsd), v(s.netoUsd)]
        : undefined,
    nota:
      s.seccion === "no_clasificada"
        ? "Partidas sin cuenta contraparte, con cuenta ausente del plan o sin regla de sección; se muestran para que ninguna partida quede oculta."
        : s.filas.length === 0
          ? "Sin movimientos en esta sección en el rango."
          : "Agrupado por cuenta contraparte (categoría); la regla documenta por qué se clasificó en esta sección.",
  }));

  const seccionComparativo: ReportePdfSeccion = {
    titulo: "Comparativo contra el período anterior",
    columnas: [
      { label: "Sección", width: 1.9 },
      { label: `Actual ${f.moneda}`, width: 1.05, align: "right" },
      { label: "Anterior", width: 1.05, align: "right" },
      { label: "Variación", width: 1.05, align: "right" },
      { label: "%", width: 0.65, align: "right" },
    ],
    filas: [
      ...r.secciones.map((s) => {
        const va = s.variaciones.neto;
        const signo = signoMoneda(va, f.moneda, f.tasa);
        return [s.etiqueta, v(s.netoUsd), v(s.anterior.netoUsd), signo.usd, signo.pct];
      }),
      [
        "Cambio neto de efectivo",
        v(r.cambioNetoUsd),
        v(r.anterior.cambioNetoUsd),
        signoMoneda(r.variaciones.cambioNeto, f.moneda, f.tasa).usd,
        signoMoneda(r.variaciones.cambioNeto, f.moneda, f.tasa).pct,
      ],
      [
        "Entradas del flujo directo",
        v(r.entradasUsd),
        v(r.anterior.entradasUsd),
        signoMoneda(r.variaciones.entradas, f.moneda, f.tasa).usd,
        signoMoneda(r.variaciones.entradas, f.moneda, f.tasa).pct,
      ],
      [
        "Salidas del flujo directo",
        v(r.salidasUsd),
        v(r.anterior.salidasUsd),
        signoMoneda(r.variaciones.salidas, f.moneda, f.tasa).usd,
        signoMoneda(r.variaciones.salidas, f.moneda, f.tasa).pct,
      ],
    ],
    nota: `Período anterior: ${r.rangoAnterior.desde} a ${r.rangoAnterior.hasta} (igual duración en días naturales). Sin porcentaje cuando la base anterior es 0.`,
  };

  const seccionConciliacion: ReportePdfSeccion = {
    titulo: "Conciliación contra el Balance",
    columnas: [
      { label: "Concepto", width: 2.7 },
      { label: `Valor (${f.moneda})`, width: 2.3, align: "right" },
    ],
    filas: r.conciliacion
      ? [
          [
            `Saldo de efectivo del Balance al ${sumarDiasRango(f.desde)}`,
            v(r.conciliacion.saldoBalanceAlDiaAnteriorUsd),
          ],
          [`Saldo de efectivo del Balance al ${f.hasta}`, v(r.conciliacion.saldoBalanceAlHastaUsd)],
          ["Cambio neto de efectivo del Balance", v(r.conciliacion.cambioNetoBalanceUsd)],
          ["Cambio neto de efectivo del flujo", v(r.conciliacion.cambioNetoFlujoUsd)],
          ["Suma de las tres secciones", v(r.conciliacion.sumaTresSeccionesUsd)],
          ["Partidas no clasificadas", v(r.conciliacion.partidasNoClasificadasUsd)],
          ["Transferencias netas entre cuentas propias", v(r.conciliacion.transferenciasNetasUsd)],
          ["Conciliado (cambio neto del flujo)", r.conciliacion.conciliado ? "Sí" : "No"],
          [
            "Conciliado (suma de las tres secciones)",
            r.conciliacion.conciliadoTresSecciones ? "Sí" : "No",
          ],
        ]
      : [["Conciliación", "No disponible"]],
    totales: r.conciliacion
      ? [
          "Diferencia flujo / tres secciones − Balance",
          `${v(r.conciliacion.diferenciaUsd)} / ${v(r.conciliacion.diferenciaTresSeccionesBalanceUsd)}`,
        ]
      : undefined,
    nota:
      "Diferencia de saldos de las cuentas de efectivo del Balance general (accountBalances al hasta menos el día anterior al desde). Cualquier diferencia se muestra en voz alta; no se oculta.",
  };

  const seccionCuentas: ReportePdfSeccion = {
    titulo: "Por cuenta de efectivo",
    columnas: [
      { label: "Cuenta", width: 0.8 },
      { label: "Nombre", width: 1.7 },
      { label: `Saldo inicial ${f.moneda}`, width: 1.1, align: "right" },
      { label: "Entradas", width: 0.9, align: "right" },
      { label: "Salidas", width: 0.9, align: "right" },
      { label: "Transf. netas", width: 1, align: "right" },
      { label: "Saldo final", width: 1, align: "right" },
      { label: "Cambio neto ant.", width: 1.1, align: "right" },
    ],
    filas: r.porCuenta.map((c) => [
      c.code,
      c.name,
      v(c.saldoInicialUsd),
      v(c.entradasUsd),
      v(c.salidasUsd),
      v(c.transferenciasNetasUsd),
      v(c.saldoFinalUsd),
      v(c.cambioNetoAnteriorUsd),
    ]),
    totales:
      r.porCuenta.length > 0
        ? [
            "Totales",
            "",
            v(r.saldoInicialUsd),
            v(r.entradasUsd),
            v(r.salidasUsd),
            v(r.transferenciasNetasUsd),
            v(r.saldoFinalUsd),
            v(r.anterior.cambioNetoUsd),
          ]
        : undefined,
    nota:
      r.cuentaFiltradaNoEncontrada
        ? "La cuenta filtrada no existe o no es una cuenta de efectivo."
        : "Cuentas postables con qbo_type Bank o código 1.1.1.*; caja y banco USDT incluidos si están en el plan; transferencias entre cuentas propias neteadas.",
  };

  const seccionMovimientos: ReportePdfSeccion = {
    titulo: "Movimientos de efectivo",
    columnas: [
      { label: "Fecha", width: 0.75 },
      { label: "Asiento", width: 1 },
      { label: "Cuenta", width: 0.75 },
      { label: "Sección", width: 1.35 },
      { label: "Categoría", width: 1.3 },
      { label: "Contraparte", width: 1.1 },
      { label: `Entrada ${f.moneda}`, width: 0.85, align: "right" },
      { label: "Salida", width: 0.85, align: "right" },
      { label: "Transferencia", width: 0.95, align: "right" },
      { label: "Documento origen", width: 1.3 },
    ],
    filas: r.movimientos.map((mv) => {
      const transferenciaCents =
        Math.round(mv.transferenciaEntradaUsd * 100) -
        Math.round(mv.transferenciaSalidaUsd * 100);
      return [
        mv.entryDate,
        mv.entryCode,
        mv.cuentaCode,
        mv.seccionEtiqueta,
        mv.categoriaLabel,
        mv.contraparte,
        mv.entradaUsd !== 0 ? v(mv.entradaUsd) : "—",
        mv.salidaUsd !== 0 ? v(mv.salidaUsd) : "—",
        transferenciaCents !== 0 ? v(transferenciaCents / 100) : "—",
        mv.origenes.length > 0
          ? mv.origenes.map((o) => o.label).join("; ")
          : "Sin documento",
      ];
    }),
    totales:
      r.movimientos.length > 0
        ? [
            "Totales",
            "",
            "",
            "",
            "",
            "",
            v(r.entradasUsd),
            v(r.salidasUsd),
            v(r.transferenciasNetasUsd),
            "",
          ]
        : undefined,
    nota:
      r.movimientos.length === 0
        ? "Sin movimientos de efectivo en el rango."
        : "Una fila por línea de efectivo; la sección se asigna por cuenta contraparte y el asiento y los documentos origen se enlazan en la pantalla y en el CSV.",
  };

  return {
    titulo: TITULO_ESTADO_FLUJOS,
    subtitulo: `Operación, inversión y financiamiento · USD funcional · ${f.moneda}`,
    generadoEl,
    filtros: metaEstadoFlujos(r),
    avisos: [...r.advertencias, NOTA_BASE_ESTADO_FLUJOS],
    secciones: [
      seccionResumen,
      seccionCuadre,
      ...seccionesDetalle,
      seccionComparativo,
      seccionConciliacion,
      seccionCuentas,
      seccionMovimientos,
    ],
  };
}

// ── SDD-0754 · Fase 4: compras por proveedor y por producto ────

function metaCompras(
  f: FiltrosCompras,
  rangoAnteriorCompras: { desde: string; hasta: string },
  opciones?: OpcionesCompras,
): { label: string; value: string }[] {
  return [
    { label: "Período", value: `${f.desde} a ${f.hasta}` },
    { label: "Período anterior", value: `${rangoAnteriorCompras.desde} a ${rangoAnteriorCompras.hasta}` },
    { label: "Proveedor", value: etiquetaOpcion(opciones?.proveedores, f.proveedor) },
    { label: "Producto", value: etiquetaOpcion(opciones?.productos, f.producto) },
    { label: "Contenedor", value: etiquetaOpcion(opciones?.contenedores, f.contenedor) },
    ...metaMoneda(f.moneda, f.tasa),
    {
      label: "Fechas de referencia",
      value: "OC created_at (día Caracas) · CxP issue_date · pagos paid_at · gastos occurred_at (día Caracas)",
    },
  ];
}

function filaComprasCsv(g: GrupoCompras, f: FiltrosCompras): CsvValue[] {
  const m = (v: number | null | undefined) => montoCsvMoneda(v, f.moneda, f.tasa);
  return [
    g.key,
    g.label,
    m(g.actual.ordenadoUsd),
    m(g.actual.ordenadoConCxpUsd),
    m(g.actual.ordenadoSinCxpUsd),
    m(g.actual.causadoUsd),
    m(g.actual.pagadoUsd),
    m(g.actual.pendienteUsd),
    m(g.actual.gastoDirectoUsd),
    m(g.actual.vinculadosExcluidosUsd),
    m(g.actual.costoUsd),
    m(g.anterior.ordenadoUsd),
    m(g.anterior.causadoUsd),
    m(g.anterior.costoUsd),
    m(g.variaciones.costo.delta),
    g.variaciones.costo.pct ?? "",
    g.actual.ocDocs,
    g.actual.cxpDocs,
    g.actual.pagosDocs,
    g.actual.gastosDocs,
    g.actual.vinculadosDocs,
    g.actual.sinTasaCxp + g.actual.sinTasaPagos + g.actual.sinTasaGastos,
  ];
}

function comprasCsv(
  reporte: ComprasReporte,
  opciones: OpcionesCompras | undefined,
  hoy: Date,
  detalle: boolean,
): ViewCsv {
  const f = reporte.filtros;
  const esProducto = reporte.dimension === "producto";
  const titulo = esProducto ? "Compras por producto" : "Compras por proveedor";
  const headers = [
    "Código",
    esProducto ? "Producto" : "Proveedor",
    `Ordenado (${f.moneda})`,
    `Ordenado con CxP (${f.moneda})`,
    `Ordenado sin CxP (${f.moneda})`,
    `Causado CxP (${f.moneda})`,
    `Pagado (${f.moneda})`,
    `Pendiente (${f.moneda})`,
    `Gasto directo (${f.moneda})`,
    `Vinculados excluidos (${f.moneda})`,
    `Costo (causado + directo) (${f.moneda})`,
    `Ordenado anterior (${f.moneda})`,
    `Causado anterior (${f.moneda})`,
    `Costo anterior (${f.moneda})`,
    `Variación costo (${f.moneda})`,
    "Variación %",
    "OC",
    "CxP",
    "Pagos",
    "Gastos directos",
    "Vinculados",
    "Sin tasa",
  ];
  const m = (v: number | null | undefined) => montoCsvMoneda(v, f.moneda, f.tasa);
  const totalFila: CsvValue[] = [
    "TOTAL",
    "",
    m(reporte.totales.ordenadoUsd),
    m(reporte.totales.ordenadoConCxpUsd),
    m(reporte.totales.ordenadoSinCxpUsd),
    m(reporte.totales.causadoUsd),
    m(reporte.totales.pagadoUsd),
    m(reporte.totales.pendienteUsd),
    m(reporte.totales.gastoDirectoUsd),
    m(reporte.totales.vinculadosExcluidosUsd),
    m(reporte.totales.costoUsd),
    m(reporte.totalesAnterior.ordenadoUsd),
    m(reporte.totalesAnterior.causadoUsd),
    m(reporte.totalesAnterior.costoUsd),
    m(reporte.variaciones.costo.delta),
    reporte.variaciones.costo.pct ?? "",
    reporte.totales.ocDocs,
    reporte.totales.cxpDocs,
    reporte.totales.pagosDocs,
    reporte.totales.gastosDocs,
    reporte.totales.vinculadosDocs,
    reporte.totales.sinTasaCxp + reporte.totales.sinTasaPagos + reporte.totales.sinTasaGastos,
  ];
  const lineas: string[] = [
    ...csvMetaDesde(
      titulo,
      metaCompras(f, reporte.rangoAnterior, opciones),
      `${reporte.notaBase} ${reporte.notaSinIva}`,
      reporte.advertencias,
    ),
    "",
    csvLinea([esProducto ? "RESUMEN POR PRODUCTO" : "RESUMEN POR PROVEEDOR"]),
    rowsToCsv(headers, [...reporte.grupos.map((g) => filaComprasCsv(g, f)), totalFila]),
  ];
  if (detalle) {
    const { ordenes, cxp, pagos, gastosDirectos, vinculados } = documentosUnicosCompras(
      reporte.grupos,
      reporte.dimension,
    );
    lineas.push(
      "",
      csvLinea(["ORDENES DE COMPRA"]),
      rowsToCsv(
        ["OC", "Fecha", "Proveedor", "Producto", "Estado", "Cliente", "Vinculada a CxP", "CxP", "Moneda", `Monto (${f.moneda})`, "Origen"],
        ordenes.map((d) => [
          d.codigo,
          d.fecha ?? "",
          d.proveedorNombre,
          d.productoNombre ?? "",
          d.estado,
          d.clienteMarkbox ?? "",
          d.vinculadaCxp ? "Sí" : "No",
          d.billCodigo ?? "",
          d.moneda,
          valorMoneda(d.montoUsd, f.moneda, f.tasa),
          d.origenHref,
        ]),
      ),
      "",
      csvLinea(["CAUSADO (CxP)"]),
      rowsToCsv(
        ["CxP", "Fecha", "Proveedor", "OC", "Producto", "Cuenta", "Concepto", "Estado", "Moneda", "Total original", `Monto (${f.moneda})`, `Saldo (${f.moneda})`, "Sin tasa", "Asiento", "Origen"],
        cxp.map((d) => [
          d.codigo,
          d.fecha ?? "",
          d.proveedorNombre,
          d.ordenCodigo ?? "",
          d.productoNombre ?? "",
          d.cuentaTexto,
          d.concepto ?? "",
          d.estado,
          d.moneda,
          d.totalOriginal,
          m(d.montoUsd),
          m(d.saldoUsd),
          d.sinTasa ? "Sí" : "No",
          d.asientoCodigo ?? "",
          d.origenHref,
        ]),
      ),
      "",
      csvLinea(["PAGADO (ORDENES DE PAGO)"]),
      rowsToCsv(
        ["Orden de pago", "Fecha", "CxP", "OC", "Proveedor", "Producto", "Moneda", "Monto original", `Monto (${f.moneda})`, "Sin tasa", "Asiento", "Origen"],
        pagos.map((d) => [
          d.codigo,
          d.fecha ?? "",
          d.billCodigo ?? "",
          d.ordenCodigo ?? "",
          d.proveedorNombre,
          d.productoNombre ?? "",
          d.moneda,
          d.montoOriginal,
          m(d.montoUsd),
          d.sinTasa ? "Sí" : "No",
          d.asientoCodigo ?? "",
          d.origenHref,
        ]),
      ),
      "",
      csvLinea(["GASTO DIRECTO (NO VINCULADO A CxP)"]),
      rowsToCsv(
        ["Gasto", "Fecha", "Proveedor", "Producto", "Cuenta / categoría", "Modo", "Moneda", "Monto original", `Monto (${f.moneda})`, "Sin tasa", "Asiento", "Origen"],
        gastosDirectos.map((d) => [
          d.codigo,
          d.fecha ?? "",
          d.proveedorNombre,
          d.productoNombre ?? "",
          d.cuentaTexto,
          d.billingMode ?? "paid",
          d.moneda,
          d.montoOriginal,
          m(d.montoUsd),
          d.sinTasa ? "Sí" : "No",
          d.asientoCodigo ?? "",
          d.origenHref,
        ]),
      ),
      "",
      csvLinea(["GASTOS VINCULADOS A CxP (EXCLUIDOS DEL GASTO DIRECTO)"]),
      rowsToCsv(
        ["Gasto", "Fecha", "Proveedor", "Producto", "Cuenta / categoría", "Modo", "CxP vinculada", "Moneda", "Monto original", `Monto (${f.moneda})`, "Sin tasa", "Asiento", "Origen"],
        vinculados.map((d) => [
          d.codigo,
          d.fecha ?? "",
          d.proveedorNombre,
          d.productoNombre ?? "",
          d.cuentaTexto,
          d.billingMode ?? "",
          d.billId ?? "",
          d.moneda,
          d.montoOriginal,
          m(d.montoUsd),
          d.sinTasa ? "Sí" : "No",
          d.asientoCodigo ?? "",
          d.origenHref,
        ]),
      ),
    );
  }
  return {
    filename: reportFilename(
      `${esProducto ? "compras-por-producto" : "compras-por-proveedor"}${detalle ? "-detalle" : ""}`,
      hoy,
    ),
    content: lineas.join("\r\n"),
  };
}

function comprasPdf(
  reporte: ComprasReporte,
  opciones: OpcionesCompras | undefined,
  generadoEl: string,
  detalle: boolean,
): ReporteContablePdfInput {
  const f = reporte.filtros;
  const esProducto = reporte.dimension === "producto";
  const secciones: ReportePdfSeccion[] = [
    {
      titulo: esProducto ? "Resumen por producto" : "Resumen por proveedor",
      columnas: [
        { label: esProducto ? "Producto" : "Proveedor", width: 2.2 },
        { label: `Ordenado ${f.moneda}`, width: 1.1, align: "right" },
        { label: "Causado", width: 1.1, align: "right" },
        { label: "Pagado", width: 1.1, align: "right" },
        { label: "Pendiente", width: 1.1, align: "right" },
        { label: "Gasto directo", width: 1.1, align: "right" },
        { label: "Costo", width: 1.1, align: "right" },
        { label: "Anterior", width: 1.1, align: "right" },
        { label: "Var. %", width: 0.7, align: "right" },
      ],
      filas: reporte.grupos.map((g) => {
        const v = signoMoneda(g.variaciones.costo, f.moneda, f.tasa);
        return [
          g.label,
          valorMoneda(g.actual.ordenadoUsd, f.moneda, f.tasa),
          valorMoneda(g.actual.causadoUsd, f.moneda, f.tasa),
          valorMoneda(g.actual.pagadoUsd, f.moneda, f.tasa),
          valorMoneda(g.actual.pendienteUsd, f.moneda, f.tasa),
          valorMoneda(g.actual.gastoDirectoUsd, f.moneda, f.tasa),
          valorMoneda(g.actual.costoUsd, f.moneda, f.tasa),
          valorMoneda(g.anterior.costoUsd, f.moneda, f.tasa),
          v.pct,
        ];
      }),
      totales: (() => {
        const v = signoMoneda(reporte.variaciones.costo, f.moneda, f.tasa);
        return [
          "Total",
          valorMoneda(reporte.totales.ordenadoUsd, f.moneda, f.tasa),
          valorMoneda(reporte.totales.causadoUsd, f.moneda, f.tasa),
          valorMoneda(reporte.totales.pagadoUsd, f.moneda, f.tasa),
          valorMoneda(reporte.totales.pendienteUsd, f.moneda, f.tasa),
          valorMoneda(reporte.totales.gastoDirectoUsd, f.moneda, f.tasa),
          valorMoneda(reporte.totales.costoUsd, f.moneda, f.tasa),
          valorMoneda(reporte.totalesAnterior.costoUsd, f.moneda, f.tasa),
          v.pct,
        ];
      })(),
      nota: `${reporte.notaBase} ${reporte.notaSinIva}`,
    },
  ];
  if (detalle) {
    const { ordenes, cxp, pagos, gastosDirectos, vinculados } = documentosUnicosCompras(
      reporte.grupos,
      reporte.dimension,
    );
    secciones.push(
      {
        titulo: "Órdenes de compra (ordenado)",
        columnas: [
          { label: "OC", width: 1.3 },
          { label: "Fecha", width: 0.8 },
          { label: "Proveedor", width: 1.6 },
          { label: "Producto", width: 1.6 },
          { label: "Estado", width: 0.9 },
          { label: "CxP", width: 1.1 },
          { label: `Monto ${f.moneda}`, width: 1, align: "right" },
        ],
        filas: ordenes.map((d) => [
          d.codigo,
          d.fecha ?? "—",
          d.proveedorNombre,
          d.productoNombre ?? "—",
          d.estado,
          d.billCodigo ?? "—",
          valorMoneda(d.montoUsd, f.moneda, f.tasa),
        ]),
      },
      {
        titulo: "Causado (CxP)",
        columnas: [
          { label: "CxP", width: 1.3 },
          { label: "Fecha", width: 0.8 },
          { label: "Proveedor", width: 1.5 },
          { label: "OC", width: 1.1 },
          { label: "Producto", width: 1.4 },
          { label: `Monto ${f.moneda}`, width: 1, align: "right" },
          { label: "Saldo", width: 1, align: "right" },
        ],
        filas: cxp.map((d) => [
          d.codigo,
          d.fecha ?? "—",
          d.proveedorNombre,
          d.ordenCodigo ?? "—",
          d.productoNombre ?? "—",
          d.sinTasa ? "Sin tasa" : valorMoneda(d.montoUsd, f.moneda, f.tasa),
          d.sinTasa ? "—" : valorMoneda(d.saldoUsd, f.moneda, f.tasa),
        ]),
      },
      {
        titulo: "Pagado (órdenes de pago)",
        columnas: [
          { label: "Orden", width: 1.3 },
          { label: "Fecha", width: 0.8 },
          { label: "CxP", width: 1.1 },
          { label: "Proveedor", width: 1.6 },
          { label: "Producto", width: 1.4 },
          { label: `Monto ${f.moneda}`, width: 1, align: "right" },
        ],
        filas: pagos.map((d) => [
          d.codigo,
          d.fecha ?? "—",
          d.billCodigo ?? "—",
          d.proveedorNombre,
          d.productoNombre ?? "—",
          d.sinTasa ? "Sin tasa" : valorMoneda(d.montoUsd, f.moneda, f.tasa),
        ]),
      },
      {
        titulo: "Gasto directo (no vinculado a CxP)",
        columnas: [
          { label: "Gasto", width: 1.2 },
          { label: "Fecha", width: 0.8 },
          { label: "Proveedor", width: 1.5 },
          { label: "Cuenta / categoría", width: 1.8 },
          { label: `Monto ${f.moneda}`, width: 1, align: "right" },
        ],
        filas: gastosDirectos.map((d) => [
          d.codigo,
          d.fecha ?? "—",
          d.proveedorNombre,
          d.cuentaTexto,
          d.sinTasa ? "Sin tasa" : valorMoneda(d.montoUsd, f.moneda, f.tasa),
        ]),
      },
      {
        titulo: "Gastos vinculados a CxP (excluidos del gasto directo)",
        columnas: [
          { label: "Gasto", width: 1.2 },
          { label: "Fecha", width: 0.8 },
          { label: "Proveedor", width: 1.5 },
          { label: "Cuenta / categoría", width: 1.8 },
          { label: "Modo", width: 0.9 },
          { label: `Monto ${f.moneda}`, width: 1, align: "right" },
        ],
        filas: vinculados.map((d) => [
          d.codigo,
          d.fecha ?? "—",
          d.proveedorNombre,
          d.cuentaTexto,
          d.billingMode ?? "—",
          d.sinTasa ? "Sin tasa" : valorMoneda(d.montoUsd, f.moneda, f.tasa),
        ]),
      },
    );
  }
  return {
    titulo: esProducto ? "Compras por producto" : "Compras por proveedor",
    subtitulo: `OC, CxP, pagos, pendiente y gasto directo conciliados sin doble conteo · ${f.moneda}`,
    generadoEl,
    filtros: metaCompras(f, reporte.rangoAnterior, opciones),
    avisos: [reporte.notaSinIva, ...reporte.advertencias],
    secciones,
  };
}

export function buildComprasProveedorCsv(
  resultado: ComprasReporte,
  opciones?: OpcionesCompras,
  hoy: Date = new Date(),
  opts: { detalle?: boolean } = {},
): ViewCsv {
  return comprasCsv(resultado, opciones, hoy, opts.detalle ?? Boolean(resultado.filtros.proveedor));
}

export function buildComprasProveedorPdf(
  resultado: ComprasReporte,
  opciones?: OpcionesCompras,
  generadoEl: string = new Date().toISOString().slice(0, 10),
  opts: { detalle?: boolean } = {},
): ReporteContablePdfInput {
  return comprasPdf(resultado, opciones, generadoEl, opts.detalle ?? Boolean(resultado.filtros.proveedor));
}

export function buildComprasProductoCsv(
  resultado: ComprasReporte,
  opciones?: OpcionesCompras,
  hoy: Date = new Date(),
  opts: { detalle?: boolean } = {},
): ViewCsv {
  return comprasCsv(resultado, opciones, hoy, opts.detalle ?? Boolean(resultado.filtros.producto));
}

export function buildComprasProductoPdf(
  resultado: ComprasReporte,
  opciones?: OpcionesCompras,
  generadoEl: string = new Date().toISOString().slice(0, 10),
  opts: { detalle?: boolean } = {},
): ReporteContablePdfInput {
  return comprasPdf(resultado, opciones, generadoEl, opts.detalle ?? Boolean(resultado.filtros.producto));
}

// ── SDD-0756 · Saldos por cliente y proveedor ──────────────────

function labelOpcionSaldos(
  opciones: OpcionesSaldos | undefined,
  tipo: "clientes" | "proveedores" | "contenedores",
  value: string | null,
): string {
  if (!value) return "Todos";
  const lista = opciones?.[tipo] ?? [];
  const buscado = tipo === "clientes" ? value.toUpperCase() : value;
  const opt =
    lista.find((o) => o.value === value) ??
    lista.find((o) => (tipo === "clientes" ? o.value.toUpperCase() === buscado : false));
  return opt?.label ?? value;
}

function metaSaldos(
  resultado: SaldosReporte,
  opciones?: OpcionesSaldos,
  opts: { grupo?: string | null } = {},
): { label: string; value: string }[] {
  const f = resultado.filtros;
  const out: { label: string; value: string }[] = [
    { label: "Corte", value: resultado.corte },
    { label: "Corte comparativo", value: resultado.corteAnterior },
  ];
  if (resultado.lado === "cliente") {
    out.push({ label: "Cliente", value: labelOpcionSaldos(opciones, "clientes", f.cliente) });
  } else {
    out.push({ label: "Proveedor", value: labelOpcionSaldos(opciones, "proveedores", f.proveedor) });
  }
  out.push(
    { label: "Contenedor", value: labelOpcionSaldos(opciones, "contenedores", f.contenedor) },
    { label: "Moneda", value: nombreMoneda(f.moneda) },
    {
      label: "Tasa explícita",
      value:
        f.moneda === "USD"
          ? "No aplica (USD canónico)"
          : `${f.tasa ?? "—"} ${f.moneda} por 1 USD`,
    },
  );
  if (opts.grupo) out.push({ label: "Grupo", value: opts.grupo });
  return out;
}

function filaGrupoSaldosCsv(
  g: GrupoSaldos,
  moneda: MonedaReporte,
  tasa: number | null,
): CsvValue[] {
  return [
    g.nombre,
    g.markbox ?? "",
    montoCsvMoneda(g.saldoUsd, moneda, tasa),
    montoCsvMoneda(g.anteriorUsd, moneda, tasa),
    montoCsvMoneda(g.variacion.delta, moneda, tasa),
    g.variacion.pct ?? "",
    g.count,
    g.sinTasaCount,
  ];
}

function filaGrupoSaldosPdf(
  g: GrupoSaldos,
  moneda: MonedaReporte,
  tasa: number | null,
): string[] {
  const v = signoMoneda(g.variacion, moneda, tasa);
  return [
    g.markbox && g.markbox !== g.nombre ? `${g.nombre} · ${g.markbox}` : g.nombre,
    valorMoneda(g.saldoUsd, moneda, tasa),
    valorMoneda(g.anteriorUsd, moneda, tasa),
    v.usd,
    v.pct,
    String(g.count),
    String(g.sinTasaCount),
  ];
}

function documentoSaldosCsv(
  d: DocumentoAging,
  moneda: MonedaReporte,
  tasa: number | null,
): CsvValue[] {
  return [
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
    montoCsvMoneda(d.saldoUsd, moneda, tasa),
    d.contenedores.map((c) => `${c.ref} (${Math.round(c.fraccion * 10000) / 100} %)`).join("; "),
    d.sinTasa ? "Sí" : "No",
    d.pagos
      .map((p) => `${p.codigo} ${p.fecha} ${p.montoOriginal} ${p.moneda}`)
      .join("; "),
    d.asientoCodigo ?? "",
    d.origenHref,
  ];
}

const HEADERS_DOCS_SALDOS = [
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
  "Saldo convertido",
  "Contenedores",
  "Sin tasa",
  "Pagos",
  "Asiento",
  "Origen",
];

function csvSaldos(
  resultado: SaldosReporte,
  opciones: OpcionesSaldos | undefined,
  detalle: boolean,
  hoy: Date,
): ViewCsv {
  const f = resultado.filtros;
  const headers = [
    "Contraparte",
    "Shipping Mark / id",
    `Saldo al corte (${f.moneda})`,
    `Saldo corte anterior (${f.moneda})`,
    `Variación (${f.moneda})`,
    "Variación %",
    "Documentos",
    "Sin tasa",
  ];
  const rows: CsvValue[][] = resultado.grupos.map((g) =>
    filaGrupoSaldosCsv(g, f.moneda, f.tasa),
  );
  rows.push([
    "TOTAL",
    "",
    montoCsvMoneda(resultado.totales.saldoUsd, f.moneda, f.tasa),
    montoCsvMoneda(resultado.totales.anteriorUsd, f.moneda, f.tasa),
    montoCsvMoneda(resultado.totales.variacion.delta, f.moneda, f.tasa),
    resultado.totales.variacion.pct ?? "",
    resultado.totales.count,
    resultado.totales.sinTasaCount,
  ]);
  const lineas: string[] = [
    ...csvMetaDesde(resultado.etiqueta, metaSaldos(resultado, opciones), resultado.notaBase, resultado.advertencias),
    "",
    csvLinea(["RESUMEN POR CONTRAPARTE"]),
    rowsToCsv(headers, rows),
  ];
  if (detalle) {
    const headersDocs = HEADERS_DOCS_SALDOS.map((h) =>
      h === "Saldo convertido" ? `Saldo (${f.moneda})` : h,
    );
    for (const g of resultado.grupos) {
      lineas.push(
        "",
        csvLinea([`DOCUMENTOS CON SALDO AL CORTE · ${g.nombre}`]),
        rowsToCsv(
          headersDocs,
          g.documentosConTasa.map((d) => documentoSaldosCsv(d, f.moneda, f.tasa)),
        ),
      );
      if (g.documentosSinTasa.length > 0) {
        lineas.push(
          "",
          csvLinea([`DOCUMENTOS SIN TASA (FUERA DE LOS TOTALES EN USD) · ${g.nombre}`]),
          rowsToCsv(
            headersDocs,
            g.documentosSinTasa.map((d) => documentoSaldosCsv(d, f.moneda, f.tasa)),
          ),
        );
      }
    }
  }
  const base = resultado.lado === "cliente" ? "saldos-por-cliente" : "saldos-por-proveedor";
  return {
    filename: reportFilename(detalle ? `${base}-detalle` : base, hoy),
    content: lineas.join("\r\n"),
  };
}

export function buildSaldosClienteCsv(
  resultado: SaldosReporte,
  opciones?: OpcionesSaldos,
  hoy: Date = new Date(),
  opts: { detalle?: boolean } = {},
): ViewCsv {
  return csvSaldos(
    resultado,
    opciones,
    opts.detalle ?? Boolean(resultado.filtros.cliente),
    hoy,
  );
}

export function buildSaldosProveedorCsv(
  resultado: SaldosReporte,
  opciones?: OpcionesSaldos,
  hoy: Date = new Date(),
  opts: { detalle?: boolean } = {},
): ViewCsv {
  return csvSaldos(
    resultado,
    opciones,
    opts.detalle ?? Boolean(resultado.filtros.proveedor),
    hoy,
  );
}

function seccionResumenSaldos(resultado: SaldosReporte): ReportePdfSeccion {
  const f = resultado.filtros;
  return {
    titulo: "Resumen por contraparte",
    columnas: [
      { label: "Contraparte", width: 2.2 },
      { label: `Saldo ${f.moneda}`, width: 1.1, align: "right" },
      { label: "Corte anterior", width: 1.1, align: "right" },
      { label: "Variación", width: 1.1, align: "right" },
      { label: "%", width: 0.7, align: "right" },
      { label: "Docs", width: 0.6, align: "right" },
      { label: "Sin tasa", width: 0.7, align: "right" },
    ],
    filas: resultado.grupos.map((g) => filaGrupoSaldosPdf(g, f.moneda, f.tasa)),
    totales: (() => {
      const v = signoMoneda(resultado.totales.variacion, f.moneda, f.tasa);
      return [
        "Total",
        valorMoneda(resultado.totales.saldoUsd, f.moneda, f.tasa),
        valorMoneda(resultado.totales.anteriorUsd, f.moneda, f.tasa),
        v.usd,
        v.pct,
        String(resultado.totales.count),
        String(resultado.totales.sinTasaCount),
      ];
    })(),
    nota: resultado.notaBase,
  };
}

function seccionDocumentosSaldos(
  titulo: string,
  docs: readonly DocumentoAging[],
  resultado: SaldosReporte,
  sinTasa: boolean,
): ReportePdfSeccion {
  const f = resultado.filtros;
  return {
    titulo,
    columnas: [
      { label: "Documento", width: 1.1 },
      { label: "Contraparte", width: 1.4 },
      { label: "Emisión", width: 0.8 },
      { label: "Vence", width: 0.8 },
      { label: "Días", width: 0.5, align: "right" },
      { label: "Tramo", width: 0.7 },
      { label: "Saldo original", width: 1.1 },
      { label: "Contenedores", width: 1.2 },
      { label: `Saldo ${f.moneda}`, width: 1, align: "right" },
      { label: "Pagos", width: 1.5 },
    ],
    filas: docs.map((d) => [
      d.codigo,
      d.contraparteNombre,
      d.fechaEmision ?? "—",
      d.fechaVence ?? "—",
      d.diasVencido == null ? "—" : String(d.diasVencido),
      etiquetaTramo(d.tramo),
      `${d.monedaOriginal} ${d.saldoOriginalDocumento.toFixed(2)}${
        d.fraccionContenedor < 1
          ? ` (atribuido ${d.saldoOriginal.toFixed(2)} · ${Math.round(d.fraccionContenedor * 10000) / 100} %)`
          : ""
      }`,
      d.contenedores.map((c) => c.ref).join("; ") || "—",
      sinTasa ? "Sin tasa" : valorMoneda(d.saldoUsd, f.moneda, f.tasa),
      d.pagos.length
        ? d.pagos.map((p) => `${p.codigo} ${p.fecha}`).join("; ")
        : "Sin pagos",
    ]),
    nota: sinTasa
      ? "Documentos sin tasa: no suman a los totales en USD; se muestran aparte."
      : "Saldo original por documento en su moneda y tasa guardada; atribuido = saldo × fracción del contenedor.",
  };
}

function pdfSaldos(
  resultado: SaldosReporte,
  opciones: OpcionesSaldos | undefined,
  detalle: boolean,
  generadoEl: string,
): ReporteContablePdfInput {
  const secciones: ReportePdfSeccion[] = [seccionResumenSaldos(resultado)];
  if (detalle) {
    for (const g of resultado.grupos) {
      secciones.push(
        seccionDocumentosSaldos(
          `Documentos con saldo al corte · ${g.nombre}`,
          g.documentosConTasa,
          resultado,
          false,
        ),
      );
      if (g.documentosSinTasa.length > 0) {
        secciones.push(
          seccionDocumentosSaldos(
            `Documentos sin tasa (fuera de totales) · ${g.nombre}`,
            g.documentosSinTasa,
            resultado,
            true,
          ),
        );
      }
    }
  }
  return {
    titulo: detalle ? `${resultado.etiqueta} · detalle` : resultado.etiqueta,
    subtitulo: `Saldos a la fecha de corte derivados del Aging · ${resultado.filtros.moneda}`,
    generadoEl,
    filtros: metaSaldos(resultado, opciones, {
      grupo: detalle && resultado.grupos.length === 1 ? resultado.grupos[0].nombre : null,
    }),
    avisos: resultado.advertencias,
    secciones,
  };
}

export function buildSaldosClientePdf(
  resultado: SaldosReporte,
  opciones?: OpcionesSaldos,
  generadoEl: string = new Date().toISOString().slice(0, 10),
  opts: { detalle?: boolean } = {},
): ReporteContablePdfInput {
  return pdfSaldos(
    resultado,
    opciones,
    opts.detalle ?? Boolean(resultado.filtros.cliente),
    generadoEl,
  );
}

export function buildSaldosProveedorPdf(
  resultado: SaldosReporte,
  opciones?: OpcionesSaldos,
  generadoEl: string = new Date().toISOString().slice(0, 10),
  opts: { detalle?: boolean } = {},
): ReporteContablePdfInput {
  return pdfSaldos(
    resultado,
    opciones,
    opts.detalle ?? Boolean(resultado.filtros.proveedor),
    generadoEl,
  );
}

// ── SDD-0753 · Fase 4: presupuesto vs real ─────────────────────

function metaPresupuesto(r: PresupuestoReporte): { label: string; value: string }[] {
  const f = r.filtros;
  const cuenta = f.cuenta
    ? (r.cuentasOpciones.find((c) => c.value === f.cuenta)?.label ?? f.cuenta)
    : "Todas las cuentas";
  return [
    { label: "Período", value: `${f.desde} a ${f.hasta}` },
    { label: "Período anterior", value: `${r.rangoAnterior.desde} a ${r.rangoAnterior.hasta}` },
    { label: "Cuenta", value: cuenta },
    {
      label: "Versión",
      value: r.versionSeleccionada
        ? `${r.versionSeleccionada}${r.responsable ? ` · ${r.responsable}` : ""}`
        : "Sin presupuesto",
    },
    ...metaMoneda(f.moneda, f.tasa),
  ];
}

function filaTotalesCsvPresupuesto(
  etiqueta: string,
  t: TotalesPresupuesto,
  moneda: MonedaReporte,
  tasa: number | null,
): CsvValue[] {
  return [
    etiqueta,
    montoCsvMoneda(t.presupuestoUsd, moneda, tasa),
    montoCsvMoneda(t.realUsd, moneda, tasa),
    montoCsvMoneda(t.variacion.delta, moneda, tasa),
    t.variacionPct ?? "",
    t.cumplimientoPct ?? "",
    montoCsvMoneda(t.presupuestoAnteriorUsd, moneda, tasa),
    montoCsvMoneda(t.realAnteriorUsd, moneda, tasa),
    montoCsvMoneda(t.variacionAnterior.delta, moneda, tasa),
    t.variacionAnterior.pct ?? "",
  ];
}

const HEADERS_TOTALES_PRESUPUESTO = [
  "Concepto",
  "Presupuesto",
  "Real",
  "Variación monto",
  "Variación %",
  "Cumplimiento %",
  "Presupuesto anterior",
  "Real anterior",
  "Variación anterior monto",
  "Variación anterior %",
];

function filaCuentaCsvPresupuesto(
  f: FilaCuentaPresupuesto,
  moneda: MonedaReporte,
  tasa: number | null,
): CsvValue[] {
  return [
    f.code,
    f.name,
    f.tipoLabel,
    f.nivel,
    f.esGrupo ? "Sí" : "No",
    montoCsvMoneda(f.presupuestoUsd, moneda, tasa),
    montoCsvMoneda(f.realUsd, moneda, tasa),
    montoCsvMoneda(f.variacion.delta, moneda, tasa),
    f.variacionPct ?? "",
    f.cumplimientoPct ?? "",
    montoCsvMoneda(f.presupuestoAnteriorUsd, moneda, tasa),
    montoCsvMoneda(f.realAnteriorUsd, moneda, tasa),
    montoCsvMoneda(f.variacionAnterior.delta, moneda, tasa),
    f.variacionAnterior.pct ?? "",
    f.sinPresupuesto ? "Sí" : "No",
  ];
}

const HEADERS_CUENTAS_PRESUPUESTO = [
  "Cuenta",
  "Nombre",
  "Tipo",
  "Nivel",
  "Es grupo",
  "Presupuesto",
  "Real",
  "Variación monto",
  "Variación %",
  "Cumplimiento %",
  "Presupuesto anterior",
  "Real anterior",
  "Variación anterior monto",
  "Variación anterior %",
  "Sin presupuesto",
];

export function buildPresupuestoCsv(
  r: PresupuestoReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = r.filtros;
  const lineas: string[] = [
    ...csvMetaDesde(
      TITULO_PRESUPUESTO,
      metaPresupuesto(r),
      NOTA_BASE_PRESUPUESTO,
      r.advertencias,
    ),
    "",
    csvLinea(["RESUMEN POR SECCIÓN"]),
    rowsToCsv(
      [
        ...HEADERS_TOTALES_PRESUPUESTO.map((h, i) => (i === 0 ? h : `${h} (${f.moneda})`)),
      ],
      [
        ...r.secciones.map((s) => filaTotalesCsvPresupuesto(s.etiqueta, s, f.moneda, f.tasa)),
        filaTotalesCsvPresupuesto("Total", r.totales, f.moneda, f.tasa),
      ],
    ),
    "",
    csvLinea(["POR CUENTA (PERÍODO)"]),
    rowsToCsv(
      HEADERS_CUENTAS_PRESUPUESTO.map((h, i) => (i >= 5 && i <= 7 ? `${h} (${f.moneda})` : i === 10 || i === 11 || i === 12 ? `${h} (${f.moneda})` : h)),
      r.filas.map((x) => filaCuentaCsvPresupuesto(x, f.moneda, f.tasa)),
    ),
    "",
    csvLinea(["DETALLE POR CUENTA Y MES"]),
    rowsToCsv(
      [
        "Cuenta",
        "Nombre",
        "Mes",
        `Presupuesto (${f.moneda})`,
        `Real (${f.moneda})`,
        `Variación (${f.moneda})`,
        "Variación %",
        "Cumplimiento %",
        "Sin presupuesto",
      ],
      r.filas.flatMap((cuenta) =>
        cuenta.meses.map((m): CsvValue[] => [
          cuenta.code,
          cuenta.name,
          m.mes.slice(0, 7),
          montoCsvMoneda(m.presupuestoUsd, f.moneda, f.tasa),
          montoCsvMoneda(m.realUsd, f.moneda, f.tasa),
          montoCsvMoneda(m.variacion.delta, f.moneda, f.tasa),
          m.variacionPct ?? "",
          m.cumplimientoPct ?? "",
          m.sinPresupuesto ? "Sí" : "No",
        ]),
      ),
    ),
  ];
  return {
    filename: reportFilename("presupuesto-vs-real", hoy),
    content: lineas.join("\r\n"),
  };
}

function filaTotalesPdfPresupuesto(
  etiqueta: string,
  t: TotalesPresupuesto,
  moneda: MonedaReporte,
  tasa: number | null,
): string[] {
  const v = textoVariacionPresupuesto(t.variacion, moneda, tasa);
  const va = textoVariacionPresupuesto(t.variacionAnterior, moneda, tasa);
  return [
    etiqueta,
    valorMoneda(t.presupuestoUsd, moneda, tasa),
    valorMoneda(t.realUsd, moneda, tasa),
    v.monto,
    v.pct,
    textoCumplimiento(t.cumplimientoPct),
    va.monto,
    va.pct,
  ];
}

export function buildPresupuestoPdf(
  r: PresupuestoReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = r.filtros;
  const columnasTotales: ReportePdfSeccion["columnas"] = [
    { label: "Concepto", width: 1.4 },
    { label: "Presupuesto", width: 1.1, align: "right" },
    { label: "Real", width: 1.1, align: "right" },
    { label: "Variación", width: 1.1, align: "right" },
    { label: "%", width: 0.6, align: "right" },
    { label: "% cumpl.", width: 0.7, align: "right" },
    { label: "Var. anterior", width: 1.1, align: "right" },
    { label: "Var. ant. %", width: 0.7, align: "right" },
  ];

  const seccionResumen: ReportePdfSeccion = {
    titulo: `Resumen por sección (${f.moneda})`,
    columnas: columnasTotales,
    filas: r.secciones.map((s: SeccionPresupuesto) =>
      filaTotalesPdfPresupuesto(s.etiqueta, s, f.moneda, f.tasa),
    ),
    totales: filaTotalesPdfPresupuesto("Total", r.totales, f.moneda, f.tasa),
    nota:
      "Variación = real − presupuesto. % de cumplimiento = real / presupuesto × 100; «—» cuando el presupuesto es 0. La variación anterior compara el real actual contra el período anterior de igual duración.",
  };

  const seccionCuentas: ReportePdfSeccion = {
    titulo: `Por cuenta en el período (${f.moneda})`,
    columnas: [
      { label: "Cuenta", width: 0.8 },
      { label: "Nombre", width: 2 },
      { label: "Presup.", width: 1, align: "right" },
      { label: "Real", width: 1, align: "right" },
      { label: "Variación", width: 1, align: "right" },
      { label: "%", width: 0.6, align: "right" },
      { label: "% cumpl.", width: 0.7, align: "right" },
      { label: "Real ant.", width: 1, align: "right" },
      { label: "Var. ant. %", width: 0.7, align: "right" },
    ],
    filas: r.filas.map((c) => {
      const prefijo = c.nivel > 0 ? `${"— ".repeat(Math.min(c.nivel, 4))}` : "";
      const v = textoVariacionPresupuesto(c.variacion, f.moneda, f.tasa);
      const va = textoVariacionPresupuesto(c.variacionAnterior, f.moneda, f.tasa);
      return [
        `${prefijo}${c.code}`,
        c.name,
        valorMoneda(c.presupuestoUsd, f.moneda, f.tasa),
        valorMoneda(c.realUsd, f.moneda, f.tasa),
        v.monto,
        v.pct,
        textoCumplimiento(c.cumplimientoPct),
        valorMoneda(c.realAnteriorUsd, f.moneda, f.tasa),
        va.pct,
      ];
    }),
    nota:
      "Las cuentas grupo muestran el rollup de sus hijas; cada cuenta hoja muestra su saldo directo. «Sin presupuesto» en pantalla o CSV indica cuentas con real sin línea de presupuesto.",
  };

  const filasMensuales: string[][] = [];
  for (const c of r.filas) {
    for (const m of c.meses) {
      const v = textoVariacionPresupuesto(m.variacion, f.moneda, f.tasa);
      filasMensuales.push([
        c.code,
        c.name,
        etiquetaMesCorta(m.mes),
        valorMoneda(m.presupuestoUsd, f.moneda, f.tasa),
        valorMoneda(m.realUsd, f.moneda, f.tasa),
        v.monto,
        v.pct,
        textoCumplimiento(m.cumplimientoPct),
      ]);
    }
  }
  const seccionMeses: ReportePdfSeccion = {
    titulo: `Detalle por cuenta y mes (${f.moneda})`,
    columnas: [
      { label: "Cuenta", width: 0.8 },
      { label: "Nombre", width: 1.8 },
      { label: "Mes", width: 0.9 },
      { label: "Presup.", width: 0.9, align: "right" },
      { label: "Real", width: 0.9, align: "right" },
      { label: "Variación", width: 0.9, align: "right" },
      { label: "%", width: 0.6, align: "right" },
      { label: "% cumpl.", width: 0.7, align: "right" },
    ],
    filas: filasMensuales,
    nota:
      "Cada mes muestra el presupuesto mensual completo de la versión y el real del rango dentro de ese mes.",
  };

  const secciones: ReportePdfSeccion[] = r.sinPresupuesto
    ? [
        {
          titulo: "Sin presupuesto cargado",
          columnas: [
            { label: "Concepto", width: 1 },
            { label: "Detalle", width: 4 },
          ],
          filas: [
            [
              "Presupuesto",
              "No hay presupuesto cargado para la versión, el período y la cuenta seleccionados. No se muestra presupuesto estimado ni derivado.",
            ],
            [
              "Cuentas con real sin presupuesto",
              String(r.cuentasConRealSinPresupuesto),
            ],
          ],
        },
      ]
    : [seccionResumen, seccionCuentas, seccionMeses];

  return {
    titulo: TITULO_PRESUPUESTO,
    subtitulo: `Por cuenta y mes · presupuesto en USD canónico vs. real desde el P&L · ${f.moneda}`,
    generadoEl,
    filtros: metaPresupuesto(r),
    avisos: [...r.advertencias, NOTA_BASE_PRESUPUESTO],
    secciones,
  };
}

// ── SDD-0757 · Posición IVA y Facturado contra cobrado ─────────

export function buildPosicionIvaCsv(
  resultado: PosicionIvaReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const lineas: string[] = [
    ...csvMetaDesde(
      "Posición IVA",
      [
        { label: "Período", value: `${f.desde} a ${f.hasta}` },
        { label: "Moneda", value: "Moneda original de cada documento (V1 no normaliza)" },
        ...(resultado.currencies.length > 0
          ? [{ label: "Monedas presentes", value: resultado.currencies.join(", ") }]
          : []),
      ],
      NOTA_BASE_POSICION_IVA,
      resultado.advertencias,
    ),
    "",
    rowsToCsv(
      ["Concepto", "Monto"],
      [
        ["Débito fiscal (IVA ventas)", resultado.debito],
        ["Crédito fiscal (IVA compras)", resultado.credito],
        ["Cuota tributaria", resultado.cuota],
        ["Retenciones soportadas", resultado.retenciones],
        ["IVA a pagar", resultado.aPagar],
        ["Excedente a favor", resultado.excedente],
        ["Base gravada", resultado.baseGravada],
        ["Base no gravada", resultado.baseNoGravada],
        ["Facturas de venta", resultado.salesRows],
        ["Compras", resultado.purchaseRows],
        ["Compras con IVA discriminado", resultado.purchaseRowsWithIva],
        ["Módulo fiscal activo", resultado.enabled ? "Sí" : "No"],
      ],
    ),
    "",
    csvLinea([NOTA_RETENCIONES_IVA]),
  ];
  return {
    filename: reportFilename("contable-posicion-iva", hoy),
    content: lineas.join("\r\n"),
  };
}

export function buildPosicionIvaPdf(
  resultado: PosicionIvaReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const v = (n: number | null | undefined) => valorMoneda(n, "USD", null);
  return {
    titulo: "Posición IVA",
    subtitulo: `Del ${f.desde} al ${f.hasta} · moneda original de cada documento (V1 no normaliza)`,
    generadoEl,
    filtros: [
      { label: "Período", value: `${f.desde} a ${f.hasta}` },
      {
        label: "Monedas presentes",
        value: resultado.currencies.length > 0 ? resultado.currencies.join(", ") : "—",
      },
      {
        label: "Módulo fiscal",
        value: resultado.enabled ? "Activado" : "Desactivado (ventas exentas)",
      },
    ],
    avisos: [...resultado.advertencias, NOTA_RETENCIONES_IVA],
    secciones: [
      {
        titulo: "Posición del período",
        columnas: [
          { label: "Concepto", width: 2.4 },
          { label: "Monto", width: 1.6, align: "right" },
        ],
        filas: [
          ["Débito fiscal (IVA ventas)", v(resultado.debito)],
          ["Crédito fiscal (IVA compras)", v(resultado.credito)],
          ["Retenciones soportadas", v(resultado.retenciones)],
          ["IVA a pagar", v(resultado.aPagar)],
          ["Excedente a favor", v(resultado.excedente)],
        ],
        totales: ["Cuota tributaria", v(resultado.cuota)],
      },
      {
        titulo: "Bases y documentos",
        columnas: [
          { label: "Concepto", width: 2.4 },
          { label: "Valor", width: 1.6, align: "right" },
        ],
        filas: [
          ["Base gravada", v(resultado.baseGravada)],
          ["Base no gravada", v(resultado.baseNoGravada)],
          ["Facturas de venta", String(resultado.salesRows)],
          ["Compras", String(resultado.purchaseRows)],
          ["Compras con IVA discriminado", String(resultado.purchaseRowsWithIva)],
        ],
        nota: NOTA_BASE_POSICION_IVA,
      },
    ],
  };
}

export function buildFacturadoContraCobradoCsv(
  resultado: FacturadoContraCobradoReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const f = resultado.filtros;
  const m = (usd: number | null | undefined) => montoCsvMoneda(usd, f.moneda, f.tasa);
  const lineas: string[] = [
    ...csvMetaDesde(
      "Facturado contra cobrado",
      [
        { label: "Período", value: `${f.desde} a ${f.hasta}` },
        ...metaMoneda(f.moneda, f.tasa),
      ],
      NOTA_BASE_FACTURADO_CONTRA_COBRADO,
      resultado.advertencias,
    ),
    "",
    csvLinea(["RESUMEN DEL PERÍODO"]),
    rowsToCsv(
      ["Concepto", `Monto (${f.moneda})`],
      [
        ["Facturado con IVA", m(resultado.totalBilled)],
        ["Cobrado", m(resultado.totalCollected)],
        ["Por cobrar (saldo vivo)", m(resultado.outstanding)],
        ["Vencido (saldo vivo)", m(resultado.overdue)],
        ["Facturas sin tasa", resultado.facturasSinTasa],
        ["Recibos sin tasa", resultado.recibosSinTasa],
      ],
    ),
    "",
    csvLinea(["SERIE MENSUAL"]),
    rowsToCsv(
      [
        "Mes",
        `Facturado con IVA (${f.moneda})`,
        `Cobrado (${f.moneda})`,
        "Estado de conversión",
        "Facturas sin tasa",
        "Recibos sin tasa",
      ],
      resultado.series.map((p) => [
        p.label,
        m(p.billed),
        m(p.collected),
        (p.facturasSinTasa ?? 0) + (p.recibosSinTasa ?? 0) > 0
          ? "Conversión incompleta"
          : "Completo",
        p.facturasSinTasa ?? 0,
        p.recibosSinTasa ?? 0,
      ]),
    ),
  ];
  return {
    filename: reportFilename("contable-facturado-contra-cobrado", hoy),
    content: lineas.join("\r\n"),
  };
}

export function buildFacturadoContraCobradoPdf(
  resultado: FacturadoContraCobradoReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const f = resultado.filtros;
  const v = (usd: number | null | undefined) => valorMoneda(usd, f.moneda, f.tasa);
  return {
    titulo: "Facturado contra cobrado",
    subtitulo: `Del ${f.desde} al ${f.hasta} · ${nombreMoneda(f.moneda)}`,
    generadoEl,
    filtros: [
      { label: "Período", value: `${f.desde} a ${f.hasta}` },
      ...metaMoneda(f.moneda, f.tasa),
    ],
    avisos: resultado.advertencias,
    secciones: [
      {
        titulo: "Resumen del período",
        columnas: [
          { label: "Concepto", width: 2.6 },
          { label: `Monto (${f.moneda})`, width: 1.4, align: "right" },
        ],
        filas: [
          ["Facturado con IVA", v(resultado.totalBilled)],
          ["Cobrado", v(resultado.totalCollected)],
          ["Por cobrar (saldo vivo)", v(resultado.outstanding)],
          ["Vencido (saldo vivo)", v(resultado.overdue)],
          ["Facturas sin tasa", String(resultado.facturasSinTasa)],
          ["Recibos sin tasa", String(resultado.recibosSinTasa)],
        ],
        nota: NOTA_BASE_FACTURADO_CONTRA_COBRADO,
      },
      {
        titulo: "Serie mensual",
        columnas: [
          { label: "Mes", width: 0.8 },
          { label: `Facturado con IVA (${f.moneda})`, width: 1.4, align: "right" },
          { label: `Cobrado (${f.moneda})`, width: 1.4, align: "right" },
          { label: "Estado", width: 1.2 },
        ],
        filas: resultado.series.map((p) => [
          p.label,
          v(p.billed),
          v(p.collected),
          (p.facturasSinTasa ?? 0) + (p.recibosSinTasa ?? 0) > 0
            ? "Conversión incompleta"
            : "Completo",
        ]),
      },
    ],
  };
}
