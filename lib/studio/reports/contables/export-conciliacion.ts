/**
 * SDD-0755 · Exportaciones del reporte de conciliación bancaria (CSV y PDF).
 *
 * PURO: recibe el resultado ya calculado por `conciliacion.ts` y aplica la
 * moneda de visualización con la tasa explícita de los filtros. Reutiliza
 * `csvCell`/`rowsToCsv`, `reportFilename` y `ReporteContablePdfInput`; la
 * pantalla, el CSV y el PDF salen del mismo cálculo puro.
 */

import { csvCell } from "../builder-types";
import { reportFilename, rowsToCsv, type CsvValue, type ViewCsv } from "../export-csv";
import {
  formatearMontoReporte,
  montoEnMoneda,
  nombreMoneda,
  type MonedaReporte,
  type Variacion,
} from "./types";
import type { ReporteContablePdfInput, ReportePdfSeccion } from "./pdf-types";
import {
  TITULO_CONCILIACION,
  type ConciliacionBancariaReporte,
  type ResumenMovimientosConciliacion,
} from "./conciliacion";

const MARCA = "DTD Cargo";

function csvLinea(valores: CsvValue[]): string {
  return valores.map(csvCell).join(",");
}

function montoCsv(
  usd: number | null | undefined,
  moneda: MonedaReporte,
  tasa: number | null,
): number | "" {
  const v = montoEnMoneda(usd, moneda, tasa);
  return v === null ? "" : v;
}

function valor(
  usd: number | null | undefined,
  moneda: MonedaReporte,
  tasa: number | null,
): string {
  return formatearMontoReporte(usd, moneda, tasa);
}

function pctTxt(pct: number | null | undefined): string {
  if (pct == null || !Number.isFinite(Number(pct))) return "—";
  const v = Number(pct);
  return `${v > 0 ? "+" : ""}${String(Math.round(v * 100) / 100).replace(".", ",")} %`;
}

function deltaMonto(
  v: Variacion,
  moneda: MonedaReporte,
  tasa: number | null,
): string {
  const abs = valor(Math.abs(v.delta), moneda, tasa);
  return v.delta > 0 ? `+${abs}` : v.delta < 0 ? `-${abs}` : abs;
}

function deltaEntero(v: Variacion): string {
  const n = Math.round(v.delta);
  return n > 0 ? `+${n}` : String(n);
}

function meta(r: ConciliacionBancariaReporte): { label: string; value: string }[] {
  const f = r.filtros;
  const cuenta = r.cuentaFiltro
    ? `${r.cuentaFiltro.code} · ${r.cuentaFiltro.name}`
    : "Todas las cuentas con extractos";
  return [
    {
      label: "Período",
      value: `${f.desde} a ${f.hasta} (extractos ${r.periodo.mesDesde} a ${r.periodo.mesHasta})`,
    },
    {
      label: "Período anterior",
      value: `${r.periodo.anteriorDesdeMes} a ${r.periodo.anteriorHastaMes} (${r.periodo.meses} mes(es))`,
    },
    { label: "Cuenta", value: cuenta },
    { label: "Moneda", value: nombreMoneda(f.moneda) },
    {
      label: "Tasa explícita",
      value:
        f.moneda === "USD"
          ? "No aplica (USD canónico)"
          : `${f.tasa ?? "—"} ${f.moneda} por 1 USD`,
    },
    {
      label: "Base",
      value:
        "Extractos bancarios por mes de extracto (period_label YYYY-MM); importes en USD funcional convertidos a la moneda elegida.",
    },
  ];
}

function csvMeta(r: ConciliacionBancariaReporte): string[] {
  const lineas: string[] = [
    csvLinea([`${MARCA} — ${TITULO_CONCILIACION}`]),
    ...meta(r).map((m) => csvLinea([m.label, m.value])),
    csvLinea(["Nota", r.notaBase]),
  ];
  for (const a of r.advertencias) lineas.push(csvLinea(["Aviso", a]));
  return lineas;
}

