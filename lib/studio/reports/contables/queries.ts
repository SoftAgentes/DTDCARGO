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
  accountBalances,
  listAccountsComplete,
} from "@/lib/studio/account-queries";
import { compareCodes, normalSide, type Account } from "@/lib/studio/account-types";
import {
  controlDelPeriodo,
  ingresoDelPeriodo,
} from "@/lib/studio/accounting/libro-control-queries";
import { origenDelAsiento } from "@/lib/studio/accounting/libro-control";
import { ledgerForAccount } from "@/lib/studio/journal-queries";
import {
  calcularBalanceComprobacion,
  calcularBalanceGeneral,
  calcularEstadoResultados,
  type BalanceComprobacionReporte,
  type BalanceGeneralReporte,
  type EstadoResultadosReporte,
  type FiltrosBalance,
  type FiltrosComprobacion,
  type FiltrosCuenta,
  type FiltrosPeriodo,
} from "./estados";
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
  type OpcionFiltro,
  type OpcionesReporte,
  type PagoProveedorRow,
  type PylInput,
  type PylResultado,
  type ReciboRow,
  type ReportePagoRow,
  rotuloContenedorReporte,
  rangoAnterior,
  sumarDias,
} from "./types";
import {
  calcularIngresosPorCliente,
  calcularVentasPorCliente,
  calcularVentasPorProducto,
  opcionesDeClientesVentas,
  type CatalogoItemRow,
  type FiltrosVentas,
  type IngresosPorClienteReporte,
  type VentasPorClienteReporte,
  type VentasPorProductoReporte,
  type VentasInput,
  type VentasProductoInput,
} from "./ventas";
import {
  calcularGastosPorCuenta,
  calcularGastosPorProveedor,
  opcionesDeGastos,
  type CxpGastosRow,
  type CuentaGastos,
  type FiltrosGastos,
  type GastoGastosRow,
  type GastosInput,
  type GastosReporte,
  type OpcionesGastos,
  type PagoGastosRow,
  type ProveedorRow,
} from "./gastos";
import {
  calcularComprasPorProducto,
  calcularComprasPorProveedor,
  opcionesDeCompras,
  type ComprasInput,
  type ComprasReporte,
  type CxpComprasRow,
  type FiltrosCompras,
  type OpcionesCompras,
  type OrdenCompraItemRow,
  type OrdenCompraRow,
  type ProveedorCnRow,
} from "./compras";
import {
  buscarCuentaLibro,
  calcularLibroDiario,
  calcularLibroMayor,
  idsDeCuentaConHijas,
  opcionesCuentasLibro,
  type AsientoLibro,
  type FiltrosDiario,
  type FiltrosLibroMayor,
  type LibroDiarioReporte,
  type LibroMayorReporte,
  type LineaAsientoLibro,
  type LineaMayorCruda,
  type OrigenDocumentoLibro,
} from "./libros";
import { profitAndLoss } from "@/lib/studio/accounting/reports";
import {
  getFiscalSettings,
  INVOICE_COLUMNS,
  SALE_STATUSES,
} from "@/lib/studio/fiscal/queries";
import type { InvoiceIvaMode } from "@/lib/studio/fiscal/config-types";
import type { RawBill, RawInvoice } from "@/lib/studio/fiscal/types";
import { invoiceKpis } from "@/lib/studio/invoice-queries";
import {
  calcularFacturadoContraCobrado,
  type FacturadoContraCobradoReporte,
} from "./facturado";
import {
  calcularPosicionIva,
  type PosicionIvaReporte,
} from "./iva";

import {
  buscarCuentaFlujo,
  calcularFlujoCajaDirecto,
  esCuentaEfectivo,
  opcionesCuentasFlujo,
  type AsientoFlujo,
  type FiltrosFlujo,
  type FlujoCajaReporte,
  type LineaFlujoCruda,
} from "./flujo";
import {
  calcularEstadoFlujosEfectivo,
  type CuentaClasificable,
  type EstadoFlujosEfectivoReporte,
} from "./flujo-efectivo";
import {
  calcularPresupuestoVsReal,
  normalizarLineasPresupuesto,
  versionesPresupuesto,
  type FiltrosPresupuesto,
  type MovimientoPresupuestoRow,
  type PresupuestoLineaInput,
  type PresupuestoReporte,
  type VersionPresupuesto,
} from "./presupuesto";
import {
  calcularSaldosPorCliente,
  calcularSaldosPorProveedor,
  filtrosAgingParaSaldos,
  opcionesDeClientesSaldos,
  opcionesDeProveedoresSaldos,
  type FiltrosSaldos,
  type OpcionesSaldos,
  type SaldosReporte,
} from "./saldos";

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
      .select("id, ref, container_no, notes, status, container_type, deleted_at")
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
      .select("id, code, client_markbox, client_name, shipment_service, volume_m3, created_at, deleted_at")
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
  items: readonly ItemRow[],
  embarques: readonly EmbarqueRow[],
  facturas: readonly FacturaRow[],
  clientesCatalogo: readonly ClienteRow[] = [],
): OpcionesReporte {
  const embarquesPorId = new Map(embarques.map((s) => [s.id, s]));
  const contenedoresOpt = contenedores
    .filter((c) => c.deleted_at == null)
    .map((c) => {
      const ids = new Set(
        items
          .filter((item) => item.consolidation_id === c.id && item.shipment_id)
          .map((item) => item.shipment_id as string),
      );
      const filas = [...ids].flatMap((id) => {
        const shipment = embarquesPorId.get(id);
        return shipment ? [shipment] : [];
      });
      return {
        value: c.id,
        label: rotuloContenedorReporte(c, filas),
      };
    })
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
    opciones: opcionesDe(contenedores, items, embarques, facturas, clientes),
    enlacesContenedorDisponibles: cxpRes.disponibles && gastosRes.disponibles,
    enlacesGastosDisponibles: gastosRes.disponibles,
  };
}

type DatosAging = {
  contenedores: ContenedorRow[];
  items: ItemRow[];
  embarques: EmbarqueRow[];
  facturas: FacturaRow[];
  cxp: CxpRow[];
  recibos: ReciboRow[];
  pagos: PagoProveedorRow[];
  referidos: CreditoReferidoRow[];
  reportesPago: ReportePagoRow[];
  vinculosReporteRecibo: string[];
  asientos: AsientoRow[];
};

/**
 * Lectura compartida de Aging y Saldos: todas las tablas con el cliente de
 * sesión/RLS y paginación completa. No calcula nada.
 */
async function leerDatosAging(supabase: SupabaseClient): Promise<DatosAging> {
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

  return {
    contenedores,
    items,
    embarques,
    facturas,
    cxp: cxpRes.rows,
    recibos,
    pagos,
    referidos,
    reportesPago,
    vinculosReporteRecibo,
    asientos,
  };
}

