/**
 * SDD-0751 · Módulo Reportes Fase 3B inicial — motor puro del flujo de caja
 * directo de cuentas de efectivo.
 *
 * Un solo cálculo, consumido por la pantalla, el CSV y el PDF:
 *  - saldo inicial = saldo neto de las líneas de efectivo anteriores al desde;
 *  - entradas y salidas operativas del rango agrupadas por cuenta, categoría
 *    (cuenta contraparte) y contraparte (cliente/proveedor del documento);
 *  - transferencias entre cuentas propias neteadas por min(debe, habrá) de
 *    efectivo y repartidas en centavos, para no inflar entradas ni salidas;
 *  - saldo final y verificación de la ecuación saldo inicial + entradas −
 *    salidas + transferencias netas = saldo final;
 *  - conciliación del cambio neto contra la diferencia de saldos de las
 *    cuentas de efectivo del Balance;
 *  - comparativo contra el período anterior de igual duración.
 *
 * Sin Supabase, sin React y sin `"use client"`. Las cuentas, asientos y saldos
 * del Balance llegan por argumento para que las pruebas sean determinísticas.
 * Los importes están en USD funcional; la moneda elegida es solo de
 * visualización con tasa explícita.
 */

import {
  ACCT_TYPE_LABEL,
  compareCodes,
  type AcctType,
} from "@/lib/studio/account-types";
import { isCalendarDate } from "@/lib/shared/fechas-caracas";
import { tasaValida } from "@/lib/shared/fx";
import { origenDelAsiento } from "@/lib/studio/accounting/libro-control";
import {
  formatearMontoReporte,
  rangoAnterior,
  variacion,
  type MonedaReporte,
  type OpcionFiltro,
  type RangoFechas,
  type Variacion,
} from "./types";
import type { OrigenDocumentoLibro } from "./libros";

// ── Etiquetas y criterio contable ──────────────────────────────

export const TITULO_FLUJO_CAJA = "Flujo de caja directo (cuentas de efectivo)";
export const ETIQUETA_SIN_CONTRAPARTE = "Sin contraparte";
export const ETIQUETA_SIN_CUENTA_CONTRAPARTE = "Sin contraparte contable";
export const ETIQUETA_TRANSFERENCIA = "Transferencia entre cuentas propias";

export const NOTA_BASE_FLUJO_CAJA =
  "Flujo de caja directo de cuentas de efectivo: cuentas postables con qbo_type = Bank o código 1.1.1.* (mismo criterio de isCashAccount e isBankOrCashAccount). Solo asientos asentados y vivos; importes en USD funcional (la moneda elegida es de visualización con tasa explícita). Las transferencias entre cuentas propias se netean y no inflan entradas ni salidas. Los pagos fuera de banco (efectivo/USDT) entran si su asiento usa una cuenta de efectivo identificada. No es el estado de flujos de efectivo de 3 secciones (operación/inversión/financiamiento) y no cubre conciliación bancaria contra extractos.";

// ── Filtros y URLs ─────────────────────────────────────────────

export type CuentaFlujo = {
  id: string;
  code: string;
  name: string;
  type: AcctType;
  qbo_type: string | null;
  is_postable?: boolean;
};

export type FiltrosFlujo = {
  /** YYYY-MM-DD, inclusive. */
  desde: string;
  /** YYYY-MM-DD, inclusive. */
  hasta: string;
  /** id o código de la cuenta de efectivo; null = todas. */
  cuenta: string | null;
  moneda: MonedaReporte;
  /** Unidades de la moneda elegida por 1 USD. Obligatoria si moneda != USD. */
  tasa: number | null;
};

/**
 * Criterio único de cuenta de efectivo, igual al que ya usan Cobranzas
 * (`isCashAccount` en payment-queries.ts) y Gastos (`isBankOrCashAccount` en
 * expense-settlement.ts): cuenta postable con `qbo_type = 'Bank'` o código que
 * empieza con `1.1.1`.
 */
export function esCuentaEfectivo(
  acct: Pick<CuentaFlujo, "code" | "qbo_type" | "is_postable">,
): boolean {
  if (!acct.is_postable) return false;
  return acct.qbo_type === "Bank" || acct.code.startsWith("1.1.1");
}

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

