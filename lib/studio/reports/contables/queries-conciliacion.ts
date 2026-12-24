import "server-only";

/**
 * SDD-0755 · Lector server-only del reporte de conciliación bancaria.
 *
 * Usa el cliente de SESIÓN (`createClient()` en la página o la ruta PDF), sujeto
 * a RLS: nunca `createAdminClient` ni rol de servicio, y nunca acepta un tenant
 * enviado por el cliente. Lee `bank_statements` y `bank_statement_lines` con
 * paginación completa; si la lectura supera el tope, falla en voz alta en vez
 * de calcular sobre filas parciales. Solo tolera ausencia conocida de tabla,
 * columna o relación opcional del contrato de migraciones (degradación
 * explícita); errores de red, permiso o desconocidos se propagan.
 *
 * No modifica el módulo de conciliación existente (`bank-statement-queries.ts`):
 * solo lee sus tablas y entrega filas normalizadas al motor puro.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { MAX_PAGES, PAGE_SIZE, IDS_POR_LOTE } from "@/lib/db/paginate";
import {
  buscarCuentaConciliacion,
  calcularConciliacionBancaria,
  calcularPeriodoConciliacion,
  mesDelExtracto,
  opcionesCuentasConciliacion,
  type ConciliacionBancariaReporte,
  type CuentaConciliacion,
  type ExtractoConciliacionCrudo,
  type FiltrosConciliacion,
  type LineaExtractoCruda,
} from "./conciliacion";
import type { LineDirection, LineStatus, MatchConfidence, StatementStatus } from "@/lib/studio/accounting/bank-statement-types";
import type { OpcionFiltro } from "./types";

export type ConsultaConciliacionBancaria = {
  reporte: ConciliacionBancariaReporte;
  opciones: { cuentas: OpcionFiltro[] };
};

type FilaCruda = Record<string, unknown>;
type ErrorLike = { code?: string | null; message?: string | null };

/**
 * Códigos de ausencia conocida del contrato de migraciones (tabla/columna que
 * aún no existe). Cualquier otro error (red, permiso, desconocido) se propaga.
 */
const CODIGOS_AUSENCIA_TABLA = new Set(["PGRST205", "42P01"]);
const CODIGOS_AUSENCIA_COLUMNA = new Set(["PGRST204", "42703"]);
const CODIGOS_AUSENCIA_RELACION = new Set(["PGRST200"]);

function ausenciaConocida(error: ErrorLike | null | undefined, opciones?: { relacion?: boolean }): boolean {
  const code = String(error?.code ?? "");
  if (CODIGOS_AUSENCIA_TABLA.has(code) || CODIGOS_AUSENCIA_COLUMNA.has(code)) return true;
  if (opciones?.relacion && CODIGOS_AUSENCIA_RELACION.has(code)) return true;
  return false;
}

type ResultadoPagina<T> = {
  rows: T[];
  complete: boolean;
  error: ErrorLike | null;
};

/**
 * Paginación completa con tope explícito. Devuelve el error en vez de lanzarlo
 * para que el lector decida si es ausencia conocida o debe propagarse.
 */
async function leerPaginado<T>(
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: ErrorLike | null }>,
): Promise<ResultadoPagina<T>> {
  const rows: T[] = [];
  let from = 0;
  for (let i = 0; i < MAX_PAGES; i++) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) return { rows, complete: false, error };
    const batch = (data as T[] | null) ?? [];
    if (batch.length === 0) return { rows, complete: true, error: null };
    rows.push(...batch);
    from += batch.length;
  }
  return { rows, complete: false, error: null };
}

const STATEMENT_COLS =
  "id, account_id, period_label, period_start, period_end, bank_name, statement_ref, opening_balance, closing_balance, currency, status";

const LINE_COLS =
  "id, statement_id, line_date, description, reference, direction, amount, status, matched_entry_id, match_confidence, note, reconciled_at";

function texto(v: unknown): string {
  return v == null ? "" : String(v);
}

function textoONull(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s ? s : null;
}

