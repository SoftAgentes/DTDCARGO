import "server-only";

/**
 * SDD-0736 · Lectores del módulo Reportes Fase 1.
 *
 * Todo con el cliente de SESIÓN y la RLS vigente: solo lectura, sin RPC y sin
 * migración. Cada tabla se lee completa con `fetchAllPaged`; si la lectura no
 * alcanza el tope, se lanza un error explícito en vez de calcular un reporte
 * con filas de menos. Las filas crudas se pasan al motor puro de `types.ts`.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAllByIds, fetchAllPaged } from "@/lib/db/paginate";
import {
  calcularAging,
  calcularPylContenedores,
  hrefDocumento,
  type AgingInput,
  type AgingResultado,
  type AsientoRow,
  type ClienteRow,
  type ContenedorRow,
  type CostoManualRow,
  type CreditoReferidoRow,
  type CxpRow,
  type EmbarqueRow,
  type FacturaRow,
  type FiltrosReporte,
  type GastoRow,
  type ItemRow,
  type OpcionesReporte,
  type PagoProveedorRow,
  type PylInput,
  type PylResultado,
  type ReciboRow,
  type ReportePagoRow,
  sumarDias,
} from "./types";

export type ConsultaPyl = {
  resultado: PylResultado;
  opciones: OpcionesReporte;
  enlacesContenedorDisponibles: boolean;
  enlacesGastosDisponibles: boolean;
};

export type ConsultaAging = {
  resultado: AgingResultado;
  opciones: OpcionesReporte;
};

type Fila = Record<string, unknown>;

async function leerCompleto<T>(
  nombre: string,
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> {
  const { rows, complete } = await fetchAllPaged<T>(page);
  if (!complete) {
    throw new Error(
      `${nombre}: la lectura supera el tope; el reporte no se puede calcular completo. Acota el período.`,
    );
  }
  return rows;
}

function esColumnaAusente(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /does not exist|no existe|schema cache/i.test(msg) && /(consolidation_id|cost_category|expense_consolidation_id|expense_client_id|merged_into_client_id)/.test(msg);
}

type ErrorLectura = { code?: string | null; message: string };
type ContratoAusencia = { tabla: string; columnas: readonly string[] };

const CODIGOS_TABLA_AUSENTE = new Set(["42P01", "PGRST205"]);
const CODIGOS_COLUMNA_AUSENTE = new Set(["42703", "PGRST204"]);

function mencionaIdentificador(texto: string, identificador: string): boolean {
  const escapado = identificador.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-zA-Z0-9_])${escapado}([^a-zA-Z0-9_]|$)`, "i").test(texto);
}

/**
 * Ausencia de esquema prevista por el contrato de migraciones: tabla ausente
 * (42P01 / PGRST205) o columna concreta ausente (42703 / PGRST204), siempre
 * que el mensaje nombre la tabla y, para columnas, una de las columnas del
 * contrato. Cualquier otro error (red, timeout, permiso, otra relación) NO es
 * una degradación válida y debe fallar cerrado.
 */
function esAusenciaConocidaDeEsquema(e: unknown, contrato: ContratoAusencia): boolean {
  const detalle = e as { code?: unknown; message?: unknown } | null;
  const code = typeof detalle?.code === "string" ? detalle.code : "";
  const message = typeof detalle?.message === "string" ? detalle.message : "";
  if (!mencionaIdentificador(message, contrato.tabla)) return false;
  if (CODIGOS_TABLA_AUSENTE.has(code)) return true;
  if (!CODIGOS_COLUMNA_AUSENTE.has(code)) return false;
  return contrato.columnas.some((col) => mencionaIdentificador(message, col));
}

function errorConCodigo(error: ErrorLectura): Error {
  const e = new Error(error.message) as Error & { code?: string | null };
  e.code = error.code ?? null;
  return e;
}

