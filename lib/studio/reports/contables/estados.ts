/**
 * SDD-0748 · Módulo Reportes Fase 2A — motor puro de estados financieros.
 *
 * Un solo cálculo por reporte, consumido por la pantalla, el CSV y el PDF:
 *  - Estado de resultados del período por cuenta con jerarquía padre-hijo,
 *    comparativo contra el período anterior y control de la cifra oficial de
 *    ingreso contra la cuenta 4.5.
 *  - Balance general a una fecha con Activo, Pasivo, Patrimonio y Resultado
 *    acumulado (sin cierre contra 3.4), verificación A = P + PT + R y
 *    comparativo contra el corte anterior.
 *  - Balance de comprobación al corte por cuenta con Debe, Haber, saldo deudor
 *    y saldo acreedor, totales, cuadre y comparativo opcional.
 *
 * Sin Supabase, sin React y sin `"use client"`. Las fechas, cuentas y saldos
 * llegan por argumento para que las pruebas sean determinísticas. Reutiliza
 * `profitAndLoss`, `balanceSheet` y `balanceDeComprobacion`; no inventa tasas,
 * cierres ni porcentajes cuando la base anterior es cero.
 */

import {
  ACCT_TYPE_LABEL,
  compareCodes,
  normalSide,
  parentCode,
  type Account,
  type AcctType,
} from "@/lib/studio/account-types";
import type { AccountBalanceMap } from "@/lib/studio/account-queries";
import { isCalendarDate } from "@/lib/shared/fechas-caracas";
import { tasaValida } from "@/lib/shared/fx";
import {
  balanceSheet,
  profitAndLoss,
  type BalanceSheet,
  type ProfitAndLoss,
} from "../../accounting/reports";
import {
  balanceDeComprobacion,
  type BalanceComprobacion,
  type FilaComprobacion,
} from "../../accounting/libro-control";
import {
  describirIngreso,
  ETIQUETA_ESTADO_INGRESO,
  notaDelMayorMezclado,
  type DescripcionIngreso,
  type EstadoDelIngreso,
  type IngresoPeriodo,
} from "../../accounting/ingreso-periodo";
import {
  formatearMontoReporte,
  rangoAnterior,
  round2,
  sumarDias,
  variacion,
  type MonedaReporte,
  type RangoFechas,
  type Variacion,
} from "./types";

/** Mínimo que necesita un reporte de estados de cada cuenta. */
export type CuentaEstado = Pick<Account, "id" | "code" | "name" | "type"> & {
  is_postable?: boolean;
};

export const ETIQUETA_RESULTADO_ACUMULADO =
  "Resultado acumulado (sin cierre contra 3.4)";

// ── Filtros ─────────────────────────────────────────────────────

export type FiltrosPeriodo = {
  /** YYYY-MM-DD, inclusive. */
  desde: string;
  /** YYYY-MM-DD, inclusive. */
  hasta: string;
  moneda: MonedaReporte;
  /** Unidades de la moneda elegida por 1 USD. Obligatoria si moneda != USD. */
  tasa: number | null;
};

export type FiltrosBalance = {
  /** Fecha de corte (YYYY-MM-DD). */
  corte: string;
  /** Corte anterior para comparar (YYYY-MM-DD, anterior al corte). */
  corteAnterior: string;
  moneda: MonedaReporte;
  tasa: number | null;
};

export type FiltrosComprobacion = {
  corte: string;
  /** Corte a comparar (opcional, YYYY-MM-DD, anterior al corte). */
  comparar: string | null;
  moneda: MonedaReporte;
  tasa: number | null;
};

export type FiltrosCuenta = {
  cuentaId: string;
  /** null = desde el primer asiento hasta `hasta`. */
  desde: string | null;
  hasta: string;
  moneda: MonedaReporte;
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
    const parsed = tasaRaw == null || tasaRaw === "" ? null : Number(tasaRaw.replace(",", "."));
    const valida = tasaValida(parsed);
    if (valida === null) {
      errores.push(`Indica una tasa explícita mayor que 0 para mostrar el reporte en ${moneda}.`);
    } else {
      tasa = valida;
    }
  }
  return { moneda, tasa };
}

function hoyValido(hoy: string): string {
  return isCalendarDate(hoy) ? hoy : "2026-01-01";
}