function inputAgingDesde(
  datos: DatosAging,
  filtros: FiltrosReporte,
  corte: string,
  corteAnterior: string,
): AgingInput {
  return {
    filtros,
    corte,
    corteAnterior,
    facturas: datos.facturas,
    recibos: datos.recibos,
    cxp: datos.cxp,
    pagosProveedor: datos.pagos,
    referidos: datos.referidos,
    reportesPago: datos.reportesPago,
    vinculosReporteRecibo: datos.vinculosReporteRecibo,
    embarques: datos.embarques,
    items: datos.items,
    contenedores: datos.contenedores,
    asientos: datos.asientos,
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
  const datos = await leerDatosAging(supabase);
  const input = inputAgingDesde(
    datos,
    filtros,
    filtros.hasta,
    sumarDias(filtros.desde, -1),
  );
  return {
    resultado: calcularAging(input),
    opciones: opcionesDe(datos.contenedores, datos.items, datos.embarques, datos.facturas),
  };
}

// ── SDD-0756 · Saldos por cliente y proveedor ───────────────────

export type ConsultaSaldos = {
  resultado: SaldosReporte;
  opciones: OpcionesSaldos;
};

function agingActualYAnterior(
  datos: DatosAging,
  filtros: FiltrosSaldos,
): { actual: AgingResultado; anterior: AgingResultado } {
  const base = filtrosAgingParaSaldos(filtros);
  const actual = calcularAging(
    inputAgingDesde(datos, base.filtros, base.corte, base.corteAnterior),
  );
  const anterior = calcularAging(
    inputAgingDesde(
      datos,
      {
        ...base.filtros,
        desde: sumarDias(filtros.corteAnterior, -1),
        hasta: filtros.corteAnterior,
      },
      filtros.corteAnterior,
      sumarDias(filtros.corteAnterior, -1),
    ),
  );
  return { actual, anterior };
}

/** Saldos por cliente (resumen y detalle) derivados del Aging CxC, con RLS. */
export async function consultarSaldosPorCliente(
  supabase: SupabaseClient,
  filtros: FiltrosSaldos,
): Promise<ConsultaSaldos> {
  const [datos, clientes] = await Promise.all([
    leerDatosAging(supabase),
    leerClientes(supabase),
  ]);
  const { actual, anterior } = agingActualYAnterior(datos, filtros);
  const base = opcionesDe(datos.contenedores, datos.items, datos.embarques, datos.facturas, clientes);
  return {
    resultado: calcularSaldosPorCliente({
      filtros,
      aging: actual,
      agingAnterior: anterior,
      clientes,
    }),
    opciones: {
      clientes: opcionesDeClientesSaldos(actual, clientes, anterior),
      proveedores: [],
      contenedores: base.contenedores,
    },
  };
}

/** Saldos por proveedor (resumen y detalle) derivados del Aging CxP, con RLS. */
export async function consultarSaldosPorProveedor(
  supabase: SupabaseClient,
  filtros: FiltrosSaldos,
): Promise<ConsultaSaldos> {
  const [datos, proveedores] = await Promise.all([
    leerDatosAging(supabase),
    leerProveedoresReporte(supabase),
  ]);
  const { actual, anterior } = agingActualYAnterior(datos, filtros);
  const base = opcionesDe(datos.contenedores, datos.items, datos.embarques, datos.facturas);
  return {
    resultado: calcularSaldosPorProveedor({
      filtros,
      aging: actual,
      agingAnterior: anterior,
      proveedores,
    }),
    opciones: {
      clientes: [],
      proveedores: opcionesDeProveedoresSaldos(actual, proveedores, anterior),
      contenedores: base.contenedores,
    },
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

// ── SDD-0748 · Lectores de estados financieros (Fase 2A) ───────

/**
 * Estado de resultados del período: cuentas completas, saldos del mayor del
 * período actual y del anterior, y cifra oficial de ingreso con su control
 * contra la cuenta 4.5. Todo con el cliente de sesión/RLS y lecturas
 * paginadas; cualquier error de lectura se propaga (fallo cerrado).
 */
export async function consultarEstadoResultados(
  supabase: SupabaseClient,
  filtros: FiltrosPeriodo,
): Promise<EstadoResultadosReporte> {
  const cuentas = await listAccountsComplete(supabase);
  const rango = { from: filtros.desde, to: filtros.hasta };
  const previo = rangoAnterior({ desde: filtros.desde, hasta: filtros.hasta });
  const rangoPrevio = { from: previo.desde, to: previo.hasta };

  const [saldosActual, saldosAnterior] = await Promise.all([
    accountBalances(
      supabase,
      { fromDate: rango.from, upToDate: rango.to },
      cuentas,
    ),
    accountBalances(
      supabase,
      { fromDate: rangoPrevio.from, upToDate: rangoPrevio.to },
      cuentas,
    ),
  ]);

  const control = await controlDelPeriodo(supabase, rango, cuentas, saldosActual);
  const [ingreso, ingresoAnterior] = await Promise.all([
    ingresoDelPeriodo(supabase, rango, { mayor: control }),
    ingresoDelPeriodo(supabase, rangoPrevio, { mayor: null }),
  ]);

  return calcularEstadoResultados({
    filtros,
    cuentas,
    saldosActual,
    saldosAnterior,
    ingreso,
    ingresoAnterior,
  });
}

/**
 * Balance general a una fecha: saldos acumulados al corte y al corte
 * comparativo. Solo lectura con sesión/RLS.
 */
export async function consultarBalanceGeneral(
  supabase: SupabaseClient,
  filtros: FiltrosBalance,
): Promise<BalanceGeneralReporte> {
  const cuentas = await listAccountsComplete(supabase);
  const [saldosCorte, saldosAnterior] = await Promise.all([
    accountBalances(supabase, { upToDate: filtros.corte }, cuentas),
    accountBalances(supabase, { upToDate: filtros.corteAnterior }, cuentas),
  ]);
  return calcularBalanceGeneral({
    filtros,
    cuentas,
    saldosCorte,
    saldosAnterior,
  });
}

/**
 * Balance de comprobación al corte, con comparativo opcional contra otro
 * corte. Usa `balanceDeComprobacion` sobre saldos acumulados; sin recortes
 * silenciosos (si una lectura no alcanza el tope, falla).
 */
export async function consultarBalanceComprobacion(
  supabase: SupabaseClient,
  filtros: FiltrosComprobacion,
): Promise<BalanceComprobacionReporte> {
  const cuentas = await listAccountsComplete(supabase);
  const saldosCorte = await accountBalances(
    supabase,
    { upToDate: filtros.corte },
    cuentas,
  );
  const saldosComparar = filtros.comparar
    ? await accountBalances(supabase, { upToDate: filtros.comparar }, cuentas)
    : null;
  return calcularBalanceComprobacion({
    filtros,
    cuentas,
    saldosCorte,
    saldosComparar,
  });
}

// ── Drill-down: mayor de la cuenta ─────────────────────────────

export type MovimientoCuentaReporte = {
  lineId: string;
  entryId: string;
  entryCode: string;
  entryDate: string;
  memo: string | null;
  source: string;
  lineMemo: string | null;
  debit: number;
  credit: number;
  /** Saldo corrido con signo natural de la cuenta, en USD. */
  saldoCorrienteUsd: number;
  origenes: { label: string; href: string }[];
};

export type ConsultaCuentaReporte = {
  cuenta: {
    id: string;
    code: string;
    name: string;
    type: Account["type"];
    isPostable: boolean;
  };
  desde: string | null;
  hasta: string;
  movimientos: MovimientoCuentaReporte[];
  totalDebe: number;
  totalHaber: number;
  saldoNeto: number;
  saldoNatural: number;
  /** false si alguna tabla de origen documental no existe en esta base. */
  enlacesOrigenDisponibles: boolean;
};

function txt(v: unknown): string {
  return v == null ? "" : String(v);
}

function txtOrNull(v: unknown): string | null {
  return v == null ? null : String(v);
}

function numero(v: unknown): number {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
}

async function leerOrigenDocumental(
  supabase: SupabaseClient,
  tabla: "invoices" | "payment_receipts" | "supplier_bills" | "supplier_payments" | "expenses" | "suppliers",
  columnas: string,
  ids: readonly string[],
  contratoColumnas: readonly string[],
  nombre: string,
): Promise<{ rows: Fila[]; disponible: boolean }> {
  const unicos = [...new Set(ids.filter(Boolean))];
  if (unicos.length === 0) return { rows: [], disponible: true };
  try {
    const { rows, complete } = await fetchAllByIds<Fila>(unicos, async (lote, d, h) => {
      const respuesta = await supabase
        .from(tabla)
        .select(columnas)
        .in("id", lote)
        .order("id", { ascending: true })
        .range(d, h);
      if (respuesta.error) throw errorConCodigo(respuesta.error);
      return respuesta;
    });
    if (!complete) throw new Error(`${nombre}: la lectura supera el tope.`);
    return { rows, disponible: true };
  } catch (e) {
    if (esAusenciaConocidaDeEsquema(e, { tabla, columnas: contratoColumnas })) {
      return { rows: [], disponible: false };
    }
    throw contextoLectura(nombre, tabla, e);
  }
}

/**
 * Detalle de mayores de una cuenta para el drill-down de P&L y balance:
 * movimientos de asientos asentados y vivos hasta `hasta` (y desde `desde` si
 * se indica), con enlace al asiento y al documento origen. La lectura se acota
 * por `account_id` en `journal_lines` (incluye subcuentas por código) y luego
 * resuelve solo los asientos de esas líneas con estado y fechas en SQL. La
 * cifra sale del mayor con sesión/RLS; si una tabla de origen documental no
 * existe en la base, se degradan solo los enlaces (se avisa en pantalla), nunca
 * los montos.
 */
export async function consultarCuentaReporte(
  supabase: SupabaseClient,
  filtros: FiltrosCuenta,
): Promise<ConsultaCuentaReporte | null> {
  const cuentas = await listAccountsComplete(supabase);
  const clave = String(filtros.cuentaId ?? "").trim();
  const cuenta = cuentas.find((c) => c.id === clave || c.code === clave);
  if (!cuenta) return null;

  const idsCuenta = new Set(
    cuentas
      .filter((c) => c.id === cuenta.id || c.code.startsWith(`${cuenta.code}.`))
      .map((c) => c.id),
  );

  // Acota la lectura por `account_id`: primero se traen las líneas de la
  // cuenta y sus subcuentas (en lotes paginados con `fetchAllByIds`) y luego
  // solo los asientos de esas líneas, con estado asentado, no borrados y el
  // rango de fechas en SQL. Así no se leen todos los asientos del rango para
  // descartar después los de otras cuentas.
  const idsCuentaLista = [...idsCuenta];
  const lineasRespuesta = await fetchAllByIds<Fila>(idsCuentaLista, async (lote, d, h) => {
    const respuesta = await supabase
      .from("journal_lines")
      .select("id, entry_id, account_id, debit, credit, line_memo")
      .in("account_id", lote)
      .order("id", { ascending: true })
      .range(d, h);
    if (respuesta.error) throw errorConCodigo(respuesta.error);
    return respuesta;
  }).catch((e: unknown) => {
    throw contextoLectura("Mayor de la cuenta · líneas", "journal_lines", e);
  });
  if (!lineasRespuesta.complete) {
    throw new Error(
      "Mayor de la cuenta · líneas: la lectura supera el tope; el detalle saldría incompleto.",
    );
  }
  const lineas = lineasRespuesta.rows.filter((l) => idsCuenta.has(txt(l.account_id)));
  const entryIds = [
    ...new Set(lineas.map((l) => txt(l.entry_id)).filter((id) => id.length > 0)),
  ];

  let entries: Fila[] = [];
  if (entryIds.length > 0) {
    const entriesRespuesta = await fetchAllByIds<Fila>(entryIds, async (lote, d, h) => {
      let q = supabase
        .from("journal_entries")
        .select("id, entry_code, entry_date, memo, source, invoice_id, receipt_id, bill_id, supplier_payment_id, expense_id")
        .in("id", lote)
        .eq("status", "asentado")
        .is("deleted_at", null);
      if (filtros.desde) q = q.gte("entry_date", filtros.desde);
      q = q.lte("entry_date", filtros.hasta);
      const respuesta = await q.order("id", { ascending: true }).range(d, h);
      if (respuesta.error) throw errorConCodigo(respuesta.error);
      return respuesta;
    }).catch((e: unknown) => {
      throw contextoLectura("Mayor de la cuenta · asientos", "journal_entries", e);
    });
    if (!entriesRespuesta.complete) {
      throw new Error(
        "Mayor de la cuenta · asientos: la lectura supera el tope; el detalle saldría incompleto.",
      );
    }
    entries = entriesRespuesta.rows;
  }

  const entryPorId = new Map(entries.map((e) => [txt(e.id), e]));
  const lineasPorAsiento = new Map<string, Fila[]>();
  for (const l of lineas) {
    const entryId = txt(l.entry_id);
    if (!entryPorId.has(entryId)) continue;
    if (!idsCuenta.has(txt(l.account_id))) continue;
    const lista = lineasPorAsiento.get(entryId) ?? [];
    lista.push(l);
    lineasPorAsiento.set(entryId, lista);
  }

  const idsDe = (campo: string) =>
    entries
      .map((e) => txt(e[campo]))
      .filter((id) => id.length > 0);

  const [inv, rec, bills, pays, exps] = await Promise.all([
    leerOrigenDocumental(
      supabase,
      "invoices",
      "id, invoice_code",
      idsDe("invoice_id"),
      ["invoice_code"],
      "Mayor de la cuenta · facturas de origen",
    ),
    leerOrigenDocumental(
      supabase,
      "payment_receipts",
      "id, receipt_code",
      idsDe("receipt_id"),
      ["receipt_code"],
      "Mayor de la cuenta · recibos de origen",
    ),
    leerOrigenDocumental(
      supabase,
      "supplier_bills",
      "id, bill_code, supplier_name",
      idsDe("bill_id"),
      ["bill_code", "supplier_name"],
      "Mayor de la cuenta · CxP de origen",
    ),
    leerOrigenDocumental(
      supabase,
      "supplier_payments",
      "id, payment_code, bill_id",
      idsDe("supplier_payment_id"),
      ["payment_code", "bill_id"],
      "Mayor de la cuenta · pagos de origen",
    ),
    leerOrigenDocumental(
      supabase,
      "expenses",
      "id, expense_code, occurred_at, scope",
      idsDe("expense_id"),
      ["expense_code", "occurred_at", "scope"],
      "Mayor de la cuenta · gastos de origen",
    ),
  ]);

  const mapInv = new Map(inv.rows.map((r) => [txt(r.id), r]));
  const mapRec = new Map(rec.rows.map((r) => [txt(r.id), r]));
  const mapBills = new Map(bills.rows.map((r) => [txt(r.id), r]));
  const mapPays = new Map(pays.rows.map((r) => [txt(r.id), r]));
  const mapExps = new Map(exps.rows.map((r) => [txt(r.id), r]));
  const enlacesOrigenDisponibles =
    inv.disponible && rec.disponible && bills.disponible && pays.disponible && exps.disponible;

  const origenesDe = (entry: Fila): { label: string; href: string }[] => {
    const out: { label: string; href: string }[] = [];
    const invoiceId = txtOrNull(entry.invoice_id);
    const receiptId = txtOrNull(entry.receipt_id);
    const billId = txtOrNull(entry.bill_id);
    const paymentId = txtOrNull(entry.supplier_payment_id);
    const expenseId = txtOrNull(entry.expense_id);

    if (invoiceId && mapInv.has(invoiceId)) {
      const code = txt(mapInv.get(invoiceId)?.invoice_code);
      out.push({
        label: `Nota de entrega ${code}`,
        href: hrefDocumento("factura", { id: invoiceId, codigo: code }),
      });
    }
    if (receiptId && mapRec.has(receiptId)) {
      const code = txt(mapRec.get(receiptId)?.receipt_code);
      out.push({
        label: `Recibo de cobro ${code}`,
        href: hrefDocumento("recibo", { id: receiptId, codigo: code }),
      });
    }
    if (billId && mapBills.has(billId)) {
      const d = mapBills.get(billId)!;
      const code = txt(d.bill_code);
      const sup = txt(d.supplier_name);
      out.push({
        label: `CxP ${code}${sup ? ` · ${sup}` : ""}`,
        href: hrefDocumento("cxp", { id: billId, codigo: code }),
      });
    }
    if (paymentId && mapPays.has(paymentId)) {
      const d = mapPays.get(paymentId)!;
      const code = txt(d.payment_code);
      out.push({
        label: `Orden de pago ${code}`,
        href: hrefDocumento("pago_proveedor", { id: paymentId, codigo: code }),
      });
      const billPagada = txtOrNull(d.bill_id);
      if (billPagada && billPagada !== billId) {
        out.push({
          label: "Ver CxP pagada en Tesorería",
          href: hrefDocumento("cxp", { id: billPagada }),
        });
      }
    }
    if (expenseId && mapExps.has(expenseId)) {
      const d = mapExps.get(expenseId)!;
      const code = txt(d.expense_code);
      out.push({
        label: `Gasto ${code}`,
        href: hrefDocumento("gasto", {
          id: expenseId,
          codigo: code,
          fecha: txtOrNull(d.occurred_at),
          scope: txtOrNull(d.scope),
        }),
      });
    }
    return out;
  };

  const ordenados = [...entries].sort((a, b) => {
    const fa = txt(a.entry_date);
    const fb = txt(b.entry_date);
    if (fa !== fb) return fa < fb ? -1 : 1;
    const ca = txt(a.entry_code);
    const cb = txt(b.entry_code);
    if (ca !== cb) return ca < cb ? -1 : 1;
    const ia = txt(a.id);
    const ib = txt(b.id);
    return ia < ib ? -1 : ia > ib ? 1 : 0;
  });

  const lado = normalSide(cuenta.type);
  let acumuladoNeto = 0;
  let totalDebe = 0;
  let totalHaber = 0;
  const movimientos: MovimientoCuentaReporte[] = [];

  for (const entry of ordenados) {
    const entryId = txt(entry.id);
    const ls = [...(lineasPorAsiento.get(entryId) ?? [])].sort((x, y) => {
      const dx = numero(x.debit);
      const dy = numero(y.debit);
      if ((dx > 0) !== (dy > 0)) return dx > 0 ? -1 : 1;
      return txt(x.id).localeCompare(txt(y.id));
    });
    const origenes = origenesDe(entry);
    for (const l of ls) {
      const debit = r2(numero(l.debit));
      const credit = r2(numero(l.credit));
      totalDebe = r2(totalDebe + debit);
      totalHaber = r2(totalHaber + credit);
      acumuladoNeto = r2(acumuladoNeto + debit - credit);
      movimientos.push({
        lineId: txt(l.id),
        entryId,
        entryCode: txt(entry.entry_code),
        entryDate: txt(entry.entry_date),
        memo: txtOrNull(entry.memo),
        source: txt(entry.source) || "manual",
        lineMemo: txtOrNull(l.line_memo),
        debit,
        credit,
        saldoCorrienteUsd: lado === "credit" ? r2(-acumuladoNeto) : acumuladoNeto,
        origenes,
      });
    }
  }

  const saldoNeto = r2(totalDebe - totalHaber);
  const saldoNatural = lado === "credit" ? r2(-saldoNeto) : saldoNeto;

  return {
    cuenta: {
      id: cuenta.id,
      code: cuenta.code,
      name: cuenta.name,
      type: cuenta.type,
      isPostable: Boolean(cuenta.is_postable),
    },
    desde: filtros.desde,
    hasta: filtros.hasta,
    movimientos,
    totalDebe,
    totalHaber,
    saldoNeto,
    saldoNatural,
    enlacesOrigenDisponibles,
  };
}


// ── SDD-0749 · Lectores de ventas y gastos (Fase 2B) ─────────────

function esColumnaAusenteConocida(
  e: unknown,
  tabla: string,
  columnas: readonly string[],
): boolean {
  const detalle = e as { code?: unknown; message?: unknown } | null;
  const code = typeof detalle?.code === "string" ? detalle.code : "";
  const message = typeof detalle?.message === "string" ? detalle.message : "";
  if (!CODIGOS_COLUMNA_AUSENTE.has(code)) return false;
  if (!mencionaIdentificador(message, tabla)) return false;
  return columnas.some((col) => mencionaIdentificador(message, col));
}

async function leerCatalogoItemsReporte(
  supabase: SupabaseClient,
): Promise<CatalogoItemRow[]> {
  return leerConAusenciaConocida<CatalogoItemRow>(
    "Catálogo de ítems",
    {
      tabla: "invoice_catalog",
      columnas: ["id", "code", "name", "kind", "unit", "account_id", "deactivated_at"],
    },
    (from, to) =>
      supabase
        .from("invoice_catalog")
        .select("id, code, name, kind, unit, account_id, deactivated_at")
        .order("id", { ascending: true })
        .range(from, to),
  );
}

async function leerProveedoresReporte(
  supabase: SupabaseClient,
): Promise<ProveedorRow[]> {
  return leerConAusenciaConocida<ProveedorRow>(
    "Proveedores",
    { tabla: "suppliers", columnas: ["id", "supplier_code", "name", "deleted_at"] },
    (from, to) =>
      supabase
        .from("suppliers")
        .select("id, supplier_code, name, deleted_at")
        .order("id", { ascending: true })
        .range(from, to),
  );
}

const CXP_GASTOS_BASE =
  "id, bill_code, supplier_id, supplier_name, concept, expense_account_id, currency, fx_rate, total_amount, paid_amount, status, issue_date, due_date, shipment_id, journal_entry_id, created_at, deleted_at";

async function leerCxpGastosReporte(
  supabase: SupabaseClient,
): Promise<{ rows: CxpGastosRow[]; disponibles: boolean }> {
  const intentar = (columnas: string) =>
    leerCompleto<CxpGastosRow>("Cuentas por pagar", async (from, to) => {
      const respuesta = await supabase
        .from("supplier_bills")
        .select(columnas)
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(from, to);
      if (respuesta.error) throw errorConCodigo(respuesta.error as ErrorLectura);
      return respuesta;
    });

  try {
    const rows = await intentar(`${CXP_GASTOS_BASE}, consolidation_id, cost_category, expense_id`);
    return { rows, disponibles: true };
  } catch (e) {
    if (
      !esColumnaAusenteConocida(e, "supplier_bills", [
        "consolidation_id",
        "cost_category",
        "expense_id",
      ])
    ) {
      throw contextoLectura("Cuentas por pagar", "supplier_bills", e);
    }
  }
  try {
    const rows = await intentar(`${CXP_GASTOS_BASE}, consolidation_id, cost_category`);
    return {
      rows: rows.map((r) => ({ ...r, expense_id: null })),
      disponibles: true,
    };
  } catch (e) {
    if (
      !esColumnaAusenteConocida(e, "supplier_bills", ["consolidation_id", "cost_category"])
    ) {
      throw contextoLectura("Cuentas por pagar", "supplier_bills", e);
    }
  }
  const rows = await intentar(CXP_GASTOS_BASE);
  return {
    rows: rows.map((r) => ({
      ...r,
      consolidation_id: null,
      cost_category: null,
      expense_id: null,
    })),
    disponibles: false,
  };
}

const GASTOS_REPORTE_BASE =
  "id, expense_code, amount, currency, amount_usd, fx_rate, category, scope, shipment_id, account_id, occurred_at, deleted_at";

async function leerGastosReporte(
  supabase: SupabaseClient,
): Promise<{ rows: GastoGastosRow[]; disponibles: boolean }> {
  const intentar = (columnas: string) =>
    leerCompleto<GastoGastosRow>("Gastos", async (from, to) => {
      const respuesta = await supabase
        .from("expenses")
        .select(columnas)
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(from, to);
      if (respuesta.error) throw errorConCodigo(respuesta.error as ErrorLectura);
      return respuesta;
    });

  const conContenedor = ", expense_consolidation_id, expense_client_id";
  const conLiquidacion = ", supplier_id, supplier_bill_id, billing_mode";

  try {
    return {
      rows: await intentar(`${GASTOS_REPORTE_BASE}${conContenedor}${conLiquidacion}`),
      disponibles: true,
    };
  } catch (e) {
    const opcionales = [
      "expense_consolidation_id",
      "expense_client_id",
      "supplier_id",
      "supplier_bill_id",
      "billing_mode",
    ];
    if (!esColumnaAusenteConocida(e, "expenses", opcionales)) {
      throw contextoLectura("Gastos", "expenses", e);
    }
  }
  try {
    const rows = await intentar(`${GASTOS_REPORTE_BASE}${conContenedor}`);
    return {
      rows: rows.map((r) => ({
        ...r,
        supplier_id: null,
        supplier_bill_id: null,
        billing_mode: null,
      })),
      disponibles: false,
    };
  } catch (e) {
    if (
      !esColumnaAusenteConocida(e, "expenses", [
        "expense_consolidation_id",
        "expense_client_id",
      ])
    ) {
      throw contextoLectura("Gastos", "expenses", e);
    }
  }
  try {
    const rows = await intentar(`${GASTOS_REPORTE_BASE}${conLiquidacion}`);
    return {
      rows: rows.map((r) => ({
        ...r,
        expense_consolidation_id: null,
        expense_client_id: null,
      })),
      disponibles: false,
    };
  } catch (e) {
    if (
      !esColumnaAusenteConocida(e, "expenses", [
        "supplier_id",
        "supplier_bill_id",
        "billing_mode",
      ])
    ) {
      throw contextoLectura("Gastos", "expenses", e);
    }
  }
  const rows = await intentar(GASTOS_REPORTE_BASE);
  return {
    rows: rows.map((r) => ({
      ...r,
      expense_consolidation_id: null,
      expense_client_id: null,
      supplier_id: null,
      supplier_bill_id: null,
      billing_mode: null,
    })),
    disponibles: false,
  };
}

async function leerPagosGastos(supabase: SupabaseClient): Promise<PagoGastosRow[]> {
  return leerCompleto<PagoGastosRow>("Órdenes de pago", (from, to) =>
    supabase
      .from("supplier_payments")
      .select(
        "id, payment_code, bill_id, supplier_id, supplier_name, amount, currency, fx_rate, paid_at, deleted_at, journal_entry_id",
      )
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(from, to),
  );
}

export type OpcionesVentasReporte = OpcionesReporte;

export type ConsultaVentasReporte<T> = {
  resultado: T;
  opciones: OpcionesVentasReporte;
};

type DatosVentas = {
  contenedores: ContenedorRow[];
  items: ItemRow[];
  embarques: EmbarqueRow[];
  facturas: FacturaRow[];
  recibos: ReciboRow[];
  referidos: CreditoReferidoRow[];
  reportesPago: ReportePagoRow[];
  vinculosReporteRecibo: string[];
  clientes: ClienteRow[];
  asientos: AsientoRow[];
};

async function leerDatosVentas(supabase: SupabaseClient): Promise<DatosVentas> {
  const [
    contenedores,
    items,
    embarques,
    facturas,
    recibos,
    referidos,
    reportesPago,
    vinculosReporteRecibo,
    clientes,
  ] = await Promise.all([
    leerContenedores(supabase),
    leerItems(supabase),
    leerEmbarques(supabase),
    leerFacturas(supabase),
    leerRecibos(supabase),
    leerCreditosReferido(supabase),
    leerReportesPago(supabase),
    leerVinculosReporteRecibo(supabase),
    leerClientes(supabase),
  ]);
  const asientos = await cargarAsientosDeDocumentos(supabase, {
    facturaIds: facturas.map((f) => f.id),
    reciboIds: recibos.map((r) => r.id),
  });
  return {
    contenedores,
    items,
    embarques,
    facturas,
    recibos,
    referidos,
    reportesPago,
    vinculosReporteRecibo,
    clientes,
    asientos,
  };
}

function opcionesVentasDe(datos: DatosVentas): OpcionesVentasReporte {
  const base = opcionesDe(
    datos.contenedores,
    datos.items,
    datos.embarques,
    datos.facturas,
    datos.clientes,
  );
  return {
    clientes: opcionesDeClientesVentas(datos.facturas, datos.clientes),
    contenedores: base.contenedores,
  };
}

function ventasInputDe(datos: DatosVentas, filtros: FiltrosVentas): VentasInput {
  return {
    filtros,
    facturas: datos.facturas,
    recibos: datos.recibos,
    referidos: datos.referidos,
    reportesPago: datos.reportesPago,
    vinculosReporteRecibo: datos.vinculosReporteRecibo,
    clientes: datos.clientes,
    embarques: datos.embarques,
    items: datos.items,
    contenedores: datos.contenedores,
    asientos: datos.asientos,
  };
}

/** Ventas por cliente (resumen/detalle) con sesión y RLS. */
export async function consultarVentasPorCliente(
  supabase: SupabaseClient,
  filtros: FiltrosVentas,
): Promise<ConsultaVentasReporte<VentasPorClienteReporte>> {
  const datos = await leerDatosVentas(supabase);
  return {
    resultado: calcularVentasPorCliente(ventasInputDe(datos, filtros)),
    opciones: opcionesVentasDe(datos),
  };
}

/**
 * Ingresos por cliente: misma base de ventas conciliada contra el ingreso de
 * cuentas tipo I del P&L del mayor (saldos del mayor actual y anterior).
 */
export async function consultarIngresosPorCliente(
  supabase: SupabaseClient,
  filtros: FiltrosVentas,
): Promise<ConsultaVentasReporte<IngresosPorClienteReporte>> {
  const [datos, cuentas] = await Promise.all([
    leerDatosVentas(supabase),
    listAccountsComplete(supabase),
  ]);
  const rango = { desde: filtros.desde, hasta: filtros.hasta };
  const previo = rangoAnterior(rango);
  const [saldosActual, saldosAnterior] = await Promise.all([
    accountBalances(supabase, { fromDate: rango.desde, upToDate: rango.hasta }, cuentas),
    accountBalances(supabase, { fromDate: previo.desde, upToDate: previo.hasta }, cuentas),
  ]);
  const ingresoPnlUsd = profitAndLoss(cuentas, saldosActual).income;
  const ingresoPnlAnteriorUsd = profitAndLoss(cuentas, saldosAnterior).income;
  const input = ventasInputDe(datos, filtros);
  return {
    resultado: calcularIngresosPorCliente({
      ...input,
      ingresoPnlUsd,
      ingresoPnlAnteriorUsd,
    }),
    opciones: opcionesVentasDe(datos),
  };
}

/** Ventas por producto/servicio con catálogo de ítems y sesión/RLS. */
export async function consultarVentasPorProducto(
  supabase: SupabaseClient,
  filtros: FiltrosVentas,
): Promise<ConsultaVentasReporte<VentasPorProductoReporte>> {
  const [datos, catalogo] = await Promise.all([
    leerDatosVentas(supabase),
    leerCatalogoItemsReporte(supabase),
  ]);
  const input: VentasProductoInput = {
    ...ventasInputDe(datos, filtros),
    catalogo,
  };
  return {
    resultado: calcularVentasPorProducto(input),
    opciones: opcionesVentasDe(datos),
  };
}

export type ConsultaGastosReporte = {
  resultado: GastosReporte;
  opciones: OpcionesGastos;
};

type DatosGastos = {
  input: GastosInput;
  cxpDisponibles: boolean;
  gastosDisponibles: boolean;
};

async function leerDatosGastos(
  supabase: SupabaseClient,
  filtros: FiltrosGastos,
): Promise<DatosGastos> {
  const [
    contenedores,
    items,
    embarques,
    cxpRes,
    gastosRes,
    pagos,
    proveedores,
    cuentas,
  ] = await Promise.all([
    leerContenedores(supabase),
    leerItems(supabase),
    leerEmbarques(supabase),
    leerCxpGastosReporte(supabase),
    leerGastosReporte(supabase),
    leerPagosGastos(supabase),
    leerProveedoresReporte(supabase),
    listAccountsComplete(supabase),
  ]);
  const asientos = await cargarAsientosDeDocumentos(supabase, {
    cxpIds: cxpRes.rows.map((b) => b.id),
    pagoIds: pagos.map((p) => p.id),
    gastoIds: gastosRes.rows.map((g) => g.id),
  });
  const cuentasGastos: CuentaGastos[] = cuentas.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    type: c.type,
    is_postable: Boolean(c.is_postable),
  }));
  return {
    input: {
      filtros,
      cxp: cxpRes.rows,
      gastos: gastosRes.rows,
      pagos,
      proveedores,
      cuentas: cuentasGastos,
      contenedores,
      items,
      embarques,
      asientos,
    },
    cxpDisponibles: cxpRes.disponibles,
    gastosDisponibles: gastosRes.disponibles,
  };
}