function estadoGlobal(r: ConciliacionBancariaReporte): string {
  if (r.sinExtractos) return "Sin extractos en el período";
  if (r.totales.extractos === 0) return "Sin extractos en USD en el período";
  if (!r.totalesConciliado) return "Con extractos sin conciliar";
  if (!r.totalesTodoConciliado) return "Conciliado con pendientes";
  return "Conciliado";
}

function extractosConDiferencia(r: ConciliacionBancariaReporte): number {
  return r.cuentas.reduce(
    (n, c) => n + c.extractos.filter((e) => !e.conciliado).length,
    0,
  );
}

function extractosConTiraDescuadrada(r: ConciliacionBancariaReporte): number {
  return r.cuentas.reduce(
    (n, c) => n + c.extractos.filter((e) => !e.tiraSaldosCuadra).length,
    0,
  );
}

/**
 * Valor honesto para una pregunta de estado: si no hay extractos comparables
 * en USD no se responde «Sí» ni «No», se dice que no aplica.
 */
function valorBooleanoHonesto(r: ConciliacionBancariaReporte, ok: boolean): string {
  if (r.sinExtractos || r.totales.extractos === 0) {
    return "No aplica (sin extractos en USD)";
  }
  return ok ? "Sí" : "No";
}

function filaResumen(
  concepto: string,
  res: ResumenMovimientosConciliacion,
  r: ConciliacionBancariaReporte,
): CsvValue[] {
  const f = r.filtros;
  const m = (v: number) => montoCsv(v, f.moneda, f.tasa);
  return [
    concepto,
    res.extractos,
    res.movimientos,
    res.conciliados,
    res.conciliadosPct,
    res.pendientes,
    res.ignorados,
    m(res.creditosUsd),
    m(res.debitosUsd),
    m(res.diferenciaContraExtractoUsd),
    m(res.tiraDiferenciaUsd),
  ];
}

const HEADERS_RESUMEN = (moneda: MonedaReporte): string[] => [
  "Cuenta",
  "Extractos",
  "Movimientos",
  "Conciliados",
  "Conciliados %",
  "Pendientes",
  "Ignorados",
  `Créditos (${moneda})`,
  `Débitos (${moneda})`,
  `Diferencia contra el extracto (${moneda})`,
  `Tira de saldos: diferencia (${moneda})`,
];

function filaComparativo(
  concepto: string,
  actual: number,
  anterior: number,
  v: Variacion,
  esMonto: boolean,
  moneda: MonedaReporte,
  tasa: number | null,
): CsvValue[] {
  if (esMonto) {
    return [
      concepto,
      montoCsv(actual, moneda, tasa),
      montoCsv(anterior, moneda, tasa),
      montoCsv(v.delta, moneda, tasa),
      v.pct ?? "",
    ];
  }
  return [concepto, actual, anterior, Math.round(v.delta), v.pct ?? ""];
}