/** Último día del mes anterior a la fecha (YYYY-MM-DD). */
export function finMesAnterior(fecha: string): string {
  return sumarDias(`${fecha.slice(0, 7)}-01`, -1);
}

/**
 * Filtros del estado de resultados: rango `desde`/`hasta` validado y moneda.
 * Sin fechas usa el mes en curso; con una fecha inválida o rango invertido
 * devuelve el error para que la pantalla no calcule nada.
 */
export function parseFiltrosPeriodo(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosPeriodo; errores: string[] } {
  const errores: string[] = [];
  const baseDia = hoyValido(hoy);
  const base: RangoFechas = { desde: `${baseDia.slice(0, 7)}-01`, hasta: baseDia };

  const desdeRaw = leerTexto(raw.desde);
  const hastaRaw = leerTexto(raw.hasta);
  let desde = base.desde;
  let hasta = base.hasta;

  if (desdeRaw !== undefined) {
    if (!isCalendarDate(desdeRaw)) errores.push("La fecha «desde» no es una fecha válida (AAAA-MM-DD).");
    else desde = desdeRaw;
  }
  if (hastaRaw !== undefined) {
    if (!isCalendarDate(hastaRaw)) errores.push("La fecha «hasta» no es una fecha válida (AAAA-MM-DD).");
    else hasta = hastaRaw;
  }
  if (isCalendarDate(desde) && isCalendarDate(hasta) && desde > hasta) {
    errores.push("La fecha «desde» no puede ser posterior a la fecha «hasta».");
    desde = base.desde;
    hasta = base.hasta;
  }

  const { moneda, tasa } = parseMonedaYTasa(raw, errores);
  return { filtros: { desde, hasta, moneda, tasa }, errores };
}

/**
 * Filtros del balance general: fecha de corte y corte comparativo (por defecto
 * el último día del mes anterior al corte). Ambos validados.
 */
export function parseFiltrosBalance(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosBalance; errores: string[] } {
  const errores: string[] = [];
  const baseDia = hoyValido(hoy);
  let corte = baseDia;
  const corteRaw = leerTexto(raw.corte) ?? leerTexto(raw.hasta);
  if (corteRaw !== undefined) {
    if (!isCalendarDate(corteRaw)) errores.push("La fecha de corte no es una fecha válida (AAAA-MM-DD).");
    else corte = corteRaw;
  }

  const compararRaw = leerTexto(raw.comparar);
  let corteAnterior = finMesAnterior(corte);
  if (compararRaw !== undefined && compararRaw !== "") {
    if (!isCalendarDate(compararRaw)) {
      errores.push("La fecha de comparación no es una fecha válida (AAAA-MM-DD).");
    } else if (compararRaw >= corte) {
      errores.push("El corte comparativo debe ser anterior a la fecha de corte.");
    } else {
      corteAnterior = compararRaw;
    }
  }

  const { moneda, tasa } = parseMonedaYTasa(raw, errores);
  return { filtros: { corte, corteAnterior, moneda, tasa }, errores };
}

/**
 * Filtros del balance de comprobación: corte validado y comparativo opcional
 * (`comparar`), que si viene debe ser una fecha real anterior al corte.
 */
export function parseFiltrosComprobacion(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosComprobacion; errores: string[] } {
  const errores: string[] = [];
  const baseDia = hoyValido(hoy);
  let corte = baseDia;
  const corteRaw = leerTexto(raw.corte) ?? leerTexto(raw.hasta);
  if (corteRaw !== undefined) {
    if (!isCalendarDate(corteRaw)) errores.push("La fecha de corte no es una fecha válida (AAAA-MM-DD).");
    else corte = corteRaw;
  }

  const compararRaw = leerTexto(raw.comparar);
  let comparar: string | null = null;
  if (compararRaw !== undefined && compararRaw !== "") {
    if (!isCalendarDate(compararRaw)) {
      errores.push("La fecha de comparación no es una fecha válida (AAAA-MM-DD).");
    } else if (compararRaw >= corte) {
      errores.push("El corte comparativo debe ser anterior a la fecha de corte.");
    } else {
      comparar = compararRaw;
    }
  }

  const { moneda, tasa } = parseMonedaYTasa(raw, errores);
  return { filtros: { corte, comparar, moneda, tasa }, errores };
}