function advertenciaDegradacionGastos(datos: DatosGastos): string | null {
  if (datos.gastosDisponibles && datos.cxpDisponibles) return null;
  return "Algunas columnas opcionales de liquidación o contenedor de gastos no existen en esta base: los gastos se leen sin ese vínculo y la deduplicación se aplica con lo disponible.";
}

/** Gastos por proveedor (resumen/detalle) con sesión y RLS. */
export async function consultarGastosPorProveedor(
  supabase: SupabaseClient,
  filtros: FiltrosGastos,
): Promise<ConsultaGastosReporte> {
  const datos = await leerDatosGastos(supabase, filtros);
  const resultado = calcularGastosPorProveedor(datos.input);
  const aviso = advertenciaDegradacionGastos(datos);
  if (aviso) resultado.advertencias = [aviso, ...resultado.advertencias];
  return { resultado, opciones: opcionesDeGastos(datos.input) };
}

/** Gastos por cuenta/categoría (resumen/detalle) con sesión y RLS. */
export async function consultarGastosPorCuenta(
  supabase: SupabaseClient,
  filtros: FiltrosGastos,
): Promise<ConsultaGastosReporte> {
  const datos = await leerDatosGastos(supabase, filtros);
  const resultado = calcularGastosPorCuenta(datos.input);
  const aviso = advertenciaDegradacionGastos(datos);
  if (aviso) resultado.advertencias = [aviso, ...resultado.advertencias];
  return { resultado, opciones: opcionesDeGastos(datos.input) };
}

