/**
 * SDD-0753 · Módulo Reportes Fase 4 — motor puro de presupuesto vs real.
 *
 * Un solo cálculo, consumido por la pantalla, el CSV y el PDF:
 *  - presupuesto por cuenta y mes (monto, moneda y tasa guardados; USD canónico),
 *  - real por cuenta y mes desde el P&L por cuenta del mayor (USD funcional),
 *  - variación en monto y porcentaje y % de cumplimiento (sin inventar % cuando
 *    la base es 0),
 *  - comparativo contra el período anterior de igual duración,
 *  - jerarquía padre-hijo por código y drill-down a la cuenta.
 *
 * Sin Supabase, sin React y sin `"use client"`. Las filas llegan por argumento
 * para que las pruebas sean determinísticas. Sin presupuesto cargado devuelve
 * estado vacío honesto: no simula presupuesto con datos derivados.
 */

import {
  ACCT_TYPE_LABEL,
  compareCodes,
  normalSide,
  parentCode,
  type AcctType,
} from "@/lib/studio/account-types";
import { isCalendarDate } from "@/lib/shared/fechas-caracas";
import { tasaValida, usdOrNull } from "@/lib/shared/fx";
import type { CuentaEstado } from "./estados";
import {
  formatearMontoReporte,
  rangoAnterior,
  round2,
  variacion,
  type MonedaReporte,
  type RangoFechas,
  type Variacion,
} from "./types";
export const TITULO_PRESUPUESTO = "Presupuesto vs real";

const TIPOS_RESULTADO: readonly AcctType[] = ["I", "CGS", "G"];

export const NOTA_BASE_PRESUPUESTO =
  "Presupuesto mensual por cuenta en USD canónico (cada línea convertida con su moneda y tasa guardadas) comparado contra el real del estado de resultados por cuenta desde el mayor en USD funcional (asientos asentados y vivos). Los porcentajes no se inventan cuando el presupuesto es 0. Las cuentas grupo muestran el rollup de sus hijas; las hojas, su saldo directo.";

// ── Filtros ─────────────────────────────────────────────────────

export type FiltrosPresupuesto = {
  /** YYYY-MM-DD, inclusive. */
  desde: string;
  /** YYYY-MM-DD, inclusive. */
  hasta: string;
  /** Id o código de cuenta (incluye la cuenta y sus hijas); null = todas. */
  cuenta: string | null;
  /** Versión del presupuesto; null = la más reciente. */
  version: string | null;
  moneda: MonedaReporte;
  /** Unidades de la moneda elegida por 1 USD. Obligatoria si moneda != USD. */
  tasa: number | null;
};

function leerTexto(raw: string | string[] | undefined): string | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return typeof v === "string" ? v.trim() : undefined;
}

/**
 * Filtros del reporte: rango `desde`/`hasta` validado (por defecto el mes en
 * curso), cuenta y versión opcionales, moneda con tasa explícita > 0.
 */
export function parseFiltrosPresupuesto(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosPresupuesto; errores: string[] } {
  const errores: string[] = [];
  const baseDia = isCalendarDate(hoy) ? hoy : "2026-01-01";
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

  const monedaRaw = (leerTexto(raw.moneda) ?? "USD").toUpperCase();
  const moneda: MonedaReporte =
    monedaRaw === "USD" || monedaRaw === "VES" || monedaRaw === "CNY" ? monedaRaw : "USD";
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

  const cuenta = leerTexto(raw.cuenta) || null;
  const version = leerTexto(raw.version) || null;
  if (cuenta && cuenta.length > 120) errores.push("La cuenta filtrada es demasiado larga.");
  if (version && version.length > 60) errores.push("La versión filtrada es demasiado larga.");

  return {
    filtros: {
      desde,
      hasta,
      cuenta,
      version,
      moneda,
      tasa,
    },
    errores,
  };
}

export function queryFiltrosPresupuesto(f: FiltrosPresupuesto): string {
  const sp = new URLSearchParams();
  sp.set("desde", f.desde);
  sp.set("hasta", f.hasta);
  if (f.cuenta) sp.set("cuenta", f.cuenta);
  if (f.version) sp.set("version", f.version);
  if (f.moneda !== "USD") {
    sp.set("moneda", f.moneda);
    if (f.tasa != null) sp.set("tasa", String(f.tasa));
  }
  return sp.toString();
}

export function hrefPdfPresupuesto(f: FiltrosPresupuesto): string {
  return `/studio/reportes/presupuesto-vs-real/pdf?${queryFiltrosPresupuesto(f)}`;
}

export function hrefCapturaPresupuesto(args?: { version?: string | null; mes?: string | null }): string {
  const sp = new URLSearchParams();
  if (args?.version) sp.set("version", args.version);
  if (args?.mes) sp.set("mes", args.mes);
  const qs = sp.toString();
  return qs ? `/studio/reportes/presupuesto?${qs}` : "/studio/reportes/presupuesto";
}

// ── Meses ───────────────────────────────────────────────────────

/** Primer día del mes de una fecha o mes (YYYY-MM o YYYY-MM-DD). */
export function primerDiaDeMes(valor: string): string | null {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(valor.trim());
  if (!m) return null;
  const mes = Number(m[2]);
  if (mes < 1 || mes > 12) return null;
  if (m[3] && m[3] !== "01") return null;
  return `${m[1]}-${m[2]}-01`;
}