/** Filtros del detalle de cuenta (drill-down al mayor de la cuenta). */
export function parseFiltrosCuenta(
  raw: Record<string, string | string[] | undefined>,
  cuentaId: string,
  hoy: string,
): { filtros: FiltrosCuenta; errores: string[] } {
  const errores: string[] = [];
  const baseDia = hoyValido(hoy);
  let hasta = baseDia;
  const hastaRaw = leerTexto(raw.hasta) ?? leerTexto(raw.corte);
  if (hastaRaw !== undefined) {
    if (!isCalendarDate(hastaRaw)) errores.push("La fecha «hasta» no es una fecha válida (AAAA-MM-DD).");
    else hasta = hastaRaw;
  }

  let desde: string | null = null;
  const desdeRaw = leerTexto(raw.desde);
  if (desdeRaw !== undefined && desdeRaw !== "") {
    if (!isCalendarDate(desdeRaw)) errores.push("La fecha «desde» no es una fecha válida (AAAA-MM-DD).");
    else desde = desdeRaw;
  }
  if (desde && isCalendarDate(hasta) && desde > hasta) {
    errores.push("La fecha «desde» no puede ser posterior a la fecha «hasta».");
    desde = null;
  }

  const { moneda, tasa } = parseMonedaYTasa(raw, errores);
  return { filtros: { cuentaId, desde, hasta, moneda, tasa }, errores };
}

// ── Consultas de URL ────────────────────────────────────────────

function ponerMoneda(
  sp: URLSearchParams,
  moneda: MonedaReporte,
  tasa: number | null,
): void {
  if (moneda !== "USD") {
    sp.set("moneda", moneda);
    if (tasa != null) sp.set("tasa", String(tasa));
  }
}

export function queryFiltrosPeriodo(f: FiltrosPeriodo): string {
  const sp = new URLSearchParams();
  sp.set("desde", f.desde);
  sp.set("hasta", f.hasta);
  ponerMoneda(sp, f.moneda, f.tasa);
  return sp.toString();
}

export function queryFiltrosBalance(f: FiltrosBalance): string {
  const sp = new URLSearchParams();
  sp.set("corte", f.corte);
  sp.set("comparar", f.corteAnterior);
  ponerMoneda(sp, f.moneda, f.tasa);
  return sp.toString();
}

export function queryFiltrosComprobacion(f: FiltrosComprobacion): string {
  const sp = new URLSearchParams();
  sp.set("corte", f.corte);
  if (f.comparar) sp.set("comparar", f.comparar);
  ponerMoneda(sp, f.moneda, f.tasa);
  return sp.toString();
}

export function queryFiltrosCuenta(f: FiltrosCuenta): string {
  const sp = new URLSearchParams();
  if (f.desde) sp.set("desde", f.desde);
  sp.set("hasta", f.hasta);
  ponerMoneda(sp, f.moneda, f.tasa);
  return sp.toString();
}

export function hrefPdfEstadoResultados(f: FiltrosPeriodo): string {
  return `/studio/reportes/estado-resultados/pdf?${queryFiltrosPeriodo(f)}`;
}

export function hrefPdfBalanceGeneral(f: FiltrosBalance): string {
  return `/studio/reportes/balance-general/pdf?${queryFiltrosBalance(f)}`;
}

export function hrefPdfBalanceComprobacion(f: FiltrosComprobacion): string {
  return `/studio/reportes/balance-comprobacion/pdf?${queryFiltrosComprobacion(f)}`;
}

export function hrefCuentaReporte(
  accountId: string,
  f: {
    desde?: string | null;
    hasta: string;
    moneda: MonedaReporte;
    tasa: number | null;
    volver?: string | null;
  },
): string {
  const sp = new URLSearchParams();
  if (f.desde) sp.set("desde", f.desde);
  sp.set("hasta", f.hasta);
  ponerMoneda(sp, f.moneda, f.tasa);
  if (f.volver) sp.set("volver", f.volver);
  return `/studio/reportes/cuenta/${encodeURIComponent(accountId)}?${sp.toString()}`;
}

// ── Jerarquía de cuentas ────────────────────────────────────────

export type FilaEstadoCuenta = {
  accountId: string;
  code: string;
  name: string;
  type: AcctType;
  tipoLabel: string;
  /** Profundidad por código (1 → 0, 1.1 → 1). */
  nivel: number;
  esGrupo: boolean;
  /** Saldo directo (propio, sin hijas) en USD. */
  montoDirectoUsd: number;
  /** Saldo con rollup de hijas en USD. */
  montoTotalUsd: number;
  /** Lo que se muestra en la columna principal: grupo → total; hoja → directo. */
  montoActualUsd: number;
  montoDirectoAnteriorUsd: number;
  montoTotalAnteriorUsd: number;
  montoAnteriorUsd: number;
  variacion: Variacion;
};