// ── SDD-0750 · Lectores de libros contables (Fase 3A) ───────────

type AsientoConVinculosLibro = {
  id: string;
  invoice_id?: unknown;
  receipt_id?: unknown;
  bill_id?: unknown;
  supplier_payment_id?: unknown;
  expense_id?: unknown;
};

/**
 * Resuelve los documentos origen de una lista de asientos con el cliente de
 * sesión/RLS. Si falta una tabla documental conocida se degradan solo los
 * enlaces (`disponible: false`); un error desconocido se propaga.
 */
async function resolverOrigenesDocumentalesLibro(
  supabase: SupabaseClient,
  entries: readonly AsientoConVinculosLibro[],
): Promise<{
  porEntrada: Map<string, OrigenDocumentoLibro[]>;
  contrapartePorEntrada: Map<string, string | null>;
  disponible: boolean;
}> {
  const idsDe = (campo: keyof AsientoConVinculosLibro) =>
    entries.map((e) => txt(e[campo])).filter((id) => id.length > 0);
  const [inv, rec, bills, pays, exps] = await Promise.all([
    leerOrigenDocumental(
      supabase,
      "invoices",
      "id, invoice_code, client_name, client_markbox",
      idsDe("invoice_id"),
      ["invoice_code", "client_name", "client_markbox"],
      "Libros · facturas de origen",
    ),
    leerOrigenDocumental(
      supabase,
      "payment_receipts",
      "id, receipt_code, client_name, client_markbox",
      idsDe("receipt_id"),
      ["receipt_code", "client_name", "client_markbox"],
      "Libros · recibos de origen",
    ),
    leerOrigenDocumental(
      supabase,
      "supplier_bills",
      "id, bill_code, supplier_name",
      idsDe("bill_id"),
      ["bill_code", "supplier_name"],
      "Libros · CxP de origen",
    ),
    leerOrigenDocumental(
      supabase,
      "supplier_payments",
      "id, payment_code, bill_id, supplier_name",
      idsDe("supplier_payment_id"),
      ["payment_code", "bill_id", "supplier_name"],
      "Libros · pagos de origen",
    ),
    leerOrigenDocumental(
      supabase,
      "expenses",
      "id, expense_code, occurred_at, scope, supplier_id",
      idsDe("expense_id"),
      ["expense_code", "occurred_at", "scope", "supplier_id"],
      "Libros · gastos de origen",
    ),
  ]);
  const proveedorIds = exps.rows
    .map((r) => txt(r.supplier_id))
    .filter((id) => id.length > 0);
  const sup = await leerOrigenDocumental(
    supabase,
    "suppliers",
    "id, name",
    proveedorIds,
    ["name"],
    "Flujo de caja · proveedores de gasto",
  );

  const mapInv = new Map(inv.rows.map((r) => [txt(r.id), r]));
  const mapRec = new Map(rec.rows.map((r) => [txt(r.id), r]));
  const mapBills = new Map(bills.rows.map((r) => [txt(r.id), r]));
  const mapPays = new Map(pays.rows.map((r) => [txt(r.id), r]));
  const mapExps = new Map(exps.rows.map((r) => [txt(r.id), r]));
  const mapSup = new Map(sup.rows.map((r) => [txt(r.id), r]));
  const disponible =
    inv.disponible &&
    rec.disponible &&
    bills.disponible &&
    pays.disponible &&
    exps.disponible &&
    sup.disponible;

  const porEntrada = new Map<string, OrigenDocumentoLibro[]>();
  const contrapartePorEntrada = new Map<string, string | null>();
  for (const entry of entries) {
    const out: OrigenDocumentoLibro[] = [];
    const partes: string[] = [];
    const invoiceId = txtOrNull(entry.invoice_id);
    const receiptId = txtOrNull(entry.receipt_id);
    const billId = txtOrNull(entry.bill_id);
    const paymentId = txtOrNull(entry.supplier_payment_id);
    const expenseId = txtOrNull(entry.expense_id);

    if (invoiceId && mapInv.has(invoiceId)) {
      const d = mapInv.get(invoiceId)!;
      const code = txt(d.invoice_code);
      const cliente = txt(d.client_name) || txt(d.client_markbox);
      if (cliente) partes.push(cliente);
      out.push({
        label: `Nota de entrega ${code}`,
        href: hrefDocumento("factura", { id: invoiceId, codigo: code }),
      });
    }
    if (receiptId && mapRec.has(receiptId)) {
      const d = mapRec.get(receiptId)!;
      const code = txt(d.receipt_code);
      const cliente = txt(d.client_name) || txt(d.client_markbox);
      if (cliente) partes.push(cliente);
      out.push({
        label: `Recibo de cobro ${code}`,
        href: hrefDocumento("recibo", { id: receiptId, codigo: code }),
      });
    }
    if (billId && mapBills.has(billId)) {
      const d = mapBills.get(billId)!;
      const code = txt(d.bill_code);
      const supNombre = txt(d.supplier_name);
      if (supNombre) partes.push(supNombre);
      out.push({
        label: `CxP ${code}${supNombre ? ` · ${supNombre}` : ""}`,
        href: hrefDocumento("cxp", { id: billId, codigo: code }),
      });
    }
    if (paymentId && mapPays.has(paymentId)) {
      const d = mapPays.get(paymentId)!;
      const code = txt(d.payment_code);
      const supNombre = txt(d.supplier_name);
      if (supNombre) partes.push(supNombre);
      out.push({
        label: `Orden de pago ${code}`,
        href: hrefDocumento("pago_proveedor", { id: paymentId, codigo: code }),
      });
      const billPagada = txtOrNull(d.bill_id);
      if (billPagada && billPagada !== billId) {
        out.push({
          label: "Ver CxP pagada en Tesorería",
          href: hrefDocumento("cxp", { id: billPagada }),
        });
      }
    }
    if (expenseId && mapExps.has(expenseId)) {
      const d = mapExps.get(expenseId)!;
      const code = txt(d.expense_code);
      const provId = txtOrNull(d.supplier_id);
      const provNombre = provId ? txt(mapSup.get(provId)?.name) : "";
      if (provNombre) partes.push(provNombre);
      out.push({
        label: `Gasto ${code}`,
        href: hrefDocumento("gasto", {
          id: expenseId,
          codigo: code,
          fecha: txtOrNull(d.occurred_at),
          scope: txtOrNull(d.scope),
        }),
      });
    }
    const idEntrada = txt(entry.id);
    porEntrada.set(idEntrada, out);
    const contraparte = partes.find((p) => p.length > 0) ?? null;
    contrapartePorEntrada.set(idEntrada, contraparte);
  }
  return { porEntrada, contrapartePorEntrada, disponible };
}

