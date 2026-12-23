/**
 * SDD-0752 · Módulo Reportes Fase 3C — estado de flujos de efectivo de 3
 * secciones (operación, inversión y financiamiento).
 *
 * Reutiliza el cálculo puro del flujo de caja directo (SDD-0751, `flujo.ts`)
 * para saldos, verificación, conciliación contra el Balance y comparativo, y
 * agrega la clasificación de cada movimiento de efectivo en secciones según la
 * cuenta contraparte (categoría):
 *
 *  - Operación: cuentas de resultado (Ingresos, Costo de ventas, Gastos),
 *    activos corrientes distintos de efectivo (1.1.*, cuentas por cobrar,
 *    otros activos corrientes) y pasivos corrientes operativos (2.1.*,
 *    proveedores, tarjeta de crédito, impuestos y otros pasivos corrientes).
 *    Incluye comisiones bancarias y de procesador porque su contraparte es
 *    una cuenta de gasto (6.10 / 6.*).
 *  - Inversión: activos fijos (subtipo activo_fijo, qbo_type Fixed Assets o
 *    código 1.2.*): compras y ventas de flota, equipos, mobiliario, etc.
 *  - Financiamiento: patrimonio (PT: capital, aportes y retiros del
 *    propietario) y pasivo no corriente o préstamos (subtipo pasivo_largo,
 *    qbo_type Long Term Liabilities o código 2.2.*).
 *  - No clasificadas: movimientos sin cuenta contraparte (asiento que solo
 *    toca efectivo o no tiene contraparte identificable), con cuenta
 *    contraparte ausente del plan o con una cuenta que no cumple ninguna regla
 *    anterior (tipo/subtipo/código no reconocido). Nunca se descartan: se
 *    muestran en su propia sección y con aviso en voz alta.
 *
 * Reglas adicionales, iguales al flujo directo:
 *  - Cuenta de efectivo: `esCuentaEfectivo` (postable y qbo_type Bank o
 *    código 1.1.1.*), que incluye caja chica y banco USDT si están en el plan.
 *  - Transferencias entre cuentas propias: se netean por min(debe, haber) de
 *    efectivo y quedan fuera de las tres secciones. Si un asiento mezcla
 *    transferencia y comisión, solo la comisión se clasifica (operación).
 *    Con filtro de una sola cuenta, las transferencias netas siguen fuera de
 *    las secciones y se muestran como componente explícito del cuadre.
 *  - Un asiento con varias cuentas contraparte reparte el movimiento de
 *    efectivo en proporción a sus importes (en centavos, residuo por mayor
 *    fracción), igual que el flujo directo; cada porción se clasifica por la
 *    cuenta contraparte que la origina. La contraparte (cliente/proveedor) se
 *    usa para el drill-down y la agrupación, pero no cambia la sección.
 *  - Efectivo fuera de banco (efectivo/USDT): entra cuando su asiento usa una
 *    cuenta de efectivo identificada; el reporte no reclasifica métodos de
 *    pago.
 *  - Solo asientos asentados y vivos; importes en USD funcional y moneda de
 *    visualización con tasa explícita (misma regla que los reportes previos).
 *
 * Sin Supabase, sin React y sin `"use client"`.
 */

import {
  ACCT_TYPE_LABEL,
  compareCodes,
  type AcctType,
} from "@/lib/studio/account-types";
import {
  calcularFlujoCajaDirecto,
  esCuentaEfectivo,
  ETIQUETA_SIN_CUENTA_CONTRAPARTE,
  queryFiltrosFlujo,
  type ConciliacionBalance,
  type CuentaFlujo,
  type FiltrosFlujo,
  type FlujoCajaInput,
  type FlujoCajaReporte,
  type MovimientoFlujo,
} from "./flujo";
import { formatearMontoReporte, variacion, type Variacion } from "./types";

// ── Etiquetas, secciones y clasificación ───────────────────────

export const TITULO_ESTADO_FLUJOS = "Estado de flujos de efectivo (3 secciones)";