type ValoresCuenta = {
  directoDebe: number;
  directoHaber: number;
  totalDebe: number;
  totalHaber: number;
  directo: number;
  total: number;
  movimiento: boolean;
};

function valoresDeCuenta(
  cuenta: CuentaEstado,
  saldos: AccountBalanceMap,
  hijasDirectas: ReadonlyMap<string, readonly string[]>,
): ValoresCuenta {
  const propio = saldos[cuenta.id] ?? { debit: 0, credit: 0, balance: 0 };
  let debe = propio.debit;
  let haber = propio.credit;
  for (const id of hijasDirectas.get(cuenta.code) ?? []) {
    const hija = saldos[id];
    if (!hija) continue;
    debe -= hija.debit;
    haber -= hija.credit;
  }
  debe = round2(debe);
  haber = round2(haber);
  const directo =
    normalSide(cuenta.type) === "debit" ? round2(debe - haber) : round2(haber - debe);
  const total = round2(propio.balance);
  return {
    directoDebe: debe,
    directoHaber: haber,
    totalDebe: round2(propio.debit),
    totalHaber: round2(propio.credit),
    directo,
    total,
    movimiento:
      Math.abs(propio.debit) > 0.004 ||
      Math.abs(propio.credit) > 0.004,
  };
}

/**
 * Filas de un tipo de cuenta con jerarquía padre-hijo por código. Solo entran
 * cuentas con movimiento en el período/corte actual o en el comparativo. Las
 * cuentas grupo muestran su total con hijas; las hojas, su saldo directo. El
 * `montoDirectoUsd` siempre sale de restar las hijas directas al rollup para
 * no duplicar saldos (mismo patrón de `balanceDeComprobacion`).
 */
export function filasJerarquia(
  cuentas: readonly CuentaEstado[],
  saldosActual: AccountBalanceMap,
  saldosAnterior: AccountBalanceMap | null,
  tipos: readonly AcctType[],
): FilaEstadoCuenta[] {
  const delTipo = cuentas.filter((c) => tipos.includes(c.type));

  const hijasPorCodigo = new Map<string, string[]>();
  for (const c of delTipo) {
    const pc = parentCode(c.code);
    if (!pc) continue;
    const lista = hijasPorCodigo.get(pc) ?? [];
    lista.push(c.id);
    hijasPorCodigo.set(pc, lista);
  }

  const incluidas: CuentaEstado[] = [];
  const actuales = new Map<string, ValoresCuenta>();
  const anteriores = new Map<string, ValoresCuenta>();
  for (const c of delTipo) {
    const actual = valoresDeCuenta(c, saldosActual, hijasPorCodigo);
    const anterior = saldosAnterior
      ? valoresDeCuenta(c, saldosAnterior, hijasPorCodigo)
      : null;
    const tieneDato =
      actual.movimiento ||
      Math.abs(actual.directo) > 0.004 ||
      Math.abs(actual.total) > 0.004 ||
      (anterior != null &&
        (anterior.movimiento ||
          Math.abs(anterior.directo) > 0.004 ||
          Math.abs(anterior.total) > 0.004));
    if (!tieneDato) continue;
    incluidas.push(c);
    actuales.set(c.id, actual);
    if (anterior) anteriores.set(c.id, anterior);
  }

  const incluidasPorCodigo = new Map(incluidas.map((c) => [c.code, c]));
  const hijosIncluidos = new Map<string, CuentaEstado[]>();
  for (const c of incluidas) {
    const pc = parentCode(c.code);
    if (!pc) continue;
    const padre = incluidasPorCodigo.get(pc);
    if (!padre) continue;
    const lista = hijosIncluidos.get(padre.id) ?? [];
    lista.push(c);
    hijosIncluidos.set(padre.id, lista);
  }

  const raices = incluidas.filter((c) => {
    const pc = parentCode(c.code);
    return !(pc && incluidasPorCodigo.has(pc));
  });

  const salida: FilaEstadoCuenta[] = [];
  const visitar = (c: CuentaEstado) => {
    const hijos = [...(hijosIncluidos.get(c.id) ?? [])].sort((x, y) =>
      compareCodes(x.code, y.code),
    );
    const actual = actuales.get(c.id) ?? valoresDeCuenta(c, saldosActual, hijasPorCodigo);
    const anterior = anteriores.get(c.id) ?? {
      directoDebe: 0,
      directoHaber: 0,
      totalDebe: 0,
      totalHaber: 0,
      directo: 0,
      total: 0,
      movimiento: false,
    };
    const esGrupo = hijos.length > 0;
    const montoActualUsd = esGrupo ? actual.total : actual.directo;
    const montoAnteriorUsd = esGrupo ? anterior.total : anterior.directo;
    salida.push({
      accountId: c.id,
      code: c.code,
      name: c.name,
      type: c.type,
      tipoLabel: ACCT_TYPE_LABEL[c.type],
      nivel: Math.max(0, c.code.split(".").length - 1),
      esGrupo,
      montoDirectoUsd: actual.directo,
      montoTotalUsd: actual.total,
      montoActualUsd,
      montoDirectoAnteriorUsd: anterior.directo,
      montoTotalAnteriorUsd: anterior.total,
      montoAnteriorUsd,
      variacion: variacion(montoActualUsd, montoAnteriorUsd),
    });
    for (const h of hijos) visitar(h);
  };

  for (const r of [...raices].sort((x, y) => compareCodes(x.code, y.code))) {
    visitar(r);
  }
  return salida;
}