export type ConsultaLibroMayor = {
  reporte: LibroMayorReporte | null;
  opciones: { cuentas: OpcionFiltro[] };
};

/**
 * Libro mayor por cuenta: lee el plan completo, el mayor de la cuenta y sus
 * subcuentas hasta `hasta` (con `ledgerForAccount` extendido), resuelve los
 * orígenes documentales solo de los movimientos del rango y calcula el reporte
 * puro. Usa el cliente de sesión/RLS; los errores de lectura se propagan.
 */
export async function consultarLibroMayor(
  supabase: SupabaseClient,
  filtros: FiltrosLibroMayor,
): Promise<ConsultaLibroMayor> {
  const cuentas = await listAccountsComplete(supabase);
  const opciones = { cuentas: opcionesCuentasLibro(cuentas) };
  if (!filtros.cuentaId) return { reporte: null, opciones };
  const cuenta = buscarCuentaLibro(cuentas, filtros.cuentaId);
  if (!cuenta) return { reporte: null, opciones };

  const idsCuenta = [...idsDeCuentaConHijas(cuenta, cuentas)];
  const ledger = await ledgerForAccount(supabase, cuenta.id, {
    hasta: filtros.hasta,
    cuentaIds: idsCuenta,
  });
  if (!ledger) return { reporte: null, opciones };

  const movimientosRango = ledger.movements.filter(
    (m) => m.entry_date >= filtros.desde && m.entry_date <= filtros.hasta,
  );
  const entryIds = [
    ...new Set(movimientosRango.map((m) => m.entry_id).filter((id) => id.length > 0)),
  ];
  let origenes: {
    porEntrada: Map<string, OrigenDocumentoLibro[]>;
    disponible: boolean;
  } = { porEntrada: new Map(), disponible: true };
  if (entryIds.length > 0) {
    const { rows: entryRows, complete } = await fetchAllByIds<Fila>(entryIds, (lote, d, h) =>
      supabase
        .from("journal_entries")
        .select("id, invoice_id, receipt_id, bill_id, supplier_payment_id, expense_id")
        .in("id", lote)
        .order("id", { ascending: true })
        .range(d, h),
    );
    if (!complete) {
      throw new Error(
        "Libro mayor · asientos de origen: la lectura supera el tope; el reporte saldría incompleto.",
      );
    }
    origenes = await resolverOrigenesDocumentalesLibro(
      supabase,
      entryRows as AsientoConVinculosLibro[],
    );
  }

  const lineas: LineaMayorCruda[] = ledger.movements.map((m) => ({
    lineId: m.line_id ?? `${m.entry_id}:${m.entry_date}:${m.debit}:${m.credit}`,
    entryId: m.entry_id,
    entryCode: m.entry_code,
    entryDate: m.entry_date,
    source: m.source ?? "manual",
    memo: m.memo,
    lineMemo: m.line_memo,
    accountId: m.account_id ?? cuenta.id,
    debit: m.debit,
    credit: m.credit,
    estado: m.status,
    deletedAt: m.deleted_at ?? null,
    origenes: origenes.porEntrada.get(m.entry_id) ?? [],
  }));

  const reporte = calcularLibroMayor({
    filtros,
    cuenta: {
      id: cuenta.id,
      code: cuenta.code,
      name: cuenta.name,
      type: cuenta.type,
      is_postable: Boolean(cuenta.is_postable),
    },
    cuentas: cuentas.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      type: c.type,
      is_postable: Boolean(c.is_postable),
    })),
    lineas,
    enlacesOrigenDisponibles: origenes.disponible,
  });
  return { reporte, opciones };
}

export type ConsultaLibroDiario = {
  reporte: LibroDiarioReporte;
  opciones: { cuentas: OpcionFiltro[]; origenes: OpcionFiltro[] };
};

/**
 * Libro diario / lista de transacciones: lee los asientos asentados y vivos
 * del rango (filtro de fechas en SQL), sus líneas paginadas y completas, y los
 * orígenes documentales; el cálculo y los filtros de cuenta/origen viven en el
 * motor puro. Falla en voz alta si una lectura supera el tope.
 */