export const NOTA_BASE_ESTADO_FLUJOS =
  "Estado de flujos de efectivo de 3 secciones sobre el flujo de caja directo: cuentas de efectivo postables con qbo_type = Bank o código 1.1.1.* (mismo criterio de isCashAccount e isBankOrCashAccount, incluye caja y banco USDT si están en el plan). Sección por cuenta contraparte: operación = resultado (I/CGS/G), activo corriente distinto de efectivo (1.1.*) y pasivo corriente operativo (2.1.*); inversión = activo fijo (1.2.*, Fixed Assets, subtipo activo_fijo); financiamiento = patrimonio PT y pasivo no corriente o préstamos (2.2.*, Long Term Liabilities, subtipo pasivo_largo); sin contraparte o cuenta sin regla = partidas no clasificadas visibles. Solo asientos asentados y vivos; importes en USD funcional (la moneda elegida es de visualización con tasa explícita). Las transferencias entre cuentas propias se netean y quedan fuera de las secciones. Las comisiones bancarias son salida de operación (su contraparte es una cuenta de gasto). Los pagos fuera de banco (efectivo/USDT) entran si su asiento usa una cuenta de efectivo identificada. No cubre conciliación bancaria contra extractos.";

export type SeccionFlujo = "operacion" | "inversion" | "financiamiento";
export type SeccionClasificacion = SeccionFlujo | "no_clasificada";

export const SECCIONES_TRES: readonly SeccionFlujo[] = [
  "operacion",
  "inversion",
  "financiamiento",
];

export const SECCIONES_FLUJO: readonly SeccionClasificacion[] = [
  ...SECCIONES_TRES,
  "no_clasificada",
];

export const SECCION_ETIQUETA: Record<SeccionClasificacion, string> = {
  operacion: "Actividades de operación",
  inversion: "Actividades de inversión",
  financiamiento: "Actividades de financiamiento",
  no_clasificada: "Partidas no clasificadas",
};

/** Cuenta del plan con el subtipo qbo-style para clasificar por regla. */
export type CuentaClasificable = CuentaFlujo & { subtype?: string | null };

export type ClasificacionCuenta = {
  seccion: SeccionClasificacion;
  regla: string;
};

function esBajoCodigo(code: string, prefijo: string): boolean {
  return code === prefijo || code.startsWith(`${prefijo}.`);
}

/**
 * Clasifica una cuenta contraparte en operación, inversión, financiamiento o
 * no clasificada. Reglas en orden explícito, documentadas en el encabezado:
 * tipo de cuenta, subtipo qbo-style, qbo_type y prefijo de código.
 */
export function clasificarCuentaContraparte(
  cuenta: Pick<CuentaClasificable, "code" | "type" | "qbo_type" | "subtype"> | null | undefined,
): ClasificacionCuenta {
  if (!cuenta) {
    return { seccion: "no_clasificada", regla: "sin cuenta contraparte" };
  }
  const code = String(cuenta.code ?? "");
  const qbo = String(cuenta.qbo_type ?? "").trim().toLowerCase();
  const subtype = String(cuenta.subtype ?? "").trim();

  switch (cuenta.type) {
    case "PT":
      return {
        seccion: "financiamiento",
        regla: "tipo Patrimonio (capital, aportes o retiros del propietario)",
      };
    case "I":
    case "CGS":
    case "G":
      return {
        seccion: "operacion",
        regla: `tipo ${ACCT_TYPE_LABEL[cuenta.type]} (resultado del período)`,
      };
    case "A": {
      if (subtype === "activo_fijo" || qbo === "fixed assets" || esBajoCodigo(code, "1.2")) {
        return {
          seccion: "inversion",
          regla: "activo fijo (subtipo activo_fijo, qbo_type Fixed Assets o código 1.2.*)",
        };
      }
      if (
        subtype === "banco_caja" ||
        subtype === "cuentas_cobrar" ||
        subtype === "activo_corriente" ||
        esBajoCodigo(code, "1.1") ||
        qbo === "accounts receivable (a/r)" ||
        qbo === "other current assets" ||
        qbo === "bank"
      ) {
        return {
          seccion: "operacion",
          regla: "activo corriente distinto de efectivo (código 1.1.*, subtipo corriente o qbo_type corriente)",
        };
      }
      return {
        seccion: "no_clasificada",
        regla: "cuenta de activo sin regla de sección",
      };
    }
    case "P": {
      if (subtype === "pasivo_largo" || qbo.startsWith("long term") || esBajoCodigo(code, "2.2")) {
        return {
          seccion: "financiamiento",
          regla: "pasivo no corriente o préstamo (subtipo pasivo_largo, qbo_type Long Term Liabilities o código 2.2.*)",
        };
      }
      if (
        subtype === "cuentas_pagar" ||
        subtype === "tarjeta_credito" ||
        subtype === "impuestos_pagar" ||
        subtype === "pasivo_corriente" ||
        esBajoCodigo(code, "2.1") ||
        qbo === "accounts payable (a/p)" ||
        qbo === "credit card" ||
        qbo === "other current liabilities" ||
        qbo === "other current liability"
      ) {
        return {
          seccion: "operacion",
          regla: "pasivo corriente operativo (código 2.1.*, subtipo corriente o qbo_type de pasivo corriente)",
        };
      }
      return {
        seccion: "no_clasificada",
        regla: "cuenta de pasivo sin regla de sección",
      };
    }
    default:
      return { seccion: "no_clasificada", regla: "tipo de cuenta desconocido" };
  }
}

