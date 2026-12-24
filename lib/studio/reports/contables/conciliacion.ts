/**
 * SDD-0755 · Módulo Reportes Fase 4 — motor puro del reporte de conciliación
 * bancaria estilo QuickBooks.
 *
 * Un solo cálculo, consumido por la pantalla, el CSV y el PDF:
 *  - filtra extractos bancarios por cuenta y por mes de extracto
 *    (`period_label`, YYYY-MM) dentro del rango pedido;
 *  - agrupa los movimientos del extracto por estado: conciliados
 *    (`matched` + `manual`, mismo criterio que `computeStatementKpis`),
 *    pendientes (`pending`) e ignorados (`ignored`);
 *  - calcula el saldo conciliado (apertura + créditos conciliados − débitos
 *    conciliados) y la **diferencia contra el extracto** (cierre declarado −
 *    saldo conciliado), además de la tira de saldos del extracto reutilizando
 *    `computeStatementBalance` del módulo de conciliación existente;
 *  - verifica la identidad: diferencia contra el extracto = diferencia de tira
 *    de saldos + neto pendiente + neto ignorado (debe dar 0);
 *  - compara contra los mismos meses inmediatamente anteriores y expone
 *    variaciones en monto y porcentaje (sin inventar % si la base es 0);
 *  - excluye extractos en moneda distinta de USD (sin tasa guardada) de los
 *    totales en USD y los lista aparte con aviso.
 *
 * Sin Supabase, sin React y sin `"use client"`. No modifica el motor de
 * conciliación existente (`bank-statement-types.ts`): solo lo reutiliza.
 */

import { isCalendarDate } from "@/lib/shared/fechas-caracas";
import { tasaValida } from "@/lib/shared/fx";
import { compareCodes } from "@/lib/studio/account-types";
import {
  computeStatementBalance,
  computeStatementKpis,
  lineDirectionLabel,
  lineStatusLabel,
  statementStatusLabel,
  type LineDirection,
  type LineStatus,
  type MatchConfidence,
  type StatementKpis,
  type StatementStatus,
} from "@/lib/studio/accounting/bank-statement-types";
import {
  formatearMontoReporte,
  round2,
  variacion,
  type MonedaReporte,
  type OpcionFiltro,
  type Variacion,
} from "./types";

// ── Etiquetas y base ────────────────────────────────────────────

export const TITULO_CONCILIACION = "Reporte de conciliación bancaria";

export const NOTA_BASE_CONCILIACION =
  "Conciliación bancaria calculada con los extractos cargados en Contabilidad › Conciliación (bank_statements y bank_statement_lines). El período selecciona los extractos por su mes (period_label, YYYY-MM) que cae dentro del rango; cada extracto se incluye completo para que la tira de saldos y la diferencia cuadren contra el extracto declarado. Conciliados = matched + manual (mismo criterio del módulo de conciliación); pendientes = pending; ignorados = ignored. La diferencia contra el extracto es el cierre declarado menos el saldo conciliado (apertura + créditos conciliados − débitos conciliados) y se muestra en voz alta cuando no es cero. Solo lectura, RLS de sesión y permisos de reportes con lectura de dinero.";

// ── Filtros y URLs ──────────────────────────────────────────────

export type FiltrosConciliacion = {
  /** YYYY-MM-DD, inclusive. */
  desde: string;
  /** YYYY-MM-DD, inclusive. */
  hasta: string;
  /** id o código de la cuenta con extractos; null = todas. */
  cuenta: string | null;
  moneda: MonedaReporte;
  /** Unidades de la moneda elegida por 1 USD. Obligatoria si moneda != USD. */
  tasa: number | null;
};

function leerTexto(raw: string | string[] | undefined): string | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return typeof v === "string" ? v.trim() : undefined;
}

function parseMonedaYTasa(
  raw: Record<string, string | string[] | undefined>,
  errores: string[],
): { moneda: MonedaReporte; tasa: number | null } {
  const monedaRaw = (leerTexto(raw.moneda) ?? "USD").toUpperCase();
  const moneda: MonedaReporte =
    monedaRaw === "USD" || monedaRaw === "VES" || monedaRaw === "CNY"
      ? monedaRaw
      : "USD";
  if (monedaRaw !== "USD" && monedaRaw !== "VES" && monedaRaw !== "CNY") {
    errores.push("La moneda debe ser USD, VES o CNY.");
  }

  let tasa: number | null = null;
  if (moneda !== "USD") {
    const tasaRaw = leerTexto(raw.tasa);
    const parsed =
      tasaRaw == null || tasaRaw === "" ? null : Number(tasaRaw.replace(",", "."));
    const valida = tasaValida(parsed);
    if (valida === null) {
      errores.push(
        `Indica una tasa explícita mayor que 0 para mostrar el reporte en ${moneda}.`,
      );
    } else {
      tasa = valida;
    }
  }
  return { moneda, tasa };
}

function hoyValido(hoy: string): string {
  return isCalendarDate(hoy) ? hoy : "2026-01-01";
}