function contextoLectura(nombre: string, tabla: string, error: unknown): Error {
  const detalle = error as { code?: unknown; message?: unknown } | null;
  const mensaje =
    error instanceof Error
      ? error.message
      : typeof detalle?.message === "string"
        ? detalle.message
        : String(error);
  const code = typeof detalle?.code === "string" && detalle.code ? ` [${detalle.code}]` : "";
  return new Error(`${nombre} (${tabla})${code}: ${mensaje}`, { cause: error });
}

async function leerConAusenciaConocida<T>(
  nombre: string,
  contrato: ContratoAusencia,
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: unknown; error: ErrorLectura | null }>,
): Promise<T[]> {
  try {
    return await leerCompleto<T>(nombre, async (from, to) => {
      const respuesta = await page(from, to);
      if (respuesta.error) throw errorConCodigo(respuesta.error);
      return respuesta;
    });
  } catch (e) {
    if (esAusenciaConocidaDeEsquema(e, contrato)) return [];
    throw contextoLectura(nombre, contrato.tabla, e);
  }
}

// ── Lecturas con degradación por columnas opcionales ───────────

async function leerContenedores(supabase: SupabaseClient): Promise<ContenedorRow[]> {
  return leerCompleto<ContenedorRow>("Contenedores", (from, to) =>
    supabase
      .from("consolidations")
      .select("id, ref, container_no, status, container_type, deleted_at")
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(from, to),
  );
}

async function leerItems(supabase: SupabaseClient): Promise<ItemRow[]> {
  return leerCompleto<ItemRow>("Embarques por contenedor", (from, to) =>
    supabase
      .from("consolidation_items")
      .select("consolidation_id, shipment_id, cbm, client_markbox, client_name")
      .order("id", { ascending: true })
      .range(from, to),
  );
}

async function leerEmbarques(supabase: SupabaseClient): Promise<EmbarqueRow[]> {
  return leerCompleto<EmbarqueRow>("Embarques", (from, to) =>
    supabase
      .from("shipments")
      .select("id, code, client_markbox, client_name, volume_m3, created_at, deleted_at")
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(from, to),
  );
}

const INVOICE_SELECT =
  "id, tenant_id, invoice_code, client_markbox, client_name, shipment_id, shipment_code, currency, fx_rate, base_amount, iva_amount, total_amount, status, issued_at, due_date, paid_amount, lines, created_at, deleted_at";

async function leerFacturas(supabase: SupabaseClient): Promise<FacturaRow[]> {
  return leerCompleto<FacturaRow>("Facturas", (from, to) =>
    supabase
      .from("invoices")
      .select(INVOICE_SELECT)
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(from, to),
  );
}

const BILL_SELECT_BASE =
  "id, tenant_id, bill_code, supplier_id, supplier_name, concept, currency, fx_rate, total_amount, paid_amount, status, issue_date, due_date, shipment_id, journal_entry_id, created_at, deleted_at";

async function leerCxp(
  supabase: SupabaseClient,
): Promise<{ rows: CxpRow[]; disponibles: boolean }> {
  try {
    const rows = await leerCompleto<CxpRow>("Cuentas por pagar", (from, to) =>
      supabase
        .from("supplier_bills")
        .select(`${BILL_SELECT_BASE}, consolidation_id, cost_category`)
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(from, to),
    );
    return { rows, disponibles: true };
  } catch (e) {
    if (!esColumnaAusente(e)) throw e;
    const rows = await leerCompleto<CxpRow>("Cuentas por pagar", (from, to) =>
      supabase
        .from("supplier_bills")
        .select(BILL_SELECT_BASE)
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(from, to),
    );
    return {
      rows: rows.map((r) => ({ ...r, consolidation_id: null, cost_category: null })),
      disponibles: false,
    };
  }
}

const GASTO_SELECT_BASE =
  "id, tenant_id, expense_code, amount, currency, amount_usd, fx_rate, category, scope, shipment_id, occurred_at, deleted_at";