/** CSV del reporte de conciliación bancaria con marca, filtros y detalle. */
export function buildConciliacionCsv(
  resultado: ConciliacionBancariaReporte,
  hoy: Date = new Date(),
): ViewCsv {
  const r = resultado;
  const f = r.filtros;
  const lineas: string[] = [...csvMeta(r), ""];

  lineas.push(
    csvLinea(["RESUMEN DE CONCILIACIÓN"]),
    rowsToCsv(
      ["Concepto", "Valor"],
      [
        ["Estado del período", estadoGlobal(r)],
        ["Movimientos", r.totales.movimientos],
        ["Conciliados (matched + manual)", r.totales.conciliados],
        ["Conciliados %", r.totales.conciliadosPct],
        ["Pendientes", r.totales.pendientes],
        ["Ignorados", r.totales.ignorados],
        [`Créditos (${f.moneda})`, montoCsv(r.totales.creditosUsd, f.moneda, f.tasa)],
        [`Débitos (${f.moneda})`, montoCsv(r.totales.debitosUsd, f.moneda, f.tasa)],
        [
          `Diferencia contra el extracto (${f.moneda})`,
          montoCsv(r.totales.diferenciaContraExtractoUsd, f.moneda, f.tasa),
        ],
        [
          `Tira de saldos: diferencia (${f.moneda})`,
          montoCsv(r.totales.tiraDiferenciaUsd, f.moneda, f.tasa),
        ],
        [
          "Extractos con diferencia o tira descuadrada",
          extractosConDiferencia(r),
        ],
        [
          "Extractos con tira de saldos descuadrada",
          extractosConTiraDescuadrada(r),
        ],
        [
          "Sin diferencia contra el extracto",
          valorBooleanoHonesto(r, r.totalesConciliado),
        ],
        [
          "Sin movimientos pendientes",
          valorBooleanoHonesto(r, r.totales.pendientes === 0),
        ],
      ],
    ),
    "",
    csvLinea(["RESUMEN POR CUENTA"]),
    rowsToCsv(HEADERS_RESUMEN(f.moneda), [
      ...r.cuentas.map((c) =>
        filaResumen(`${c.cuenta.code} · ${c.cuenta.name}`, c.actual, r),
      ),
      filaResumen("TOTALES", r.totales, r),
    ]),
    "",
    csvLinea(["DETALLE POR EXTRACTO"]),
    rowsToCsv(
      [
        "Cuenta",
        "Nombre",
        "Período extracto",
        "Extracto",
        "Estado extracto",
        "Moneda",
        `Saldo inicial (${f.moneda})`,
        `Créditos (${f.moneda})`,
        `Débitos (${f.moneda})`,
        `Cierre declarado (${f.moneda})`,
        `Saldo conciliado (${f.moneda})`,
        `Diferencia contra el extracto (${f.moneda})`,
        `Tira de saldos: esperado (${f.moneda})`,
        `Tira de saldos: diferencia (${f.moneda})`,
        "Tira de saldos cuadra",
        "Verificación identidad (debe ser 0)",
        "Conciliado",
        "Conciliados",
        "Pendientes",
        "Ignorados",
        "Conciliados %",
      ],
      r.cuentas.flatMap((c) =>
        c.extractos.map((e): CsvValue[] => [
          c.cuenta.code,
          c.cuenta.name,
          e.periodLabel,
          e.bankName ?? e.statementRef ?? "",
          e.statusLabel,
          e.currency,
          montoCsv(e.openingBalanceUsd, f.moneda, f.tasa),
          montoCsv(e.totalCreditosUsd, f.moneda, f.tasa),
          montoCsv(e.totalDebitosUsd, f.moneda, f.tasa),
          montoCsv(e.closingBalanceUsd, f.moneda, f.tasa),
          montoCsv(e.saldoConciliadoUsd, f.moneda, f.tasa),
          montoCsv(e.diferenciaContraExtractoUsd, f.moneda, f.tasa),
          montoCsv(e.expectedClosingUsd, f.moneda, f.tasa),
          montoCsv(e.tiraSaldosDiferenciaUsd, f.moneda, f.tasa),
          e.tiraSaldosCuadra ? "Sí" : "No",
          montoCsv(e.verificacionDiferenciaUsd, f.moneda, f.tasa),
          e.conciliado ? "Sí" : "No",
          e.resumen.conciliados,
          e.resumen.pendientes,
          e.resumen.ignorados,
          e.kpis.reconciledPct,
        ]),
      ),
    ),
    "",
    csvLinea(["COMPARATIVO CONTRA EL PERÍODO ANTERIOR"]),
    rowsToCsv(
      [
        "Concepto",
        `Actual (${f.moneda})`,
        `Anterior (${f.moneda})`,
        `Variación (${f.moneda})`,
        "Variación %",
      ],
      [
        filaComparativo(
          "Movimientos",
          r.totales.movimientos,
          r.anterior.movimientos,
          r.variaciones.movimientos,
          false,
          f.moneda,
          f.tasa,
        ),
        filaComparativo(
          "Conciliados",
          r.totales.conciliados,
          r.anterior.conciliados,
          r.variaciones.conciliados,
          false,
          f.moneda,
          f.tasa,
        ),
        filaComparativo(
          "Pendientes",
          r.totales.pendientes,
          r.anterior.pendientes,
          r.variaciones.pendientes,
          false,
          f.moneda,
          f.tasa,
        ),
        filaComparativo(
          "Ignorados",
          r.totales.ignorados,
          r.anterior.ignorados,
          r.variaciones.ignorados,
          false,
          f.moneda,
          f.tasa,
        ),
        filaComparativo(
          "Créditos",
          r.totales.creditosUsd,
          r.anterior.creditosUsd,
          r.variaciones.creditos,
          true,
          f.moneda,
          f.tasa,
        ),
        filaComparativo(
          "Débitos",
          r.totales.debitosUsd,
          r.anterior.debitosUsd,
          r.variaciones.debitos,
          true,
          f.moneda,
          f.tasa,
        ),
        filaComparativo(
          "Diferencia contra el extracto",
          r.totales.diferenciaContraExtractoUsd,
          r.anterior.diferenciaContraExtractoUsd,
          r.variaciones.diferenciaContraExtracto,
          true,
          f.moneda,
          f.tasa,
        ),
      ],
    ),
    "",
    csvLinea(["MOVIMIENTOS DE LOS EXTRACTOS"]),
    rowsToCsv(
      [
        "Cuenta",
        "Período extracto",
        "Fecha",
        "Descripción",
        "Referencia",
        "Dirección",
        `Monto (${f.moneda})`,
        "Estado",
        "Grupo",
        "Asiento",
        "Enlace al movimiento",
        "Enlace al asiento",
      ],
      r.cuentas.flatMap((c) =>
        c.extractos.flatMap((e) =>
          e.movimientos.map((mv): CsvValue[] => [
            `${c.cuenta.code} · ${c.cuenta.name}`,
            e.periodLabel,
            mv.lineDate,
            mv.description,
            mv.reference ?? "",
            mv.directionLabel,
            montoCsv(mv.amountUsd, f.moneda, f.tasa),
            mv.statusLabel,
            mv.grupoLabel,
            mv.matchedEntryCode ?? (mv.matchedEntryId ? mv.matchedEntryId : ""),
            mv.hrefMovimiento,
            mv.hrefAsiento ?? "",
          ]),
        ),
      ),
    ),
  );

  if (r.excluidosNoUsd.length > 0) {
    lineas.push(
      "",
      csvLinea(["EXTRACTOS EXCLUIDOS (MONEDA DISTINTA DE USD, SIN TASA GUARDADA)"]),
      rowsToCsv(
        ["Cuenta", "Nombre", "Período", "Moneda", "Cierre declarado", "Motivo"],
        r.excluidosNoUsd.map((e) => [
          e.cuentaCode,
          e.cuentaName,
          e.periodLabel,
          e.currency,
          e.closingBalance,
          e.motivo,
        ]),
      ),
    );
  }

  return {
    filename: reportFilename(
      `conciliacion-bancaria-${f.desde}-a-${f.hasta}`,
      hoy,
    ),
    content: lineas.join("\r\n"),
  };
}