/** Filtros del flujo de caja directo: rango, cuenta de efectivo y moneda. */
export function parseFiltrosFlujo(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosFlujo; errores: string[] } {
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

export function queryFiltrosFlujo(f: FiltrosFlujo): string {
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

export function hrefPdfFlujo(f: FiltrosFlujo): string {
  return `/studio/reportes/flujo-caja/pdf?${queryFiltrosFlujo(f)}`;
}

/** Busca una cuenta de efectivo por id o por código exacto. */
export function buscarCuentaFlujo(
  cuentas: readonly CuentaFlujo[],
  clave: string | null | undefined,
): CuentaFlujo | null {
  const k = String(clave ?? "").trim();
  if (!k) return null;
  const encontrada = cuentas.find((c) => c.id === k || c.code === k) ?? null;
  if (!encontrada || !esCuentaEfectivo(encontrada)) return null;
  return encontrada;
}

/** Opciones de cuentas de efectivo para el selector de filtros. */
export function opcionesCuentasFlujo(cuentas: readonly CuentaFlujo[]): OpcionFiltro[] {
  return cuentas
    .filter(esCuentaEfectivo)
    .sort((a, b) => compareCodes(a.code, b.code))
    .map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` }));
}

// ── Entradas crudas y resultado ────────────────────────────────

export type LineaFlujoCruda = {
  lineId: string;
  entryId: string;
  accountId: string;
  debit: number;
  credit: number;
  lineMemo?: string | null;
};

export type AsientoFlujo = {
  id: string;
  entryCode: string;
  entryDate: string;
  memo: string | null;
  source: string;
  /** Estado del asiento; por defecto `asentado` si no se informa. */
  estado?: string;
  deletedAt?: string | null;
  lines: readonly LineaFlujoCruda[];
  origenes?: readonly OrigenDocumentoLibro[];
  /** Cliente o proveedor resuelto del documento origen; null = sin documento. */
  contraparte?: string | null;
};

export type SaldosBalanceEfectivo = {
  alHastaUsd: number;
  alDiaAnteriorUsd: number;
};

export type FlujoCajaInput = {
  filtros: FiltrosFlujo;
  cuentas: readonly CuentaFlujo[];
  asientos: readonly AsientoFlujo[];
  saldosBalance: SaldosBalanceEfectivo | null;
  enlacesOrigenDisponibles?: boolean;
};

export type CuentaFlujoResumen = {
  id: string;
  code: string;
  name: string;
  saldoInicialUsd: number;
  entradasUsd: number;
  salidasUsd: number;
  transferenciasEntradaUsd: number;
  transferenciasSalidaUsd: number;
  transferenciasNetasUsd: number;
  saldoFinalUsd: number;
  entradasAnteriorUsd: number;
  salidasAnteriorUsd: number;
  cambioNetoAnteriorUsd: number;
};

export type FilaCategoriaFlujo = {
  cuentaId: string | null;
  code: string;
  name: string;
  type: AcctType | null;
  tipoLabel: string;
  entradasUsd: number;
  salidasUsd: number;
  netoUsd: number;
};

export type FilaContraparteFlujo = {
  contraparte: string;
  entradasUsd: number;
  salidasUsd: number;
  netoUsd: number;
};

export type MovimientoFlujo = {
  lineId: string;
  entryId: string;
  entryCode: string;
  entryDate: string;
  source: string;
  origenLabel: string;
  cuentaId: string;
  cuentaCode: string;
  cuentaName: string;
  categoriaKey: string;
  categoriaCode: string;
  categoriaName: string;
  categoriaLabel: string;
  contraparte: string;
  memo: string | null;
  lineMemo: string | null;
  debit: number;
  credit: number;
  entradaUsd: number;
  salidaUsd: number;
  transferenciaEntradaUsd: number;
  transferenciaSalidaUsd: number;
  esTransferencia: boolean;
  origenes: OrigenDocumentoLibro[];
};

export type VerificacionFlujo = {
  saldoInicialUsd: number;
  entradasUsd: number;
  salidasUsd: number;
  transferenciasNetasUsd: number;
  /** saldo inicial + entradas − salidas + transferencias netas. */
  resultadoUsd: number;
  saldoFinalUsd: number;
  diferenciaUsd: number;
  cuadra: boolean;
  /** saldo inicial + entradas − salidas = saldo final (sin transferencias netas). */
  sinTransferenciasCuadra: boolean;
};

export type ConciliacionBalance = {
  saldoBalanceAlDiaAnteriorUsd: number;
  saldoBalanceAlHastaUsd: number;
  cambioNetoBalanceUsd: number;
  cambioNetoFlujoUsd: number;
  diferenciaUsd: number;
  conciliado: boolean;
};

export type FlujoCajaReporte = {
  titulo: string;
  filtros: FiltrosFlujo;
  rango: RangoFechas;
  rangoAnterior: RangoFechas;
  cuentaFiltro: { id: string; code: string; name: string } | null;
  cuentasEfectivo: { id: string; code: string; name: string }[];
  cuentaFiltradaNoEncontrada: boolean;
  sinCuentasEfectivo: boolean;
  saldoInicialUsd: number;
  entradasUsd: number;
  salidasUsd: number;
  transferenciasEntradaUsd: number;
  transferenciasSalidaUsd: number;
  transferenciasNetasUsd: number;
  cambioNetoUsd: number;
  saldoFinalUsd: number;
  verificacion: VerificacionFlujo;
  conciliacion: ConciliacionBalance | null;
  anterior: {
    entradasUsd: number;
    salidasUsd: number;
    transferenciasNetasUsd: number;
    cambioNetoUsd: number;
  };
  variaciones: {
    entradas: Variacion;
    salidas: Variacion;
    cambioNeto: Variacion;
  };
  porCuenta: CuentaFlujoResumen[];
  porCategoria: FilaCategoriaFlujo[];
  porContraparte: FilaContraparteFlujo[];
  movimientos: MovimientoFlujo[];
  enlacesOrigenDisponibles: boolean;
  advertencias: string[];
};

// ── Aritmética en centavos ─────────────────────────────────────

function aCentavos(n: unknown): number {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v * 100) : 0;
}

function deCentavos(c: number): number {
  return Number((Math.round(c) / 100).toFixed(2));
}

/**
 * Reparte `total` centavos entre `partes` proporcionalmente a sus pesos, con
 * residuo por mayor fracción (empate por índice). Conserva exactamente el total.
 */
function repartirCentavos(total: number, partes: readonly number[]): number[] {
  if (partes.length === 0) return [];
  const pesos = partes.map((p) => Math.max(0, Math.trunc(p)));
  const suma = pesos.reduce((s, p) => s + p, 0);
  if (total <= 0 || suma <= 0) return pesos.map(() => 0);
  const exactos = pesos.map((p) => (total * p) / suma);
  const base = exactos.map((x) => Math.floor(x));
  let resto = total - base.reduce((s, x) => s + x, 0);
  const orden = exactos
    .map((x, i) => ({ i, frac: x - Math.floor(x) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  let k = 0;
  while (resto > 0) {
    base[orden[k % orden.length].i] += 1;
    resto -= 1;
    k += 1;
  }
  return base;
}

function asientoVivo(a: { estado?: string | null; deletedAt?: string | null }): boolean {
  const estado = a.estado ?? "asentado";
  return estado === "asentado" && (a.deletedAt ?? null) == null;
}

function normalizarContraparte(v: string | null | undefined): string {
  const t = String(v ?? "").trim();
  return t || ETIQUETA_SIN_CONTRAPARTE;
}

type AcumuladorCategoria = {
  cuentaId: string | null;
  code: string;
  name: string;
  type: AcctType | null;
  entradasC: number;
  salidasC: number;
};

type AcumuladorCuenta = {
  saldoInicialC: number;
  entradasC: number;
  salidasC: number;
  transferInC: number;
  transferOutC: number;
  cambioActualC: number;
  entradasPrevC: number;
  salidasPrevC: number;
  transferInPrevC: number;
  transferOutPrevC: number;
  cambioPrevC: number;
};

const CATEGORIA_SIN_CUENTA = "__sin_cuenta_contraparte__";
const CATEGORIA_TRANSFERENCIA = "__transferencia__";

/**
 * Flujo de caja directo de las cuentas de efectivo en alcance. Ver el encabezado
 * del módulo para las reglas contables y la conciliación contra el Balance.
 */
export function calcularFlujoCajaDirecto(input: FlujoCajaInput): FlujoCajaReporte {
  const { filtros } = input;
  const enlacesOrigenDisponibles = input.enlacesOrigenDisponibles !== false;
  const rango: RangoFechas = { desde: filtros.desde, hasta: filtros.hasta };
  const rangoPrev = rangoAnterior(rango);

  const cuentasEfectivoTodas = input.cuentas
    .filter(esCuentaEfectivo)
    .sort((a, b) => compareCodes(a.code, b.code));

  const claveFiltro = String(filtros.cuenta ?? "").trim();
  const cuentaSeleccionada = claveFiltro ? buscarCuentaFlujo(input.cuentas, claveFiltro) : null;
  const cuentaFiltradaNoEncontrada = Boolean(claveFiltro) && cuentaSeleccionada === null;
  const sinCuentasEfectivo =
    !cuentaFiltradaNoEncontrada && cuentasEfectivoTodas.length === 0;

  const cuentasEnAlcance = cuentaFiltradaNoEncontrada
    ? []
    : cuentaSeleccionada
      ? [cuentaSeleccionada]
      : cuentasEfectivoTodas;

  const alcanceIds = new Set(cuentasEnAlcance.map((c) => c.id));
  const porCuentaId = new Map(input.cuentas.map((c) => [c.id, c]));
  const efectivoIds = new Set(cuentasEfectivoTodas.map((c) => c.id));

  const acumCuenta = new Map<string, AcumuladorCuenta>();
  for (const c of cuentasEnAlcance) {
    acumCuenta.set(c.id, {
      saldoInicialC: 0,
      entradasC: 0,
      salidasC: 0,
      transferInC: 0,
      transferOutC: 0,
      cambioActualC: 0,
      entradasPrevC: 0,
      salidasPrevC: 0,
      transferInPrevC: 0,
      transferOutPrevC: 0,
      cambioPrevC: 0,
    });
  }
  const acumCategoria = new Map<string, AcumuladorCategoria>();
  const acumContraparte = new Map<string, { entradasC: number; salidasC: number }>();
  const movimientos: MovimientoFlujo[] = [];

  const moverCategoria = (
    cuentaContraparte: CuentaFlujo | null,
    lado: "entrada" | "salida",
    cents: number,
  ) => {
    if (cents === 0) return { key: "", code: "", name: "", type: null as AcctType | null };
    const key = cuentaContraparte?.id ?? CATEGORIA_SIN_CUENTA;
    let slot = acumCategoria.get(key);
    if (!slot) {
      slot = {
        cuentaId: cuentaContraparte?.id ?? null,
        code: cuentaContraparte?.code ?? "",
        name: cuentaContraparte?.name ?? ETIQUETA_SIN_CUENTA_CONTRAPARTE,
        type: cuentaContraparte?.type ?? null,
        entradasC: 0,
        salidasC: 0,
      };
      acumCategoria.set(key, slot);
    }
    if (lado === "entrada") slot.entradasC += cents;
    else slot.salidasC += cents;
    return {
      key,
      code: cuentaContraparte?.code ?? "",
      name: cuentaContraparte?.name ?? ETIQUETA_SIN_CUENTA_CONTRAPARTE,
      type: cuentaContraparte?.type ?? null,
    };
  };

  const enAlgunRango = (fecha: string) =>
    (fecha >= rango.desde && fecha <= rango.hasta) ||
    (fecha >= rangoPrev.desde && fecha <= rangoPrev.hasta);

  const asientosValidos = input.asientos
    .filter((a) => asientoVivo(a))
    .filter((a) => a.entryDate <= filtros.hasta);

  // 1) Saldos iniciales y cambios netos crudos por cuenta de efectivo.
  for (const a of asientosValidos) {
    if (alcanceIds.size === 0) break;
    for (const l of a.lines) {
      const c = acumCuenta.get(l.accountId);
      if (!c) continue;
      const netoC = aCentavos(l.debit) - aCentavos(l.credit);
      if (a.entryDate < rango.desde) c.saldoInicialC += netoC;
      if (a.entryDate >= rango.desde && a.entryDate <= rango.hasta) {
        c.cambioActualC += netoC;
      }
      if (a.entryDate >= rangoPrev.desde && a.entryDate <= rangoPrev.hasta) {
        c.cambioPrevC += netoC;
      }
    }
  }

  // 2) Clasificación operativa, transferencias y detalle (rango actual y previo).
  for (const a of asientosValidos) {
    if (alcanceIds.size === 0) break;
    if (!enAlgunRango(a.entryDate)) continue;
    const esActual = a.entryDate >= rango.desde && a.entryDate <= rango.hasta;
    const esPrevio = a.entryDate >= rangoPrev.desde && a.entryDate <= rangoPrev.hasta;

    const lineasEfectivo = a.lines.filter((l) => efectivoIds.has(l.accountId));
    const lineasNoEfectivo = a.lines.filter((l) => !efectivoIds.has(l.accountId));

    const debitosEfectivo = lineasEfectivo.filter((l) => aCentavos(l.debit) > 0);
    const creditosEfectivo = lineasEfectivo.filter((l) => aCentavos(l.credit) > 0);
    const totalDebeC = debitosEfectivo.reduce((s, l) => s + aCentavos(l.debit), 0);
    const totalHaberC = creditosEfectivo.reduce((s, l) => s + aCentavos(l.credit), 0);
    const transferC = Math.min(totalDebeC, totalHaberC);
    const repartoDebe = repartirCentavos(
      transferC,
      debitosEfectivo.map((l) => aCentavos(l.debit)),
    );
    const repartoHaber = repartirCentavos(
      transferC,
      creditosEfectivo.map((l) => aCentavos(l.credit)),
    );
    const transferPorLinea = new Map<string, { debitoC: number; creditoC: number }>();
    debitosEfectivo.forEach((l, i) => {
      const actual = transferPorLinea.get(l.lineId) ?? { debitoC: 0, creditoC: 0 };
      actual.debitoC += repartoDebe[i] ?? 0;
      transferPorLinea.set(l.lineId, actual);
    });
    creditosEfectivo.forEach((l, i) => {
      const actual = transferPorLinea.get(l.lineId) ?? { debitoC: 0, creditoC: 0 };
      actual.creditoC += repartoHaber[i] ?? 0;
      transferPorLinea.set(l.lineId, actual);
    });

    const contrapartesEntrada = lineasNoEfectivo.filter((l) => aCentavos(l.credit) > 0);
    const contrapartesSalida = lineasNoEfectivo.filter((l) => aCentavos(l.debit) > 0);
    const contraparte = normalizarContraparte(a.contraparte);
    const source = a.source || "manual";
    const origenLabel = origenDelAsiento(source);

    for (const l of a.lines) {
      if (!alcanceIds.has(l.accountId)) continue;
      const cuenta = acumCuenta.get(l.accountId);
      if (!cuenta) continue;
      const infoCuenta = porCuentaId.get(l.accountId)!;

      const rawDebitC = aCentavos(l.debit);
      const rawCreditC = aCentavos(l.credit);
      const tr = transferPorLinea.get(l.lineId) ?? { debitoC: 0, creditoC: 0 };
      const opDebitC = rawDebitC - tr.debitoC;
      const opCreditC = rawCreditC - tr.creditoC;

      const categoriaPrincipal = {
        key: "",
        code: "",
        name: "",
      };
      let maxAsignado = -1;

      const registrarAsignacion = (
        cc: CuentaFlujo | null,
        lado: "entrada" | "salida",
        cents: number,
      ) => {
        if (cents <= 0) return;
        const cat = moverCategoria(cc, lado, cents);
        if (cents > maxAsignado) {
          maxAsignado = cents;
          categoriaPrincipal.key = cat.key;
          categoriaPrincipal.code = cat.code;
          categoriaPrincipal.name = cat.name;
        }
      };

      if (esActual) {
        if (opDebitC > 0) {
          if (contrapartesEntrada.length === 0) {
            registrarAsignacion(null, "entrada", opDebitC);
          } else {
            const reparto = repartirCentavos(
              opDebitC,
              contrapartesEntrada.map((cl) => aCentavos(cl.credit)),
            );
            contrapartesEntrada.forEach((cl, i) => {
              const monto = reparto[i] ?? 0;
              if (monto > 0) {
                registrarAsignacion(porCuentaId.get(cl.accountId) ?? null, "entrada", monto);
              }
            });
          }
        }
        if (opCreditC > 0) {
          if (contrapartesSalida.length === 0) {
            registrarAsignacion(null, "salida", opCreditC);
          } else {
            const reparto = repartirCentavos(
              opCreditC,
              contrapartesSalida.map((cl) => aCentavos(cl.debit)),
            );
            contrapartesSalida.forEach((cl, i) => {
              const monto = reparto[i] ?? 0;
              if (monto > 0) {
                registrarAsignacion(porCuentaId.get(cl.accountId) ?? null, "salida", monto);
              }
            });
          }
        }
        cuenta.entradasC += opDebitC;
        cuenta.salidasC += opCreditC;
        cuenta.transferInC += tr.debitoC;
        cuenta.transferOutC += tr.creditoC;
        if (opDebitC > 0 || opCreditC > 0) {
          const contra = acumContraparte.get(contraparte) ?? { entradasC: 0, salidasC: 0 };
          contra.entradasC += opDebitC;
          contra.salidasC += opCreditC;
          acumContraparte.set(contraparte, contra);
        }
      }
      if (esPrevio) {
        cuenta.entradasPrevC += opDebitC;
        cuenta.salidasPrevC += opCreditC;
        cuenta.transferInPrevC += tr.debitoC;
        cuenta.transferOutPrevC += tr.creditoC;
      }

      if (esActual) {
        const esTransferencia =
          tr.debitoC + tr.creditoC > 0 && opDebitC === 0 && opCreditC === 0;
        const sinCategoria =
          categoriaPrincipal.key === "" && (opDebitC > 0 || opCreditC > 0);
        const categoriaKey = esTransferencia
          ? CATEGORIA_TRANSFERENCIA
          : sinCategoria
            ? CATEGORIA_SIN_CUENTA
            : categoriaPrincipal.key;
        const categoriaCode = esTransferencia ? "" : categoriaPrincipal.code;
        const categoriaName = esTransferencia
          ? ETIQUETA_TRANSFERENCIA
          : sinCategoria
            ? ETIQUETA_SIN_CUENTA_CONTRAPARTE
            : categoriaPrincipal.name;
        const categoriaLabel = categoriaCode
          ? `${categoriaCode} · ${categoriaName}`
          : categoriaName;

        movimientos.push({
          lineId: l.lineId,
          entryId: a.id,
          entryCode: a.entryCode,
          entryDate: a.entryDate,
          source,
          origenLabel,
          cuentaId: l.accountId,
          cuentaCode: infoCuenta.code,
          cuentaName: infoCuenta.name,
          categoriaKey,
          categoriaCode,
          categoriaName,
          categoriaLabel,
          contraparte: esTransferencia ? ETIQUETA_TRANSFERENCIA : contraparte,
          memo: a.memo,
          lineMemo: l.lineMemo ?? null,
          debit: deCentavos(rawDebitC),
          credit: deCentavos(rawCreditC),
          entradaUsd: deCentavos(opDebitC),
          salidaUsd: deCentavos(opCreditC),
          transferenciaEntradaUsd: deCentavos(tr.debitoC),
          transferenciaSalidaUsd: deCentavos(tr.creditoC),
          esTransferencia,
          origenes: [...(a.origenes ?? [])],
        });
      }
    }
  }

  // 3) Consolidación por cuenta.
  const porCuenta: CuentaFlujoResumen[] = cuentasEnAlcance.map((c) => {
    const acc = acumCuenta.get(c.id)!;
    const saldoFinalC = acc.saldoInicialC + acc.cambioActualC;
    return {
      id: c.id,
      code: c.code,
      name: c.name,
      saldoInicialUsd: deCentavos(acc.saldoInicialC),
      entradasUsd: deCentavos(acc.entradasC),
      salidasUsd: deCentavos(acc.salidasC),
      transferenciasEntradaUsd: deCentavos(acc.transferInC),
      transferenciasSalidaUsd: deCentavos(acc.transferOutC),
      transferenciasNetasUsd: deCentavos(acc.transferInC - acc.transferOutC),
      saldoFinalUsd: deCentavos(saldoFinalC),
      entradasAnteriorUsd: deCentavos(acc.entradasPrevC),
      salidasAnteriorUsd: deCentavos(acc.salidasPrevC),
      cambioNetoAnteriorUsd: deCentavos(acc.cambioPrevC),
    };
  });

  const suma = (fn: (c: AcumuladorCuenta) => number): number =>
    cuentasEnAlcance.reduce((s, c) => s + fn(acumCuenta.get(c.id)!), 0);

  const saldoInicialC = suma((c) => c.saldoInicialC);
  const entradasC = suma((c) => c.entradasC);
  const salidasC = suma((c) => c.salidasC);
  const transferInC = suma((c) => c.transferInC);
  const transferOutC = suma((c) => c.transferOutC);
  const transferNetC = transferInC - transferOutC;
  const cambioActualC = suma((c) => c.cambioActualC);
  const saldoFinalC = saldoInicialC + cambioActualC;
  const cambioPrevC = suma((c) => c.cambioPrevC);
  const entradasPrevC = suma((c) => c.entradasPrevC);
  const salidasPrevC = suma((c) => c.salidasPrevC);
  const transferPrevInC = suma((c) => c.transferInPrevC);
  const transferPrevOutC = suma((c) => c.transferOutPrevC);

  const resultadoC = saldoInicialC + entradasC - salidasC + transferNetC;
  const diferenciaVerifC = resultadoC - saldoFinalC;
  const verificacion: VerificacionFlujo = {
    saldoInicialUsd: deCentavos(saldoInicialC),
    entradasUsd: deCentavos(entradasC),
    salidasUsd: deCentavos(salidasC),
    transferenciasNetasUsd: deCentavos(transferNetC),
    resultadoUsd: deCentavos(resultadoC),
    saldoFinalUsd: deCentavos(saldoFinalC),
    diferenciaUsd: deCentavos(diferenciaVerifC),
    cuadra: Math.abs(diferenciaVerifC) < 1,
    sinTransferenciasCuadra:
      Math.abs(saldoInicialC + entradasC - salidasC - saldoFinalC) < 1,
  };

  const porCategoria: FilaCategoriaFlujo[] = [...acumCategoria.values()]
    .map((cat) => ({
      cuentaId: cat.cuentaId,
      code: cat.code,
      name: cat.name,
      type: cat.type,
      tipoLabel: cat.type ? ACCT_TYPE_LABEL[cat.type] : "Sin cuenta",
      entradasUsd: deCentavos(cat.entradasC),
      salidasUsd: deCentavos(cat.salidasC),
      netoUsd: deCentavos(cat.entradasC - cat.salidasC),
    }))
    .sort((a, b) => {
      if (!a.code && b.code) return 1;
      if (a.code && !b.code) return -1;
      return compareCodes(a.code, b.code);
    });

  const porContraparte: FilaContraparteFlujo[] = [...acumContraparte.entries()]
    .map(([contraparte, v]) => ({
      contraparte,
      entradasUsd: deCentavos(v.entradasC),
      salidasUsd: deCentavos(v.salidasC),
      netoUsd: deCentavos(v.entradasC - v.salidasC),
    }))
    .sort((a, b) => a.contraparte.localeCompare(b.contraparte));

  movimientos.sort((a, b) => {
    if (a.entryDate !== b.entryDate) return a.entryDate < b.entryDate ? -1 : 1;
    if (a.entryCode !== b.entryCode) return a.entryCode < b.entryCode ? -1 : 1;
    if (a.entryId !== b.entryId) return a.entryId < b.entryId ? -1 : 1;
    return a.lineId < b.lineId ? -1 : a.lineId > b.lineId ? 1 : 0;
  });

  const advertencias: string[] = [];
  if (cuentaFiltradaNoEncontrada) {
    advertencias.push(
      "La cuenta filtrada no existe en el plan o no es una cuenta de efectivo (qbo_type Bank o código 1.1.1.* postable).",
    );
  }
  if (sinCuentasEfectivo) {
    advertencias.push(
      "No hay cuentas de efectivo en el plan de cuentas (cuentas postables con qbo_type Bank o código 1.1.1.*).",
    );
  }
  if (!enlacesOrigenDisponibles) {
    advertencias.push(
      "Algunas tablas de origen documental no están disponibles en esta base: los montos del flujo son completos, pero faltan enlaces a documentos origen.",
    );
  }
  if (!verificacion.cuadra) {
    advertencias.push(
      `La ecuación saldo inicial + entradas − salidas + transferencias netas no cuadra con el saldo final: diferencia de ${formatearMontoReporte(verificacion.diferenciaUsd, filtros.moneda, filtros.tasa)}.`,
    );
  }

  let conciliacion: ConciliacionBalance | null = null;
  if (input.saldosBalance && !cuentaFiltradaNoEncontrada) {
    const saldoBalanceDiaC = aCentavos(input.saldosBalance.alDiaAnteriorUsd);
    const saldoBalanceHastaC = aCentavos(input.saldosBalance.alHastaUsd);
    const cambioBalanceC = saldoBalanceHastaC - saldoBalanceDiaC;
    const cambioFlujoC = saldoFinalC - saldoInicialC;
    const difConcC = cambioFlujoC - cambioBalanceC;
    const conciliado = Math.abs(difConcC) < 1;
    conciliacion = {
      saldoBalanceAlDiaAnteriorUsd: deCentavos(saldoBalanceDiaC),
      saldoBalanceAlHastaUsd: deCentavos(saldoBalanceHastaC),
      cambioNetoBalanceUsd: deCentavos(cambioBalanceC),
      cambioNetoFlujoUsd: deCentavos(cambioFlujoC),
      diferenciaUsd: deCentavos(difConcC),
      conciliado,
    };
    if (!conciliado) {
      advertencias.push(
        `El cambio neto de efectivo no concilia contra la diferencia de saldos de las cuentas de efectivo del Balance: diferencia de ${formatearMontoReporte(deCentavos(difConcC), filtros.moneda, filtros.tasa)}.`,
      );
    }
  }

  const entradasUsd = deCentavos(entradasC);
  const salidasUsd = deCentavos(salidasC);
  const cambioNetoUsd = deCentavos(saldoFinalC - saldoInicialC);
  const anterior = {
    entradasUsd: deCentavos(entradasPrevC),
    salidasUsd: deCentavos(salidasPrevC),
    transferenciasNetasUsd: deCentavos(transferPrevInC - transferPrevOutC),
    cambioNetoUsd: deCentavos(cambioPrevC),
  };
  return {
    titulo: TITULO_FLUJO_CAJA,
    filtros,
    rango,
    rangoAnterior: rangoPrev,
    cuentaFiltro: cuentaSeleccionada
      ? { id: cuentaSeleccionada.id, code: cuentaSeleccionada.code, name: cuentaSeleccionada.name }
      : null,
    cuentasEfectivo: cuentasEnAlcance.map((c) => ({ id: c.id, code: c.code, name: c.name })),
    cuentaFiltradaNoEncontrada,
    sinCuentasEfectivo,
    saldoInicialUsd: deCentavos(saldoInicialC),
    entradasUsd,
    salidasUsd,
    transferenciasEntradaUsd: deCentavos(transferInC),
    transferenciasSalidaUsd: deCentavos(transferOutC),
    transferenciasNetasUsd: deCentavos(transferNetC),
    cambioNetoUsd,
    saldoFinalUsd: deCentavos(saldoFinalC),
    verificacion,
    conciliacion,
    anterior,
    variaciones: {
      entradas: variacion(entradasUsd, anterior.entradasUsd),
      salidas: variacion(salidasUsd, anterior.salidasUsd),
      cambioNeto: variacion(cambioNetoUsd, anterior.cambioNetoUsd),
    },
    porCuenta,
    porCategoria,
    porContraparte,
    movimientos,
    enlacesOrigenDisponibles,
    advertencias,
  };
}