async function leerGastos(
  supabase: SupabaseClient,
): Promise<{ rows: GastoRow[]; disponibles: boolean }> {
  try {
    const rows = await leerCompleto<GastoRow>("Gastos", (from, to) =>
      supabase
        .from("expenses")
        .select(`${GASTO_SELECT_BASE}, expense_consolidation_id, expense_client_id`)
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(from, to),
    );
    return { rows, disponibles: true };
  } catch (e) {
    if (!esColumnaAusente(e)) throw e;
    const rows = await leerCompleto<GastoRow>("Gastos", (from, to) =>
      supabase
        .from("expenses")
        .select(GASTO_SELECT_BASE)
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(from, to),
    );
    return {
      rows: rows.map((r) => ({
        ...r,
        expense_consolidation_id: null,
        expense_client_id: null,
      })),
      disponibles: false,
    };
  }
}

async function leerClientes(supabase: SupabaseClient): Promise<ClienteRow[]> {
  try {
    return await leerCompleto<ClienteRow>("Clientes", (from, to) =>
      supabase
        .from("clients")
        .select("id, markbox, name, merged_into_client_id, deleted_at")
        .order("id", { ascending: true })
        .range(from, to),
    );
  } catch (e) {
    if (!esColumnaAusente(e)) throw e;
    const rows = await leerCompleto<ClienteRow>("Clientes", (from, to) =>
      supabase
        .from("clients")
        .select("id, markbox, name, deleted_at")
        .order("id", { ascending: true })
        .range(from, to),
    );
    return rows.map((r) => ({ ...r, merged_into_client_id: null }));
  }
}

async function leerCostosManuales(supabase: SupabaseClient): Promise<CostoManualRow[]> {
  return leerCompleto<CostoManualRow>("Costos manuales", (from, to) =>
    supabase
      .from("shipment_costs")
      .select(
        "id, shipment_id, freight, customs, transport, handling, insurance, commission, other, created_at, deleted_at",
      )
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(from, to),
  );
}

const RECIBO_SELECT_BASE =
  "id, receipt_code, invoice_id, amount, currency, fx_rate, received_at, deleted_at, journal_entry_id";

async function leerRecibos(supabase: SupabaseClient): Promise<ReciboRow[]> {
  const intento = (columnas: string) =>
    leerCompleto<ReciboRow>("Recibos de cobro", async (from, to) => {
      const respuesta = await supabase
        .from("payment_receipts")
        .select(columnas)
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(from, to);
      if (respuesta.error) throw errorConCodigo(respuesta.error);
      return respuesta;
    });

  try {
    return await intento(`${RECIBO_SELECT_BASE}, payment_report_id`);
  } catch (e) {
    if (
      !esAusenciaConocidaDeEsquema(e, {
        tabla: "payment_receipts",
        columnas: ["payment_report_id"],
      })
    ) {
      throw contextoLectura("Recibos de cobro", "payment_receipts", e);
    }
    // Base anterior a la 0537 (sin payment_report_id): los reportes
    // confirmados se tratan como legado sin recibo.
    try {
      const rows = await intento(RECIBO_SELECT_BASE);
      return rows.map((r) => ({ ...r, payment_report_id: null }));
    } catch (e2) {
      throw contextoLectura("Recibos de cobro", "payment_receipts", e2);
    }
  }
}

/**
 * Vínculos `payment_report_id` de TODOS los recibos, incluidos los anulados.
 * Se lee aparte de los recibos vivos para no reclasificar como legado un
 * reporte cuyo recibo se anuló después.
 */
async function leerVinculosReporteRecibo(
  supabase: SupabaseClient,
): Promise<string[]> {
  const rows = await leerConAusenciaConocida<{
    id: string;
    payment_report_id?: string | null;
  }>(
    "Recibos ligados a reportes de pago",
    { tabla: "payment_receipts", columnas: ["payment_report_id"] },
    (from, to) =>
      supabase
        .from("payment_receipts")
        .select("id, payment_report_id")
        .not("payment_report_id", "is", null)
        .order("id", { ascending: true })
        .range(from, to),
  );
  return [
    ...new Set(
      rows
        .map((r) => r.payment_report_id)
        .filter((v): v is string => typeof v === "string" && v.length > 0),
    ),
  ];
}