/** Filtros de la conciliación bancaria: rango, cuenta y moneda. */
export function parseFiltrosConciliacion(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosConciliacion; errores: string[] } {
  const errores: string[] = [];
  const baseDia = hoyValido(hoy);
  let desde = `${baseDia.slice(0, 7)}-01`;
  let hasta = baseDia;

  const desdeRaw = leerTexto(raw.desde);
  const hastaRaw = leerTexto(raw.hasta);
  if (desdeRaw !== undefined) {
    if (!isCalendarDate(desdeRaw)) {
      errores.push("La fecha «desde» no es una fecha válida (AAAA-MM-DD).");
    } else {
      desde = desdeRaw;
    }
  }
  if (hastaRaw !== undefined) {
    if (!isCalendarDate(hastaRaw)) {
      errores.push("La fecha «hasta» no es una fecha válida (AAAA-MM-DD).");
    } else {
      hasta = hastaRaw;
    }
  }
  if (isCalendarDate(desde) && isCalendarDate(hasta) && desde > hasta) {
    errores.push("La fecha «desde» no puede ser posterior a la fecha «hasta».");
    desde = `${baseDia.slice(0, 7)}-01`;
    hasta = baseDia;
  }

  const cuentaRaw = leerTexto(raw.cuenta);
  const cuenta = cuentaRaw ? cuentaRaw : null;
  const { moneda, tasa } = parseMonedaYTasa(raw, errores);
  return { filtros: { desde, hasta, cuenta, moneda, tasa }, errores };
}

export function queryFiltrosConciliacion(f: FiltrosConciliacion): string {
  const sp = new URLSearchParams();
  sp.set("desde", f.desde);
  sp.set("hasta", f.hasta);
  if (f.cuenta) sp.set("cuenta", f.cuenta);
  if (f.moneda !== "USD") {
    sp.set("moneda", f.moneda);
    if (f.tasa != null) sp.set("tasa", String(f.tasa));
  }
  return sp.toString();
}

export function hrefPdfConciliacion(f: FiltrosConciliacion): string {
  return `/studio/reportes/conciliacion-bancaria/pdf?${queryFiltrosConciliacion(f)}`;
}

/** Enlace al extracto abierto en Contabilidad › Conciliación (drill-down al movimiento). */
export function hrefExtractoConciliacion(statementId: string): string {
  return `/studio/contabilidad?tab=conciliacion&extracto=${encodeURIComponent(statementId)}`;
}

/** Enlace al asiento con vuelta validada al reporte (drill-down al asiento). */
export function hrefAsientoConciliacion(
  entryId: string,
  filtros: FiltrosConciliacion,
): string {
  const volver = `/studio/reportes/conciliacion-bancaria?${queryFiltrosConciliacion(filtros)}`;
  return `/studio/reportes/asiento/${encodeURIComponent(entryId)}?volver=${encodeURIComponent(volver)}`;
}

// ── Cuentas y opciones ──────────────────────────────────────────

export type CuentaConciliacion = {
  id: string;
  code: string;
  name: string;
};

/** Cuenta por id o por código exacto dentro de las cuentas con extractos. */
export function buscarCuentaConciliacion(
  cuentas: readonly CuentaConciliacion[],
  clave: string | null | undefined,
): CuentaConciliacion | null {
  const k = String(clave ?? "").trim();
  if (!k) return null;
  return cuentas.find((c) => c.id === k || c.code === k) ?? null;
}