// ── Filtros y URLs propias ─────────────────────────────────────

export function queryEstadoFlujos(f: FiltrosFlujo): string {
  return queryFiltrosFlujo(f);
}

export function hrefPdfEstadoFlujos(f: FiltrosFlujo): string {
  return `/studio/reportes/estado-flujos-efectivo/pdf?${queryEstadoFlujos(f)}`;
}

// ── Tipos del resultado ────────────────────────────────────────

export type FilaCategoriaSeccion = {
  cuentaId: string | null;
  code: string;
  name: string;
  type: AcctType | null;
  tipoLabel: string;
  regla: string;
  entradasUsd: number;
  salidasUsd: number;
  netoUsd: number;
};

export type SeccionFlujoResumen = {
  seccion: SeccionClasificacion;
  etiqueta: string;
  entradasUsd: number;
  salidasUsd: number;
  netoUsd: number;
  filas: FilaCategoriaSeccion[];
  anterior: {
    entradasUsd: number;
    salidasUsd: number;
    netoUsd: number;
  };
  variaciones: {
    entradas: Variacion;
    salidas: Variacion;
    neto: Variacion;
  };
  /** Movimientos de efectivo del período con al menos una porción en esta sección. */
  movimientos: number;
};

export type AsignacionSeccionMovimiento = {
  seccion: SeccionClasificacion;
  etiqueta: string;
  cuentaId: string | null;
  code: string;
  name: string;
  regla: string;
  entradasUsd: number;
  salidasUsd: number;
  netoUsd: number;
};

export type SeccionPrincipalMovimiento = SeccionClasificacion | "transferencia";

export type MovimientoEstadoFlujo = MovimientoFlujo & {
  seccionPrincipal: SeccionPrincipalMovimiento;
  seccionEtiqueta: string;
  esMixta: boolean;
  asignaciones: AsignacionSeccionMovimiento[];
};

export type CuadreSecciones = {
  /** Operación + inversión + financiamiento (neto). */
  sumaTresSeccionesUsd: number;
  /** Partidas no clasificadas (neto), mostradas aparte y nunca descartadas. */
  partidasNoClasificadasUsd: number;
  /** Transferencias entre cuentas propias netas (fuera de las secciones). */
  transferenciasNetasUsd: number;
  /** Entradas − salidas operativas del flujo directo. */
  entradasMenosSalidasUsd: number;
  cambioNetoUsd: number;
  /** (tres secciones + no clasificadas) − (entradas − salidas); debe ser 0. */
  diferenciaClasificacionUsd: number;
  /** Suma de las tres secciones − cambio neto de efectivo. */
  diferenciaTresSeccionesCambioNetoUsd: number;
  sumaTresSeccionesIgualCambioNeto: boolean;
  clasificacionCompleta: boolean;
  /** Cuadre completo: clasificación exacta y ecuación con transferencias netas. */
  cuadra: boolean;
};