export async function consultarLibroDiario(
  supabase: SupabaseClient,
  filtros: FiltrosDiario,
): Promise<ConsultaLibroDiario> {
  const [cuentas, cabeceras] = await Promise.all([
    listAccountsComplete(supabase),
    leerCompleto<Fila>("Libro diario · asientos", (d, h) =>
      supabase
        .from("journal_entries")
        .select(
          "id, entry_code, entry_date, memo, source, status, deleted_at, invoice_id, receipt_id, bill_id, supplier_payment_id, expense_id",
        )
        .eq("status", "asentado")
        .is("deleted_at", null)
        .gte("entry_date", filtros.desde)
        .lte("entry_date", filtros.hasta)
        .order("id", { ascending: true })
        .range(d, h),
    ),
  ]);

  const entryIds = cabeceras.map((c) => txt(c.id)).filter((id) => id.length > 0);
  let lineRows: Fila[] = [];
  if (entryIds.length > 0) {
    const { rows, complete } = await fetchAllByIds<Fila>(entryIds, async (lote, d, h) => {
      const respuesta = await supabase
        .from("journal_lines")
        .select("id, entry_id, account_id, debit, credit, line_memo")
        .in("entry_id", lote)
        .order("id", { ascending: true })
        .range(d, h);
      if (respuesta.error) throw errorConCodigo(respuesta.error as ErrorLectura);
      return respuesta;
    });
    if (!complete) {
      throw new Error(
        "Libro diario · líneas: la lectura supera el tope; el reporte saldría incompleto.",
      );
    }
    lineRows = rows;
  }

  const porAsiento = new Map<string, LineaAsientoLibro[]>();
  for (const l of lineRows) {
    const k = txt(l.entry_id);
    const lista = porAsiento.get(k) ?? [];
    lista.push({
      id: txt(l.id),
      account_id: txt(l.account_id),
      debit: numero(l.debit),
      credit: numero(l.credit),
      line_memo: txtOrNull(l.line_memo),
    });
    porAsiento.set(k, lista);
  }

  const origenes = await resolverOrigenesDocumentalesLibro(
    supabase,
    cabeceras as AsientoConVinculosLibro[],
  );
  const asientos: AsientoLibro[] = cabeceras.map((c) => ({
    id: txt(c.id),
    entry_code: txt(c.entry_code),
    entry_date: txt(c.entry_date),
    memo: txtOrNull(c.memo),
    source: txt(c.source) || "manual",
    status: txt(c.status),
    deleted_at: txtOrNull(c.deleted_at),
    lines: porAsiento.get(txt(c.id)) ?? [],
    origenes: origenes.porEntrada.get(txt(c.id)) ?? [],
  }));

  const reporte = calcularLibroDiario({
    filtros,
    cuentas: cuentas.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      type: c.type,
      is_postable: Boolean(c.is_postable),
    })),
    asientos,
    enlacesOrigenDisponibles: origenes.disponible,
  });

  const fuentes = new Map<string, string>();
  for (const a of asientos) fuentes.set(a.source, origenDelAsiento(a.source));
  if (filtros.origen && !fuentes.has(filtros.origen)) {
    fuentes.set(filtros.origen, origenDelAsiento(filtros.origen));
  }
  const opcionesOrigenes: OpcionFiltro[] = [...fuentes.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label) || a.value.localeCompare(b.value));

  return {
    reporte,
    opciones: {
      cuentas: opcionesCuentasLibro(cuentas),
      origenes: opcionesOrigenes,
    },
  };
}

// ── SDD-0751 / SDD-0752 · Lector compartido del flujo de caja ──────────────

type CabeceraFlujo = AsientoConVinculosLibro & {
  entry_code: string;
  entry_date: string;
  memo: string | null;
  source: string;
  status: string;
  deleted_at: string | null;
};

type InsumosFlujoCaja = {
  cuentasFlujo: CuentaClasificable[];
  opciones: { cuentas: OpcionFiltro[] };
  invalido: boolean;
  asientos: AsientoFlujo[];
  saldosBalance: { alHastaUsd: number; alDiaAnteriorUsd: number } | null;
  enlacesOrigenDisponibles: boolean;
};

/**
 * Lee los insumos del flujo de caja de cuentas de efectivo con el cliente de
 * sesión/RLS: plan completo, líneas de efectivo hasta `hasta`, líneas completas
 * de los asientos del período actual y anterior, documentos origen y
 * `accountBalances` al `hasta` y al día anterior al `desde`. Cualquier lectura
 * que supere el tope falla en voz alta; nunca usa credenciales de servicio.
 * Compartido por el flujo directo (SDD-0751) y el estado de 3 secciones
 * (SDD-0752) para que ambos partan exactamente de los mismos datos.
 */
async function leerInsumosFlujoCaja(
  supabase: SupabaseClient,
  filtros: FiltrosFlujo,
  etiqueta: string,
): Promise<InsumosFlujoCaja> {
  const cuentas = await listAccountsComplete(supabase);
  const cuentasFlujo: CuentaClasificable[] = cuentas.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    type: c.type,
    qbo_type: c.qbo_type,
    subtype: c.subtype ?? null,
    is_postable: Boolean(c.is_postable),
  }));
  const opciones = { cuentas: opcionesCuentasFlujo(cuentasFlujo) };

  const clave = String(filtros.cuenta ?? "").trim();
  const cuentaSel = clave ? buscarCuentaFlujo(cuentasFlujo, clave) : null;
  const hayEfectivo = cuentasFlujo.some(esCuentaEfectivo);
  if ((clave && !cuentaSel) || !hayEfectivo) {
    return {
      cuentasFlujo,
      opciones,
      invalido: true,
      asientos: [],
      saldosBalance: null,
      enlacesOrigenDisponibles: true,
    };
  }

  const cuentasEnAlcance = cuentaSel ? [cuentaSel] : cuentasFlujo.filter(esCuentaEfectivo);
  const scopeIds = cuentasEnAlcance.map((c) => c.id);

  const cashRows = await leerCompleto<Fila>(
    `${etiqueta} · movimientos de efectivo`,
    (d, h) => {
      let q = supabase
        .from("journal_lines")
        .select(
          "id, entry_id, account_id, debit, credit, line_memo, journal_entries!inner ( id, entry_code, entry_date, memo, status, deleted_at, source, invoice_id, receipt_id, bill_id, supplier_payment_id, expense_id )",
        )
        .eq("journal_entries.status", "asentado")
        .is("journal_entries.deleted_at", null)
        .lte("journal_entries.entry_date", filtros.hasta);
      q =
        scopeIds.length > 1
          ? q.in("account_id", scopeIds)
          : q.eq("account_id", scopeIds[0]);
      return q.order("id", { ascending: true }).range(d, h);
    },
  );

  type EntradaCruda = { header: CabeceraFlujo; cashLines: LineaFlujoCruda[] };
  const porEntrada = new Map<string, EntradaCruda>();
  for (const row of cashRows) {
    const emb = row.journal_entries as Fila | Fila[] | null | undefined;
    const je = Array.isArray(emb) ? emb[0] : emb;
    if (!je) continue;
    const status = txt(je.status);
    const deletedAt = txtOrNull(je.deleted_at);
    if (status !== "asentado" || deletedAt != null) continue;
    const entryId = txt(je.id ?? row.entry_id);
    if (!entryId) continue;
    let slot = porEntrada.get(entryId);
    if (!slot) {
      slot = {
        header: {
          id: entryId,
          entry_code: txt(je.entry_code),
          entry_date: txt(je.entry_date),
          memo: txtOrNull(je.memo),
          source: txt(je.source) || "manual",
          status,
          deleted_at: deletedAt,
          invoice_id: txtOrNull(je.invoice_id),
          receipt_id: txtOrNull(je.receipt_id),
          bill_id: txtOrNull(je.bill_id),
          supplier_payment_id: txtOrNull(je.supplier_payment_id),
          expense_id: txtOrNull(je.expense_id),
        },
        cashLines: [],
      };
      porEntrada.set(entryId, slot);
    }
    slot.cashLines.push({
      lineId: txt(row.id),
      entryId,
      accountId: txt(row.account_id),
      debit: numero(row.debit),
      credit: numero(row.credit),
      lineMemo: txtOrNull(row.line_memo),
    });
  }

  const rangoPrevio = rangoAnterior({ desde: filtros.desde, hasta: filtros.hasta });
  const enPeriodo = (fecha: string) => fecha >= rangoPrevio.desde && fecha <= filtros.hasta;
  const entradasCrudas = [...porEntrada.values()];
  const entradasPeriodo = entradasCrudas.filter((e) => enPeriodo(e.header.entry_date));
  const entryIdsPeriodo = entradasPeriodo.map((e) => e.header.id);

  const lineasPorEntrada = new Map<string, LineaFlujoCruda[]>();
  if (entryIdsPeriodo.length > 0) {
    const { rows: lineRows, complete } = await fetchAllByIds<Fila>(
      entryIdsPeriodo,
      async (lote, d, h) => {
        const respuesta = await supabase
          .from("journal_lines")
          .select("id, entry_id, account_id, debit, credit, line_memo")
          .in("entry_id", lote)
          .order("id", { ascending: true })
          .range(d, h);
        if (respuesta.error) throw errorConCodigo(respuesta.error as ErrorLectura);
        return respuesta;
      },
    );
    if (!complete) {
      throw new Error(
        `${etiqueta} · líneas de asientos del período: la lectura supera el tope; el reporte no se puede calcular completo. Acota el período.`,
      );
    }
    for (const l of lineRows) {
      const k = txt(l.entry_id);
      const lista = lineasPorEntrada.get(k) ?? [];
      lista.push({
        lineId: txt(l.id),
        entryId: k,
        accountId: txt(l.account_id),
        debit: numero(l.debit),
        credit: numero(l.credit),
        lineMemo: txtOrNull(l.line_memo),
      });
      lineasPorEntrada.set(k, lista);
    }
  }

  const origenes = await resolverOrigenesDocumentalesLibro(
    supabase,
    entradasPeriodo.map((e) => e.header),
  );

  const asientos: AsientoFlujo[] = entradasCrudas.map(({ header, cashLines }) => ({
    id: header.id,
    entryCode: header.entry_code,
    entryDate: header.entry_date,
    memo: header.memo,
    source: header.source,
    estado: header.status,
    deletedAt: header.deleted_at,
    lines: enPeriodo(header.entry_date)
      ? (lineasPorEntrada.get(header.id) ?? cashLines)
      : cashLines,
    origenes: origenes.porEntrada.get(header.id) ?? [],
    contraparte: origenes.contrapartePorEntrada.get(header.id) ?? null,
  }));

  const diaAnterior = sumarDias(filtros.desde, -1);
  const [balHasta, balAnterior] = await Promise.all([
    accountBalances(supabase, { upToDate: filtros.hasta }, cuentas),
    accountBalances(supabase, { upToDate: diaAnterior }, cuentas),
  ]);
  const saldoEfectivo = (mapa: Record<string, { debit: number; credit: number }>): number => {
    const total = scopeIds.reduce((s, id) => {
      const b = mapa[id];
      return s + (Number(b?.debit) || 0) - (Number(b?.credit) || 0);
    }, 0);
    return Math.round((total + Number.EPSILON) * 100) / 100;
  };
  const saldosBalance = {
    alHastaUsd: saldoEfectivo(balHasta),
    alDiaAnteriorUsd: saldoEfectivo(balAnterior),
  };

  return {
    cuentasFlujo,
    opciones,
    invalido: false,
    asientos,
    saldosBalance,
    enlacesOrigenDisponibles: origenes.disponible,
  };
}

// ── SDD-0751 · Lector del flujo de caja directo (Fase 3B inicial) ──

export type ConsultaFlujoCajaDirecto = {
  reporte: FlujoCajaReporte;
  opciones: { cuentas: OpcionFiltro[] };
};

/**
 * Flujo de caja directo de las cuentas de efectivo en alcance. Reutiliza los
 * insumos leídos con sesión/RLS y calcula el motor puro de `flujo.ts`.
 */