/** Opciones del selector de cuenta (cuentas con extractos cargados). */
export function opcionesCuentasConciliacion(
  cuentas: readonly CuentaConciliacion[],
): OpcionFiltro[] {
  const vistas = new Map<string, CuentaConciliacion>();
  for (const c of cuentas) if (!vistas.has(c.id)) vistas.set(c.id, c);
  return [...vistas.values()]
    .sort((a, b) => compareCodes(a.code, b.code) || a.name.localeCompare(b.name))
    .map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` }));
}

// ── Período por meses de extracto ───────────────────────────────

const MES_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

function mesAIndice(mes: string): number {
  const [y, m] = mes.split("-").map(Number);
  return y * 12 + (m - 1);
}

function indiceAMes(indice: number): string {
  const y = Math.floor(indice / 12);
  const m = (indice % 12) + 1;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
}

/** Desplaza un mes YYYY-MM `delta` meses (puede ser negativo). */
export function desplazarMes(mes: string, delta: number): string {
  if (!MES_RE.test(mes)) return mes;
  return indiceAMes(mesAIndice(mes) + Math.trunc(delta));
}

export type PeriodoConciliacion = {
  mesDesde: string;
  mesHasta: string;
  /** Cantidad de meses de extracto incluidos en el período actual. */
  meses: number;
  anteriorDesdeMes: string;
  anteriorHastaMes: string;
  mesesActuales: string[];
  mesesAnteriores: string[];
};

function mesSeguro(fecha: string): string {
  const m = String(fecha ?? "").slice(0, 7);
  return MES_RE.test(m) ? m : "1970-01";
}

/**
 * Período evaluado por meses de extracto: del mes de `desde` al mes de `hasta`
 * inclusive. El período anterior son la misma cantidad de meses inmediatamente
 * anteriores (p. ej. marzo → febrero; ene-mar → oct-dic del año anterior).
 */
export function calcularPeriodoConciliacion(
  filtros: Pick<FiltrosConciliacion, "desde" | "hasta">,
): PeriodoConciliacion {
  let mesDesde = mesSeguro(filtros.desde);
  let mesHasta = mesSeguro(filtros.hasta);
  if (mesDesde > mesHasta) {
    const t = mesDesde;
    mesDesde = mesHasta;
    mesHasta = t;
  }
  const iDesde = mesAIndice(mesDesde);
  const iHasta = mesAIndice(mesHasta);
  const meses = Math.max(1, iHasta - iDesde + 1);
  const mesesActuales: string[] = [];
  for (let i = iDesde; i <= iHasta; i++) mesesActuales.push(indiceAMes(i));
  const mesesAnteriores: string[] = [];
  for (let i = iDesde - meses; i < iDesde; i++) mesesAnteriores.push(indiceAMes(i));
  return {
    mesDesde,
    mesHasta,
    meses,
    anteriorDesdeMes: mesesAnteriores[0],
    anteriorHastaMes: mesesAnteriores[mesesAnteriores.length - 1],
    mesesActuales,
    mesesAnteriores,
  };
}

/** Mes del extracto: `period_label` válido; si no, `period_start`/`period_end`. */
export function mesDelExtracto(e: {
  periodLabel?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
}): string | null {
  const label = String(e.periodLabel ?? "").trim();
  if (MES_RE.test(label)) return label;
  for (const fecha of [e.periodStart, e.periodEnd]) {
    const m = String(fecha ?? "").slice(0, 7);
    if (MES_RE.test(m)) return m;
  }
  return null;
}

// ── Entradas crudas ─────────────────────────────────────────────

export type LineaExtractoCruda = {
  id: string;
  statementId: string;
  lineDate: string;
  description: string;
  reference?: string | null;
  direction: LineDirection;
  amount: number;
  status: LineStatus;
  matchedEntryId?: string | null;
  matchedEntryCode?: string | null;
  matchConfidence?: MatchConfidence | null;
  note?: string | null;
  reconciledAt?: string | null;
};

export type ExtractoConciliacionCrudo = {
  id: string;
  accountId: string;
  periodLabel: string;
  periodStart?: string | null;
  periodEnd?: string | null;
  bankName?: string | null;
  statementRef?: string | null;
  openingBalance: number;
  closingBalance: number;
  currency?: string | null;
  status: StatementStatus;
  lines: readonly LineaExtractoCruda[];
};

export type ConciliacionInput = {
  filtros: FiltrosConciliacion;
  cuentas: readonly CuentaConciliacion[];
  extractos: readonly ExtractoConciliacionCrudo[];
  /** true cuando las tablas del módulo de conciliación no están disponibles. */
  moduloNoDisponible?: boolean;
  /** true cuando la consulta no pudo resolver el código de asiento (degradación conocida). */
  codigosAsientoNoDisponibles?: boolean;
  /** true cuando la consulta no pudo resolver el código/nombre de la cuenta (degradación conocida). */
  cuentasNoDisponibles?: boolean;
};

// ── Resultado ───────────────────────────────────────────────────

export type GrupoEstadoConciliacion = "conciliado" | "pendiente" | "ignorado";

export function grupoEstadoConciliacion(status: LineStatus): GrupoEstadoConciliacion {
  if (status === "matched" || status === "manual") return "conciliado";
  if (status === "ignored") return "ignorado";
  return "pendiente";
}

export function etiquetaGrupoConciliacion(g: GrupoEstadoConciliacion): string {
  if (g === "conciliado") return "Conciliado";
  if (g === "ignorado") return "Ignorado";
  return "Pendiente";
}

export type MovimientoConciliacion = {
  id: string;
  statementId: string;
  lineDate: string;
  description: string;
  reference: string | null;
  direction: LineDirection;
  directionLabel: string;
  amountUsd: number;
  status: LineStatus;
  statusLabel: string;
  grupo: GrupoEstadoConciliacion;
  grupoLabel: string;
  matchedEntryId: string | null;
  matchedEntryCode: string | null;
  note: string | null;
  reconciledAt: string | null;
  /** Drill-down al extracto/movimiento en Contabilidad › Conciliación. */
  hrefMovimiento: string;
  /** Drill-down al asiento; null si el movimiento no tiene asiento ligado. */
  hrefAsiento: string | null;
};

export type ResumenMovimientosConciliacion = {
  extractos: number;
  movimientos: number;
  creditosUsd: number;
  debitosUsd: number;
  conciliados: number;
  conciliadosCreditosUsd: number;
  conciliadosDebitosUsd: number;
  pendientes: number;
  pendientesCreditosUsd: number;
  pendientesDebitosUsd: number;
  ignorados: number;
  ignoradosCreditosUsd: number;
  ignoradosDebitosUsd: number;
  /** Σ cierre declarado − saldo conciliado de los extractos del conjunto. */
  diferenciaContraExtractoUsd: number;
  /** Σ diferencia de tira de saldos (cierre declarado − esperado) de los extractos. */
  tiraDiferenciaUsd: number;
  conciliadosPct: number;
};

export type ExtractoConciliacionResumen = {
  id: string;
  cuentaId: string;
  periodLabel: string;
  periodMes: string;
  periodStart: string | null;
  periodEnd: string | null;
  bankName: string | null;
  statementRef: string | null;
  currency: string;
  status: StatementStatus;
  statusLabel: string;
  openingBalanceUsd: number;
  closingBalanceUsd: number;
  totalCreditosUsd: number;
  totalDebitosUsd: number;
  expectedClosingUsd: number;
  tiraSaldosDiferenciaUsd: number;
  tiraSaldosCuadra: boolean;
  saldoConciliadoUsd: number;
  diferenciaContraExtractoUsd: number;
  conciliado: boolean;
  pendientesNetoUsd: number;
  ignoradosNetoUsd: number;
  /** Identidad de verificación: diferencia − (tira + pendientes + ignorados). Debe ser 0. */
  verificacionDiferenciaUsd: number;
  kpis: StatementKpis;
  resumen: ResumenMovimientosConciliacion;
  movimientos: MovimientoConciliacion[];
  advertencias: string[];
};

export type VariacionesConciliacion = {
  movimientos: Variacion;
  conciliados: Variacion;
  pendientes: Variacion;
  ignorados: Variacion;
  creditos: Variacion;
  debitos: Variacion;
  diferenciaContraExtracto: Variacion;
};

export type CuentaConciliacionResumen = {
  cuenta: CuentaConciliacion;
  extractos: ExtractoConciliacionResumen[];
  actual: ResumenMovimientosConciliacion;
  anterior: ResumenMovimientosConciliacion;
  variaciones: VariacionesConciliacion;
  conciliado: boolean;
  todoConciliado: boolean;
};

export type ExtractoExcluido = {
  id: string;
  cuentaId: string;
  cuentaCode: string;
  cuentaName: string;
  periodLabel: string;
  periodMes: string;
  currency: string;
  closingBalance: number;
  motivo: string;
};

export type ConciliacionBancariaReporte = {
  titulo: string;
  filtros: FiltrosConciliacion;
  periodo: PeriodoConciliacion;
  cuentaFiltro: CuentaConciliacion | null;
  cuentas: CuentaConciliacionResumen[];
  totales: ResumenMovimientosConciliacion;
  anterior: ResumenMovimientosConciliacion;
  variaciones: VariacionesConciliacion;
  totalesConciliado: boolean;
  totalesTodoConciliado: boolean;
  excluidosNoUsd: ExtractoExcluido[];
  extractosSinPeriodo: number;
  sinExtractos: boolean;
  cuentaFiltradaNoEncontrada: boolean;
  moduloNoDisponible: boolean;
  advertencias: string[];
  notaBase: string;
};

// ── Aritmética en centavos ──────────────────────────────────────

function aCentavos(n: unknown): number {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v * 100) : 0;
}

function deCentavos(c: number): number {
  return round2(c / 100);
}

function monto(n: number): number {
  return round2(n);
}

type Acumulador = {
  extractos: number;
  movimientos: number;
  creditosC: number;
  debitosC: number;
  conciliados: number;
  conciliadosCredC: number;
  conciliadosDebC: number;
  pendientes: number;
  pendientesCredC: number;
  pendientesDebC: number;
  ignorados: number;
  ignoradosCredC: number;
  ignoradosDebC: number;
  diferenciaContraExtractoC: number;
  tiraDiferenciaC: number;
};

function nuevoAcumulador(): Acumulador {
  return {
    extractos: 0,
    movimientos: 0,
    creditosC: 0,
    debitosC: 0,
    conciliados: 0,
    conciliadosCredC: 0,
    conciliadosDebC: 0,
    pendientes: 0,
    pendientesCredC: 0,
    pendientesDebC: 0,
    ignorados: 0,
    ignoradosCredC: 0,
    ignoradosDebC: 0,
    diferenciaContraExtractoC: 0,
    tiraDiferenciaC: 0,
  };
}

function acumuladorVacíoResumen(): ResumenMovimientosConciliacion {
  return {
    extractos: 0,
    movimientos: 0,
    creditosUsd: 0,
    debitosUsd: 0,
    conciliados: 0,
    conciliadosCreditosUsd: 0,
    conciliadosDebitosUsd: 0,
    pendientes: 0,
    pendientesCreditosUsd: 0,
    pendientesDebitosUsd: 0,
    ignorados: 0,
    ignoradosCreditosUsd: 0,
    ignoradosDebitosUsd: 0,
    diferenciaContraExtractoUsd: 0,
    tiraDiferenciaUsd: 0,
    conciliadosPct: 0,
  };
}

function aResumen(a: Acumulador): ResumenMovimientosConciliacion {
  return {
    extractos: a.extractos,
    movimientos: a.movimientos,
    creditosUsd: deCentavos(a.creditosC),
    debitosUsd: deCentavos(a.debitosC),
    conciliados: a.conciliados,
    conciliadosCreditosUsd: deCentavos(a.conciliadosCredC),
    conciliadosDebitosUsd: deCentavos(a.conciliadosDebC),
    pendientes: a.pendientes,
    pendientesCreditosUsd: deCentavos(a.pendientesCredC),
    pendientesDebitosUsd: deCentavos(a.pendientesDebC),
    ignorados: a.ignorados,
    ignoradosCreditosUsd: deCentavos(a.ignoradosCredC),
    ignoradosDebitosUsd: deCentavos(a.ignoradosDebC),
    diferenciaContraExtractoUsd: deCentavos(a.diferenciaContraExtractoC),
    tiraDiferenciaUsd: deCentavos(a.tiraDiferenciaC),
    conciliadosPct:
      a.movimientos > 0 ? Math.round((a.conciliados / a.movimientos) * 100) : 0,
  };
}

function acumularResumen(a: Acumulador, r: ResumenMovimientosConciliacion): void {
  a.extractos += r.extractos;
  a.movimientos += r.movimientos;
  a.creditosC += aCentavos(r.creditosUsd);
  a.debitosC += aCentavos(r.debitosUsd);
  a.conciliados += r.conciliados;
  a.conciliadosCredC += aCentavos(r.conciliadosCreditosUsd);
  a.conciliadosDebC += aCentavos(r.conciliadosDebitosUsd);
  a.pendientes += r.pendientes;
  a.pendientesCredC += aCentavos(r.pendientesCreditosUsd);
  a.pendientesDebC += aCentavos(r.pendientesDebitosUsd);
  a.ignorados += r.ignorados;
  a.ignoradosCredC += aCentavos(r.ignoradosCreditosUsd);
  a.ignoradosDebC += aCentavos(r.ignoradosDebitosUsd);
  a.diferenciaContraExtractoC += aCentavos(r.diferenciaContraExtractoUsd);
  a.tiraDiferenciaC += aCentavos(r.tiraDiferenciaUsd);
}

function variaciones(
  actual: ResumenMovimientosConciliacion,
  anterior: ResumenMovimientosConciliacion,
): VariacionesConciliacion {
  return {
    movimientos: variacion(actual.movimientos, anterior.movimientos),
    conciliados: variacion(actual.conciliados, anterior.conciliados),
    pendientes: variacion(actual.pendientes, anterior.pendientes),
    ignorados: variacion(actual.ignorados, anterior.ignorados),
    creditos: variacion(actual.creditosUsd, anterior.creditosUsd),
    debitos: variacion(actual.debitosUsd, anterior.debitosUsd),
    diferenciaContraExtracto: variacion(
      actual.diferenciaContraExtractoUsd,
      anterior.diferenciaContraExtractoUsd,
    ),
  };
}

function fmt(
  valorUsd: number,
  filtros: FiltrosConciliacion,
): string {
  return formatearMontoReporte(valorUsd, filtros.moneda, filtros.tasa);
}

// ── Resumen de un extracto ──────────────────────────────────────

type ResumenExtractoCalculado = {
  resumen: ResumenMovimientosConciliacion;
  tiraSaldos: {
    totalCredit: number;
    totalDebit: number;
    expectedClosing: number;
    difference: number;
    balanced: boolean;
  };
  saldoConciliadoUsd: number;
  diferenciaContraExtractoUsd: number;
  conciliado: boolean;
  pendientesNetoUsd: number;
  ignoradosNetoUsd: number;
  verificacionDiferenciaUsd: number;
  kpis: StatementKpis;
  movimientos: MovimientoConciliacion[];
  advertencias: string[];
};

function calcularExtracto(
  e: ExtractoConciliacionCrudo,
  cuenta: CuentaConciliacion,
  filtros: FiltrosConciliacion,
): ResumenExtractoCalculado {
  const lineas = [...(e.lines ?? [])].sort((a, b) => {
    if (a.lineDate !== b.lineDate) return a.lineDate < b.lineDate ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  let creditosC = 0;
  let debitosC = 0;
  let conciliados = 0;
  let conciliadosCredC = 0;
  let conciliadosDebC = 0;
  let pendientes = 0;
  let pendientesCredC = 0;
  let pendientesDebC = 0;
  let ignorados = 0;
  let ignoradosCredC = 0;
  let ignoradosDebC = 0;
  let matchedSinAsiento = 0;

  const movimientos: MovimientoConciliacion[] = [];
  for (const l of lineas) {
    const amtC = Math.max(0, aCentavos(l.amount));
    const esCredito = l.direction === "credit";
    if (esCredito) creditosC += amtC;
    else debitosC += amtC;
    const grupo = grupoEstadoConciliacion(l.status);
    if (grupo === "conciliado") {
      if (l.status === "matched" && !l.matchedEntryId) matchedSinAsiento += 1;
      conciliados += 1;
      if (esCredito) conciliadosCredC += amtC;
      else conciliadosDebC += amtC;
    } else if (grupo === "ignorado") {
      ignorados += 1;
      if (esCredito) ignoradosCredC += amtC;
      else ignoradosDebC += amtC;
    } else {
      pendientes += 1;
      if (esCredito) pendientesCredC += amtC;
      else pendientesDebC += amtC;
    }
    movimientos.push({
      id: l.id,
      statementId: e.id,
      lineDate: l.lineDate,
      description: l.description,
      reference: l.reference ?? null,
      direction: l.direction,
      directionLabel: lineDirectionLabel(l.direction),
      amountUsd: deCentavos(amtC),
      status: l.status,
      statusLabel: lineStatusLabel(l.status),
      grupo,
      grupoLabel: etiquetaGrupoConciliacion(grupo),
      matchedEntryId: l.matchedEntryId ?? null,
      matchedEntryCode: l.matchedEntryCode ?? null,
      note: l.note ?? null,
      reconciledAt: l.reconciledAt ?? null,
      hrefMovimiento: hrefExtractoConciliacion(e.id),
      hrefAsiento: l.matchedEntryId
        ? hrefAsientoConciliacion(l.matchedEntryId, filtros)
        : null,
    });
  }

  const openingC = aCentavos(e.openingBalance);
  const closingC = aCentavos(e.closingBalance);

  // Reutiliza la tira de saldos del módulo de conciliación existente.
  const tiraSaldos = computeStatementBalance(
    e.openingBalance,
    e.closingBalance,
    lineas.map((l) => ({ direction: l.direction, amount: l.amount })),
  );
  const kpis = computeStatementKpis(lineas.map((l) => ({ status: l.status })));

  const saldoConciliadoC = openingC + conciliadosCredC - conciliadosDebC;
  const diferenciaC = closingC - saldoConciliadoC;
  const pendientesNetoC = pendientesCredC - pendientesDebC;
  const ignoradosNetoC = ignoradosCredC - ignoradosDebC;
  const tiraDiferenciaC = closingC - (openingC + creditosC - debitosC);
  const verificacionC =
    diferenciaC - (tiraDiferenciaC + pendientesNetoC + ignoradosNetoC);

  const resumen: ResumenMovimientosConciliacion = {
    extractos: 1,
    movimientos: lineas.length,
    creditosUsd: deCentavos(creditosC),
    debitosUsd: deCentavos(debitosC),
    conciliados,
    conciliadosCreditosUsd: deCentavos(conciliadosCredC),
    conciliadosDebitosUsd: deCentavos(conciliadosDebC),
    pendientes,
    pendientesCreditosUsd: deCentavos(pendientesCredC),
    pendientesDebitosUsd: deCentavos(pendientesDebC),
    ignorados,
    ignoradosCreditosUsd: deCentavos(ignoradosCredC),
    ignoradosDebitosUsd: deCentavos(ignoradosDebC),
    diferenciaContraExtractoUsd: deCentavos(diferenciaC),
    tiraDiferenciaUsd: deCentavos(tiraDiferenciaC),
    conciliadosPct:
      lineas.length > 0 ? Math.round((conciliados / lineas.length) * 100) : 0,
  };

  const advertencias: string[] = [];
  const ref = `Extracto ${e.periodLabel} · ${cuenta.code} ${cuenta.name}`;
  const diferencia = deCentavos(diferenciaC);
  // Un extracto solo está conciliado si la diferencia contra el extracto es 0
  // Y su tira de saldos cuadra: un descuadre de apertura + movimientos no
  // puede quedar oculto aunque la diferencia neta dé 0.
  const conciliado = Math.abs(diferencia) < 0.005 && tiraSaldos.balanced;
  if (Math.abs(diferencia) >= 0.005) {
    advertencias.push(
      `${ref}: diferencia contra el extracto de ${fmt(Math.abs(diferencia), filtros)} (cierre declarado ${fmt(e.closingBalance, filtros)} vs. saldo conciliado ${fmt(deCentavos(saldoConciliadoC), filtros)}).`,
    );
  }
  if (!tiraSaldos.balanced) {
    advertencias.push(
      `${ref}: la tira de saldos no cuadra; el cierre declarado difiere de apertura + movimientos en ${fmt(Math.abs(tiraSaldos.difference), filtros)} (esperado ${fmt(tiraSaldos.expectedClosing, filtros)}, declarado ${fmt(e.closingBalance, filtros)}).`,
    );
  }
  if (e.status === "reconciled" && (!conciliado || pendientes > 0)) {
    const hayDiferencia = Math.abs(diferencia) >= 0.005;
    const motivos: string[] = [];
    if (pendientes > 0) motivos.push(`tiene ${pendientes} movimiento(s) pendiente(s)`);
    if (!tiraSaldos.balanced) motivos.push("mantiene la tira de saldos descuadrada");
    if (hayDiferencia) motivos.push("mantiene una diferencia contra el extracto");
    if (motivos.length === 0) motivos.push("no está conciliado");
    advertencias.push(`${ref}: está marcado como Conciliado pero ${motivos.join(" y ")}.`);
  }
  if (matchedSinAsiento > 0) {
    advertencias.push(
      `${ref}: ${matchedSinAsiento} movimiento(s) marcados como conciliados (matched) no tienen asiento vinculado.`,
    );
  }

  return {
    resumen,
    tiraSaldos,
    saldoConciliadoUsd: deCentavos(saldoConciliadoC),
    diferenciaContraExtractoUsd: diferencia,
    conciliado,
    pendientesNetoUsd: deCentavos(pendientesNetoC),
    ignoradosNetoUsd: deCentavos(ignoradosNetoC),
    verificacionDiferenciaUsd: deCentavos(verificacionC),
    kpis,
    movimientos,
    advertencias,
  };
}

function resumirExtractoParaAnterior(
  e: ExtractoConciliacionCrudo,
): ResumenMovimientosConciliacion {
  const lineas = e.lines ?? [];
  let creditosC = 0;
  let debitosC = 0;
  let conciliados = 0;
  let conciliadosCredC = 0;
  let conciliadosDebC = 0;
  let pendientes = 0;
  let pendientesCredC = 0;
  let pendientesDebC = 0;
  let ignorados = 0;
  let ignoradosCredC = 0;
  let ignoradosDebC = 0;
  for (const l of lineas) {
    const amtC = Math.max(0, aCentavos(l.amount));
    const esCredito = l.direction === "credit";
    if (esCredito) creditosC += amtC;
    else debitosC += amtC;
    const grupo = grupoEstadoConciliacion(l.status);
    if (grupo === "conciliado") {
      conciliados += 1;
      if (esCredito) conciliadosCredC += amtC;
      else conciliadosDebC += amtC;
    } else if (grupo === "ignorado") {
      ignorados += 1;
      if (esCredito) ignoradosCredC += amtC;
      else ignoradosDebC += amtC;
    } else {
      pendientes += 1;
      if (esCredito) pendientesCredC += amtC;
      else pendientesDebC += amtC;
    }
  }
  const openingC = aCentavos(e.openingBalance);
  const closingC = aCentavos(e.closingBalance);
  const saldoConciliadoC = openingC + conciliadosCredC - conciliadosDebC;
  const diferenciaC = closingC - saldoConciliadoC;
  const tiraDiferenciaC = closingC - (openingC + creditosC - debitosC);
  return {
    extractos: 1,
    movimientos: lineas.length,
    creditosUsd: deCentavos(creditosC),
    debitosUsd: deCentavos(debitosC),
    conciliados,
    conciliadosCreditosUsd: deCentavos(conciliadosCredC),
    conciliadosDebitosUsd: deCentavos(conciliadosDebC),
    pendientes,
    pendientesCreditosUsd: deCentavos(pendientesCredC),
    pendientesDebitosUsd: deCentavos(pendientesDebC),
    ignorados,
    ignoradosCreditosUsd: deCentavos(ignoradosCredC),
    ignoradosDebitosUsd: deCentavos(ignoradosDebC),
    diferenciaContraExtractoUsd: deCentavos(diferenciaC),
    tiraDiferenciaUsd: deCentavos(tiraDiferenciaC),
    conciliadosPct:
      lineas.length > 0 ? Math.round((conciliados / lineas.length) * 100) : 0,
  };
}

function cuentaSintetica(id: string): CuentaConciliacion {
  return { id, code: "—", name: "Cuenta no encontrada" };
}

// ── Cálculo principal ───────────────────────────────────────────

export function calcularConciliacionBancaria(
  input: ConciliacionInput,
): ConciliacionBancariaReporte {
  const filtros = input.filtros;
  const periodo = calcularPeriodoConciliacion(filtros);
  const mesesActuales = new Set(periodo.mesesActuales);
  const mesesAnteriores = new Set(periodo.mesesAnteriores);

  const base: ConciliacionBancariaReporte = {
    titulo: TITULO_CONCILIACION,
    filtros,
    periodo,
    cuentaFiltro: null,
    cuentas: [],
    totales: acumuladorVacíoResumen(),
    anterior: acumuladorVacíoResumen(),
    variaciones: variaciones(acumuladorVacíoResumen(), acumuladorVacíoResumen()),
    totalesConciliado: false,
    totalesTodoConciliado: false,
    excluidosNoUsd: [],
    extractosSinPeriodo: 0,
    sinExtractos: false,
    cuentaFiltradaNoEncontrada: false,
    moduloNoDisponible: Boolean(input.moduloNoDisponible),
    advertencias: [],
    notaBase: NOTA_BASE_CONCILIACION,
  };

  if (input.moduloNoDisponible) {
    return {
      ...base,
      sinExtractos: true,
      advertencias: [
        "El módulo de conciliación bancaria (extractos bancarios) no está disponible en este entorno.",
      ],
    };
  }

  const cuentasPorId = new Map<string, CuentaConciliacion>();
  for (const c of input.cuentas ?? []) if (!cuentasPorId.has(c.id)) cuentasPorId.set(c.id, c);

  const cuentaFiltro = buscarCuentaConciliacion(input.cuentas ?? [], filtros.cuenta);
  if (filtros.cuenta && !cuentaFiltro) {
    return {
      ...base,
      cuentaFiltradaNoEncontrada: true,
      sinExtractos: true,
      advertencias: [
        `La cuenta filtrada (${filtros.cuenta}) no existe o no tiene extractos bancarios cargados.`,
      ],
    };
  }

  const advertencias: string[] = [];
  const excluidosNoUsd: ExtractoExcluido[] = [];
  let extractosSinPeriodo = 0;
  let extractosMonedaDistintaAnterior = 0;
  let totalExtractosActuales = 0;
  let extractosUsdActuales = 0;
  let todosExtractosConciliados = true;
  const cuentasAusentes = new Set<string>();

  const actualPorCuenta = new Map<string, ExtractoConciliacionResumen[]>();
  const acumActualPorCuenta = new Map<string, Acumulador>();
  const acumAnteriorPorCuenta = new Map<string, Acumulador>();
  const acumActualTotal = nuevoAcumulador();
  const acumAnteriorTotal = nuevoAcumulador();

  const resolverCuenta = (accountId: string): CuentaConciliacion => {
    const encontrada = cuentasPorId.get(accountId);
    if (encontrada) return encontrada;
    cuentasAusentes.add(accountId);
    return cuentaSintetica(accountId);
  };

  for (const e of input.extractos ?? []) {
    if (filtros.cuenta && cuentaFiltro && e.accountId !== cuentaFiltro.id) continue;
    const mes = mesDelExtracto(e);
    if (!mes) {
      extractosSinPeriodo += 1;
      continue;
    }
    const enActual = mesesActuales.has(mes);
    const enAnterior = mesesAnteriores.has(mes);
    if (!enActual && !enAnterior) continue;

    const cuenta = resolverCuenta(e.accountId);
    const monedaExtracto = String(e.currency ?? "USD").trim().toUpperCase() || "USD";

    if (monedaExtracto !== "USD") {
      if (enActual) {
        excluidosNoUsd.push({
          id: e.id,
          cuentaId: cuenta.id,
          cuentaCode: cuenta.code,
          cuentaName: cuenta.name,
          periodLabel: e.periodLabel,
          periodMes: mes,
          currency: monedaExtracto,
          closingBalance: monto(e.closingBalance),
          motivo:
            "Extracto en moneda distinta de USD sin tasa guardada; fuera de los totales en USD.",
        });
        totalExtractosActuales += 1;
      } else {
        extractosMonedaDistintaAnterior += 1;
      }
      continue;
    }

    if (enActual) {
      totalExtractosActuales += 1;
      const calc = calcularExtracto(e, cuenta, filtros);
      extractosUsdActuales += 1;
      if (!calc.conciliado) todosExtractosConciliados = false;
      const resumenExtracto: ExtractoConciliacionResumen = {
        id: e.id,
        cuentaId: e.accountId,
        periodLabel: e.periodLabel,
        periodMes: mes,
        periodStart: e.periodStart ?? null,
        periodEnd: e.periodEnd ?? null,
        bankName: e.bankName ?? null,
        statementRef: e.statementRef ?? null,
        currency: monedaExtracto,
        status: e.status,
        statusLabel: statementStatusLabel(e.status),
        openingBalanceUsd: monto(e.openingBalance),
        closingBalanceUsd: monto(e.closingBalance),
        totalCreditosUsd: monto(calc.tiraSaldos.totalCredit),
        totalDebitosUsd: monto(calc.tiraSaldos.totalDebit),
        expectedClosingUsd: monto(calc.tiraSaldos.expectedClosing),
        tiraSaldosDiferenciaUsd: monto(calc.tiraSaldos.difference),
        tiraSaldosCuadra: calc.tiraSaldos.balanced,
        saldoConciliadoUsd: calc.saldoConciliadoUsd,
        diferenciaContraExtractoUsd: calc.diferenciaContraExtractoUsd,
        conciliado: calc.conciliado,
        pendientesNetoUsd: calc.pendientesNetoUsd,
        ignoradosNetoUsd: calc.ignoradosNetoUsd,
        verificacionDiferenciaUsd: calc.verificacionDiferenciaUsd,
        kpis: calc.kpis,
        resumen: calc.resumen,
        movimientos: calc.movimientos,
        advertencias: calc.advertencias,
      };
      advertencias.push(...calc.advertencias);
      const lista = actualPorCuenta.get(cuenta.id) ?? [];
      lista.push(resumenExtracto);
      actualPorCuenta.set(cuenta.id, lista);
      const acumCta = acumActualPorCuenta.get(cuenta.id) ?? nuevoAcumulador();
      acumularResumen(acumCta, calc.resumen);
      acumActualPorCuenta.set(cuenta.id, acumCta);
      acumularResumen(acumActualTotal, calc.resumen);
    } else {
      const resumenAnterior = resumirExtractoParaAnterior(e);
      const acumCta = acumAnteriorPorCuenta.get(cuenta.id) ?? nuevoAcumulador();
      acumularResumen(acumCta, resumenAnterior);
      acumAnteriorPorCuenta.set(cuenta.id, acumCta);
      acumularResumen(acumAnteriorTotal, resumenAnterior);
    }
  }

  // Agrupa por cuenta (incluye cuentas con solo período anterior para que el
  // comparativo y los totales sumen exactamente igual).
  const idsCuentas = new Set<string>([
    ...actualPorCuenta.keys(),
    ...acumAnteriorPorCuenta.keys(),
  ]);
  const grupos: CuentaConciliacionResumen[] = [];
  for (const id of idsCuentas) {
    const cuenta = resolverCuenta(id);
    const extractos = (actualPorCuenta.get(id) ?? []).sort((a, b) => {
      if (a.periodMes !== b.periodMes) return a.periodMes < b.periodMes ? -1 : 1;
      const bancoA = a.bankName ?? "";
      const bancoB = b.bankName ?? "";
      return bancoA.localeCompare(bancoB);
    });
    const actual = aResumen(acumActualPorCuenta.get(id) ?? nuevoAcumulador());
    const anterior = aResumen(acumAnteriorPorCuenta.get(id) ?? nuevoAcumulador());
    const conciliado = extractos.length > 0 && extractos.every((e) => e.conciliado);
    grupos.push({
      cuenta,
      extractos,
      actual,
      anterior,
      variaciones: variaciones(actual, anterior),
      conciliado,
      todoConciliado: conciliado && actual.pendientes === 0,
    });
  }
  grupos.sort(
    (a, b) =>
      compareCodes(a.cuenta.code, b.cuenta.code) ||
      a.cuenta.name.localeCompare(b.cuenta.name) ||
      a.cuenta.id.localeCompare(b.cuenta.id),
  );

  const totales = aResumen(acumActualTotal);
  const anterior = aResumen(acumAnteriorTotal);
  const excluidosOrdenados = [...excluidosNoUsd].sort((a, b) => {
    if (a.periodMes !== b.periodMes) return a.periodMes < b.periodMes ? -1 : 1;
    return a.cuentaCode.localeCompare(b.cuentaCode);
  });

  const avisosGlobales: string[] = [];
  if (input.cuentasNoDisponibles) {
    avisosGlobales.push(
      "No se pudo resolver el código y nombre de las cuentas (degradación conocida); se muestran por identificador.",
    );
  }
  if (cuentasAusentes.size > 0 && !input.cuentasNoDisponibles) {
    avisosGlobales.push(
      `${cuentasAusentes.size} cuenta(s) referenciadas por extractos no están en el plan de cuentas visible; se muestran como «Cuenta no encontrada».`,
    );
  }
  if (extractosSinPeriodo > 0) {
    avisosGlobales.push(
      `${extractosSinPeriodo} extracto(s) sin período válido (YYYY-MM) no se pudieron ubicar en el rango seleccionado.`,
    );
  }
  if (excluidosOrdenados.length > 0) {
    avisosGlobales.push(
      `Hay ${excluidosOrdenados.length} extracto(s) en moneda distinta de USD sin tasa guardada; quedan fuera de los totales en USD y se listan aparte.`,
    );
  }
  if (extractosMonedaDistintaAnterior > 0) {
    avisosGlobales.push(
      `${extractosMonedaDistintaAnterior} extracto(s) del período anterior están en moneda distinta de USD y quedaron fuera del comparativo.`,
    );
  }
  if (input.codigosAsientoNoDisponibles) {
    avisosGlobales.push(
      "No se pudo resolver el código del asiento vinculado (degradación conocida); los movimientos muestran el enlace al asiento pero no su código.",
    );
  }

  const sinExtractos = totalExtractosActuales === 0;
  // El total solo está conciliado si TODOS los extractos en USD cuadran
  // (diferencia 0 y tira de saldos cuadrada). Diferencias que se compensan
  // entre extractos no pueden dejar el total en verde.
  const totalesConciliado =
    extractosUsdActuales > 0 && todosExtractosConciliados && totales.extractos > 0;
  const totalesTodoConciliado = totalesConciliado && totales.pendientes === 0;

  return {
    ...base,
    cuentaFiltro,
    cuentas: grupos,
    totales,
    anterior,
    variaciones: variaciones(totales, anterior),
    totalesConciliado,
    totalesTodoConciliado,
    excluidosNoUsd: excluidosOrdenados,
    extractosSinPeriodo,
    sinExtractos,
    advertencias: [...avisosGlobales, ...advertencias],
  };
}