function sumarUnMes(mes: string): string {
  const [anio, mm] = mes.split("-").map(Number);
  const siguiente = new Date(Date.UTC(anio, mm, 1));
  return `${siguiente.getUTCFullYear()}-${String(siguiente.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

export function ultimoDiaDelMes(mes: string): string {
  const [anio, mm] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(anio, mm, 0));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** Lista de meses (YYYY-MM-01) que toca el rango, en orden. */
export function mesesDelRango(rango: RangoFechas): string[] {
  if (!isCalendarDate(rango.desde) || !isCalendarDate(rango.hasta) || rango.desde > rango.hasta) {
    return [];
  }
  const out: string[] = [];
  let actual = `${rango.desde.slice(0, 7)}-01`;
  const fin = `${rango.hasta.slice(0, 7)}-01`;
  for (let i = 0; i < 480; i++) {
    out.push(actual);
    if (actual >= fin) break;
    actual = sumarUnMes(actual);
  }
  return out;
}

export function etiquetaMesCorta(mes: string): string {
  const [anio, mm] = mes.split("-");
  const nombres = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const idx = Number(mm) - 1;
  return idx >= 0 && idx < 12 ? `${nombres[idx]} ${anio}` : mes;
}

function rangoCubreMesesCompletos(rango: RangoFechas): boolean {
  const inicioMes = `${rango.desde.slice(0, 7)}-01`;
  const ultimo = ultimoDiaDelMes(`${rango.hasta.slice(0, 7)}-01`);
  return rango.desde === inicioMes && rango.hasta === ultimo;
}

// ── Líneas de presupuesto ───────────────────────────────────────

export type PresupuestoLineaInput = {
  id?: string;
  accountId: string;
  /** YYYY-MM-01 (se normaliza al primer día del mes). */
  periodMonth: string;
  amount: number;
  currency: string;
  fxRate: number | null;
  responsible: string;
  version: string;
  updatedAt?: string | null;
};

export type LineaPresupuestoNormalizada = {
  accountId: string;
  periodMonth: string;
  amount: number;
  currency: string;
  fxRate: number | null;
  amountUsd: number | null;
  sinTasa: boolean;
  responsible: string;
  version: string;
  updatedAt: string | null;
};

/** Normaliza y convierte cada línea a USD canónico con su moneda y tasa. */
export function normalizarLineasPresupuesto(
  rows: readonly PresupuestoLineaInput[],
): LineaPresupuestoNormalizada[] {
  const out: LineaPresupuestoNormalizada[] = [];
  for (const r of rows) {
    const mes = primerDiaDeMes(String(r.periodMonth ?? ""));
    if (!mes) continue;
    const moneda = String(r.currency ?? "USD").trim().toUpperCase();
    const monto = Number(r.amount);
    const tasa = r.fxRate == null || (r.fxRate as unknown) === "" ? null : Number(r.fxRate);
    const usd = usdOrNull(Number.isFinite(monto) ? monto : null, moneda, tasa);
    out.push({
      accountId: String(r.accountId),
      periodMonth: mes,
      amount: Number.isFinite(monto) ? round2(monto) : 0,
      currency: moneda,
      fxRate: tasa == null || !Number.isFinite(tasa) ? null : tasa,
      amountUsd: usd,
      sinTasa: usd === null,
      responsible: String(r.responsible ?? "").trim(),
      version: String(r.version ?? "").trim(),
      updatedAt: r.updatedAt ?? null,
    });
  }
  return out;
}

export type VersionPresupuesto = {
  version: string;
  responsable: string;
  actualizadoEl: string | null;
  lineas: number;
};

/**
 * Versiones disponibles ordenadas de la más reciente a la más antigua: manda
 * `updatedAt` (ISO, mayor primero) y, a igualdad, el nombre de versión.
 */
export function versionesPresupuesto(
  lineas: readonly LineaPresupuestoNormalizada[],
): VersionPresupuesto[] {
  const mapa = new Map<string, VersionPresupuesto>();
  for (const l of lineas) {
    if (!l.version) continue;
    const actual = mapa.get(l.version);
    const masNuevo =
      !actual ||
      (l.updatedAt && (!actual.actualizadoEl || l.updatedAt > actual.actualizadoEl)) ||
      (l.updatedAt &&
        actual.actualizadoEl &&
        l.updatedAt === actual.actualizadoEl &&
        l.responsible > actual.responsable);
    if (!actual) {
      mapa.set(l.version, {
        version: l.version,
        responsable: l.responsible,
        actualizadoEl: l.updatedAt,
        lineas: 1,
      });
    } else {
      actual.lineas += 1;
      if (masNuevo) {
        actual.responsable = l.responsible;
        if (l.updatedAt && (!actual.actualizadoEl || l.updatedAt > actual.actualizadoEl)) {
          actual.actualizadoEl = l.updatedAt;
        }
      }
    }
  }
  return [...mapa.values()].sort((a, b) => {
    if (a.actualizadoEl && b.actualizadoEl && a.actualizadoEl !== b.actualizadoEl) {
      return b.actualizadoEl.localeCompare(a.actualizadoEl);
    }
    if (a.actualizadoEl && !b.actualizadoEl) return -1;
    if (!a.actualizadoEl && b.actualizadoEl) return 1;
    return b.version.localeCompare(a.version, "es");
  });
}

export function resolverVersionPresupuesto(
  lineas: readonly LineaPresupuestoNormalizada[],
  versionFiltro: string | null,
): string | null {
  if (versionFiltro) return versionFiltro;
  return versionesPresupuesto(lineas)[0]?.version ?? null;
}

// ── Movimientos reales ──────────────────────────────────────────

export type MovimientoPresupuestoRow = {
  accountId: string;
  /** YYYY-MM-DD (entry_date del asiento). */
  date: string;
  debit: number;
  credit: number;
};

// ── Reporte ─────────────────────────────────────────────────────

export type FilaMesPresupuesto = {
  mes: string;
  presupuestoUsd: number;
  realUsd: number;
  variacion: Variacion;
  variacionPct: number | null;
  /** real / presupuesto * 100; null si el presupuesto es 0. */
  cumplimientoPct: number | null;
  sinPresupuesto: boolean;
};

export type FilaCuentaPresupuesto = {
  accountId: string;
  code: string;
  name: string;
  type: AcctType;
  tipoLabel: string;
  nivel: number;
  esGrupo: boolean;
  presupuestoUsd: number;
  realUsd: number;
  variacion: Variacion;
  variacionPct: number | null;
  cumplimientoPct: number | null;
  presupuestoAnteriorUsd: number;
  realAnteriorUsd: number;
  variacionAnterior: Variacion;
  meses: FilaMesPresupuesto[];
  sinPresupuesto: boolean;
};

export type TotalesPresupuesto = {
  presupuestoUsd: number;
  realUsd: number;
  variacion: Variacion;
  variacionPct: number | null;
  cumplimientoPct: number | null;
  presupuestoAnteriorUsd: number;
  realAnteriorUsd: number;
  variacionAnterior: Variacion;
};

export type SeccionPresupuesto = {
  tipo: AcctType;
  etiqueta: string;
} & TotalesPresupuesto;

export type PresupuestoReporte = {
  filtros: FiltrosPresupuesto;
  rango: RangoFechas;
  rangoAnterior: RangoFechas;
  meses: string[];
  versionSeleccionada: string | null;
  responsable: string | null;
  versionesDisponibles: VersionPresupuesto[];
  cuentasOpciones: { value: string; label: string }[];
  filas: FilaCuentaPresupuesto[];
  secciones: SeccionPresupuesto[];
  totales: TotalesPresupuesto;
  sinPresupuesto: boolean;
  sinTasa: number;
  cuentasConRealSinPresupuesto: number;
  cuentaFiltradaNoEncontrada: boolean;
  migracionPendiente: boolean;
  advertencias: string[];
};

export type PresupuestoInput = {
  filtros: FiltrosPresupuesto;
  cuentas: readonly CuentaEstado[];
  lineas: readonly PresupuestoLineaInput[];
  movimientos: readonly MovimientoPresupuestoRow[];
  /** La tabla `budgets` aún no existe en esta base (migración pendiente). */
  migracionPendiente?: boolean;
};

function pctCumplimiento(real: number, presupuesto: number): number | null {
  if (!Number.isFinite(real) || !Number.isFinite(presupuesto)) return null;
  if (Math.abs(presupuesto) <= 0.004) return null;
  return round2((real / presupuesto) * 100);
}

function conPorcentajes(
  presupuestoUsd: number,
  realUsd: number,
): { variacion: Variacion; variacionPct: number | null; cumplimientoPct: number | null } {
  const v = variacion(realUsd, presupuestoUsd);
  return {
    variacion: v,
    variacionPct: v.pct,
    cumplimientoPct: pctCumplimiento(realUsd, presupuestoUsd),
  };
}

type AcumuladoCuenta = { debe: number; haber: number; balance: number };

function construirSaldos(
  cuentas: readonly CuentaEstado[],
  movimientos: readonly MovimientoPresupuestoRow[],
  incluir: (m: MovimientoPresupuestoRow) => boolean,
): Map<string, AcumuladoCuenta> {
  const porCuenta = new Map<string, { debit: number; credit: number }>();
  for (const c of cuentas) porCuenta.set(c.id, { debit: 0, credit: 0 });
  for (const m of movimientos) {
    if (!incluir(m)) continue;
    const slot = porCuenta.get(m.accountId);
    if (!slot) continue;
    const d = Number(m.debit);
    const h = Number(m.credit);
    if (Number.isFinite(d)) slot.debit += d;
    if (Number.isFinite(h)) slot.credit += h;
  }
  const byCode = new Map(cuentas.map((c) => [c.code, c]));
  const rolled = new Map(cuentas.map((c) => [c.id, { ...porCuenta.get(c.id)! }]));
  const porProfundidad = [...cuentas].sort(
    (x, y) => (y.code.match(/\./g)?.length ?? 0) - (x.code.match(/\./g)?.length ?? 0),
  );
  for (const c of porProfundidad) {
    const pc = parentCode(c.code);
    if (!pc) continue;
    const padre = byCode.get(pc);
    if (!padre) continue;
    const hijo = rolled.get(c.id)!;
    const sum = rolled.get(padre.id)!;
    sum.debit += hijo.debit;
    sum.credit += hijo.credit;
  }
  const out = new Map<string, AcumuladoCuenta>();
  for (const c of cuentas) {
    const r = rolled.get(c.id)!;
    const debit = round2(r.debit);
    const credit = round2(r.credit);
    const balance =
      normalSide(c.type) === "debit" ? round2(debit - credit) : round2(credit - debit);
    out.set(c.id, { debe: debit, haber: credit, balance });
  }
  return out;
}

/**
 * Presupuesto vs real por cuenta y mes. Las cuentas se muestran en jerarquía
 * padre-hijo: una cuenta grupo muestra el rollup (propio + hijas) y una hoja
 * su saldo directo, tanto en presupuesto como en real. Si no hay presupuesto
 * para la versión/rango/cuenta, devuelve estado vacío honesto (`sinPresupuesto`).
 */
export function calcularPresupuestoVsReal(input: PresupuestoInput): PresupuestoReporte {
  const { filtros } = input;
  const rango: RangoFechas = { desde: filtros.desde, hasta: filtros.hasta };
  const previo = rangoAnterior(rango);
  const meses = mesesDelRango(rango);
  const mesesPrevios = mesesDelRango(previo);
  const migracionPendiente = input.migracionPendiente === true;
  const advertencias: string[] = [];

  const lineasNorm = normalizarLineasPresupuesto(input.lineas);
  const versionesDisponibles = versionesPresupuesto(lineasNorm);
  const versionSeleccionada = resolverVersionPresupuesto(lineasNorm, filtros.version);

  const cuentasResultado = input.cuentas.filter((c) => TIPOS_RESULTADO.includes(c.type));
  const cuentasOpciones = cuentasResultado
    .filter((c) => c.is_postable !== false)
    .slice()
    .sort((a, b) => compareCodes(a.code, b.code))
    .map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` }));
  let cuentasPermitidas: CuentaEstado[] = cuentasResultado;
  let cuentaFiltro: CuentaEstado | null = null;
  if (filtros.cuenta) {
    const buscada = filtros.cuenta.trim();
    cuentaFiltro =
      cuentasResultado.find((c) => c.id === buscada) ??
      cuentasResultado.find((c) => c.code === buscada) ??
      null;
    if (!cuentaFiltro) {
      advertencias.push(
        "La cuenta filtrada no existe o no es una cuenta de resultado (I, CGS o G).",
      );
      return reporteVacio({
        filtros,
        rango,
        previo,
        meses,
        versionSeleccionada,
        versionesDisponibles,
        cuentasOpciones,
        lineasNorm,
        migracionPendiente,
        cuentaFiltradaNoEncontrada: true,
        advertencias,
      });
    }
    cuentasPermitidas = cuentasResultado.filter(
      (c) => c.code === cuentaFiltro!.code || c.code.startsWith(`${cuentaFiltro!.code}.`),
    );
  }

  // Líneas de la versión elegida (todas las cuentas: también sirve el conteo sin tasa).
  const lineasVersion = lineasNorm.filter(
    (l) => versionSeleccionada !== null && l.version === versionSeleccionada,
  );
  const idsPermitidos = new Set(cuentasPermitidas.map((c) => c.id));
  const mesesSet = new Set(meses);
  const mesesPreviosSet = new Set(mesesPrevios);
  const lineasRango = lineasVersion.filter(
    (l) => idsPermitidos.has(l.accountId) && mesesSet.has(l.periodMonth),
  );
  const lineasPrevias = lineasVersion.filter(
    (l) => idsPermitidos.has(l.accountId) && mesesPreviosSet.has(l.periodMonth),
  );

  const sinPresupuesto = lineasRango.length === 0;
  const sinTasa = lineasRango.filter((l) => l.sinTasa).length;
  if (sinTasa > 0) {
    advertencias.push(
      `${sinTasa} línea(s) de presupuesto no tienen moneda/tasa convertible y quedan fuera de los totales en USD.`,
    );
  }
  if (migracionPendiente) {
    advertencias.push(
      "La tabla de presupuesto todavía no está disponible en esta base (migración 0605 pendiente de aplicar desde el runbook de producción).",
    );
  }
  if (!sinPresupuesto && !rangoCubreMesesCompletos(rango)) {
    advertencias.push(
      "El rango no cubre meses completos: el presupuesto mensual se toma completo para cada mes tocado y el real solo incluye las fechas del filtro.",
    );
  }

  // Saldos reales: período actual, período anterior y cada mes del rango.
  const enRango = (m: MovimientoPresupuestoRow) =>
    isCalendarDate(m.date) && m.date >= rango.desde && m.date <= rango.hasta;
  const enPrevio = (m: MovimientoPresupuestoRow) =>
    isCalendarDate(m.date) && m.date >= previo.desde && m.date <= previo.hasta;

  const todasCuentas = [...input.cuentas];
  // Hijos directos del plan completo (para separar directo de rollup).
  const hijasTodasPorCodigo = new Map<string, string[]>();
  for (const c of todasCuentas) {
    const pc = parentCode(c.code);
    if (!pc) continue;
    const lista = hijasTodasPorCodigo.get(pc) ?? [];
    lista.push(c.id);
    hijasTodasPorCodigo.set(pc, lista);
  }
  const directosDe = (saldos: Map<string, AcumuladoCuenta>): Map<string, number> => {
    const out = new Map<string, number>();
    for (const c of todasCuentas) {
      const total = saldos.get(c.id)?.balance ?? 0;
      let hijas = 0;
      for (const idh of hijasTodasPorCodigo.get(c.code) ?? []) {
        hijas += saldos.get(idh)?.balance ?? 0;
      }
      out.set(c.id, round2(total - hijas));
    }
    return out;
  };

  const saldosActual = construirSaldos(todasCuentas, input.movimientos, enRango);
  const saldosPrevio = construirSaldos(todasCuentas, input.movimientos, enPrevio);
  const directoActual = directosDe(saldosActual);
  const directoPrevio = directosDe(saldosPrevio);
  const saldosMes = new Map<string, Map<string, AcumuladoCuenta>>();
  const directoMes = new Map<string, Map<string, number>>();
  for (const mes of meses) {
    const s = construirSaldos(
      todasCuentas,
      input.movimientos,
      (m) => enRango(m) && m.date.startsWith(mes.slice(0, 7)),
    );
    saldosMes.set(mes, s);
    directoMes.set(mes, directosDe(s));
  }

  // Presupuesto directo por cuenta y mes (USD).
  const presupuestoDirectoMes = new Map<string, Map<string, number>>(); // accountId -> mes -> usd
  const presupuestoDirectoTotal = new Map<string, number>();
  const presupuestoDirectoPrevio = new Map<string, number>();
  for (const l of lineasRango) {
    if (l.amountUsd === null) continue;
    const porMes = presupuestoDirectoMes.get(l.accountId) ?? new Map<string, number>();
    porMes.set(l.periodMonth, round2((porMes.get(l.periodMonth) ?? 0) + l.amountUsd));
    presupuestoDirectoMes.set(l.accountId, porMes);
    presupuestoDirectoTotal.set(
      l.accountId,
      round2((presupuestoDirectoTotal.get(l.accountId) ?? 0) + l.amountUsd),
    );
  }
  for (const l of lineasPrevias) {
    if (l.amountUsd === null) continue;
    presupuestoDirectoPrevio.set(
      l.accountId,
      round2((presupuestoDirectoPrevio.get(l.accountId) ?? 0) + l.amountUsd),
    );
  }

  if (sinPresupuesto) {
    const hijasPermitidas = new Set<string>();
    for (const c of cuentasPermitidas) {
      const pc = parentCode(c.code);
      if (pc) hijasPermitidas.add(pc);
    }
    const cuentasConReal = cuentasPermitidas.filter((c) => {
      if (hijasPermitidas.has(c.code)) return false;
      const s = directoActual.get(c.id) ?? 0;
      return Math.abs(s) > 0.004;
    });
    advertencias.push(
      "No hay presupuesto cargado para la versión, el período y la cuenta seleccionados. No se muestra presupuesto estimado ni derivado.",
    );
    return reporteVacio({
      filtros,
      rango,
      previo,
      meses,
      versionSeleccionada,
      versionesDisponibles,
      cuentasOpciones,
      lineasNorm,
      migracionPendiente,
      cuentaFiltradaNoEncontrada: false,
      advertencias,
      cuentasConRealSinPresupuesto: cuentasConReal.length,
    });
  }

  // Hijos directos por código (solo cuentas de resultado para la jerarquía visible).
  const porCodigo = new Map(cuentasPermitidas.map((c) => [c.code, c]));
  const hijosPorCodigo = new Map<string, CuentaEstado[]>();
  for (const c of cuentasPermitidas) {
    const pc = parentCode(c.code);
    if (!pc) continue;
    const lista = hijosPorCodigo.get(pc) ?? [];
    lista.push(c);
    hijosPorCodigo.set(pc, lista);
  }

  // ¿Tiene datos? Presupuesto en el rango/previo o movimiento real actual/previo.
  const lineasValidas = lineasRango.filter((l) => l.amountUsd !== null);
  const lineasPreviasValidas = lineasPrevias.filter((l) => l.amountUsd !== null);
  const conLineaPresupuesto = new Set<string>([
    ...lineasValidas.map((l) => l.accountId),
    ...lineasPreviasValidas.map((l) => l.accountId),
  ]);
  const tieneDato = (c: CuentaEstado): boolean => {
    if (conLineaPresupuesto.has(c.id)) return true;
    for (const hijos of hijosPorCodigo.get(c.code) ?? []) {
      if (conLineaPresupuesto.has(hijos.id)) return true;
    }
    const actual = directoActual.get(c.id) ?? 0;
    const previoS = directoPrevio.get(c.id) ?? 0;
    if (Math.abs(actual) > 0.004) return true;
    if (Math.abs(previoS) > 0.004) return true;
    return false;
  };

  const incluidas = new Set<string>();
  for (const c of cuentasPermitidas) {
    if (!tieneDato(c)) continue;
    // Incluir la cuenta y todos sus ancestros presentes en el plan filtrado.
    incluidas.add(c.id);
    let pc = parentCode(c.code);
    while (pc) {
      const padre = porCodigo.get(pc);
      if (!padre) {
        pc = parentCode(pc);
        continue;
      }
      incluidas.add(padre.id);
      pc = parentCode(padre.code);
    }
  }

  const porId = new Map(cuentasPermitidas.map((c) => [c.id, c]));
  const hijosIncluidos = new Map<string, CuentaEstado[]>();
  for (const id of incluidas) {
    const c = porId.get(id)!;
    const pc = parentCode(c.code);
    const padre = pc ? porCodigo.get(pc) : undefined;
    if (padre && incluidas.has(padre.id)) {
      const lista = hijosIncluidos.get(padre.id) ?? [];
      lista.push(c);
      hijosIncluidos.set(padre.id, lista);
    }
  }

  // Rollup de presupuesto y real (subárbol) por cuenta incluida.
  const memoSubarbol = <T>(mapa: Map<string, T>, sumar: (a: T, b: T) => T, inicial: T) => {
    const memo = new Map<string, T>();
    const visitar = (c: CuentaEstado): T => {
      if (memo.has(c.id)) return memo.get(c.id)!;
      let acc = mapa.get(c.id) ?? inicial;
      for (const h of hijosIncluidos.get(c.id) ?? []) {
        acc = sumar(acc, visitar(h));
      }
      memo.set(c.id, acc);
      return acc;
    };
    for (const id of incluidas) visitar(porId.get(id)!);
    return memo;
  };

  const cero = 0;
  const sumaNum = (a: number, b: number) => round2(a + b);
  const subPresupuesto = memoSubarbol(presupuestoDirectoTotal, sumaNum, cero);
  const subPresupuestoPrevio = memoSubarbol(presupuestoDirectoPrevio, sumaNum, cero);
  const subConLinea = memoSubarbol(
    new Map([...conLineaPresupuesto].map((id) => [id, 1] as [string, number])),
    (a, b) => a + b,
    cero,
  );

  const subPresupuestoMes = new Map<string, Map<string, number>>();
  for (const mes of meses) {
    const directo = new Map<string, number>();
    for (const id of incluidas) {
      directo.set(id, presupuestoDirectoMes.get(id)?.get(mes) ?? 0);
    }
    subPresupuestoMes.set(mes, memoSubarbol(directo, sumaNum, cero));
  }

  const raices = [...incluidas]
    .map((id) => porId.get(id)!)
    .filter((c) => {
      const pc = parentCode(c.code);
      const padre = pc ? porCodigo.get(pc) : undefined;
      return !(padre && incluidas.has(padre.id));
    })
    .sort((x, y) => compareCodes(x.code, y.code));

  const filas: FilaCuentaPresupuesto[] = [];
  const visitar = (c: CuentaEstado) => {
    const hijos = [...(hijosIncluidos.get(c.id) ?? [])].sort((x, y) => compareCodes(x.code, y.code));
    const esGrupo = hijos.length > 0;
    const directoPresupuesto = presupuestoDirectoTotal.get(c.id) ?? 0;
    const directoReal = directoActual.get(c.id) ?? 0;
    const directoPresupuestoPrevio = presupuestoDirectoPrevio.get(c.id) ?? 0;
    const directoRealPrevio = directoPrevio.get(c.id) ?? 0;

    const presupuestoUsd = esGrupo ? (subPresupuesto.get(c.id) ?? 0) : directoPresupuesto;
    const realUsd = esGrupo ? (saldosActual.get(c.id)?.balance ?? 0) : directoReal;
    const presupuestoAnteriorUsd = esGrupo
      ? (subPresupuestoPrevio.get(c.id) ?? 0)
      : directoPresupuestoPrevio;
    const realAnteriorUsd = esGrupo
      ? (saldosPrevio.get(c.id)?.balance ?? 0)
      : directoRealPrevio;
    const tienePresupuesto = (subConLinea.get(c.id) ?? 0) > 0;

    const pct = conPorcentajes(presupuestoUsd, realUsd);
    const mesesFilas: FilaMesPresupuesto[] = meses.map((mes) => {
      const presupuestoMes = esGrupo
        ? (subPresupuestoMes.get(mes)?.get(c.id) ?? 0)
        : (presupuestoDirectoMes.get(c.id)?.get(mes) ?? 0);
      const realMes = esGrupo
        ? (saldosMes.get(mes)?.get(c.id)?.balance ?? 0)
        : (directoMes.get(mes)?.get(c.id) ?? 0);
      const p = conPorcentajes(presupuestoMes, realMes);
      return {
        mes,
        presupuestoUsd: presupuestoMes,
        realUsd: realMes,
        variacion: p.variacion,
        variacionPct: p.variacionPct,
        cumplimientoPct: p.cumplimientoPct,
        sinPresupuesto: Math.abs(presupuestoMes) <= 0.004,
      };
    });

    filas.push({
      accountId: c.id,
      code: c.code,
      name: c.name,
      type: c.type,
      tipoLabel: ACCT_TYPE_LABEL[c.type],
      nivel: Math.max(0, c.code.split(".").length - 1),
      esGrupo,
      presupuestoUsd,
      realUsd,
      variacion: pct.variacion,
      variacionPct: pct.variacionPct,
      cumplimientoPct: pct.cumplimientoPct,
      presupuestoAnteriorUsd,
      realAnteriorUsd,
      variacionAnterior: variacion(realUsd, realAnteriorUsd),
      meses: mesesFilas,
      sinPresupuesto: !tienePresupuesto,
    });
    for (const h of hijos) visitar(h);
  };
  for (const r of raices) visitar(r);

  const secciones: SeccionPresupuesto[] = TIPOS_RESULTADO.map((tipo) => {
    const delTipo = cuentasPermitidas.filter((c) => c.type === tipo && incluidas.has(c.id));
    let presupuesto = 0;
    let real = 0;
    let presupuestoAnt = 0;
    let realAnt = 0;
    for (const c of delTipo) {
      presupuesto += presupuestoDirectoTotal.get(c.id) ?? 0;
      real += directoActual.get(c.id) ?? 0;
      presupuestoAnt += presupuestoDirectoPrevio.get(c.id) ?? 0;
      realAnt += directoPrevio.get(c.id) ?? 0;
    }
    presupuesto = round2(presupuesto);
    real = round2(real);
    presupuestoAnt = round2(presupuestoAnt);
    realAnt = round2(realAnt);
    const p = conPorcentajes(presupuesto, real);
    return {
      tipo,
      etiqueta: ACCT_TYPE_LABEL[tipo],
      presupuestoUsd: presupuesto,
      realUsd: real,
      variacion: p.variacion,
      variacionPct: p.variacionPct,
      cumplimientoPct: p.cumplimientoPct,
      presupuestoAnteriorUsd: presupuestoAnt,
      realAnteriorUsd: realAnt,
      variacionAnterior: variacion(real, realAnt),
    };
  });

  const totales = sumarTotales(secciones);
  const cuentasConRealSinPresupuesto = cuentasPermitidas.filter((c) => {
    const directo = directoActual.get(c.id) ?? 0;
    if (Math.abs(directo) <= 0.004) return false;
    return !lineasValidas.some((l) => l.accountId === c.id);
  }).length;

  const responsable =
    lineasVersion.find((l) => l.version === versionSeleccionada)?.responsible ?? null;

  return {
    filtros,
    rango,
    rangoAnterior: previo,
    meses,
    versionSeleccionada,
    responsable,
    versionesDisponibles,
    cuentasOpciones,
    filas,
    secciones,
    totales,
    sinPresupuesto: false,
    sinTasa,
    cuentasConRealSinPresupuesto,
    cuentaFiltradaNoEncontrada: false,
    migracionPendiente,
    advertencias,
  };
}