/** Contenido PDF del reporte de conciliación bancaria. */
export function buildConciliacionPdf(
  resultado: ConciliacionBancariaReporte,
  generadoEl: string = new Date().toISOString().slice(0, 10),
): ReporteContablePdfInput {
  const r = resultado;
  const f = r.filtros;
  const v = (usd: number | null | undefined) => valor(usd, f.moneda, f.tasa);

  const seccionResumen: ReportePdfSeccion = {
    titulo: "Resumen de conciliación",
    columnas: [
      { label: "Concepto", width: 2.8 },
      { label: "Valor", width: 1.6, align: "right" },
    ],
    filas: [
      ["Estado del período", estadoGlobal(r)],
      ["Extractos incluidos", String(r.totales.extractos)],
      ["Movimientos del extracto", String(r.totales.movimientos)],
      ["Conciliados (matched + manual)", String(r.totales.conciliados)],
      ["Conciliados %", `${r.totales.conciliadosPct} %`],
      ["Pendientes", String(r.totales.pendientes)],
      ["Ignorados", String(r.totales.ignorados)],
      [`Créditos (${f.moneda})`, v(r.totales.creditosUsd)],
      [`Débitos (${f.moneda})`, v(r.totales.debitosUsd)],
      ["Diferencia contra el extracto", v(r.totales.diferenciaContraExtractoUsd)],
      ["Tira de saldos: diferencia", v(r.totales.tiraDiferenciaUsd)],
      [
        "Extractos con diferencia o tira descuadrada",
        String(extractosConDiferencia(r)),
      ],
      [
        "Extractos con tira de saldos descuadrada",
        String(extractosConTiraDescuadrada(r)),
      ],
      [
        "Sin diferencia contra el extracto",
        valorBooleanoHonesto(r, r.totalesConciliado),
      ],
      [
        "Sin movimientos pendientes",
        valorBooleanoHonesto(r, r.totales.pendientes === 0),
      ],
    ],
    nota:
      "Conciliados = matched + manual; pendientes = pending; ignorados = ignored. La diferencia contra el extracto es el cierre declarado menos el saldo conciliado (apertura + créditos conciliados − débitos conciliados).",
  };

  const seccionCuentas: ReportePdfSeccion = {
    titulo: "Por cuenta y extracto",
    columnas: [
      { label: "Cuenta", width: 1.7 },
      { label: "Período", width: 0.7 },
      { label: "Extracto", width: 1.3 },
      { label: "Estado extracto", width: 0.8 },
      { label: "Conciliado", width: 0.6 },
      { label: `Inicial ${f.moneda}`, width: 0.9, align: "right" },
      { label: "Créditos", width: 0.9, align: "right" },
      { label: "Débitos", width: 0.9, align: "right" },
      { label: "Cierre", width: 0.9, align: "right" },
      { label: "Saldo conciliado", width: 0.95, align: "right" },
      { label: "Diferencia", width: 0.9, align: "right" },
      { label: "Conciliados", width: 0.7, align: "right" },
      { label: "Pendientes", width: 0.7, align: "right" },
      { label: "Ignorados", width: 0.65, align: "right" },
    ],
    filas: r.cuentas.flatMap((c) =>
      c.extractos.map((e) => [
        `${c.cuenta.code} · ${c.cuenta.name}`,
        e.periodLabel,
        e.bankName ?? e.statementRef ?? "—",
        e.statusLabel,
        e.conciliado ? "Sí" : "No",
        v(e.openingBalanceUsd),
        v(e.totalCreditosUsd),
        v(e.totalDebitosUsd),
        v(e.closingBalanceUsd),
        v(e.saldoConciliadoUsd),
        v(e.diferenciaContraExtractoUsd),
        String(e.resumen.conciliados),
        String(e.resumen.pendientes),
        String(e.resumen.ignorados),
      ]),
    ),
    totales: [
      "TOTALES",
      "",
      "",
      estadoGlobal(r),
      r.totales.extractos === 0 ? "—" : r.totalesConciliado ? "Sí" : "No",
      "",
      v(r.totales.creditosUsd),
      v(r.totales.debitosUsd),
      "",
      "",
      v(r.totales.diferenciaContraExtractoUsd),
      String(r.totales.conciliados),
      String(r.totales.pendientes),
      String(r.totales.ignorados),
    ],
    nota:
      "Una fila por extracto incluido en el período (mes de period_label). La tira de saldos y la verificación de identidad viajan completas en el CSV.",
  };

  const seccionComparativo: ReportePdfSeccion = {
    titulo: "Comparativo contra el período anterior",
    columnas: [
      { label: "Concepto", width: 1.8 },
      { label: `Actual ${f.moneda}`, width: 1.05, align: "right" },
      { label: "Anterior", width: 1.05, align: "right" },
      { label: "Variación", width: 1.05, align: "right" },
      { label: "%", width: 0.7, align: "right" },
    ],
    filas: [
      [
        "Movimientos",
        String(r.totales.movimientos),
        String(r.anterior.movimientos),
        deltaEntero(r.variaciones.movimientos),
        pctTxt(r.variaciones.movimientos.pct),
      ],
      [
        "Conciliados",
        String(r.totales.conciliados),
        String(r.anterior.conciliados),
        deltaEntero(r.variaciones.conciliados),
        pctTxt(r.variaciones.conciliados.pct),
      ],
      [
        "Pendientes",
        String(r.totales.pendientes),
        String(r.anterior.pendientes),
        deltaEntero(r.variaciones.pendientes),
        pctTxt(r.variaciones.pendientes.pct),
      ],
      [
        "Ignorados",
        String(r.totales.ignorados),
        String(r.anterior.ignorados),
        deltaEntero(r.variaciones.ignorados),
        pctTxt(r.variaciones.ignorados.pct),
      ],
      [
        "Créditos",
        v(r.totales.creditosUsd),
        v(r.anterior.creditosUsd),
        deltaMonto(r.variaciones.creditos, f.moneda, f.tasa),
        pctTxt(r.variaciones.creditos.pct),
      ],
      [
        "Débitos",
        v(r.totales.debitosUsd),
        v(r.anterior.debitosUsd),
        deltaMonto(r.variaciones.debitos, f.moneda, f.tasa),
        pctTxt(r.variaciones.debitos.pct),
      ],
      [
        "Diferencia contra el extracto",
        v(r.totales.diferenciaContraExtractoUsd),
        v(r.anterior.diferenciaContraExtractoUsd),
        deltaMonto(r.variaciones.diferenciaContraExtracto, f.moneda, f.tasa),
        pctTxt(r.variaciones.diferenciaContraExtracto.pct),
      ],
    ],
    nota: `Período anterior: meses ${r.periodo.anteriorDesdeMes} a ${r.periodo.anteriorHastaMes}. Si la base anterior es 0, el porcentaje queda «—».`,
  };

  const seccionMovimientos: ReportePdfSeccion = {
    titulo: "Movimientos de los extractos",
    columnas: [
      { label: "Cuenta", width: 1.5 },
      { label: "Período", width: 0.6 },
      { label: "Fecha", width: 0.7 },
      { label: "Descripción", width: 2.1 },
      { label: "Dirección", width: 0.7 },
      { label: `Monto ${f.moneda}`, width: 0.9, align: "right" },
      { label: "Estado", width: 0.8 },
      { label: "Asiento", width: 0.9 },
      { label: "Enlace", width: 1.4 },
    ],
    filas: r.cuentas.flatMap((c) =>
      c.extractos.flatMap((e) =>
        e.movimientos.map((mv) => [
          `${c.cuenta.code} · ${c.cuenta.name}`,
          e.periodLabel,
          mv.lineDate,
          mv.description,
          mv.directionLabel,
          v(mv.amountUsd),
          mv.statusLabel,
          mv.matchedEntryCode ?? (mv.hrefAsiento ? "Asiento vinculado" : "—"),
          mv.hrefAsiento ?? mv.hrefMovimiento,
        ]),
      ),
    ),
    nota:
      r.totales.movimientos === 0
        ? "Sin movimientos de extracto en el período seleccionado."
        : "Una fila por movimiento del extracto; el enlace al asiento solo existe cuando el movimiento tiene asiento vinculado.",
  };

  const secciones: ReportePdfSeccion[] = [
    seccionResumen,
    seccionCuentas,
    seccionComparativo,
    seccionMovimientos,
  ];

  if (r.excluidosNoUsd.length > 0) {
    secciones.push({
      titulo: "Extractos excluidos (moneda distinta de USD)",
      columnas: [
        { label: "Cuenta", width: 1.4 },
        { label: "Período", width: 0.8 },
        { label: "Moneda", width: 0.7 },
        { label: "Cierre declarado", width: 1.1, align: "right" },
        { label: "Motivo", width: 2.8 },
      ],
      filas: r.excluidosNoUsd.map((e) => [
        `${e.cuentaCode} · ${e.cuentaName}`,
        e.periodLabel,
        e.currency,
        String(e.closingBalance),
        e.motivo,
      ]),
      nota:
        "No hay tasa guardada en el extracto; no se convierten a USD ni se suman a los totales.",
    });
  }

  return {
    titulo: TITULO_CONCILIACION,
    subtitulo: `Extractos bancarios por cuenta y período · conciliados, pendientes e ignorados · ${f.moneda}`,
    generadoEl,
    filtros: meta(r),
    avisos: [...r.advertencias, r.notaBase],
    secciones,
  };
}