// ── Estado de resultados ────────────────────────────────────────

export type EstadoResultadosInput = {
  filtros: FiltrosPeriodo;
  cuentas: readonly CuentaEstado[];
  saldosActual: AccountBalanceMap;
  saldosAnterior: AccountBalanceMap;
  ingreso: IngresoPeriodo;
  ingresoAnterior?: IngresoPeriodo | null;
};

export type TotalesEstadoResultados = {
  ingresos: number;
  costoVentas: number;
  utilidadBruta: number;
  gastosOperativos: number;
  utilidadNeta: number;
};

export type VariacionesEstadoResultados = {
  ingresos: Variacion;
  costoVentas: Variacion;
  utilidadBruta: Variacion;
  gastosOperativos: Variacion;
  utilidadNeta: Variacion;
};

export type ControlIngresoReporte = {
  estado: EstadoDelIngreso;
  etiqueta: string;
  descripcion: DescripcionIngreso;
};

export type EstadoResultadosReporte = {
  filtros: FiltrosPeriodo;
  rango: RangoFechas;
  rangoAnterior: RangoFechas;
  ingresos: FilaEstadoCuenta[];
  costoVentas: FilaEstadoCuenta[];
  gastosOperativos: FilaEstadoCuenta[];
  totales: TotalesEstadoResultados;
  anterior: TotalesEstadoResultados;
  variaciones: VariacionesEstadoResultados;
  ingreso: IngresoPeriodo;
  ingresoAnterior: IngresoPeriodo | null;
  variacionIngresoOficial: Variacion | null;
  controlIngreso: ControlIngresoReporte;
  advertencias: string[];
};

function advertenciasDeIngreso(ingreso: IngresoPeriodo): string[] {
  const d = describirIngreso(ingreso);
  const adv: string[] = [];
  if (!ingreso.mayor) {
    adv.push("No se leyó el control del mayor contra la cuenta 4.5 para el ingreso oficial.");
  } else if (d.estado !== "cuadra") {
    const mayorEnCero = ingreso.mayor != null && !ingreso.mayor.ventasConMovimiento;
    const sufijo =
      d.estado === "sin_movimiento" ||
      (d.estado === "mayor_menor" && mayorEnCero)
        ? " El estado de resultados sale del mayor y puede estar incompleto o en cero; no reemplaza la cifra oficial."
        : " El estado de resultados sale del mayor y no reemplaza la cifra oficial.";
    adv.push(`Control del ingreso oficial contra la cuenta 4.5: ${d.diferenciaTexto ?? "revisa el control."}${sufijo}`);
  }
  const mezcla = notaDelMayorMezclado(ingreso);
  if (mezcla) adv.push(mezcla);
  if (d.avisoSinConvertir) adv.push(d.avisoSinConvertir);
  if (d.avisoTerceros) adv.push(d.avisoTerceros);
  if (d.otrosIngresosTexto) adv.push(d.otrosIngresosTexto);
  return adv;
}