async function leerCreditosReferido(
  supabase: SupabaseClient,
): Promise<CreditoReferidoRow[]> {
  return leerConAusenciaConocida<CreditoReferidoRow>(
    "Créditos de referido",
    {
      tabla: "referrals",
      columnas: ["applied_invoice_id", "applied_at", "reward_usd", "status", "deleted_at"],
    },
    (from, to) =>
      supabase
        .from("referrals")
        .select("id, status, applied_invoice_id, applied_at, reward_usd, deleted_at")
        .eq("status", "aplicado")
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(from, to),
  );
}

async function leerReportesPago(
  supabase: SupabaseClient,
): Promise<ReportePagoRow[]> {
  return leerConAusenciaConocida<ReportePagoRow>(
    "Reportes de pago",
    {
      tabla: "payment_reports",
      columnas: ["invoice_id", "amount", "currency", "status", "paid_at", "confirmed_at", "deleted_at"],
    },
    (from, to) =>
      supabase
        .from("payment_reports")
        .select("id, invoice_id, amount, currency, status, paid_at, confirmed_at, deleted_at")
        .eq("status", "confirmado")
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(from, to),
  );
}

async function leerPagosProveedor(supabase: SupabaseClient): Promise<PagoProveedorRow[]> {
  return leerCompleto<PagoProveedorRow>("Órdenes de pago", (from, to) =>
    supabase
      .from("supplier_payments")
      .select(
        "id, payment_code, bill_id, amount, currency, fx_rate, paid_at, deleted_at, journal_entry_id",
      )
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(from, to),
  );
}

// ── Asientos vinculados ────────────────────────────────────────

const ASIENTO_SELECT =
  "id, entry_code, source, status, deleted_at, invoice_id, receipt_id, bill_id, supplier_payment_id, expense_id";

async function leerAsientosPorColumna(
  supabase: SupabaseClient,
  columna: "invoice_id" | "receipt_id" | "bill_id" | "supplier_payment_id" | "expense_id",
  ids: readonly string[],
  nombre: string,
): Promise<AsientoRow[]> {
  const unicos = [...new Set(ids.filter(Boolean))];
  if (unicos.length === 0) return [];
  const { rows, complete } = await fetchAllByIds<AsientoRow>(unicos, (lote, from, to) =>
    supabase
      .from("journal_entries")
      .select(ASIENTO_SELECT)
      .in(columna, lote)
      .eq("status", "asentado")
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(from, to),
  );
  if (!complete) {
    throw new Error(`${nombre}: los asientos superan el tope de lectura; el reporte no se puede calcular completo.`);
  }
  return rows;
}

async function cargarAsientosDeDocumentos(
  supabase: SupabaseClient,
  docs: {
    facturaIds?: readonly string[];
    reciboIds?: readonly string[];
    cxpIds?: readonly string[];
    pagoIds?: readonly string[];
    gastoIds?: readonly string[];
  },
): Promise<AsientoRow[]> {
  const resultados = await Promise.all([
    leerAsientosPorColumna(supabase, "invoice_id", docs.facturaIds ?? [], "Asientos de factura"),
    leerAsientosPorColumna(supabase, "receipt_id", docs.reciboIds ?? [], "Asientos de cobro"),
    leerAsientosPorColumna(supabase, "bill_id", docs.cxpIds ?? [], "Asientos de CxP"),
    leerAsientosPorColumna(supabase, "supplier_payment_id", docs.pagoIds ?? [], "Asientos de pago a proveedor"),
    leerAsientosPorColumna(supabase, "expense_id", docs.gastoIds ?? [], "Asientos de gasto"),
  ]);
  const byId = new Map<string, AsientoRow>();
  for (const fila of resultados.flat()) byId.set(fila.id, fila);
  return [...byId.values()];
}

// ── Opciones de filtros ────────────────────────────────────────

