/**
 * SDD-0750 · Módulo Reportes Fase 3A — motor puro de libros contables.
 *
 * Un solo cálculo por reporte, consumido por la pantalla, el CSV y el PDF:
 *  - Libro mayor por cuenta (General Ledger): saldo inicial anterior al desde,
 *    movimientos del rango con saldo corrido natural, totales de debe/haber y
 *    saldo final; incluye subcuentas por prefijo de código.
 *  - Libro diario / lista de transacciones: asientos asentados y vivos del
 *    rango con sus líneas, filtros por cuenta y origen/tipo de documento,
 *    totales de debe y haber y cuadre.
 *
 * Sin Supabase, sin React y sin `"use client"`. Las fechas, cuentas y asientos
 * llegan por argumento para que las pruebas sean determinísticas. Los importes
 * están en USD funcional; la moneda elegida es solo de visualización.
 */

import {
  ACCT_TYPE_LABEL,
  compareCodes,
  normalSide,
  type AcctType,
} from "@/lib/studio/account-types";
import { isCalendarDate } from "@/lib/shared/fechas-caracas";
import { tasaValida } from "@/lib/shared/fx";
import { origenDelAsiento } from "@/lib/studio/accounting/libro-control";
import {
  formatearMontoReporte,
  round2,
  type MonedaReporte,
  type OpcionFiltro,
} from "./types";

// ── Filtros y URLs ─────────────────────────────────────────────

export type CuentaLibro = {
  id: string;
  code: string;
  name: string;
  type: AcctType;
  is_postable?: boolean;
};

export type FiltrosLibroMayor = {
  /** id o código de la cuenta; null = sin cuenta elegida. */
  cuentaId: string | null;
  /** YYYY-MM-DD, inclusive. */
  desde: string;
  /** YYYY-MM-DD, inclusive. */
  hasta: string;
  moneda: MonedaReporte;
  /** Unidades de la moneda elegida por 1 USD. Obligatoria si moneda != USD. */
  tasa: number | null;
};