function sumarTotales(secciones: readonly SeccionPresupuesto[]): TotalesPresupuesto {
  let presupuesto = 0;
  let real = 0;
  let presupuestoAnt = 0;
  let realAnt = 0;
  for (const s of secciones) {
    presupuesto += s.presupuestoUsd;
    real += s.realUsd;
    presupuestoAnt += s.presupuestoAnteriorUsd;
    realAnt += s.realAnteriorUsd;
  }
  presupuesto = round2(presupuesto);
  real = round2(real);
  presupuestoAnt = round2(presupuestoAnt);
  realAnt = round2(realAnt);
  const p = conPorcentajes(presupuesto, real);
  return {
    presupuestoUsd: presupuesto,
    realUsd: real,
    variacion: p.variacion,
    variacionPct: p.variacionPct,
    cumplimientoPct: p.cumplimientoPct,
    presupuestoAnteriorUsd: presupuestoAnt,
    realAnteriorUsd: realAnt,
    variacionAnterior: variacion(real, realAnt),
  };
}

function reporteVacio(args: {
  filtros: FiltrosPresupuesto;
  rango: RangoFechas;
  previo: RangoFechas;
  meses: string[];
  versionSeleccionada: string | null;
  versionesDisponibles: VersionPresupuesto[];
  cuentasOpciones: { value: string; label: string }[];
  lineasNorm: readonly LineaPresupuestoNormalizada[];
  migracionPendiente: boolean;
  cuentaFiltradaNoEncontrada: boolean;
  advertencias: string[];
  cuentasConRealSinPresupuesto?: number;
}): PresupuestoReporte {
  const secciones: SeccionPresupuesto[] = TIPOS_RESULTADO.map((tipo) => ({
    tipo,
    etiqueta: ACCT_TYPE_LABEL[tipo],
    presupuestoUsd: 0,
    realUsd: 0,
    variacion: { delta: 0, pct: null },
    variacionPct: null,
    cumplimientoPct: null,
    presupuestoAnteriorUsd: 0,
    realAnteriorUsd: 0,
    variacionAnterior: { delta: 0, pct: null },
  }));
  const responsable =
    args.versionSeleccionada !== null
      ? (args.lineasNorm.find((l) => l.version === args.versionSeleccionada)?.responsible ?? null)
      : null;
  return {
    filtros: args.filtros,
    rango: args.rango,
    rangoAnterior: args.previo,
    meses: args.meses,
    versionSeleccionada: args.versionSeleccionada,
    responsable,
    versionesDisponibles: args.versionesDisponibles,
    cuentasOpciones: args.cuentasOpciones,
    filas: [],
    secciones,
    totales: sumarTotales(secciones),
    sinPresupuesto: !args.cuentaFiltradaNoEncontrada,
    sinTasa: 0,
    cuentasConRealSinPresupuesto: args.cuentasConRealSinPresupuesto ?? 0,
    cuentaFiltradaNoEncontrada: args.cuentaFiltradaNoEncontrada,
    migracionPendiente: args.migracionPendiente,
    advertencias: args.advertencias,
  };
}