function opcionesDe(
  contenedores: readonly ContenedorRow[],
  embarques: readonly EmbarqueRow[],
  facturas: readonly FacturaRow[],
  clientesCatalogo: readonly ClienteRow[] = [],
): OpcionesReporte {
  const contenedoresOpt = contenedores
    .filter((c) => c.deleted_at == null)
    .map((c) => ({
      value: c.id,
      label: `${c.ref}${c.container_no ? ` · ${c.container_no}` : ""}`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const clientes = new Map<string, string>();
  for (const s of embarques) {
    if (s.deleted_at != null) continue;
    const markbox = (s.client_markbox ?? "").trim().toUpperCase();
    if (!markbox) continue;
    const nombre = (s.client_name ?? "").trim();
    if (!clientes.has(markbox) || (nombre && clientes.get(markbox) === markbox)) {
      clientes.set(markbox, nombre || markbox);
    }
  }
  for (const f of facturas) {
    if (f.deleted_at != null) continue;
    const markbox = (f.client_markbox ?? "").trim().toUpperCase();
    if (!markbox) continue;
    const nombre = (f.client_name ?? "").trim();
    if (!clientes.has(markbox) || (nombre && clientes.get(markbox) === markbox)) {
      clientes.set(markbox, nombre || markbox);
    }
  }
  for (const c of clientesCatalogo) {
    const markbox = (c.markbox ?? "").trim().toUpperCase();
    if (!markbox) continue;
    const nombre = (c.name ?? "").trim();
    if (!clientes.has(markbox) || (nombre && clientes.get(markbox) === markbox)) {
      clientes.set(markbox, nombre || markbox);
    }
  }
  const clientesOpt = [...clientes.entries()]
    .map(([markbox, nombre]) => ({
      value: markbox,
      label: nombre && nombre.toUpperCase() !== markbox ? `${nombre} · ${markbox}` : markbox,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return { clientes: clientesOpt, contenedores: contenedoresOpt };
}

/**
 * P&L por contenedor: lee contenedores, embarques, facturas, CxP, gastos,
 * costos manuales y asientos; el cálculo vive en `calcularPylContenedores`.
 */
export async function consultarPylContenedores(
  supabase: SupabaseClient,
  filtros: FiltrosReporte,
): Promise<ConsultaPyl> {
  const [contenedores, items, embarques, facturas, cxpRes, gastosRes, costosManuales, clientes] =
    await Promise.all([
      leerContenedores(supabase),
      leerItems(supabase),
      leerEmbarques(supabase),
      leerFacturas(supabase),
      leerCxp(supabase),
      leerGastos(supabase),
      leerCostosManuales(supabase),
      leerClientes(supabase).catch((e: unknown) => {
        // Sin catálogo de clientes el gasto con expense_client_id no se reparte
        // a todos: queda imputado al contenedor. El P&L sigue cargando.
        console.warn("[reportes][pyl] clientes no disponibles:", e instanceof Error ? e.message : e);
        return [] as ClienteRow[];
      }),
    ]);

  const asientos = await cargarAsientosDeDocumentos(supabase, {
    facturaIds: facturas.map((f) => f.id),
    cxpIds: cxpRes.rows.map((b) => b.id),
    gastoIds: gastosRes.rows.map((g) => g.id),
  });

  const input: PylInput = {
    filtros,
    contenedores,
    items,
    embarques,
    facturas,
    cxp: cxpRes.rows,
    gastos: gastosRes.rows,
    costosManuales,
    clientes,
    asientos,
  };
  return {
    resultado: calcularPylContenedores(input),
    opciones: opcionesDe(contenedores, embarques, facturas, clientes),
    enlacesContenedorDisponibles: cxpRes.disponibles && gastosRes.disponibles,
    enlacesGastosDisponibles: gastosRes.disponibles,
  };
}

/**
 * Aging CxC/CxP: el corte actual es `hasta` y el corte anterior es el día
 * anterior a `desde` (comparación contra el período previo).
 */
export async function consultarAging(
  supabase: SupabaseClient,
  filtros: FiltrosReporte,
): Promise<ConsultaAging> {
  const [
    contenedores,
    items,
    embarques,
    facturas,
    cxpRes,
    recibos,
    pagos,
    referidos,
    reportesPago,
    vinculosReporteRecibo,
  ] = await Promise.all([
    leerContenedores(supabase),
    leerItems(supabase),
    leerEmbarques(supabase),
    leerFacturas(supabase),
    leerCxp(supabase),
    leerRecibos(supabase),
    leerPagosProveedor(supabase),
    leerCreditosReferido(supabase),
    leerReportesPago(supabase),
    leerVinculosReporteRecibo(supabase),
  ]);

  const asientos = await cargarAsientosDeDocumentos(supabase, {
    facturaIds: facturas.map((f) => f.id),
    reciboIds: recibos.map((r) => r.id),
    cxpIds: cxpRes.rows.map((b) => b.id),
    pagoIds: pagos.map((p) => p.id),
  });

  const input: AgingInput = {
    filtros,
    corte: filtros.hasta,
    corteAnterior: sumarDias(filtros.desde, -1),
    facturas,
    recibos,
    cxp: cxpRes.rows,
    pagosProveedor: pagos,
    referidos,
    reportesPago,
    vinculosReporteRecibo,
    embarques,
    items,
    contenedores,
    asientos,
  };
  return {
    resultado: calcularAging(input),
    opciones: opcionesDe(contenedores, embarques, facturas),
  };
}

// ── Detalle de asiento (drill-down) ────────────────────────────

export type AsientoReporteDetalle = {
  id: string;
  entryCode: string;
  entryDate: string;
  memo: string | null;
  status: string;
  source: string;
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
  lines: {
    id: string;
    accountCode: string;
    accountName: string;
    debit: number;
    credit: number;
    lineMemo: string | null;
  }[];
  origenes: { label: string; href: string }[];
};

function n(v: unknown): number {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
}

function r2(x: number): number {
  return Math.round((x + Number.EPSILON) * 100) / 100;
}

/**
 * Lee un asiento con sus líneas y cuentas + enlaces al documento origen. Usa
 * el cliente de sesión (RLS) y acepta id o entry_code.
 */
export async function consultarAsientoReporte(
  supabase: SupabaseClient,
  idOCode: string,
): Promise<AsientoReporteDetalle | null> {
  const clave = String(idOCode ?? "").trim();
  if (!clave) return null;

  const esId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clave);
  const { data, error } = await supabase
    .from("journal_entries")
    .select(
      "id, entry_code, entry_date, memo, status, source, invoice_id, receipt_id, bill_id, supplier_payment_id, expense_id, deleted_at",
    )
    .eq(esId ? "id" : "entry_code", clave)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer el asiento: ${error.message}`);
  if (!data) return null;
  const row = data as Fila;
  const entryId = String(row.id);

  const [{ rows: lineRows, complete }, origenes] = await Promise.all([
    fetchAllPaged<Fila>((from, to) =>
      supabase
        .from("journal_lines")
        .select("id, account_id, debit, credit, line_memo")
        .eq("entry_id", entryId)
        .order("id", { ascending: true })
        .range(from, to),
    ),
    resolverOrigenesAsiento(supabase, row),
  ]);
  if (!complete) throw new Error("Las líneas del asiento superan el tope de lectura.");
  const idsCuentas = [
    ...new Set(lineRows.map((l) => String(l.account_id ?? "")).filter(Boolean)),
  ];
  const cuentas =
    idsCuentas.length === 0
      ? new Map<string, { code: string; name: string }>()
      : await fetchAllByIds<Fila>(idsCuentas, (lote, from, to) =>
          supabase
            .from("accounts")
            .select("id, code, name")
            .in("id", lote)
            .order("id", { ascending: true })
            .range(from, to),
        ).then((res) => {
          if (!res.complete) {
            throw new Error("Las cuentas del asiento superan el tope de lectura.");
          }
          return new Map(
            res.rows.map((a) => [
              String(a.id),
              { code: String(a.code ?? ""), name: String(a.name ?? "") },
            ]),
          );
        });

  const lines = lineRows.map((l) => {
    const cuenta = cuentas.get(String(l.account_id ?? ""));
    return {
      id: String(l.id),
      accountCode: cuenta?.code ?? "",
      accountName: cuenta?.name ?? "",
      debit: r2(n(l.debit)),
      credit: r2(n(l.credit)),
      lineMemo: l.line_memo == null ? null : String(l.line_memo),
    };
  });
  const totalDebit = r2(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = r2(lines.reduce((s, l) => s + l.credit, 0));

  return {
    id: entryId,
    entryCode: String(row.entry_code ?? ""),
    entryDate: String(row.entry_date ?? ""),
    memo: row.memo == null ? null : String(row.memo),
    status: String(row.status ?? ""),
    source: String(row.source ?? ""),
    totalDebit,
    totalCredit,
    balanced: Math.abs(totalDebit - totalCredit) < 0.005,
    lines,
    origenes,
  };
}

async function resolverOrigenesAsiento(
  supabase: SupabaseClient,
  row: Fila,
): Promise<{ label: string; href: string }[]> {
  const out: { label: string; href: string }[] = [];
  const invoiceId = typeof row.invoice_id === "string" ? row.invoice_id : null;
  const receiptId = typeof row.receipt_id === "string" ? row.receipt_id : null;
  const billId = typeof row.bill_id === "string" ? row.bill_id : null;
  const paymentId = typeof row.supplier_payment_id === "string" ? row.supplier_payment_id : null;
  const expenseId = typeof row.expense_id === "string" ? row.expense_id : null;

  const [inv, rec, bill, pay, exp] = await Promise.all([
    invoiceId
      ? supabase.from("invoices").select("invoice_code").eq("id", invoiceId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    receiptId
      ? supabase.from("payment_receipts").select("receipt_code").eq("id", receiptId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    billId
      ? supabase.from("supplier_bills").select("bill_code, supplier_name").eq("id", billId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    paymentId
      ? supabase.from("supplier_payments").select("payment_code, bill_id").eq("id", paymentId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    expenseId
      ? supabase.from("expenses").select("expense_code, occurred_at, scope").eq("id", expenseId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (inv.data && typeof inv.data === "object") {
    const d = inv.data as Fila;
    const code = String(d.invoice_code ?? "");
    out.push({
      label: `Nota de entrega ${code}`,
      href: hrefDocumento("factura", { id: invoiceId, codigo: code }),
    });
  }
  if (rec.data && typeof rec.data === "object") {
    const d = rec.data as Fila;
    const code = String(d.receipt_code ?? "");
    out.push({
      label: `Recibo de cobro ${code}`,
      href: hrefDocumento("recibo", { id: receiptId, codigo: code }),
    });
  }
  if (bill.data && typeof bill.data === "object") {
    const d = bill.data as Fila;
    const code = String(d.bill_code ?? "");
    out.push({
      label: `CxP ${code}${d.supplier_name ? ` · ${String(d.supplier_name)}` : ""}`,
      href: hrefDocumento("cxp", { id: billId, codigo: code }),
    });
  }
  if (pay.data && typeof pay.data === "object") {
    const d = pay.data as Fila;
    const code = String(d.payment_code ?? "");
    out.push({
      label: `Orden de pago ${code}`,
      href: hrefDocumento("pago_proveedor", { id: paymentId, codigo: code }),
    });
    if (typeof d.bill_id === "string" && d.bill_id && d.bill_id !== billId) {
      out.push({
        label: "Ver CxP pagada en Tesorería",
        href: hrefDocumento("cxp", { id: d.bill_id }),
      });
    }
  }
  if (exp.data && typeof exp.data === "object") {
    const d = exp.data as Fila;
    const code = String(d.expense_code ?? "");
    out.push({
      label: `Gasto ${code}`,
      href: hrefDocumento("gasto", {
        id: expenseId,
        codigo: code,
        fecha: d.occurred_at == null ? null : String(d.occurred_at),
        scope: d.scope == null ? null : String(d.scope),
      }),
    });
  }
  return out;
}