export type ConciliacionBalanceSecciones = ConciliacionBalance & {
  sumaTresSeccionesUsd: number;
  partidasNoClasificadasUsd: number;
  transferenciasNetasUsd: number;
  /** Suma de las tres secciones − cambio neto de saldos de efectivo del Balance. */
  diferenciaTresSeccionesBalanceUsd: number;
  conciliadoTresSecciones: boolean;
};

export type EstadoFlujosEfectivoReporte = Omit<
  FlujoCajaReporte,
  "titulo" | "movimientos" | "conciliacion" | "advertencias" | "anterior"
> & {
  titulo: string;
  secciones: SeccionFlujoResumen[];
  operacionUsd: number;
  inversionUsd: number;
  financiamientoUsd: number;
  noClasificadasUsd: number;
  sumaTresSeccionesUsd: number;
  cuadre: CuadreSecciones;
  anterior: FlujoCajaReporte["anterior"] & {
    operacionUsd: number;
    inversionUsd: number;
    financiamientoUsd: number;
    noClasificadasUsd: number;
    sumaTresSeccionesUsd: number;
  };
  conciliacion: ConciliacionBalanceSecciones | null;
  movimientos: MovimientoEstadoFlujo[];
  advertencias: string[];
};

export type EstadoFlujosInput = Omit<FlujoCajaInput, "cuentas"> & {
  cuentas: readonly CuentaClasificable[];
};

// ── Aritmética en centavos (misma convención que flujo.ts) ─────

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

// ── Acumuladores de clasificación ──────────────────────────────

type AcumuladorFila = {
  cuentaId: string | null;
  code: string;
  name: string;
  type: AcctType | null;
  regla: string;
  entradasC: number;
  salidasC: number;
};

type AcumuladorSeccion = {
  entradasC: number;
  salidasC: number;
  anteriorEntradasC: number;
  anteriorSalidasC: number;
  filas: Map<string, AcumuladorFila>;
  lineas: Set<string>;
};

type AsignacionInterna = {
  seccion: SeccionClasificacion;
  cuentaId: string | null;
  code: string;
  name: string;
  type: AcctType | null;
  regla: string;
  entradasC: number;
  salidasC: number;
};

type ClasificacionLinea = {
  seccion: SeccionClasificacion;
  regla: string;
  cuentaId: string | null;
  code: string;
  name: string;
  type: AcctType | null;
};

function nuevoAcumulador(): AcumuladorSeccion {
  return {
    entradasC: 0,
    salidasC: 0,
    anteriorEntradasC: 0,
    anteriorSalidasC: 0,
    filas: new Map(),
    lineas: new Set(),
  };
}

const ORDEN_SECCION: Record<SeccionClasificacion, number> = {
  operacion: 0,
  inversion: 1,
  financiamiento: 2,
  no_clasificada: 3,
};

/**
 * Estado de flujos de efectivo de 3 secciones. Ver el encabezado del módulo
 * para las reglas de clasificación y los límites documentados.
 */