function numero(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function cuentaDeFila(row: FilaCruda): CuentaConciliacion | null {
  const rel = row.accounts as { code?: unknown; name?: unknown } | { code?: unknown; name?: unknown }[] | null;
  const acct = Array.isArray(rel) ? rel[0] ?? null : rel;
  if (!acct) return null;
  const code = texto(acct.code).trim() || "—";
  const name = texto(acct.name).trim() || "Cuenta sin nombre";
  return { id: texto(row.account_id), code, name };
}

function lineaDeFila(row: FilaCruda): LineaExtractoCruda {
  const je = row.journal_entries as { entry_code?: unknown } | { entry_code?: unknown }[] | null;
  const entry = Array.isArray(je) ? je[0] ?? null : je;
  const statementId = texto(row.statement_id);
  const lineDate = texto(row.line_date).slice(0, 10);
  const direction: LineDirection = texto(row.direction) === "credit" ? "credit" : "debit";
  const statusRaw = texto(row.status);
  const status: LineStatus =
    statusRaw === "matched" || statusRaw === "manual" || statusRaw === "ignored"
      ? statusRaw
      : "pending";
  const confRaw = textoONull(row.match_confidence);
  const matchConfidence: MatchConfidence | null =
    confRaw === "high" || confRaw === "medium" || confRaw === "low" ? confRaw : null;
  return {
    id: texto(row.id),
    statementId,
    lineDate,
    description: texto(row.description),
    reference: textoONull(row.reference),
    direction,
    amount: numero(row.amount),
    status,
    matchedEntryId: textoONull(row.matched_entry_id),
    matchedEntryCode: entry ? textoONull(entry.entry_code) : null,
    matchConfidence,
    note: textoONull(row.note),
    reconciledAt: textoONull(row.reconciled_at),
  };
}

function extractoDeFila(row: FilaCruda): ExtractoConciliacionCrudo {
  const statusRaw = texto(row.status);
  const status: StatementStatus =
    statusRaw === "reconciled" || statusRaw === "archived" ? statusRaw : "open";
  return {
    id: texto(row.id),
    accountId: texto(row.account_id),
    periodLabel: texto(row.period_label),
    periodStart: textoONull(row.period_start),
    periodEnd: textoONull(row.period_end),
    bankName: textoONull(row.bank_name),
    statementRef: textoONull(row.statement_ref),
    openingBalance: numero(row.opening_balance),
    closingBalance: numero(row.closing_balance),
    currency: texto(row.currency) || "USD",
    status,
    lines: [],
  };
}

async function leerExtractos(
  supabase: SupabaseClient,
): Promise<{
  rows: ExtractoConciliacionCrudo[];
  cuentas: CuentaConciliacion[];
  cuentasNoDisponibles: boolean;
  moduloNoDisponible: boolean;
}> {
  let sinCuentas = false;
  let resultado = await leerPaginado<FilaCruda>((from, to) =>
    supabase
      .from("bank_statements")
      .select(`${STATEMENT_COLS}, accounts ( code, name )`)
      .order("id", { ascending: true })
      .range(from, to),
  );
  if (resultado.error && ausenciaConocida(resultado.error, { relacion: true })) {
    // Puede faltar la relación embebida a accounts; si la tabla core falta de
    // verdad, el reintento lo confirmará y se degrada a módulo no disponible.
    sinCuentas = true;
    resultado = await leerPaginado<FilaCruda>((from, to) =>
      supabase
        .from("bank_statements")
        .select(STATEMENT_COLS)
        .order("id", { ascending: true })
        .range(from, to),
    );
  }
  if (resultado.error) {
    if (ausenciaConocida(resultado.error)) {
      return {
        rows: [],
        cuentas: [],
        cuentasNoDisponibles: false,
        moduloNoDisponible: true,
      };
    }
    throw new Error(`Conciliación bancaria · extractos: ${resultado.error.message}`);
  }
  if (!resultado.complete) {
    throw new Error(
      "Conciliación bancaria · extractos: la lectura superó el tope; no se calcula sobre datos parciales.",
    );
  }

  const rows = resultado.rows.map(extractoDeFila);
  const cuentas: CuentaConciliacion[] = [];
  const vistas = new Set<string>();
  for (const fila of resultado.rows) {
    const cuenta = cuentaDeFila(fila);
    if (cuenta && !vistas.has(cuenta.id)) {
      vistas.add(cuenta.id);
      cuentas.push(cuenta);
    } else if (!cuenta) {
      const id = texto(fila.account_id);
      if (id && !vistas.has(id)) {
        vistas.add(id);
        sinCuentas = true;
        cuentas.push({ id, code: "—", name: `Cuenta ${id.slice(0, 8)}` });
      }
    }
  }
  return {
    rows,
    cuentas,
    cuentasNoDisponibles: sinCuentas,
    moduloNoDisponible: false,
  };
}

async function leerLineasDeExtractos(
  supabase: SupabaseClient,
  statementIds: readonly string[],
): Promise<{ rows: LineaExtractoCruda[]; codigosNoDisponibles: boolean; moduloNoDisponible: boolean }> {
  const rows: LineaExtractoCruda[] = [];
  let codigosNoDisponibles = false;
  let moduloNoDisponible = false;

  for (let i = 0; i < statementIds.length; i += IDS_POR_LOTE) {
    const lote = statementIds.slice(i, i + IDS_POR_LOTE);
    let conJoin = await leerPaginado<FilaCruda>((from, to) =>
      supabase
        .from("bank_statement_lines")
        .select(`${LINE_COLS}, journal_entries ( entry_code )`)
        .in("statement_id", lote)
        .order("line_date", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to),
    );
    if (conJoin.error && ausenciaConocida(conJoin.error, { relacion: true })) {
      // Puede faltar la relación a journal_entries (o la tabla core).
      codigosNoDisponibles = true;
      conJoin = await leerPaginado<FilaCruda>((from, to) =>
        supabase
          .from("bank_statement_lines")
          .select(LINE_COLS)
          .in("statement_id", lote)
          .order("line_date", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      );
    }
    if (conJoin.error) {
      if (ausenciaConocida(conJoin.error)) {
        moduloNoDisponible = true;
        break;
      }
      throw new Error(`Conciliación bancaria · movimientos: ${conJoin.error.message}`);
    }
    if (!conJoin.complete) {
      throw new Error(
        "Conciliación bancaria · movimientos del extracto: la lectura superó el tope; no se calcula sobre datos parciales.",
      );
    }
    rows.push(...conJoin.rows.map(lineaDeFila));
  }
  return { rows, codigosNoDisponibles, moduloNoDisponible };
}

/**
 * Lector de la conciliación bancaria por cuenta y período. Recibe el cliente
 * de sesión/RLS ya creado en la página o la ruta PDF; nunca credenciales de
 * servicio ni tenant del cliente.
 */
export async function consultarConciliacionBancaria(
  supabase: SupabaseClient,
  filtros: FiltrosConciliacion,
): Promise<ConsultaConciliacionBancaria> {
  const leido = await leerExtractos(supabase);
  const opcionesCuentas = opcionesCuentasConciliacion(leido.cuentas);

  if (leido.moduloNoDisponible) {
    const reporte = calcularConciliacionBancaria({
      filtros,
      cuentas: [],
      extractos: [],
      moduloNoDisponible: true,
    });
    return { reporte, opciones: { cuentas: [] } };
  }

  const cuentaFiltro = buscarCuentaConciliacion(leido.cuentas, filtros.cuenta);
  if (filtros.cuenta && !cuentaFiltro) {
    const reporte = calcularConciliacionBancaria({
      filtros,
      cuentas: leido.cuentas,
      extractos: [],
      cuentasNoDisponibles: leido.cuentasNoDisponibles,
    });
    return { reporte, opciones: { cuentas: opcionesCuentas } };
  }

  const periodo = calcularPeriodoConciliacion(filtros);
  const mesesRelevantes = new Set([...periodo.mesesActuales, ...periodo.mesesAnteriores]);
  const seleccionados = leido.rows.filter((e) => {
    if (filtros.cuenta && cuentaFiltro && e.accountId !== cuentaFiltro.id) return false;
    const mes = mesDelExtracto(e);
    // Los extractos sin período válido se entregan al motor para que los
    // cuente y avise; no se leen sus movimientos porque no entran al rango.
    if (mes == null) return true;
    return mesesRelevantes.has(mes);
  });
  const conMes = seleccionados.filter((e) => mesDelExtracto(e) != null);

  const lineas =
    conMes.length > 0
      ? await leerLineasDeExtractos(
          supabase,
          conMes.map((e) => e.id),
        )
      : { rows: [], codigosNoDisponibles: false, moduloNoDisponible: false };

  if (lineas.moduloNoDisponible) {
    const reporte = calcularConciliacionBancaria({
      filtros,
      cuentas: leido.cuentas,
      extractos: [],
      moduloNoDisponible: true,
    });
    return { reporte, opciones: { cuentas: opcionesCuentas } };
  }

  const lineasPorExtracto = new Map<string, LineaExtractoCruda[]>();
  for (const l of lineas.rows) {
    const lista = lineasPorExtracto.get(l.statementId) ?? [];
    lista.push(l);
    lineasPorExtracto.set(l.statementId, lista);
  }
  const extractos: ExtractoConciliacionCrudo[] = seleccionados.map((e) => ({
    ...e,
    lines: lineasPorExtracto.get(e.id) ?? [],
  }));

  const reporte = calcularConciliacionBancaria({
    filtros,
    cuentas: leido.cuentas,
    extractos,
    codigosAsientoNoDisponibles: lineas.codigosNoDisponibles,
    cuentasNoDisponibles: leido.cuentasNoDisponibles,
  });
  return { reporte, opciones: { cuentas: opcionesCuentas } };
}