// ── Parser CSV de captura/importación ───────────────────────────

export const COLUMNAS_CSV_PRESUPUESTO = [
  "cuenta",
  "mes",
  "monto",
  "moneda",
  "tasa",
  "responsable",
  "version",
] as const;

export type CuentaParaPresupuesto = { id: string; code: string };

export type FilaPresupuestoValidada = {
  accountId: string;
  cuentaCodigo: string;
  periodMonth: string;
  amount: number;
  currency: "USD" | "VES" | "CNY";
  fxRate: number | null;
  responsible: string;
  version: string;
};

export type ErrorLineaCsv = { linea: number; mensaje: string };

function dividirLineaCsv(linea: string): string[] {
  const out: string[] = [];
  let actual = "";
  let entreComillas = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (entreComillas) {
      if (ch === '"') {
        if (linea[i + 1] === '"') {
          actual += '"';
          i++;
        } else {
          entreComillas = false;
        }
      } else {
        actual += ch;
      }
    } else if (ch === '"') {
      entreComillas = true;
    } else if (ch === ",") {
      out.push(actual);
      actual = "";
    } else {
      actual += ch;
    }
  }
  out.push(actual);
  return out.map((v) => v.trim());
}

/**
 * Valida y normaliza los campos de una línea de presupuesto. Usado por la
 * captura manual y por el importador CSV.
 */