export async function consultarFlujoCajaDirecto(
  supabase: SupabaseClient,
  filtros: FiltrosFlujo,
): Promise<ConsultaFlujoCajaDirecto> {
  const insumos = await leerInsumosFlujoCaja(supabase, filtros, "Flujo de caja directo");
  const reporte = calcularFlujoCajaDirecto({
    filtros,
    cuentas: insumos.cuentasFlujo,
    asientos: insumos.invalido ? [] : insumos.asientos,
    saldosBalance: insumos.invalido ? null : insumos.saldosBalance,
    enlacesOrigenDisponibles: insumos.enlacesOrigenDisponibles,
  });
  return { reporte, opciones: insumos.opciones };
}

// ── SDD-0752 · Lector del estado de flujos de efectivo (3 secciones) ──

export type ConsultaEstadoFlujosEfectivo = {
  reporte: EstadoFlujosEfectivoReporte;
  opciones: { cuentas: OpcionFiltro[] };
};

/**
 * Estado de flujos de efectivo de 3 secciones. Usa los mismos insumos con
 * sesión/RLS y el cliente de efectivo del flujo directo; el motor puro
 * `calcularEstadoFlujosEfectivo` clasifica cada movimiento por su cuenta
 * contraparte y mantiene la conciliación contra el Balance.
 */
export async function consultarEstadoFlujosEfectivo(
  supabase: SupabaseClient,
  filtros: FiltrosFlujo,
): Promise<ConsultaEstadoFlujosEfectivo> {
  const insumos = await leerInsumosFlujoCaja(
    supabase,
    filtros,
    "Estado de flujos de efectivo",
  );
  const reporte = calcularEstadoFlujosEfectivo({
    filtros,
    cuentas: insumos.cuentasFlujo,
    asientos: insumos.invalido ? [] : insumos.asientos,
    saldosBalance: insumos.invalido ? null : insumos.saldosBalance,
    enlacesOrigenDisponibles: insumos.enlacesOrigenDisponibles,
  });
  return { reporte, opciones: insumos.opciones };
}

// ── SDD-0754 · Lectores de compras (Fase 4) ─────────────────────

async function leerOrdenesCompraReporte(
  supabase: SupabaseClient,
): Promise<OrdenCompraRow[]> {
  return leerCompleto<OrdenCompraRow>("Órdenes de compra", (from, to) =>
    supabase
      .from("purchase_orders")
      .select(
        "id, purchase_order_code, client_markbox, supplier_id, supplier_name, status, total_cost_usd, bill_id, created_at, deleted_at",
      )
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(from, to),
  );
}

async function leerItemsOrdenCompraReporte(
  supabase: SupabaseClient,
): Promise<OrdenCompraItemRow[]> {
  return leerCompleto<OrdenCompraItemRow>("Líneas de órdenes de compra", (from, to) =>
    supabase
      .from("purchase_order_items")
      .select("id, purchase_order_id, description, qty, unit_cost_usd, position")
      .order("id", { ascending: true })
      .range(from, to),
  );
}

const CXP_COMPRAS_BASE =
  "id, bill_code, supplier_id, supplier_name, concept, expense_account_id, currency, fx_rate, total_amount, paid_amount, status, issue_date, due_date, shipment_id, journal_entry_id, created_at, deleted_at";

async function leerCxpComprasReporte(supabase: SupabaseClient): Promise<{
  rows: CxpComprasRow[];
  disponible: boolean;
  vinculoOrdenDisponible: boolean;
}> {
  const intentar = (columnas: string) =>
    leerCompleto<CxpComprasRow>("Cuentas por pagar", async (from, to) => {
      const respuesta = await supabase
        .from("supplier_bills")
        .select(columnas)
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .range(from, to);
      if (respuesta.error) throw errorConCodigo(respuesta.error as ErrorLectura);
      return respuesta;
    });

  try {
    const rows = await intentar(
      `${CXP_COMPRAS_BASE}, consolidation_id, cost_category, expense_id, purchase_order_id`,
    );
    return { rows, disponible: true, vinculoOrdenDisponible: true };
  } catch (e) {
    if (
      !esColumnaAusenteConocida(e, "supplier_bills", [
        "consolidation_id",
        "cost_category",
        "expense_id",
        "purchase_order_id",
      ])
    ) {
      throw contextoLectura("Cuentas por pagar", "supplier_bills", e);
    }
  }
  try {
    const rows = await intentar(
      `${CXP_COMPRAS_BASE}, consolidation_id, cost_category, expense_id`,
    );
    return {
      rows: rows.map((r) => ({ ...r, purchase_order_id: null })),
      disponible: true,
      vinculoOrdenDisponible: false,
    };
  } catch (e) {
    if (
      !esColumnaAusenteConocida(e, "supplier_bills", [
        "consolidation_id",
        "cost_category",
        "expense_id",
      ])
    ) {
      throw contextoLectura("Cuentas por pagar", "supplier_bills", e);
    }
  }
  try {
    const rows = await intentar(`${CXP_COMPRAS_BASE}, consolidation_id, cost_category`);
    return {
      rows: rows.map((r) => ({
        ...r,
        expense_id: null,
        purchase_order_id: null,
      })),
      disponible: true,
      vinculoOrdenDisponible: false,
    };
  } catch (e) {
    if (
      !esColumnaAusenteConocida(e, "supplier_bills", [
        "consolidation_id",
        "cost_category",
      ])
    ) {
      throw contextoLectura("Cuentas por pagar", "supplier_bills", e);
    }
  }
  const rows = await intentar(CXP_COMPRAS_BASE);
  return {
    rows: rows.map((r) => ({
      ...r,
      consolidation_id: null,
      cost_category: null,
      expense_id: null,
      purchase_order_id: null,
    })),
    disponible: false,
    vinculoOrdenDisponible: false,
  };
}

async function leerProveedoresCnReporte(
  supabase: SupabaseClient,
): Promise<{ rows: ProveedorCnRow[]; disponible: boolean }> {
  const intentar = (columnas: string) =>
    leerCompleto<ProveedorCnRow>("Proveedores chinos", async (from, to) => {
      const respuesta = await supabase
        .from("suppliers_cn")
        .select(columnas)
        .order("id", { ascending: true })
        .range(from, to);
      if (respuesta.error) throw errorConCodigo(respuesta.error as ErrorLectura);
      return respuesta;
    });
  try {
    return { rows: await intentar("id, name, deleted_at"), disponible: true };
  } catch (e) {
    if (
      esAusenciaConocidaDeEsquema(e, {
        tabla: "suppliers_cn",
        columnas: ["name", "deleted_at"],
      })
    ) {
      return { rows: [], disponible: false };
    }
    throw contextoLectura("Proveedores chinos", "suppliers_cn", e);
  }
}

export type ConsultaComprasReporte = {
  resultado: ComprasReporte;
  opciones: OpcionesCompras;
};

type DatosCompras = {
  input: ComprasInput;
  cxpDisponibles: boolean;
  gastosDisponibles: boolean;
  proveedoresCnDisponibles: boolean;
  vinculoOrdenDisponible: boolean;
};

async function leerDatosCompras(
  supabase: SupabaseClient,
  filtros: FiltrosCompras,
): Promise<DatosCompras> {
  const [
    contenedores,
    items,
    embarques,
    ordenes,
    itemsOrden,
    cxpRes,
    gastosRes,
    pagos,
    proveedores,
    proveedoresCnRes,
    cuentas,
  ] = await Promise.all([
    leerContenedores(supabase),
    leerItems(supabase),
    leerEmbarques(supabase),
    leerOrdenesCompraReporte(supabase),
    leerItemsOrdenCompraReporte(supabase),
    leerCxpComprasReporte(supabase),
    leerGastosReporte(supabase),
    leerPagosGastos(supabase),
    leerProveedoresReporte(supabase),
    leerProveedoresCnReporte(supabase),
    listAccountsComplete(supabase),
  ]);
  const asientos = await cargarAsientosDeDocumentos(supabase, {
    cxpIds: cxpRes.rows.map((b) => b.id),
    pagoIds: pagos.map((p) => p.id),
    gastoIds: gastosRes.rows.map((g) => g.id),
  });
  const cuentasGastos: CuentaGastos[] = cuentas.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    type: c.type,
    is_postable: Boolean(c.is_postable),
  }));
  return {
    input: {
      filtros,
      ordenes,
      itemsOrden,
      cxp: cxpRes.rows,
      gastos: gastosRes.rows,
      pagos,
      proveedores,
      proveedoresCn: proveedoresCnRes.rows,
      cuentas: cuentasGastos,
      contenedores,
      items,
      embarques,
      asientos,
    },
    cxpDisponibles: cxpRes.disponible,
    gastosDisponibles: gastosRes.disponibles,
    proveedoresCnDisponibles: proveedoresCnRes.disponible,
    vinculoOrdenDisponible: cxpRes.vinculoOrdenDisponible,
  };
}

function advertenciaDegradacionCompras(datos: DatosCompras): string | null {
  if (
    datos.cxpDisponibles &&
    datos.gastosDisponibles &&
    datos.proveedoresCnDisponibles &&
    datos.vinculoOrdenDisponible
  ) {
    return null;
  }
  return "Algunas columnas o tablas opcionales (vínculo CxP–OC de 0577, columnas de liquidación/contenedor de gastos o proveedores_cn) no existen en esta base: el reporte se calcula con lo disponible y algunas CxP podrían no quedar vinculadas a su orden.";
}

/** Compras por proveedor (resumen/detalle) con sesión y RLS. */
export async function consultarComprasPorProveedor(
  supabase: SupabaseClient,
  filtros: FiltrosCompras,
): Promise<ConsultaComprasReporte> {
  const datos = await leerDatosCompras(supabase, filtros);
  const resultado = calcularComprasPorProveedor(datos.input);
  const aviso = advertenciaDegradacionCompras(datos);
  if (aviso) resultado.advertencias = [aviso, ...resultado.advertencias];
  return { resultado, opciones: opcionesDeCompras(datos.input) };
}

/** Compras por producto (resumen/detalle) con sesión y RLS. */
export async function consultarComprasPorProducto(
  supabase: SupabaseClient,
  filtros: FiltrosCompras,
): Promise<ConsultaComprasReporte> {
  const datos = await leerDatosCompras(supabase, filtros);
  const resultado = calcularComprasPorProducto(datos.input);
  const aviso = advertenciaDegradacionCompras(datos);
  if (aviso) resultado.advertencias = [aviso, ...resultado.advertencias];
  return { resultado, opciones: opcionesDeCompras(datos.input) };
}

// ── SDD-0753 · Lectores de presupuesto (Fase 4) ─────────────────