export function calcularEstadoFlujosEfectivo(
  input: EstadoFlujosInput,
): EstadoFlujosEfectivoReporte {
  const { filtros } = input;
  const base = calcularFlujoCajaDirecto(input);
  const fmt = (usd: number) => formatearMontoReporte(usd, filtros.moneda, filtros.tasa);

  const cuentasEfectivoTodas = input.cuentas
    .filter(esCuentaEfectivo)
    .sort((a, b) => compareCodes(a.code, b.code));
  const efectivoIds = new Set(cuentasEfectivoTodas.map((c) => c.id));
  const porCuentaId = new Map<string, CuentaClasificable>(
    input.cuentas.map((c) => [c.id, c]),
  );

  // Alcance de cuentas de efectivo (respeta filtro de una cuenta como el flujo directo).
  const claveFiltro = String(filtros.cuenta ?? "").trim();
  const cuentaSeleccionada = claveFiltro
    ? input.cuentas.find(
        (c) => (c.id === claveFiltro || c.code === claveFiltro) && esCuentaEfectivo(c),
      ) ?? null
    : null;
  const cuentasEnAlcance =
    base.cuentaFiltradaNoEncontrada || base.sinCuentasEfectivo
      ? []
      : cuentaSeleccionada
        ? [cuentaSeleccionada]
        : cuentasEfectivoTodas;
  const alcanceIds = new Set(cuentasEnAlcance.map((c) => c.id));

  const acumuladores = new Map<SeccionClasificacion, AcumuladorSeccion>(
    SECCIONES_FLUJO.map((s) => [s, nuevoAcumulador()]),
  );
  const asignacionesPorLinea = new Map<string, Map<string, AsignacionInterna>>();

  const clasificarLineaContraparte = (accountId: string): ClasificacionLinea => {
    const cuenta = porCuentaId.get(accountId);
    if (!cuenta) {
      return {
        seccion: "no_clasificada",
        regla: "cuenta contraparte no encontrada en el plan",
        cuentaId: accountId,
        code: "",
        name: `Cuenta desconocida (${accountId})`,
        type: null,
      };
    }
    const c = clasificarCuentaContraparte(cuenta);
    return {
      seccion: c.seccion,
      regla: c.regla,
      cuentaId: cuenta.id,
      code: cuenta.code,
      name: cuenta.name,
      type: cuenta.type,
    };
  };

  const clasificarSinContraparte = (): ClasificacionLinea => ({
    seccion: "no_clasificada",
    regla: "sin cuenta contraparte en el asiento",
    cuentaId: null,
    code: "",
    name: ETIQUETA_SIN_CUENTA_CONTRAPARTE,
    type: null,
  });

  const acumular = (
    clasif: ClasificacionLinea,
    lado: "entrada" | "salida",
    cents: number,
    esActual: boolean,
    lineId: string,
  ) => {
    if (cents <= 0) return;
    const acc = acumuladores.get(clasif.seccion)!;
    if (!esActual) {
      if (lado === "entrada") acc.anteriorEntradasC += cents;
      else acc.anteriorSalidasC += cents;
      return;
    }
    if (lado === "entrada") acc.entradasC += cents;
    else acc.salidasC += cents;
    acc.lineas.add(lineId);

    const filaKey = `${clasif.cuentaId ?? "__sin__"}|${clasif.code}|${clasif.name}|${clasif.regla}`;
    let fila = acc.filas.get(filaKey);
    if (!fila) {
      fila = {
        cuentaId: clasif.cuentaId,
        code: clasif.code,
        name: clasif.name,
        type: clasif.type,
        regla: clasif.regla,
        entradasC: 0,
        salidasC: 0,
      };
      acc.filas.set(filaKey, fila);
    }
    if (lado === "entrada") fila.entradasC += cents;
    else fila.salidasC += cents;

    let porLinea = asignacionesPorLinea.get(lineId);
    if (!porLinea) {
      porLinea = new Map();
      asignacionesPorLinea.set(lineId, porLinea);
    }
    const asigKey = `${clasif.seccion}|${clasif.cuentaId ?? "__sin__"}|${clasif.code}`;
    let asig = porLinea.get(asigKey);
    if (!asig) {
      asig = {
        seccion: clasif.seccion,
        cuentaId: clasif.cuentaId,
        code: clasif.code,
        name: clasif.name,
        type: clasif.type,
        regla: clasif.regla,
        entradasC: 0,
        salidasC: 0,
      };
      porLinea.set(asigKey, asig);
    }
    if (lado === "entrada") asig.entradasC += cents;
    else asig.salidasC += cents;
  };

  const asientosValidos = input.asientos
    .filter((a) => asientoVivo(a))
    .filter((a) => a.entryDate <= filtros.hasta);

  const rangoActual = { desde: filtros.desde, hasta: filtros.hasta };
  const rangoPrevio = base.rangoAnterior;
  const enAlgunRango = (fecha: string) =>
    (fecha >= rangoActual.desde && fecha <= rangoActual.hasta) ||
    (fecha >= rangoPrevio.desde && fecha <= rangoPrevio.hasta);

  for (const a of asientosValidos) {
    if (alcanceIds.size === 0) break;
    if (!enAlgunRango(a.entryDate)) continue;
    const esActual = a.entryDate >= rangoActual.desde && a.entryDate <= rangoActual.hasta;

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

    for (const l of a.lines) {
      if (!alcanceIds.has(l.accountId)) continue;
      const tr = transferPorLinea.get(l.lineId) ?? { debitoC: 0, creditoC: 0 };
      const opDebitC = aCentavos(l.debit) - tr.debitoC;
      const opCreditC = aCentavos(l.credit) - tr.creditoC;
      if (opDebitC <= 0 && opCreditC <= 0) continue;

      if (opDebitC > 0) {
        if (contrapartesEntrada.length === 0) {
          acumular(clasificarSinContraparte(), "entrada", opDebitC, esActual, l.lineId);
        } else {
          const reparto = repartirCentavos(
            opDebitC,
            contrapartesEntrada.map((cl) => aCentavos(cl.credit)),
          );
          contrapartesEntrada.forEach((cl, i) => {
            const monto = reparto[i] ?? 0;
            if (monto > 0) {
              acumular(clasificarLineaContraparte(cl.accountId), "entrada", monto, esActual, l.lineId);
            }
          });
        }
      }
      if (opCreditC > 0) {
        if (contrapartesSalida.length === 0) {
          acumular(clasificarSinContraparte(), "salida", opCreditC, esActual, l.lineId);
        } else {
          const reparto = repartirCentavos(
            opCreditC,
            contrapartesSalida.map((cl) => aCentavos(cl.debit)),
          );
          contrapartesSalida.forEach((cl, i) => {
            const monto = reparto[i] ?? 0;
            if (monto > 0) {
              acumular(clasificarLineaContraparte(cl.accountId), "salida", monto, esActual, l.lineId);
            }
          });
        }
      }
    }
  }

  const secciones: SeccionFlujoResumen[] = SECCIONES_FLUJO.map((seccion) => {
    const acc = acumuladores.get(seccion)!;
    const filas: FilaCategoriaSeccion[] = [...acc.filas.values()]
      .map((f) => ({
        cuentaId: f.cuentaId,
        code: f.code,
        name: f.name,
        type: f.type,
        tipoLabel: f.type ? ACCT_TYPE_LABEL[f.type] : "Sin cuenta",
        regla: f.regla,
        entradasUsd: deCentavos(f.entradasC),
        salidasUsd: deCentavos(f.salidasC),
        netoUsd: deCentavos(f.entradasC - f.salidasC),
      }))
      .sort((a, b) => {
        if (!a.code && b.code) return 1;
        if (a.code && !b.code) return -1;
        if (a.code && b.code) return compareCodes(a.code, b.code);
        return a.name.localeCompare(b.name);
      });
    const entradasUsd = deCentavos(acc.entradasC);
    const salidasUsd = deCentavos(acc.salidasC);
    const netoUsd = deCentavos(acc.entradasC - acc.salidasC);
    const anteriorEntradasUsd = deCentavos(acc.anteriorEntradasC);
    const anteriorSalidasUsd = deCentavos(acc.anteriorSalidasC);
    const anteriorNetoUsd = deCentavos(acc.anteriorEntradasC - acc.anteriorSalidasC);
    return {
      seccion,
      etiqueta: SECCION_ETIQUETA[seccion],
      entradasUsd,
      salidasUsd,
      netoUsd,
      filas,
      anterior: {
        entradasUsd: anteriorEntradasUsd,
        salidasUsd: anteriorSalidasUsd,
        netoUsd: anteriorNetoUsd,
      },
      variaciones: {
        entradas: variacion(entradasUsd, anteriorEntradasUsd),
        salidas: variacion(salidasUsd, anteriorSalidasUsd),
        neto: variacion(netoUsd, anteriorNetoUsd),
      },
      movimientos: acc.lineas.size,
    };
  });

  const porSeccion = new Map(secciones.map((s) => [s.seccion, s]));
  const seccionOperacion = porSeccion.get("operacion")!;
  const seccionInversion = porSeccion.get("inversion")!;
  const seccionFinanciamiento = porSeccion.get("financiamiento")!;
  const seccionNoClasificada = porSeccion.get("no_clasificada")!;

  const sumaTresC =
    aCentavos(seccionOperacion.netoUsd) +
    aCentavos(seccionInversion.netoUsd) +
    aCentavos(seccionFinanciamiento.netoUsd);
  const noClasC = aCentavos(seccionNoClasificada.netoUsd);
  const sumaTresAnteriorC =
    aCentavos(seccionOperacion.anterior.netoUsd) +
    aCentavos(seccionInversion.anterior.netoUsd) +
    aCentavos(seccionFinanciamiento.anterior.netoUsd);
  const entradasMenosSalidasC = aCentavos(base.entradasUsd) - aCentavos(base.salidasUsd);
  const cambioNetoC = aCentavos(base.cambioNetoUsd);
  const transferNetC = aCentavos(base.transferenciasNetasUsd);
  const diferenciaClasificacionC = sumaTresC + noClasC - entradasMenosSalidasC;
  const diferenciaTresCambioC = sumaTresC - cambioNetoC;
  const clasificacionCompleta =
    seccionNoClasificada.entradasUsd === 0 &&
    seccionNoClasificada.salidasUsd === 0 &&
    seccionNoClasificada.movimientos === 0;
  const sumaTresSeccionesIgualCambioNeto = Math.abs(diferenciaTresCambioC) < 1;
  const ecuacionC = sumaTresC + noClasC + transferNetC - cambioNetoC;

  const cuadre: CuadreSecciones = {
    sumaTresSeccionesUsd: deCentavos(sumaTresC),
    partidasNoClasificadasUsd: deCentavos(noClasC),
    transferenciasNetasUsd: deCentavos(transferNetC),
    entradasMenosSalidasUsd: deCentavos(entradasMenosSalidasC),
    cambioNetoUsd: deCentavos(cambioNetoC),
    diferenciaClasificacionUsd: deCentavos(diferenciaClasificacionC),
    diferenciaTresSeccionesCambioNetoUsd: deCentavos(diferenciaTresCambioC),
    sumaTresSeccionesIgualCambioNeto,
    clasificacionCompleta,
    cuadra: diferenciaClasificacionC === 0 && Math.abs(ecuacionC) < 1,
  };

  let conciliacion: ConciliacionBalanceSecciones | null = null;
  if (base.conciliacion) {
    const cambioBalanceC = aCentavos(base.conciliacion.cambioNetoBalanceUsd);
    const difTresBalanceC = sumaTresC - cambioBalanceC;
    conciliacion = {
      ...base.conciliacion,
      sumaTresSeccionesUsd: deCentavos(sumaTresC),
      partidasNoClasificadasUsd: deCentavos(noClasC),
      transferenciasNetasUsd: deCentavos(transferNetC),
      diferenciaTresSeccionesBalanceUsd: deCentavos(difTresBalanceC),
      conciliadoTresSecciones: Math.abs(difTresBalanceC) < 1,
    };
  }

  const movimientos: MovimientoEstadoFlujo[] = base.movimientos.map((mv) => {
    const internas = [...(asignacionesPorLinea.get(mv.lineId)?.values() ?? [])];
    const asignaciones: AsignacionSeccionMovimiento[] = internas
      .map((a) => ({
        seccion: a.seccion,
        etiqueta: SECCION_ETIQUETA[a.seccion],
        cuentaId: a.cuentaId,
        code: a.code,
        name: a.name,
        regla: a.regla,
        entradasUsd: deCentavos(a.entradasC),
        salidasUsd: deCentavos(a.salidasC),
        netoUsd: deCentavos(a.entradasC - a.salidasC),
      }))
      .sort(
        (a, b) =>
          ORDEN_SECCION[a.seccion] - ORDEN_SECCION[b.seccion] ||
          compareCodes(a.code, b.code) ||
          a.name.localeCompare(b.name),
      );

    if (asignaciones.length === 0) {
      const hayTransferencia =
        mv.transferenciaEntradaUsd !== 0 || mv.transferenciaSalidaUsd !== 0;
      return {
        ...mv,
        seccionPrincipal: hayTransferencia ? "transferencia" : "no_clasificada",
        seccionEtiqueta: hayTransferencia
          ? "Transferencia entre cuentas propias (fuera de secciones)"
          : "Sin importe operativo en el período",
        esMixta: false,
        asignaciones: [],
      };
    }

    const totalPorSeccion = new Map<SeccionClasificacion, number>();
    for (const a of internas) {
      totalPorSeccion.set(
        a.seccion,
        (totalPorSeccion.get(a.seccion) ?? 0) + a.entradasC + a.salidasC,
      );
    }
    const ordenadas = [...totalPorSeccion.entries()].sort(
      (a, b) => b[1] - a[1] || ORDEN_SECCION[a[0]] - ORDEN_SECCION[b[0]],
    );
    const principal = ordenadas[0][0];
    const esMixta = ordenadas.length > 1;
    return {
      ...mv,
      seccionPrincipal: principal,
      seccionEtiqueta: esMixta
        ? `${SECCION_ETIQUETA[principal]} (mixta)`
        : SECCION_ETIQUETA[principal],
      esMixta,
      asignaciones,
    };
  });

  const advertencias = [...base.advertencias];
  if (!clasificacionCompleta) {
    advertencias.push(
      `Hay ${seccionNoClasificada.movimientos} movimiento(s) de efectivo en partidas no clasificadas por ${fmt(deCentavos(noClasC))} (entradas ${fmt(seccionNoClasificada.entradasUsd)} / salidas ${fmt(seccionNoClasificada.salidasUsd)}): se muestran en «${SECCION_ETIQUETA.no_clasificada}» y la suma de las tres secciones no coincide con el cambio neto de efectivo.`,
    );
  }
  if (diferenciaTresCambioC !== 0) {
    advertencias.push(
      `La suma de las tres secciones (${fmt(deCentavos(sumaTresC))}) no coincide con el cambio neto de efectivo (${fmt(deCentavos(cambioNetoC))}): diferencia de ${fmt(deCentavos(diferenciaTresCambioC))}. Se explica por partidas no clasificadas (${fmt(deCentavos(noClasC))}) y transferencias netas entre cuentas propias (${fmt(deCentavos(transferNetC))}).`,
    );
  }
  if (diferenciaClasificacionC !== 0) {
    advertencias.push(
      `La clasificación por secciones no cuadra con entradas − salidas del flujo directo: diferencia de ${fmt(deCentavos(diferenciaClasificacionC))}. Revisa el cálculo antes de usar el reporte.`,
    );
  }
  if (transferNetC !== 0) {
    advertencias.push(
      `Las transferencias entre cuentas propias netas (${fmt(deCentavos(transferNetC))}) se netean como en el flujo directo y quedan fuera de las tres secciones; con filtro de una sola cuenta ajustan la relación con el cambio neto de efectivo.`,
    );
  }
  if (conciliacion && !conciliacion.conciliadoTresSecciones && conciliacion.conciliado) {
    advertencias.push(
      `La suma de las tres secciones (${fmt(deCentavos(sumaTresC))}) no coincide con la diferencia de saldos de efectivo del Balance (${fmt(base.conciliacion!.cambioNetoBalanceUsd)}): diferencia de ${fmt(conciliacion.diferenciaTresSeccionesBalanceUsd)}.`,
    );
  }

  return {
    ...base,
    titulo: TITULO_ESTADO_FLUJOS,
    secciones,
    operacionUsd: seccionOperacion.netoUsd,
    inversionUsd: seccionInversion.netoUsd,
    financiamientoUsd: seccionFinanciamiento.netoUsd,
    noClasificadasUsd: seccionNoClasificada.netoUsd,
    sumaTresSeccionesUsd: deCentavos(sumaTresC),
    cuadre,
    anterior: {
      ...base.anterior,
      operacionUsd: seccionOperacion.anterior.netoUsd,
      inversionUsd: seccionInversion.anterior.netoUsd,
      financiamientoUsd: seccionFinanciamiento.anterior.netoUsd,
      noClasificadasUsd: seccionNoClasificada.anterior.netoUsd,
      sumaTresSeccionesUsd: deCentavos(sumaTresAnteriorC),
    },
    conciliacion,
    movimientos,
    advertencias,
  };
}