export function validarCamposPresupuesto(
  campos: {
    cuenta: string;
    mes: string;
    monto: string;
    moneda: string;
    tasa: string;
    responsable: string;
    version: string;
  },
  cuentasPermitidas?: readonly CuentaParaPresupuesto[],
): { ok: true; fila: FilaPresupuestoValidada } | { ok: false; error: string } {
  const cuentaTxt = campos.cuenta.trim();
  const mes = primerDiaDeMes(campos.mes.trim());
  if (!cuentaTxt) return { ok: false, error: "La cuenta es obligatoria." };
  if (!mes) {
    return { ok: false, error: "El mes debe ser válido con formato AAAA-MM (o AAAA-MM-01)." };
  }

  let cuentaCodigo = cuentaTxt;
  let accountId: string | null = null;
  if (cuentasPermitidas) {
    const encontrada =
      cuentasPermitidas.find((c) => c.code === cuentaTxt) ??
      cuentasPermitidas.find((c) => c.id === cuentaTxt);
    if (!encontrada) {
      return {
        ok: false,
        error: `La cuenta «${cuentaTxt}» no existe o no es una cuenta postable de resultado.`,
      };
    }
    cuentaCodigo = encontrada.code;
    accountId = encontrada.id;
  } else {
    accountId = cuentaTxt;
  }

  const montoTxt = campos.monto.trim();
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(montoTxt)) {
    return { ok: false, error: "El monto debe ser un número mayor o igual a 0 con hasta 2 decimales." };
  }
  const monto = Number(montoTxt.replace(",", "."));
  if (!Number.isFinite(monto) || monto < 0 || monto >= 1_000_000_000_000) {
    return { ok: false, error: "El monto está fuera de rango." };
  }

  const moneda = campos.moneda.trim().toUpperCase();
  if (moneda !== "USD" && moneda !== "VES" && moneda !== "CNY") {
    return { ok: false, error: "La moneda debe ser USD, VES o CNY." };
  }
  const tasaTxt = campos.tasa.trim();
  let fxRate: number | null = null;
  if (moneda === "USD") {
    if (tasaTxt !== "") {
      return { ok: false, error: "En USD la tasa debe quedar vacía (USD es canónico)." };
    }
  } else {
    const tasa = Number(tasaTxt.replace(",", "."));
    const valida = tasaValida(tasa);
    if (!tasaTxt || valida === null) {
      return { ok: false, error: `Indica una tasa explícita mayor que 0 para ${moneda}.` };
    }
    fxRate = valida;
  }

  const responsible = campos.responsable.trim();
  if (!responsible || responsible.length > 120) {
    return { ok: false, error: "El responsable es obligatorio (hasta 120 caracteres)." };
  }
  const version = campos.version.trim();
  if (!version || version.length > 60) {
    return { ok: false, error: "La versión es obligatoria (hasta 60 caracteres)." };
  }

  return {
    ok: true,
    fila: {
      accountId: accountId!,
      cuentaCodigo,
      periodMonth: mes,
      amount: round2(monto),
      currency: moneda,
      fxRate,
      responsible,
      version,
    },
  };
}