async function leerLineasPresupuesto(
  supabase: SupabaseClient,
  etiqueta: string,
): Promise<{ lineas: PresupuestoLineaInput[]; migracionPendiente: boolean }> {
  try {
    const rows = await leerCompleto<Fila>(`${etiqueta} · presupuesto`, async (from, to) => {
      const respuesta = await supabase
        .from("budgets")
        .select(
          "id, account_id, period_month, amount, currency, fx_rate, responsible, version, updated_at",
        )
        .order("id", { ascending: true })
        .range(from, to);
      if (respuesta.error) throw errorConCodigo(respuesta.error as ErrorLectura);
      return respuesta;
    });
    return {
      migracionPendiente: false,
      lineas: rows.map((r) => ({
        id: txt(r.id) || undefined,
        accountId: txt(r.account_id),
        periodMonth: txt(r.period_month).slice(0, 10),
        amount: numero(r.amount),
        currency: txt(r.currency) || "USD",
        fxRate: r.fx_rate == null || r.fx_rate === "" ? null : numero(r.fx_rate),
        responsible: txt(r.responsible),
        version: txt(r.version),
        updatedAt: txtOrNull(r.updated_at),
      })),
    };
  } catch (e) {
    if (
      esAusenciaConocidaDeEsquema(e, {
        tabla: "budgets",
        columnas: [
          "id",
          "account_id",
          "period_month",
          "amount",
          "currency",
          "fx_rate",
          "responsible",
          "version",
          "updated_at",
        ],
      })
    ) {
      return { migracionPendiente: true, lineas: [] };
    }
    throw contextoLectura(`${etiqueta} · presupuesto`, "budgets", e);
  }
}

async function leerMovimientosPresupuesto(
  supabase: SupabaseClient,
  desde: string,
  hasta: string,
  etiqueta: string,
): Promise<MovimientoPresupuestoRow[]> {
  const entradas = await leerCompleto<Fila>(`${etiqueta} · asientos del período`, async (from, to) => {
    const respuesta = await supabase
      .from("journal_entries")
      .select("id, entry_date")
      .eq("status", "asentado")
      .is("deleted_at", null)
      .gte("entry_date", desde)
      .lte("entry_date", hasta)
      .order("id", { ascending: true })
      .range(from, to);
    if (respuesta.error) throw errorConCodigo(respuesta.error as ErrorLectura);
    return respuesta;
  });
  if (entradas.length === 0) return [];
  const fechaPorEntrada = new Map<string, string>();
  for (const e of entradas) {
    const id = txt(e.id);
    if (!id) continue;
    fechaPorEntrada.set(id, txt(e.entry_date).slice(0, 10));
  }
  const ids = [...fechaPorEntrada.keys()];
  const { rows, complete } = await fetchAllByIds<Fila>(ids, async (lote, d, h) => {
    const respuesta = await supabase
      .from("journal_lines")
      .select("id, entry_id, account_id, debit, credit")
      .in("entry_id", lote)
      .order("id", { ascending: true })
      .range(d, h);
    if (respuesta.error) throw errorConCodigo(respuesta.error as ErrorLectura);
    return respuesta;
  });
  if (!complete) {
    throw new Error(
      `${etiqueta} · líneas de asientos del período: la lectura supera el tope; el reporte no se puede calcular completo. Acota el período.`,
    );
  }
  return rows.map((l) => ({
    accountId: txt(l.account_id),
    date: fechaPorEntrada.get(txt(l.entry_id)) ?? "",
    debit: numero(l.debit),
    credit: numero(l.credit),
  }));
}

/**
 * Presupuesto vs real por cuenta y mes. Lee con el cliente de SESIÓN/RLS el
 * plan completo, las líneas de `budgets` y los asientos asentados del período
 * actual y el anterior de igual duración. Si la migración 0605 todavía no está
 * aplicada (tabla ausente del contrato), devuelve estado vacío honesto con su
 * aviso; cualquier otro error se propaga (fallo cerrado).
 */
export async function consultarPresupuestoVsReal(
  supabase: SupabaseClient,
  filtros: FiltrosPresupuesto,
): Promise<PresupuestoReporte> {
  const etiqueta = "Presupuesto vs real";
  const cuentas = await listAccountsComplete(supabase);
  const previo = rangoAnterior({ desde: filtros.desde, hasta: filtros.hasta });
  const [lectura, movimientos] = await Promise.all([
    leerLineasPresupuesto(supabase, etiqueta),
    leerMovimientosPresupuesto(supabase, previo.desde, filtros.hasta, etiqueta),
  ]);
  return calcularPresupuestoVsReal({
    filtros,
    cuentas,
    lineas: lectura.lineas,
    movimientos,
    migracionPendiente: lectura.migracionPendiente,
  });
}

export type InsumosCapturaPresupuesto = {
  cuentas: { id: string; code: string; name: string; type: Account["type"] }[];
  lineas: PresupuestoLineaInput[];
  versiones: VersionPresupuesto[];
  migracionPendiente: boolean;
};

/**
 * Datos para la pantalla de captura/importación: cuentas postables de
 * resultado, líneas existentes y versiones. Lee con el cliente de SESIÓN/RLS.
 */
export async function consultarPresupuestoCaptura(
  supabase: SupabaseClient,
): Promise<InsumosCapturaPresupuesto> {
  const etiqueta = "Captura de presupuesto";
  const [todas, lectura] = await Promise.all([
    listAccountsComplete(supabase),
    leerLineasPresupuesto(supabase, etiqueta),
  ]);
  const cuentas = todas
    .filter(
      (c) =>
        (c.type === "I" || c.type === "CGS" || c.type === "G") &&
        c.is_postable !== false,
    )
    .map((c) => ({ id: c.id, code: c.code, name: c.name, type: c.type }))
    .sort((a, b) => compareCodes(a.code, b.code));
  const ids = new Set(cuentas.map((c) => c.id));
  const lineas = lectura.lineas.filter((l) => ids.has(l.accountId));
  const versiones = versionesPresupuesto(normalizarLineasPresupuesto(lineas));
  return {
    cuentas,
    lineas,
    versiones,
    migracionPendiente: lectura.migracionPendiente,
  };
}

// ── SDD-0757 · Posición IVA y Facturado contra cobrado ─────────

const IVA_BILL_COLUMNS =
  "bill_code, supplier_name, reference, currency, total_amount, issue_date, created_at, status";

/**
 * Posición IVA del período: lee con el cliente de SESIÓN/RLS las facturas de
 * venta y las compras del rango y delega el cálculo en el motor puro
 * (`calcularPosicionIva`). Conserva la base vigente: ventas por `created_at`,
 * compras por `issue_date`; una ausencia/error al leer compras degrada a
 * crédito 0 como antes, los errores de ventas se propagan.
 */
export async function consultarPosicionIva(
  supabase: SupabaseClient,
  filtros: FiltrosPeriodo,
): Promise<PosicionIvaReporte> {
  const settings = await getFiscalSettings(supabase);

  const invData = await leerCompleto<Record<string, unknown>>(
    "Posición de IVA · ventas",
    (d, h) =>
      supabase
        .from("invoices")
        .select(INVOICE_COLUMNS)
        .is("deleted_at", null)
        .in("status", SALE_STATUSES as unknown as string[])
        .gte("created_at", filtros.desde)
        .lte("created_at", `${filtros.hasta}T23:59:59.999Z`)
        .order("id", { ascending: true })
        .range(d, h),
  );

  const ventas: RawInvoice[] = invData.map((r) => ({
    invoice_code: String(r.invoice_code ?? ""),
    client_name: (r.client_name as string | null) ?? null,
    rif: null,
    iva_mode: (r.iva_mode as InvoiceIvaMode | null) ?? null,
    base_amount: numero(r.base_amount),
    iva_amount: numero(r.iva_amount),
    iva_rate: numero(r.iva_rate),
    total_amount: numero(r.total_amount),
    issued_at: (r.issued_at as string | null) ?? null,
    created_at: String(r.created_at ?? ""),
    currency: (r.currency as string | null) ?? null,
  }));

  let compras: RawBill[] = [];
  try {
    const billData = await leerCompleto<Record<string, unknown>>(
      "Posición de IVA · compras",
      (d, h) =>
        supabase
          .from("supplier_bills")
          .select(IVA_BILL_COLUMNS)
          .is("deleted_at", null)
          .neq("status", "anulada")
          .gte("issue_date", filtros.desde)
          .lte("issue_date", filtros.hasta)
          .order("id", { ascending: true })
          .range(d, h),
    );
    compras = billData.map((r) => ({
      bill_code: String(r.bill_code ?? ""),
      supplier_name: (r.supplier_name as string | null) ?? null,
      reference: (r.reference as string | null) ?? null,
      tax_id: null,
      total_amount: numero(r.total_amount),
      issue_date: (r.issue_date as string | null) ?? null,
      created_at: String(r.created_at ?? ""),
      currency: (r.currency as string | null) ?? null,
    }));
  } catch {
    compras = [];
  }

  return calcularPosicionIva({ filtros, settings, ventas, compras });
}

/**
 * Facturado contra cobrado del período: lee con el cliente de SESIÓN/RLS las
 * facturas vivas (sin borradores ni anuladas), los recibos del rango y los
 * saldos vivos de `invoiceKpis`; el cálculo y la serie salen del motor puro
 * `calcularFacturadoContraCobrado`. Sin filtro SQL de rango en facturas porque
 * la fecha de referencia es `issued_at ?? created_at` (se filtra en memoria).
 */
export async function consultarFacturadoContraCobrado(
  supabase: SupabaseClient,
  filtros: FiltrosPeriodo,
): Promise<FacturadoContraCobradoReporte> {
  const [facturas, recibos, kpis] = await Promise.all([
    leerCompleto<Record<string, unknown>>(
      "Facturado contra cobrado · facturas",
      (d, h) =>
        supabase
          .from("invoices")
          .select("id, total_amount, currency, fx_rate, status, issued_at, created_at")
          .is("deleted_at", null)
          .neq("status", "anulada")
          .neq("status", "borrador")
          .order("id", { ascending: true })
          .range(d, h),
    ),
    leerCompleto<Record<string, unknown>>(
      "Facturado contra cobrado · cobros",
      (d, h) =>
        supabase
          .from("payment_receipts")
          .select("id, amount, currency, fx_rate, received_at")
          .is("deleted_at", null)
          .gte("received_at", filtros.desde)
          .lte("received_at", filtros.hasta)
          .order("id", { ascending: true })
          .range(d, h),
    ),
    invoiceKpis(supabase),
  ]);

  return calcularFacturadoContraCobrado({
    filtros,
    facturas: facturas as unknown as {
      total_amount?: number | string | null;
      currency?: string | null;
      fx_rate?: number | string | null;
      status?: string | null;
      issued_at?: string | null;
      created_at?: string | null;
    }[],
    recibos: recibos as unknown as {
      amount?: number | string | null;
      currency?: string | null;
      fx_rate?: number | string | null;
      received_at?: string | null;
    }[],
    kpis,
  });
}