/**
 * Estado de resultados del período a partir de los saldos del mayor (USD).
 * Las cuentas están por jerarquía padre-hijo; los totales de sección salen de
 * `profitAndLoss` para no duplicar el rollup. La cifra oficial de ingreso se
 * conserva aparte con su control contra 4.5.
 */
export function calcularEstadoResultados(
  input: EstadoResultadosInput,
): EstadoResultadosReporte {
  const { filtros, cuentas, saldosActual, saldosAnterior, ingreso } = input;
  const rango: RangoFechas = { desde: filtros.desde, hasta: filtros.hasta };
  const previo = rangoAnterior(rango);
  const cuentasLike = [...cuentas];

  const actual: ProfitAndLoss = profitAndLoss(cuentasLike, saldosActual);
  const anterior: ProfitAndLoss = profitAndLoss(cuentasLike, saldosAnterior);

  const totales: TotalesEstadoResultados = {
    ingresos: actual.income,
    costoVentas: actual.cogs,
    utilidadBruta: actual.grossProfit,
    gastosOperativos: actual.expenses,
    utilidadNeta: actual.netIncome,
  };
  const totalesAnterior: TotalesEstadoResultados = {
    ingresos: anterior.income,
    costoVentas: anterior.cogs,
    utilidadBruta: anterior.grossProfit,
    gastosOperativos: anterior.expenses,
    utilidadNeta: anterior.netIncome,
  };
  const variaciones: VariacionesEstadoResultados = {
    ingresos: variacion(totales.ingresos, totalesAnterior.ingresos),
    costoVentas: variacion(totales.costoVentas, totalesAnterior.costoVentas),
    utilidadBruta: variacion(totales.utilidadBruta, totalesAnterior.utilidadBruta),
    gastosOperativos: variacion(totales.gastosOperativos, totalesAnterior.gastosOperativos),
    utilidadNeta: variacion(totales.utilidadNeta, totalesAnterior.utilidadNeta),
  };

  const ingresoAnterior = input.ingresoAnterior ?? null;
  const d = describirIngreso(ingreso);

  return {
    filtros,
    rango,
    rangoAnterior: previo,
    ingresos: filasJerarquia(cuentas, saldosActual, saldosAnterior, ["I"]),
    costoVentas: filasJerarquia(cuentas, saldosActual, saldosAnterior, ["CGS"]),
    gastosOperativos: filasJerarquia(cuentas, saldosActual, saldosAnterior, ["G"]),
    totales,
    anterior: totalesAnterior,
    variaciones,
    ingreso,
    ingresoAnterior,
    variacionIngresoOficial: ingresoAnterior
      ? variacion(ingreso.facturado.total, ingresoAnterior.facturado.total)
      : null,
    controlIngreso: {
      estado: d.estado,
      etiqueta: ETIQUETA_ESTADO_INGRESO[d.estado],
      descripcion: d,
    },
    advertencias: advertenciasDeIngreso(ingreso),
  };
}

// ── Balance general ─────────────────────────────────────────────

export type BalanceGeneralInput = {
  filtros: FiltrosBalance;
  cuentas: readonly CuentaEstado[];
  saldosCorte: AccountBalanceMap;
  saldosAnterior: AccountBalanceMap;
};

export type BalanceGeneralReporte = {
  filtros: FiltrosBalance;
  corte: string;
  corteAnterior: string;
  activos: FilaEstadoCuenta[];
  pasivos: FilaEstadoCuenta[];
  patrimonio: FilaEstadoCuenta[];
  totales: BalanceSheet;
  anterior: BalanceSheet;
  ecuacion: {
    activo: number;
    pasivo: number;
    patrimonio: number;
    resultadoAcumulado: number;
    totalDerecho: number;
    diferencia: number;
    cuadra: boolean;
  };
  comparativo: {
    activos: Variacion;
    pasivos: Variacion;
    patrimonio: Variacion;
    resultadoAcumulado: Variacion;
    totalDerecho: Variacion;
  };
  etiquetaResultado: string;
  notaResultado: string;
  advertencias: string[];
};

function totalDerechoDe(b: BalanceSheet): number {
  return round2(b.liabilities + b.equity + b.netIncome);
}

/**
 * Balance general a la fecha de corte: Activo, Pasivo, Patrimonio y Resultado
 * acumulado (sin cierre contra 3.4), verificación A = P + PT + R y comparativo
 * contra el corte anterior.
 */