export const MAX_FILAS_CSV_PRESUPUESTO = 5000;

/**
 * Parsea el CSV de presupuesto (encabezado `cuenta,mes,monto,moneda,tasa,
 * responsable,version`) con validación línea a línea. Si hay cualquier error,
 * `filas` queda vacío y los errores se listan para que no se guarde nada a
 * medias. Niega duplicados de versión + cuenta + mes dentro del archivo.
 */
export function parsearCsvPresupuesto(
  texto: string,
  cuentasPermitidas?: readonly CuentaParaPresupuesto[],
): { filas: FilaPresupuestoValidada[]; errores: ErrorLineaCsv[] } {
  const lineas = texto.replace(/^\uFEFF/, "").split(/\r?\n/);
  const errores: ErrorLineaCsv[] = [];
  let headerEncontrado = false;
  const filas: FilaPresupuestoValidada[] = [];
  const vistos = new Map<string, number>();
  let totalDatos = 0;

  for (let i = 0; i < lineas.length; i++) {
    const raw = lineas[i];
    const numLinea = i + 1;
    if (!raw.trim()) continue;
    const partes = dividirLineaCsv(raw);
    if (!headerEncontrado) {
      const norm = partes.map((p) => p.toLowerCase());
      const ok =
        norm.length === COLUMNAS_CSV_PRESUPUESTO.length &&
        COLUMNAS_CSV_PRESUPUESTO.every((c, idx) => norm[idx] === c);
      if (!ok) {
        return {
          filas: [],
          errores: [
            {
              linea: numLinea,
              mensaje: `El encabezado debe ser exactamente: ${COLUMNAS_CSV_PRESUPUESTO.join(",")}.`,
            },
          ],
        };
      }
      headerEncontrado = true;
      continue;
    }
    if (partes.length !== COLUMNAS_CSV_PRESUPUESTO.length) {
      errores.push({
        linea: numLinea,
        mensaje: `Se esperaban ${COLUMNAS_CSV_PRESUPUESTO.length} columnas y llegaron ${partes.length}.`,
      });
      continue;
    }
    totalDatos += 1;
    if (totalDatos > MAX_FILAS_CSV_PRESUPUESTO) {
      errores.push({
        linea: numLinea,
        mensaje: `El archivo supera el tope de ${MAX_FILAS_CSV_PRESUPUESTO} filas.`,
      });
      break;
    }
    const res = validarCamposPresupuesto(
      {
        cuenta: partes[0],
        mes: partes[1],
        monto: partes[2],
        moneda: partes[3],
        tasa: partes[4],
        responsable: partes[5],
        version: partes[6],
      },
      cuentasPermitidas,
    );
    if (!res.ok) {
      errores.push({ linea: numLinea, mensaje: res.error });
      continue;
    }
    const clave = `${res.fila.version}|${res.fila.accountId}|${res.fila.periodMonth}`;
    const previa = vistos.get(clave);
    if (previa !== undefined) {
      errores.push({
        linea: numLinea,
        mensaje: `Línea duplicada para la versión, cuenta y mes de la línea ${previa}.`,
      });
      continue;
    }
    vistos.set(clave, numLinea);
    filas.push(res.fila);
  }

  if (!headerEncontrado) {
    errores.push({
      linea: 1,
      mensaje: `Falta el encabezado: ${COLUMNAS_CSV_PRESUPUESTO.join(",")}.`,
    });
  }
  if (errores.length > 0) return { filas: [], errores };
  if (filas.length === 0) {
    return { filas: [], errores: [{ linea: 1, mensaje: "El CSV no tiene filas de presupuesto." }] };
  }
  return { filas, errores: [] };
}

/** Plantilla CSV descargable con las columnas esperadas. */
export function plantillaCsvPresupuesto(): string {
  return `${COLUMNAS_CSV_PRESUPUESTO.join(",")}\r\n6.1.1,2026-01,1200.00,USD,,Ana Contadora,2026-v1\r\n4.1.1,2026-01,5000.00,USD,,Ana Contadora,2026-v1\r\n`;
}

// ── Texto de variaciones para pantalla/exportación ──────────────

export function textoCumplimiento(pct: number | null | undefined): string {
  if (pct == null || !Number.isFinite(pct)) return "—";
  return `${String(Math.round(pct * 100) / 100).replace(".", ",")} %`;
}

export function textoVariacionPresupuesto(
  v: Variacion,
  moneda: MonedaReporte,
  tasa: number | null,
): { monto: string; pct: string } {
  const abs = formatearMontoReporte(Math.abs(v.delta), moneda, tasa);
  const monto = v.delta > 0 ? `+${abs}` : v.delta < 0 ? `-${abs}` : abs;
  const pct =
    v.pct == null
      ? "—"
      : `${v.pct > 0 ? "+" : ""}${String(Math.round(v.pct * 100) / 100).replace(".", ",")} %`;
  return { monto, pct };
}