export type FiltrosDiario = {
  /** YYYY-MM-DD, inclusive. */
  desde: string;
  /** YYYY-MM-DD, inclusive. */
  hasta: string;
  /** id o código de la cuenta; null = todas. */
  cuenta: string | null;
  /** `source` crudo del asiento; null = todos los orígenes. */
  origen: string | null;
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

function parseRango(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
  errores: string[],
): { desde: string; hasta: string } {
  const baseDia = hoyValido(hoy);
  const base = { desde: `${baseDia.slice(0, 7)}-01`, hasta: baseDia };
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
  return { desde, hasta };
}

/** Filtros del libro mayor: cuenta opcional, rango y moneda. */
export function parseFiltrosLibroMayor(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosLibroMayor; errores: string[] } {
  const errores: string[] = [];
  const { desde, hasta } = parseRango(raw, hoy, errores);
  const cuentaRaw = leerTexto(raw.cuenta);
  const cuentaId = cuentaRaw ? cuentaRaw : null;
  const { moneda, tasa } = parseMonedaYTasa(raw, errores);
  return { filtros: { cuentaId, desde, hasta, moneda, tasa }, errores };
}

/** Filtros del libro diario: rango, cuenta y origen/tipo de documento. */
export function parseFiltrosDiario(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosDiario; errores: string[] } {
  const errores: string[] = [];
  const { desde, hasta } = parseRango(raw, hoy, errores);
  const cuentaRaw = leerTexto(raw.cuenta);
  const origenRaw = leerTexto(raw.origen);
  const { moneda, tasa } = parseMonedaYTasa(raw, errores);
  return {
    filtros: {
      desde,
      hasta,
      cuenta: cuentaRaw ? cuentaRaw : null,
      origen: origenRaw ? origenRaw : null,
      moneda,
      tasa,
    },
    errores,
  };
}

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

export function queryFiltrosLibroMayor(f: FiltrosLibroMayor): string {
  const sp = new URLSearchParams();
  if (f.cuentaId) sp.set("cuenta", f.cuentaId);
  sp.set("desde", f.desde);
  sp.set("hasta", f.hasta);
  ponerMoneda(sp, f.moneda, f.tasa);
  return sp.toString();
}

export function queryFiltrosDiario(f: FiltrosDiario): string {
  const sp = new URLSearchParams();
  sp.set("desde", f.desde);
  sp.set("hasta", f.hasta);
  if (f.cuenta) sp.set("cuenta", f.cuenta);
  if (f.origen) sp.set("origen", f.origen);
  ponerMoneda(sp, f.moneda, f.tasa);
  return sp.toString();
}

export function hrefPdfLibroMayor(f: FiltrosLibroMayor): string {
  return `/studio/reportes/libro-mayor/pdf?${queryFiltrosLibroMayor(f)}`;
}

export function hrefPdfDiario(f: FiltrosDiario): string {
  return `/studio/reportes/libro-diario/pdf?${queryFiltrosDiario(f)}`;
}

// ── Cuentas y jerarquía ────────────────────────────────────────

/** Busca una cuenta por id o por código exacto. */
export function buscarCuentaLibro(
  cuentas: readonly CuentaLibro[],
  clave: string | null | undefined,
): CuentaLibro | null {
  const k = String(clave ?? "").trim();
  if (!k) return null;
  return cuentas.find((c) => c.id === k || c.code === k) ?? null;
}

/**
 * Ids de la cuenta y sus subcuentas por prefijo de código (`4.5` incluye
 * `4.5.1`, `4.5.2.1`, …). Mismo criterio que el drill-down de cuenta.
 */
export function idsDeCuentaConHijas(
  cuenta: CuentaLibro,
  cuentas: readonly CuentaLibro[],
): Set<string> {
  const prefijo = `${cuenta.code}.`;
  return new Set(
    cuentas
      .filter((c) => c.id === cuenta.id || c.code === cuenta.code || c.code.startsWith(prefijo))
      .map((c) => c.id)
      .concat(cuenta.id),
  );
}

// ── Tipos de entrada crudos ────────────────────────────────────

export type OrigenDocumentoLibro = { label: string; href: string };

export type LineaMayorCruda = {
  lineId: string;
  entryId: string;
  entryCode: string;
  entryDate: string;
  source: string;
  memo: string | null;
  lineMemo: string | null;
  accountId: string;
  debit: number;
  credit: number;
  /** Estado del asiento; por defecto `asentado` si no se informa. */
  estado?: string;
  deletedAt?: string | null;
  origenes?: readonly OrigenDocumentoLibro[];
};

export type LineaAsientoLibro = {
  id: string;
  account_id: string;
  debit: number;
  credit: number;
  line_memo: string | null;
};

export type AsientoLibro = {
  id: string;
  entry_code: string;
  entry_date: string;
  memo: string | null;
  source: string;
  status: string;
  deleted_at?: string | null;
  lines: readonly LineaAsientoLibro[];
  origenes?: readonly OrigenDocumentoLibro[];
};

function numero(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function asientoVivo(asiento: { status?: string | null; deleted_at?: string | null }): boolean {
  const status = asiento.status ?? "asentado";
  return status === "asentado" && (asiento.deleted_at ?? null) == null;
}

// ── Libro mayor por cuenta ─────────────────────────────────────

export type LibroMayorInput = {
  filtros: FiltrosLibroMayor;
  cuenta: CuentaLibro;
  cuentas: readonly CuentaLibro[];
  /** Líneas de la cuenta y sus subcuentas (hasta el `hasta`; se filtra aquí). */
  lineas: readonly LineaMayorCruda[];
  /** false si falta una tabla documental conocida: solo se degradan enlaces. */
  enlacesOrigenDisponibles?: boolean;
};

export type MovimientoLibroMayor = {
  lineId: string;
  entryId: string;
  entryCode: string;
  entryDate: string;
  source: string;
  origenLabel: string;
  cuentaId: string;
  cuentaCode: string;
  cuentaName: string;
  memo: string | null;
  lineMemo: string | null;
  debit: number;
  credit: number;
  /** Saldo corrido con signo natural de la cuenta, en USD. */
  saldoCorrienteUsd: number;
  origenes: OrigenDocumentoLibro[];
};

export type LibroMayorReporte = {
  filtros: FiltrosLibroMayor;
  cuenta: CuentaLibro & { tipoLabel: string; lado: "debit" | "credit" };
  cuentasIncluidas: { id: string; code: string; name: string }[];
  incluyeSubcuentas: boolean;
  /** Saldo inicial con signo natural de la cuenta (USD). */
  saldoInicialUsd: number;
  /** Saldo inicial como débito − haber (USD). */
  saldoInicialNetoUsd: number;
  totalDebeUsd: number;
  totalHaberUsd: number;
  /** Saldo final con signo natural de la cuenta (USD). */
  saldoFinalUsd: number;
  /** Saldo final como débito − haber (USD). */
  saldoFinalNetoUsd: number;
  movimientos: MovimientoLibroMayor[];
  cantidadMovimientos: number;
  sinMovimiento: boolean;
  enlacesOrigenDisponibles: boolean;
  advertencias: string[];
};

/**
 * Libro mayor de una cuenta y sus subcuentas para un rango: el saldo inicial
 * sale de las líneas con fecha anterior a `desde`; los movimientos del rango
 * llevan saldo corrido con el signo natural del tipo de cuenta. Solo entran
 * asientos asentados y no borrados. Invariante: saldo inicial + movimientos =
 * saldo final.
 */
export function calcularLibroMayor(input: LibroMayorInput): LibroMayorReporte {
  const { filtros, cuenta } = input;
  const todas = input.cuentas.length > 0 ? [...input.cuentas] : [cuenta];
  if (!todas.some((c) => c.id === cuenta.id)) todas.push(cuenta);
  const porId = new Map(todas.map((c) => [c.id, c]));
  const idsCuenta = idsDeCuentaConHijas(cuenta, todas);
  const lado = normalSide(cuenta.type);
  const signo = lado === "debit" ? 1 : -1;
  const enlacesOrigenDisponibles = input.enlacesOrigenDisponibles !== false;

  const incluidas = todas
    .filter((c) => idsCuenta.has(c.id))
    .sort((a, b) => compareCodes(a.code, b.code));

  let saldoInicialNeto = 0;
  const enRango: LineaMayorCruda[] = [];
  for (const l of input.lineas) {
    if (l.estado != null && l.estado !== "asentado") continue;
    if ((l.deletedAt ?? null) != null) continue;
    if (!idsCuenta.has(l.accountId)) continue;
    if (l.entryDate > filtros.hasta) continue;
    if (l.entryDate < filtros.desde) {
      saldoInicialNeto = round2(
        saldoInicialNeto + numero(l.debit) - numero(l.credit),
      );
    } else {
      enRango.push(l);
    }
  }
  saldoInicialNeto = round2(saldoInicialNeto);

  enRango.sort((a, b) => {
    if (a.entryDate !== b.entryDate) return a.entryDate < b.entryDate ? -1 : 1;
    if (a.entryCode !== b.entryCode) return a.entryCode < b.entryCode ? -1 : 1;
    if (a.entryId !== b.entryId) return a.entryId < b.entryId ? -1 : 1;
    return a.lineId < b.lineId ? -1 : a.lineId > b.lineId ? 1 : 0;
  });

  let acumuladoNeto = saldoInicialNeto;
  let totalDebe = 0;
  let totalHaber = 0;
  const movimientos: MovimientoLibroMayor[] = enRango.map((l) => {
    const debit = round2(numero(l.debit));
    const credit = round2(numero(l.credit));
    totalDebe = round2(totalDebe + debit);
    totalHaber = round2(totalHaber + credit);
    acumuladoNeto = round2(acumuladoNeto + debit - credit);
    const info = porId.get(l.accountId);
    const source = l.source || "manual";
    return {
      lineId: l.lineId,
      entryId: l.entryId,
      entryCode: l.entryCode,
      entryDate: l.entryDate,
      source,
      origenLabel: origenDelAsiento(source),
      cuentaId: l.accountId,
      cuentaCode: info?.code ?? cuenta.code,
      cuentaName: info?.name ?? cuenta.name,
      memo: l.memo,
      lineMemo: l.lineMemo,
      debit,
      credit,
      saldoCorrienteUsd: round2(signo * acumuladoNeto),
      origenes: [...(l.origenes ?? [])],
    };
  });

  const saldoInicialUsd = round2(signo * saldoInicialNeto);
  const saldoFinalNetoUsd = round2(acumuladoNeto);
  const saldoFinalUsd = round2(signo * saldoFinalNetoUsd);

  const advertencias: string[] = [];
  if (!enlacesOrigenDisponibles) {
    advertencias.push(
      "Algunas tablas de origen documental no están disponibles en esta base: los montos del mayor son completos, pero faltan enlaces a documentos origen.",
    );
  }

  return {
    filtros,
    cuenta: {
      ...cuenta,
      tipoLabel: ACCT_TYPE_LABEL[cuenta.type] ?? cuenta.type,
      lado,
    },
    cuentasIncluidas: incluidas.map((c) => ({ id: c.id, code: c.code, name: c.name })),
    incluyeSubcuentas: incluidas.length > 1,
    saldoInicialUsd,
    saldoInicialNetoUsd: saldoInicialNeto,
    totalDebeUsd: totalDebe,
    totalHaberUsd: totalHaber,
    saldoFinalUsd,
    saldoFinalNetoUsd,
    movimientos,
    cantidadMovimientos: movimientos.length,
    sinMovimiento: movimientos.length === 0,
    enlacesOrigenDisponibles,
    advertencias,
  };
}

// ── Libro diario / lista de transacciones ──────────────────────

/** Tope declarado de líneas que pinta la pantalla del libro diario. */
export const DIARIO_LINEAS_PANTALLA_MAX = 500;

export type LibroDiarioInput = {
  filtros: FiltrosDiario;
  cuentas: readonly CuentaLibro[];
  asientos: readonly AsientoLibro[];
  enlacesOrigenDisponibles?: boolean;
};

export type LineaDiarioReporte = {
  lineId: string;
  entryId: string;
  entryCode: string;
  entryDate: string;
  source: string;
  origenLabel: string;
  memo: string | null;
  lineMemo: string | null;
  cuentaId: string;
  cuentaCode: string;
  cuentaName: string;
  debit: number;
  credit: number;
  origenes: OrigenDocumentoLibro[];
};

export type AsientoDiarioReporte = {
  entryId: string;
  entryCode: string;
  entryDate: string;
  source: string;
  origenLabel: string;
  memo: string | null;
  totalDebeUsd: number;
  totalHaberUsd: number;
  lineas: LineaDiarioReporte[];
};

export type LibroDiarioReporte = {
  filtros: FiltrosDiario;
  asientos: AsientoDiarioReporte[];
  lineas: LineaDiarioReporte[];
  totalDebeUsd: number;
  totalHaberUsd: number;
  diferenciaUsd: number;
  cuadra: boolean;
  totalAsientos: number;
  totalLineas: number;
  filtroCuenta: { id: string; code: string; name: string } | null;
  cuentaFiltradaNoEncontrada: boolean;
  enlacesOrigenDisponibles: boolean;
  advertencias: string[];
};

/**
 * Libro diario / lista de transacciones del rango: asientos asentados y vivos
 * con sus líneas, filtrables por cuenta (incluye subcuentas) y por origen.
 * Devuelve todas las líneas filtradas, sin recortes; el tope de pantalla es
 * solo de presentación.
 */
export function calcularLibroDiario(input: LibroDiarioInput): LibroDiarioReporte {
  const { filtros, cuentas } = input;
  const enlacesOrigenDisponibles = input.enlacesOrigenDisponibles !== false;
  const porId = new Map(cuentas.map((c) => [c.id, c]));
  const cuentaFiltro = filtros.cuenta
    ? buscarCuentaLibro(cuentas, filtros.cuenta)
    : null;
  const cuentaFiltradaNoEncontrada = Boolean(filtros.cuenta) && !cuentaFiltro;
  const idsCuenta = cuentaFiltro
    ? idsDeCuentaConHijas(cuentaFiltro, cuentas)
    : filtros.cuenta
      ? new Set<string>()
      : null;

  const asientosVivos = input.asientos
    .filter((a) => asientoVivo(a))
    .filter((a) => a.entry_date >= filtros.desde && a.entry_date <= filtros.hasta)
    .filter((a) => !filtros.origen || a.source === filtros.origen)
    .sort((a, b) => {
      if (a.entry_date !== b.entry_date) return a.entry_date < b.entry_date ? -1 : 1;
      if (a.entry_code !== b.entry_code) return a.entry_code < b.entry_code ? -1 : 1;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });

  const asientos: AsientoDiarioReporte[] = [];
  const lineas: LineaDiarioReporte[] = [];
  let totalDebe = 0;
  let totalHaber = 0;

  for (const a of asientosVivos) {
    const source = a.source || "manual";
    const origenLabel = origenDelAsiento(source);
    const origenes = [...(a.origenes ?? [])];
    const lineasOrdenadas = [...a.lines].sort((x, y) => {
      const ladoX = numero(x.debit) > 0 ? 0 : 1;
      const ladoY = numero(y.debit) > 0 ? 0 : 1;
      if (ladoX !== ladoY) return ladoX - ladoY;
      const cx = porId.get(x.account_id)?.code ?? "";
      const cy = porId.get(y.account_id)?.code ?? "";
      const cmp = compareCodes(cx, cy);
      if (cmp !== 0) return cmp;
      return x.id < y.id ? -1 : x.id > y.id ? 1 : 0;
    });

    const lineasAsiento: LineaDiarioReporte[] = [];
    let debeAsiento = 0;
    let haberAsiento = 0;
    for (const l of lineasOrdenadas) {
      if (idsCuenta && !idsCuenta.has(l.account_id)) continue;
      const info = porId.get(l.account_id);
      const debit = round2(numero(l.debit));
      const credit = round2(numero(l.credit));
      debeAsiento = round2(debeAsiento + debit);
      haberAsiento = round2(haberAsiento + credit);
      totalDebe = round2(totalDebe + debit);
      totalHaber = round2(totalHaber + credit);
      const fila: LineaDiarioReporte = {
        lineId: l.id,
        entryId: a.id,
        entryCode: a.entry_code,
        entryDate: a.entry_date,
        source,
        origenLabel,
        memo: a.memo,
        lineMemo: l.line_memo,
        cuentaId: l.account_id,
        cuentaCode: info?.code ?? "",
        cuentaName: info?.name ?? "",
        debit,
        credit,
        origenes,
      };
      lineasAsiento.push(fila);
      lineas.push(fila);
    }
    if (lineasAsiento.length === 0) continue;
    asientos.push({
      entryId: a.id,
      entryCode: a.entry_code,
      entryDate: a.entry_date,
      source,
      origenLabel,
      memo: a.memo,
      totalDebeUsd: debeAsiento,
      totalHaberUsd: haberAsiento,
      lineas: lineasAsiento,
    });
  }

  const diferenciaUsd = round2(totalDebe - totalHaber);
  const cuadra = Math.abs(diferenciaUsd) < 0.005;

  const advertencias: string[] = [];
  if (cuentaFiltradaNoEncontrada) {
    advertencias.push(
      "La cuenta filtrada no existe en el plan de cuentas; no hay líneas para mostrar.",
    );
  }
  if (!enlacesOrigenDisponibles) {
    advertencias.push(
      "Algunas tablas de origen documental no están disponibles en esta base: los montos del diario son completos, pero faltan enlaces a documentos origen.",
    );
  }
  if (!cuadra && !filtros.cuenta) {
    advertencias.push(
      `El libro diario no cuadra: Debe − Haber = ${formatearMontoReporte(diferenciaUsd, filtros.moneda, filtros.tasa)}.`,
    );
  }

  return {
    filtros,
    asientos,
    lineas,
    totalDebeUsd: totalDebe,
    totalHaberUsd: totalHaber,
    diferenciaUsd,
    cuadra,
    totalAsientos: asientos.length,
    totalLineas: lineas.length,
    filtroCuenta: cuentaFiltro
      ? { id: cuentaFiltro.id, code: cuentaFiltro.code, name: cuentaFiltro.name }
      : null,
    cuentaFiltradaNoEncontrada,
    enlacesOrigenDisponibles,
    advertencias,
  };
}

/** Opciones de cuenta para los selectores de filtros. */
export function opcionesCuentasLibro(cuentas: readonly CuentaLibro[]): OpcionFiltro[] {
  return [...cuentas]
    .sort((a, b) => compareCodes(a.code, b.code))
    .map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` }));
}

/**
 * Aviso de la pantalla cuando el tope declarado recorta las líneas visibles.
 * null si se ven todas. Las exportaciones y los totales usan el total real.
 */
export function textoTruncadoDiario(total: number, mostradas: number): string | null {
  if (total <= mostradas) return null;
  const n = (x: number) => x.toLocaleString("es-VE");
  return (
    `Mostrando ${n(mostradas)} de ${n(total)} líneas filtradas en pantalla.` +
    " Los totales, el CSV y el PDF incluyen todas las líneas."
  );
}