export function calcularBalanceGeneral(
  input: BalanceGeneralInput,
): BalanceGeneralReporte {
  const { filtros, cuentas, saldosCorte, saldosAnterior } = input;
  const cuentasLike = [...cuentas];
  const totales = balanceSheet(cuentasLike, saldosCorte);
  const anterior = balanceSheet(cuentasLike, saldosAnterior);
  const totalDerecho = totalDerechoDe(totales);
  const totalDerechoAnterior = totalDerechoDe(anterior);

  const advertencias: string[] = [];
  if (!totales.ok) {
    advertencias.push(
      `El balance no cuadra: Activo − (Pasivo + Patrimonio + Resultado acumulado) = ${formatearMontoReporte(totales.difference, filtros.moneda, filtros.tasa)}.`,
    );
  }

  return {
    filtros,
    corte: filtros.corte,
    corteAnterior: filtros.corteAnterior,
    activos: filasJerarquia(cuentas, saldosCorte, saldosAnterior, ["A"]),
    pasivos: filasJerarquia(cuentas, saldosCorte, saldosAnterior, ["P"]),
    patrimonio: filasJerarquia(cuentas, saldosCorte, saldosAnterior, ["PT"]),
    totales,
    anterior,
    ecuacion: {
      activo: totales.assets,
      pasivo: totales.liabilities,
      patrimonio: totales.equity,
      resultadoAcumulado: totales.netIncome,
      totalDerecho,
      diferencia: totales.difference,
      cuadra: totales.ok,
    },
    comparativo: {
      activos: variacion(totales.assets, anterior.assets),
      pasivos: variacion(totales.liabilities, anterior.liabilities),
      patrimonio: variacion(totales.equity, anterior.equity),
      resultadoAcumulado: variacion(totales.netIncome, anterior.netIncome),
      totalDerecho: variacion(totalDerecho, totalDerechoAnterior),
    },
    etiquetaResultado: ETIQUETA_RESULTADO_ACUMULADO,
    notaResultado:
      "El resultado acumulado se presenta sin cierre contra la cuenta 3.4: no se ha traspasado al patrimonio.",
    advertencias,
  };
}

// ── Balance de comprobación ─────────────────────────────────────

export type BalanceComprobacionInput = {
  filtros: FiltrosComprobacion;
  cuentas: readonly CuentaEstado[];
  saldosCorte: AccountBalanceMap;
  saldosComparar?: AccountBalanceMap | null;
};

export type AnteriorFilaComprobacion = {
  debe: number;
  haber: number;
  saldoDeudor: number;
  saldoAcreedor: number;
  saldoNeto: number;
};

export type FilaComprobacionReporte = FilaComprobacion & {
  /** Saldo deudor − saldo acreedor. */
  saldoNeto: number;
  anterior: AnteriorFilaComprobacion | null;
  variacionSaldoNeto: Variacion | null;
};

export type BalanceComprobacionReporte = {
  filtros: FiltrosComprobacion;
  corte: string;
  comparar: string | null;
  filas: FilaComprobacionReporte[];
  /** Filas de la tabla: corte actual + cuentas que solo tienen movimiento en el comparativo. */
  cantidadFilas: number;
  /** Cuentas con movimiento en el corte actual. */
  cuentasCorteActual: number;
  /** Cuentas con movimiento solo en el corte comparativo (importes actuales en cero). */
  cuentasSoloComparativo: number;
  totalDebe: number;
  totalHaber: number;
  totalDeudor: number;
  totalAcreedor: number;
  saldoNeto: number;
  cuadra: boolean;
  diferencia: number;
  anterior: {
    corte: string;
    debe: number;
    haber: number;
    saldoDeudor: number;
    saldoAcreedor: number;
    saldoNeto: number;
    cuadra: boolean;
    diferencia: number;
  } | null;
  variacionTotales: {
    debe: Variacion;
    haber: Variacion;
    saldoNeto: Variacion;
  } | null;
  notaCuentasResultado: string;
  advertencias: string[];
};

function anteriorDeFila(f: FilaComprobacion | undefined): AnteriorFilaComprobacion | null {
  if (!f) return null;
  return {
    debe: f.debe,
    haber: f.haber,
    saldoDeudor: f.saldoDeudor,
    saldoAcreedor: f.saldoAcreedor,
    saldoNeto: round2(f.saldoDeudor - f.saldoAcreedor),
  };
}

/**
 * Balance de comprobación al corte con `balanceDeComprobacion` (filas directas
 * sin rollup duplicado) y comparativo opcional contra otro corte. No recorta
 * filas: todas las cuentas con movimiento hasta el corte entran en el arreglo.
 */
export function calcularBalanceComprobacion(
  input: BalanceComprobacionInput,
): BalanceComprobacionReporte {
  const { filtros, cuentas, saldosCorte } = input;
  const bc: BalanceComprobacion = balanceDeComprobacion(
    [...cuentas],
    saldosCorte,
    filtros.corte,
  );

  const comparar = filtros.comparar;
  const bcAnterior: BalanceComprobacion | null =
    comparar && input.saldosComparar
      ? balanceDeComprobacion([...cuentas], input.saldosComparar, comparar)
      : null;

  const previas = new Map<string, FilaComprobacion>();
  for (const f of bcAnterior?.filas ?? []) previas.set(f.accountId, f);

  const actuales = new Map<string, FilaComprobacion>();
  for (const f of bc.filas) actuales.set(f.accountId, f);

  const filasBase: FilaComprobacion[] = [...bc.filas];
  if (bcAnterior) {
    for (const f of bcAnterior.filas) {
      if (!actuales.has(f.accountId)) {
        // Cuenta con movimiento solo en el corte comparativo: entra como fila
        // con importes actuales en cero para que la comparación sea completa,
        // cuente en `cantidadFilas` y suma igual en los totales anteriores.
        filasBase.push({
          ...f,
          debe: 0,
          haber: 0,
          saldoDeudor: 0,
          saldoAcreedor: 0,
        });
      }
    }
  }
  filasBase.sort((x, y) => compareCodes(x.code, y.code));

  const filas: FilaComprobacionReporte[] = filasBase.map((f) => {
    const saldoNeto = round2(f.saldoDeudor - f.saldoAcreedor);
    const anterior = bcAnterior ? anteriorDeFila(previas.get(f.accountId)) : null;
    return {
      ...f,
      saldoNeto,
      anterior,
      variacionSaldoNeto: bcAnterior
        ? variacion(saldoNeto, anterior?.saldoNeto ?? 0)
        : null,
    };
  });

  const saldoNeto = round2(bc.totalDeudor - bc.totalAcreedor);
  const anterior = bcAnterior
    ? {
        corte: bcAnterior.corte,
        debe: bcAnterior.totalDebe,
        haber: bcAnterior.totalHaber,
        saldoDeudor: bcAnterior.totalDeudor,
        saldoAcreedor: bcAnterior.totalAcreedor,
        saldoNeto: round2(bcAnterior.totalDeudor - bcAnterior.totalAcreedor),
        cuadra: bcAnterior.cuadra,
        diferencia: bcAnterior.diferencia,
      }
    : null;

  const advertencias: string[] = [];
  if (!bc.cuadra) {
    advertencias.push(
      `El balance de comprobación no cuadra: Debe − Haber = ${formatearMontoReporte(bc.diferencia, filtros.moneda, filtros.tasa)}.`,
    );
  }
  if (anterior && !anterior.cuadra) {
    advertencias.push(
      `El corte comparativo (${anterior.corte}) no cuadra: Debe − Haber = ${formatearMontoReporte(anterior.diferencia, filtros.moneda, filtros.tasa)}.`,
    );
  }

  return {
    filtros,
    corte: bc.corte,
    comparar: bcAnterior?.corte ?? null,
    filas,
    cantidadFilas: filas.length,
    cuentasCorteActual: bc.filas.length,
    cuentasSoloComparativo: filas.length - bc.filas.length,
    totalDebe: bc.totalDebe,
    totalHaber: bc.totalHaber,
    totalDeudor: bc.totalDeudor,
    totalAcreedor: bc.totalAcreedor,
    saldoNeto,
    cuadra: bc.cuadra,
    diferencia: bc.diferencia,
    anterior,
    variacionTotales: anterior
      ? {
          debe: variacion(bc.totalDebe, anterior.debe),
          haber: variacion(bc.totalHaber, anterior.haber),
          saldoNeto: variacion(saldoNeto, anterior.saldoNeto),
        }
      : null,
    notaCuentasResultado:
      "Movimientos acumulados de cada cuenta hasta el corte, antes del cierre: las cuentas de resultado están incluidas.",
    advertencias,
  };
}
