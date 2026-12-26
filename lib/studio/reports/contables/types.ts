/**
 * SDD-0736 · Módulo Reportes Fase 1 — motor puro.
 *
 * Aquí vive el cálculo que comparten la pantalla, el CSV y el PDF:
 *  - P&L por contenedor (ingresos sin IVA, costos sin doble conteo y gasto
 *    externo mensual separado).
 *  - Aging CxC/CxP por tramos con saldo a una fecha de corte y pagos.
 *  - Filtros, comparación contra el período anterior, moneda con tasa
 *    explícita y enlaces de drill-down.
 *
 * Sin Supabase, sin React y sin `"use client"`: lo importan el servidor y los
 * componentes de cliente. Las fechas de corte y los importes llegan por
 * argumento para que las pruebas sean determinísticas.
 */

import { deUsdAMoneda, tasaValida, usdOrNull } from "@/lib/shared/fx";
import { fechaCaracas, isCalendarDate } from "@/lib/shared/fechas-caracas";
import { fmtMonto } from "@/lib/shared/cifras";
import {
  clasificarTramo,
  TRAMOS_AGING,
  type TramoAging,
} from "../aging-tramos";
import {
  COST_CATEGORIES,
  type CostCategoryKey,
} from "@/lib/studio/costing/types";
import { ESTADOS_FACTURA_CON_SALDO } from "@/lib/studio/client-account";
import { rotuloDeContenedor } from "@/lib/studio/embarques-contenedores";
import type { ShipmentService } from "@/lib/studio/shipment-types";

// ── Filtros, fechas y moneda ───────────────────────────────────

export type MonedaReporte = "USD" | "VES" | "CNY";

export const MONEDAS_REPORTE: { value: MonedaReporte; label: string }[] = [
  { value: "USD", label: "USD · Dólar (canónico)" },
  { value: "VES", label: "VES · Bolívar (tasa explícita)" },
  { value: "CNY", label: "CNY · Yuan (tasa explícita)" },
];

export type FiltrosReporte = {
  /** YYYY-MM-DD, inclusive. */
  desde: string;
  /** YYYY-MM-DD, inclusive. Para aging es la fecha de corte. */
  hasta: string;
  /** Shipping Mark del cliente (texto normalizado en mayúsculas). */
  cliente: string | null;
  /** id del contenedor (consolidations.id). */
  contenedor: string | null;
  moneda: MonedaReporte;
  /** Unidades de la moneda elegida por 1 USD. Obligatoria si moneda != USD. */
  tasa: number | null;
};

export type RangoFechas = { desde: string; hasta: string };

export type OpcionFiltro = { value: string; label: string };

export type OpcionesReporte = {
  clientes: OpcionFiltro[];
  contenedores: OpcionFiltro[];
};

export type ErrorFiltro = string;

function texto(raw: string | string[] | undefined): string | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return typeof v === "string" ? v.trim() : undefined;
}

function normalizarCliente(v: string | null | undefined): string | null {
  const s = (v ?? "").trim().toUpperCase();
  return s || null;
}

/** Primer día del mes de `hoy` (YYYY-MM-DD) hasta `hoy`. */
export function rangoMesActual(hoy: string): RangoFechas {
  return { desde: `${hoy.slice(0, 7)}-01`, hasta: hoy };
}

/**
 * Normaliza los parámetros de la URL a filtros válidos. Si hay un error,
 * devuelve los valores por defecto para no calcular con una entrada a medias y
 * la lista de mensajes para que la pantalla lo explique.
 */
export function parseFiltrosReporte(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosReporte; errores: ErrorFiltro[] } {
  const errores: ErrorFiltro[] = [];
  const base = rangoMesActual(isCalendarDate(hoy) ? hoy : "2026-01-01");

  const desdeRaw = texto(raw.desde);
  const hastaRaw = texto(raw.hasta);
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

  const monedaRaw = (texto(raw.moneda) ?? "USD").toUpperCase();
  const moneda: MonedaReporte =
    monedaRaw === "USD" || monedaRaw === "VES" || monedaRaw === "CNY"
      ? monedaRaw
      : "USD";
  if (monedaRaw !== "USD" && monedaRaw !== "VES" && monedaRaw !== "CNY") {
    errores.push("La moneda debe ser USD, VES o CNY.");
  }

  let tasa: number | null = null;
  if (moneda !== "USD") {
    const tasaRaw = texto(raw.tasa);
    const parsed = tasaRaw == null || tasaRaw === "" ? null : Number(tasaRaw.replace(",", "."));
    const valida = tasaValida(parsed);
    if (valida === null) {
      errores.push(`Indica una tasa explícita mayor que 0 para mostrar el reporte en ${moneda}.`);
    } else {
      tasa = valida;
    }
  }

  return {
    filtros: {
      desde,
      hasta,
      cliente: normalizarCliente(texto(raw.cliente)) ?? null,
      contenedor: texto(raw.contenedor) || null,
      moneda,
      tasa,
    },
    errores,
  };
}

/** El período anterior inmediato de la misma duración (días naturales). */
export function rangoAnterior(rango: RangoFechas): RangoFechas {
  const start = new Date(`${rango.desde}T00:00:00.000Z`);
  const end = new Date(`${rango.hasta}T00:00:00.000Z`);
  const dias = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  const finPrev = sumarDias(rango.desde, -1);
  const inicioPrev = sumarDias(finPrev, -(Math.max(1, dias) - 1));
  return { desde: inicioPrev, hasta: finPrev };
}

/** Suma (o resta) días a una fecha YYYY-MM-DD en UTC. */
export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + Math.trunc(dias));
  return d.toISOString().slice(0, 10);
}

/** Día calendario en Caracas de un timestamp; null si no es un instante válido. */
export function diaCaracas(valor: string | null | undefined): string | null {
  if (!valor) return null;
  try {
    return fechaCaracas(valor);
  } catch {
    return null;
  }
}

/** Día de una fecha o timestamp (recorta a YYYY-MM-DD sin reinterpretar zona). */
export function diaIso(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const d = valor.slice(0, 10);
  return isCalendarDate(d) ? d : null;
}

export function fechaEnRango(fecha: string | null, rango: RangoFechas): boolean {
  if (!fecha) return false;
  return fecha >= rango.desde && fecha <= rango.hasta;
}

export function compararCliente(
  markbox: string | null | undefined,
  filtro: string | null,
): boolean {
  if (!filtro) return true;
  return normalizarCliente(markbox) === normalizarCliente(filtro);
}

/** Convierte un monto USD canónico a la moneda de visualización. */
export function montoEnMoneda(
  usd: number | null | undefined,
  moneda: MonedaReporte,
  tasa: number | null,
): number | null {
  if (usd == null || !Number.isFinite(Number(usd))) return null;
  const valor = Number(usd);
  if (moneda === "USD") return round2(valor);
  const r = tasaValida(tasa);
  if (r === null) return null;
  return deUsdAMoneda(valor, r);
}

export function formatearMontoReporte(
  usd: number | null | undefined,
  moneda: MonedaReporte,
  tasa: number | null,
): string {
  const valor = montoEnMoneda(usd, moneda, tasa);
  if (valor === null) return "—";
  const simbolo = moneda === "VES" ? "Bs." : moneda === "CNY" ? "¥" : "$";
  return fmtMonto(valor, { simbolo });
}

export function nombreMoneda(moneda: MonedaReporte): string {
  if (moneda === "VES") return "VES (Bs.)";
  if (moneda === "CNY") return "CNY (¥)";
  return "USD ($)";
}

export type Variacion = {
  delta: number;
  /** null si el período anterior fue 0: no se inventa un porcentaje. */
  pct: number | null;
};

export function variacion(actual: number, anterior: number): Variacion {
  const delta = round2(actual - anterior);
  const pct =
    Math.abs(anterior) > 0.004
      ? round2((delta / Math.abs(anterior)) * 100)
      : null;
  return { delta, pct };
}

export function round2(n: number): number {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function numOrNull(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Query string reproducible con los filtros aplicados. */
export function filtrosAQuery(
  filtros: FiltrosReporte,
  extra?: Record<string, string | null | undefined>,
): string {
  const sp = new URLSearchParams();
  sp.set("desde", filtros.desde);
  sp.set("hasta", filtros.hasta);
  if (filtros.cliente) sp.set("cliente", filtros.cliente);
  if (filtros.contenedor) sp.set("contenedor", filtros.contenedor);
  if (filtros.moneda !== "USD") {
    sp.set("moneda", filtros.moneda);
    if (filtros.tasa != null) sp.set("tasa", String(filtros.tasa));
  }
  for (const [k, v] of Object.entries(extra ?? {})) {
    if (v != null && v !== "") sp.set(k, v);
  }
  return sp.toString();
}

export function hrefConFiltros(
  path: string,
  filtros: FiltrosReporte,
  extra?: Record<string, string | null | undefined>,
): string {
  const qs = filtrosAQuery(filtros, extra);
  return qs ? `${path}?${qs}` : path;
}

// ── Etiquetas de categorías de costo ───────────────────────────

export const COSTO_CATEGORIA_LABEL: Record<CostCategoryKey, string> = Object.fromEntries(
  COST_CATEGORIES.map((c) => [c.key, c.label]),
) as Record<CostCategoryKey, string>;

const COST_KEYS = COST_CATEGORIES.map((c) => c.key);

export function etiquetaCategoria(raw: string | null | undefined): string {
  if (raw && (COST_KEYS as string[]).includes(raw)) {
    return COSTO_CATEGORIA_LABEL[raw as CostCategoryKey];
  }
  return raw?.trim() || "Otros";
}

// ── Enlaces de documentos (drill-down) ─────────────────────────

export type TipoDocumentoOrigen =
  | "factura"
  | "cxp"
  | "gasto"
  | "costo_manual"
  | "embarque"
  | "cliente"
  | "proveedor"
  | "recibo"
  | "pago_proveedor"
  | "asiento";

export function hrefDocumento(
  tipo: TipoDocumentoOrigen,
  args: {
    id?: string | null;
    codigo?: string | null;
    fecha?: string | null;
    scope?: string | null;
    markbox?: string | null;
  },
): string {
  const id = args.id ? encodeURIComponent(args.id) : "";
  const codigo = args.codigo ? encodeURIComponent(args.codigo) : "";
  switch (tipo) {
    case "factura":
      return `/studio/facturacion/${codigo || id}`;
    case "cxp":
      return `/studio/tesoreria?tab=previos&cxp=${id}`;
    case "gasto": {
      const mes = (args.fecha ?? "").slice(0, 7);
      const qs = new URLSearchParams();
      if (args.codigo) qs.set("q", args.codigo);
      if (mes) qs.set("month", mes);
      if (args.scope) qs.set("scope", args.scope);
      const s = qs.toString();
      return s ? `/studio/gastos?${s}` : "/studio/gastos";
    }
    case "costo_manual":
      return "/studio/costing";
    case "embarque":
      return `/studio/tracking/${id}`;
    case "cliente":
      return `/studio/clientes/${encodeURIComponent(args.markbox ?? args.codigo ?? id)}`;
    case "proveedor":
      return "/studio/tesoreria?tab=suppliers";
    case "recibo":
      return `/studio/cobranzas/recibo/${codigo || id}`;
    case "pago_proveedor":
      return "/studio/tesoreria?tab=payments";
    case "asiento":
      return `/studio/reportes/asiento/${id}`;
  }
}

export function hrefAsiento(
  asientoId: string | null | undefined,
  filtros: FiltrosReporte,
  volver?: string,
): string | null {
  if (!asientoId) return null;
  return hrefConFiltros(`/studio/reportes/asiento/${encodeURIComponent(asientoId)}`, filtros, {
    volver,
  });
}

// ── Filas crudas de DB (subconjunto usado por el motor) ────────

export type ContenedorRow = {
  id: string;
  /** Identificador interno; no se imprime en reportes. */
  ref: string;
  container_no?: string | null;
  notes?: string | null;
  status?: string | null;
  container_type?: string | null;
  deleted_at?: string | null;
};

export type ItemRow = {
  consolidation_id: string;
  shipment_id: string | null;
  cbm?: number | string | null;
  client_markbox?: string | null;
  client_name?: string | null;
};

export type EmbarqueRow = {
  id: string;
  code: string;
  client_markbox?: string | null;
  client_name?: string | null;
  shipment_service?: ShipmentService | null;
  created_at?: string | null;
  deleted_at?: string | null;
  volume_m3?: number | string | null;
};

/** Deriva el mismo nombre visible de Embarques sin exponer `ref` ni el UUID. */
export function rotuloContenedorReporte(
  contenedor: ContenedorRow,
  embarques: readonly EmbarqueRow[],
): string {
  // Las filas antiguas de pruebas/clientes pueden no traer servicio. Si ninguno
  // lo trae, las notas del cargador deciden; si hay servicios, se conservan
  // todos los embarques para que la regla FCL/consolidado no pierda clientes.
  const hayServicios = embarques.some((s) => s.shipment_service != null);
  const filas = hayServicios
    ? embarques.map((s) => ({
        shipment_service: s.shipment_service ?? ("consolidado_lcl" as const),
        client_markbox: s.client_markbox ?? null,
        client_name: s.client_name ?? null,
      }))
    : [];
  return rotuloDeContenedor(contenedor, filas);
}

export type FacturaLineaRow = {
  subtotal?: boolean;
  descuento?: { tipo?: string; valor?: number } | null;
  itemId?: string | null;
  unit?: string | null;
  desc?: string | null;
  qty?: number | string | null;
  unitPrice?: number | string | null;
  precioManual?: boolean;
  shipmentCode?: string | null;
};

export type FacturaRow = {
  id: string;
  invoice_code: string;
  status: string;
  deleted_at?: string | null;
  client_markbox?: string | null;
  client_name?: string | null;
  shipment_id?: string | null;
  shipment_code?: string | null;
  lines?: FacturaLineaRow[] | null;
  currency: string;
  fx_rate?: number | string | null;
  base_amount: number | string;
  iva_amount?: number | string | null;
  total_amount?: number | string | null;
  issued_at?: string | null;
  due_date?: string | null;
  paid_amount?: number | string | null;
  created_at?: string | null;
};

export type CxpRow = {
  id: string;
  bill_code: string;
  status: string;
  deleted_at?: string | null;
  supplier_id?: string | null;
  supplier_name?: string | null;
  concept?: string | null;
  currency: string;
  fx_rate?: number | string | null;
  total_amount: number | string;
  paid_amount?: number | string | null;
  issue_date?: string | null;
  due_date?: string | null;
  shipment_id?: string | null;
  consolidation_id?: string | null;
  cost_category?: string | null;
  journal_entry_id?: string | null;
  created_at?: string | null;
};

export type GastoRow = {
  id: string;
  expense_code: string;
  deleted_at?: string | null;
  amount: number | string;
  currency: string;
  amount_usd?: number | string | null;
  fx_rate?: number | string | null;
  category?: string | null;
  scope?: string | null;
  shipment_id?: string | null;
  expense_consolidation_id?: string | null;
  expense_client_id?: string | null;
  occurred_at: string;
};

export type CostoManualRow = {
  id?: string;
  shipment_id: string;
  created_at?: string | null;
  freight?: number | string | null;
  customs?: number | string | null;
  transport?: number | string | null;
  handling?: number | string | null;
  insurance?: number | string | null;
  commission?: number | string | null;
  other?: number | string | null;
};

export type AsientoRow = {
  id: string;
  entry_code?: string | null;
  source?: string | null;
  status?: string | null;
  deleted_at?: string | null;
  invoice_id?: string | null;
  receipt_id?: string | null;
  bill_id?: string | null;
  supplier_payment_id?: string | null;
  expense_id?: string | null;
};

export type ReciboRow = {
  id: string;
  receipt_code: string;
  invoice_id?: string | null;
  amount: number | string;
  currency: string;
  fx_rate?: number | string | null;
  received_at: string;
  deleted_at?: string | null;
  journal_entry_id?: string | null;
  /** Vínculo con un reporte de pago (0537); null/ausente en bases previas. */
  payment_report_id?: string | null;
};

export type PagoProveedorRow = {
  id: string;
  payment_code: string;
  bill_id: string;
  amount: number | string;
  currency: string;
  fx_rate?: number | string | null;
  paid_at: string;
  deleted_at?: string | null;
  journal_entry_id?: string | null;
};

/** Crédito de referido aplicado a una factura (rebaja paid_amount sin recibo). */
export type CreditoReferidoRow = {
  id: string;
  status?: string | null;
  applied_invoice_id?: string | null;
  applied_at?: string | null;
  reward_usd?: number | string | null;
  deleted_at?: string | null;
};

/** Reporte de pago del portal confirmado (pre-0537 subía paid_amount sin recibo). */
export type ReportePagoRow = {
  id: string;
  invoice_id: string;
  amount: number | string;
  currency?: string | null;
  status: string;
  paid_at?: string | null;
  confirmed_at?: string | null;
  deleted_at?: string | null;
};

/** Cliente del tenant para resolver `expenses.expense_client_id` → markbox. */
export type ClienteRow = {
  id: string;
  markbox: string;
  name?: string | null;
  merged_into_client_id?: string | null;
  deleted_at?: string | null;
};

// ── Enlaces a asientos ─────────────────────────────────────────

export type MapaAsientos = {
  factura: Map<string, AsientoRow>;
  cxp: Map<string, AsientoRow>;
  gasto: Map<string, AsientoRow>;
  recibo: Map<string, AsientoRow>;
  pagoProveedor: Map<string, AsientoRow>;
};

function esAsientoVivo(a: AsientoRow): boolean {
  return (
    a.deleted_at == null &&
    (a.status == null || a.status === "asentado")
  );
}

export function indexarAsientos(rows: readonly AsientoRow[]): MapaAsientos {
  const out: MapaAsientos = {
    factura: new Map(),
    cxp: new Map(),
    gasto: new Map(),
    recibo: new Map(),
    pagoProveedor: new Map(),
  };
  const ordenados = [...rows]
    .filter(esAsientoVivo)
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const a of ordenados) {
    const source = a.source ?? "";
    if (source === "invoice" && a.invoice_id && !out.factura.has(a.invoice_id)) {
      out.factura.set(a.invoice_id, a);
    }
    if (source === "supplier_bill" && a.bill_id && !out.cxp.has(a.bill_id)) {
      out.cxp.set(a.bill_id, a);
    }
    if (source === "expense" && a.expense_id && !out.gasto.has(a.expense_id)) {
      out.gasto.set(a.expense_id, a);
    }
    if (source === "receipt" && a.receipt_id && !out.recibo.has(a.receipt_id)) {
      out.recibo.set(a.receipt_id, a);
    }
    if (
      source === "supplier_payment" &&
      a.supplier_payment_id &&
      !out.pagoProveedor.has(a.supplier_payment_id)
    ) {
      out.pagoProveedor.set(a.supplier_payment_id, a);
    }
  }
  return out;
}

function asientoRef(a: AsientoRow | undefined): { id: string | null; code: string | null } {
  return { id: a?.id ?? null, code: a?.entry_code ?? null };
}

// ── P&L por contenedor ─────────────────────────────────────────

export type TipoDocumentoPyl =
  | "factura"
  | "cxp"
  | "gasto_contenedor"
  | "gasto_embarque"
  | "costo_manual"
  | "gasto_externo";

export type DocumentoPyl = {
  key: string;
  tipo: TipoDocumentoPyl;
  id: string;
  codigo: string;
  fecha: string | null;
  cliente: string | null;
  clienteMarkbox: string | null;
  proveedor: string | null;
  proveedorId: string | null;
  embarqueId: string | null;
  embarqueCodigo: string | null;
  contenedorId: string;
  contenedorRef: string;
  categoria: string | null;
  monedaOriginal: string;
  montoOriginal: number;
  tasaDocumento: number | null;
  /** Monto completo del documento en USD (base sin IVA si es factura). null = sin tasa. */
  montoUsd: number | null;
  /** Parte atribuida a este contenedor (y al cliente, si hay filtro). */
  montoAtribuidoUsd: number;
  /**Fracción 0..1 del documento atribuida a este contenedor/filtro. */
  proporcion: number;
  ivaUsd: number;
  sinTasa: boolean;
  asientoId: string | null;
  asientoCodigo: string | null;
  origenHref: string;
  origenLabel: string;
  detalle: string;
};

export type EmbarqueContenedor = {
  id: string;
  code: string;
  clientName: string | null;
  clientMarkbox: string | null;
  cbm: number;
  fraccion: number;
  href: string;
};

export type ContenedorPyl = {
  id: string;
  /** Identificador interno, conservado para orden y compatibilidad de datos. */
  ref: string;
  /** Nombre visible en pantalla, CSV y PDF. */
  label: string;
  containerNo: string | null;
  status: string;
  containerType: string | null;
  embarques: EmbarqueContenedor[];
  ingresos: DocumentoPyl[];
  costos: DocumentoPyl[];
  costosPorCategoria: { categoria: string; label: string; montoUsd: number }[];
  ingresosUsd: number;
  costosUsd: number;
  utilidadUsd: number;
  margenPct: number;
  ivaFacturadoUsd: number;
  cxpUsd: number;
  gastosUsd: number;
  costosManualesUsd: number;
  sinTasaIngresos: number;
  sinTasaCostos: number;
  anterior: {
    ingresosUsd: number;
    costosUsd: number;
    utilidadUsd: number;
    margenPct: number;
  } | null;
  variacionUtilidad: Variacion | null;
  completo: boolean;
};

export type GastoExternoMes = {
  mes: string;
  totalUsd: number;
  count: number;
  sinTasa: number;
  porCategoria: { categoria: string; label: string; totalUsd: number; count: number }[];
  documentos: DocumentoPyl[];
};

export type PylResultado = {
  filtros: FiltrosReporte;
  rango: RangoFechas;
  rangoAnterior: RangoFechas;
  contenedores: ContenedorPyl[];
  gastosExternos: GastoExternoMes[];
  totales: {
    ingresosUsd: number;
    costosUsd: number;
    utilidadUsd: number;
    margenPct: number;
    ivaFacturadoUsd: number;
    cxpUsd: number;
    gastosUsd: number;
    costosManualesUsd: number;
    sinTasaIngresos: number;
    sinTasaCostos: number;
    gastoExternoUsd: number;
    gastoExternoCount: number;
    gastoExternoSinTasa: number;
    anterior: {
      ingresosUsd: number;
      costosUsd: number;
      utilidadUsd: number;
      margenPct: number;
      gastoExternoUsd: number;
    } | null;
    variacionIngresos: Variacion | null;
    variacionCostos: Variacion | null;
    variacionUtilidad: Variacion | null;
    variacionGastoExterno: Variacion | null;
  };
  advertencias: string[];
};

export type PylInput = {
  filtros: FiltrosReporte;
  contenedores: ContenedorRow[];
  items: ItemRow[];
  embarques: EmbarqueRow[];
  facturas: FacturaRow[];
  cxp: CxpRow[];
  gastos: GastoRow[];
  costosManuales: CostoManualRow[];
  /** Catálogo mínimo de clientes para atribuir gastos con expense_client_id. */
  clientes?: ClienteRow[];
  asientos?: AsientoRow[];
};

type ContainerMeta = {
  container: ContenedorRow;
  label: string;
  shipments: Map<
    string,
    {
      shipment: EmbarqueRow;
      cbm: number;
      fraccion: number;
      itemsCbm: number;
      itemClientMarkbox: string | null;
      itemClientName: string | null;
    }
  >;
  cbmTotalRepartible: number;
};

type AccDocumento = {
  base: Omit<DocumentoPyl, "montoAtribuidoUsd" | "proporcion" | "key">;
  fraccion: number;
  montoUsd: number | null;
  ivaUsd: number;
  ids: Set<string>;
};

function montoGastoUsd(g: GastoRow): number | null {
  const usdGuardado = numOrNull(g.amount_usd);
  if (usdGuardado !== null && usdGuardado > 0) return round2(usdGuardado);
  const monto = num(g.amount);
  if (monto <= 0) return null;
  const moneda = (g.currency ?? "").trim().toUpperCase();
  if (moneda === "USD" || moneda === "USDT") return round2(monto);
  return usdOrNull(monto, g.currency, g.fx_rate);
}

function esGastoExterno(g: GastoRow): boolean {
  return (g.scope ?? "").trim().toLowerCase() === "external";
}

function esGastoContenedor(g: GastoRow): boolean {
  return (
    g.deleted_at == null &&
    !esGastoExterno(g) &&
    Boolean(g.expense_consolidation_id)
  );
}

function esGastoEmbarque(g: GastoRow): boolean {
  return (
    g.deleted_at == null &&
    !esGastoExterno(g) &&
    !g.expense_consolidation_id &&
    Boolean(g.shipment_id)
  );
}

function resolverClienteGasto(
  clientId: string | null | undefined,
  clientes: readonly ClienteRow[] | undefined,
): { markbox: string | null; name: string | null } | null {
  if (!clientId) return null;
  const porId = new Map((clientes ?? []).map((c) => [c.id, c]));
  let actual = porId.get(clientId);
  const vistos = new Set<string>();
  while (actual && actual.merged_into_client_id && !vistos.has(actual.id)) {
    vistos.add(actual.id);
    const siguiente = porId.get(actual.merged_into_client_id);
    if (!siguiente) break;
    actual = siguiente;
  }
  if (!actual) return null;
  return {
    markbox: normalizarCliente(actual.markbox),
    name: (actual.name ?? "").trim() || null,
  };
}

function coincideClienteEmbarque(
  entry: { shipment: EmbarqueRow; itemClientMarkbox: string | null },
  markbox: string | null,
): boolean {
  if (!markbox) return false;
  return (
    compararCliente(entry.shipment.client_markbox, markbox) ||
    compararCliente(entry.itemClientMarkbox, markbox)
  );
}

function repartirConPesos(monto: number, pesos: number[]): number[] {
  const total = pesos.reduce((s, w) => s + Math.max(0, w), 0);
  const efectivos = total > 0 ? pesos.map((w) => Math.max(0, w)) : pesos.map(() => 1);
  return repartirPorPeso(monto, efectivos);
}

function marcaDetalleCliente(
  detalle: string,
  nombre: string | null,
  markbox: string | null,
  sufijo: string,
): string {
  const etiqueta = nombre || markbox;
  return etiqueta ? `${detalle} · ${etiqueta} · ${sufijo}` : `${detalle} · ${sufijo}`;
}

function construirMetaContenedores(
  contenedores: readonly ContenedorRow[],
  items: readonly ItemRow[],
  embarques: readonly EmbarqueRow[],
  filtroContenedor: string | null,
): { lives: ContenedorRow[]; metas: Map<string, ContainerMeta>; embarquesVivos: Map<string, EmbarqueRow> } {
  const lives = contenedores.filter((c) => c.deleted_at == null);
  const liveIds = new Set(lives.map((c) => c.id));
  const embarquesVivos = new Map(
    embarques.filter((s) => s.deleted_at == null).map((s) => [s.id, s]),
  );

  const itemsVivos = items.filter((it) => liveIds.has(it.consolidation_id) && it.shipment_id);
  const cbmTotalPorEmbarque = new Map<string, number>();
  const itemsPorEmbarque = new Map<string, number>();
  for (const it of itemsVivos) {
    if (!it.shipment_id) continue;
    const cbm = Math.max(0, num(it.cbm));
    cbmTotalPorEmbarque.set(it.shipment_id, (cbmTotalPorEmbarque.get(it.shipment_id) ?? 0) + cbm);
    itemsPorEmbarque.set(it.shipment_id, (itemsPorEmbarque.get(it.shipment_id) ?? 0) + 1);
  }

  const metas = new Map<string, ContainerMeta>();
  for (const c of lives) {
    if (filtroContenedor && c.id !== filtroContenedor) continue;
    const shipments = new Map<
      string,
      {
        shipment: EmbarqueRow;
        cbm: number;
        fraccion: number;
        itemsCbm: number;
        itemClientMarkbox: string | null;
        itemClientName: string | null;
      }
    >();
    let cbmTotalRepartible = 0;
    for (const it of itemsVivos) {
      if (it.consolidation_id !== c.id || !it.shipment_id) continue;
      const shipment = embarquesVivos.get(it.shipment_id);
      if (!shipment) continue;
      const cbm = Math.max(0, num(it.cbm));
      const prev = shipments.get(shipment.id);
      if (prev) {
        prev.cbm += cbm;
        if (!prev.itemClientMarkbox) {
          prev.itemClientMarkbox = normalizarCliente(it.client_markbox);
        }
        if (!prev.itemClientName) prev.itemClientName = it.client_name ?? null;
      } else {
        shipments.set(shipment.id, {
          shipment,
          cbm,
          fraccion: 0,
          itemsCbm: 0,
          itemClientMarkbox: normalizarCliente(it.client_markbox),
          itemClientName: it.client_name ?? null,
        });
      }
      cbmTotalRepartible += cbm;
    }
    for (const [sid, entry] of shipments) {
      const totalCbm = cbmTotalPorEmbarque.get(sid) ?? 0;
      const totalItems = itemsPorEmbarque.get(sid) ?? 0;
      // Fracción por CBM; si el embarque no tiene CBM medido, por apariciones.
      if (totalCbm > 0) {
        const cbmEnContenedor = itemsVivos
          .filter((it) => it.consolidation_id === c.id && it.shipment_id === sid)
          .reduce((s, it) => s + Math.max(0, num(it.cbm)), 0);
        entry.fraccion = cbmEnContenedor / totalCbm;
      } else {
        const apariciones = itemsVivos.filter(
          (it) => it.consolidation_id === c.id && it.shipment_id === sid,
        ).length;
        entry.fraccion = totalItems > 0 ? apariciones / totalItems : 0;
      }
      entry.itemsCbm = entry.cbm;
    }
    metas.set(c.id, {
      container: c,
      label: rotuloContenedorReporte(
        c,
        [...shipments.values()].map((entry) => entry.shipment),
      ),
      shipments,
      cbmTotalRepartible,
    });
  }
  return { lives, metas, embarquesVivos };
}

function contenedoresDeEmbarque(
  shipmentId: string,
  metas: ReadonlyMap<string, ContainerMeta>,
): { containerId: string; fraccion: number; meta: ContainerMeta }[] {
  const out: { containerId: string; fraccion: number; meta: ContainerMeta }[] = [];
  for (const meta of metas.values()) {
    const entry = meta.shipments.get(shipmentId);
    if (entry && entry.fraccion > 0) {
      out.push({ containerId: meta.container.id, fraccion: entry.fraccion, meta });
    }
  }
  return out;
}

export function resolverEmbarquesDeFactura(
  f: FacturaRow,
  embarquesVivos: ReadonlyMap<string, EmbarqueRow>,
  embarquesPorCodigo: ReadonlyMap<string, EmbarqueRow[]>,
): { shipment: EmbarqueRow; peso: number }[] {
  const encontrados = new Map<string, { shipment: EmbarqueRow; peso: number }>();
  const lineas = Array.isArray(f.lines) ? f.lines : [];
  for (const l of lineas) {
    if (!l || l.subtotal === true) continue;
    const code = typeof l.shipmentCode === "string" ? l.shipmentCode.trim() : "";
    if (!code) continue;
    const candidatos = embarquesPorCodigo.get(code) ?? [];
    if (candidatos.length === 0) continue;
    const shipment = candidatos[0];
    if (!embarquesVivos.has(shipment.id)) continue;
    const montoLinea = Math.abs(num(l.qty) * num(l.unitPrice));
    const prev = encontrados.get(shipment.id);
    if (prev) prev.peso += montoLinea;
    else encontrados.set(shipment.id, { shipment, peso: montoLinea });
  }
  const totalLineas = [...encontrados.values()].reduce((s, x) => s + x.peso, 0);
  if (encontrados.size > 0 && totalLineas > 0) {
    return [...encontrados.values()].map((x) => ({
      shipment: x.shipment,
      peso: x.peso / totalLineas,
    }));
  }

  const headerId = f.shipment_id;
  if (headerId && embarquesVivos.has(headerId)) {
    return [{ shipment: embarquesVivos.get(headerId)!, peso: 1 }];
  }
  const headerCode = (f.shipment_code ?? "").trim();
  if (headerCode) {
    const candidatos = embarquesPorCodigo.get(headerCode) ?? [];
    if (candidatos.length > 0 && embarquesVivos.has(candidatos[0].id)) {
      return [{ shipment: candidatos[0], peso: 1 }];
    }
  }
  return [];
}

function crearAccum(
  base: Omit<DocumentoPyl, "montoAtribuidoUsd" | "proporcion" | "key">,
  acc: Map<string, AccDocumento>,
  key: string,
  fraccion: number,
  montoUsd: number | null,
  ivaUsd: number,
): void {
  const prev = acc.get(key);
  if (prev) {
    prev.fraccion += fraccion;
    prev.ids.add(base.id);
    return;
  }
  acc.set(key, {
    base,
    fraccion,
    montoUsd,
    ivaUsd,
    ids: new Set([base.id]),
  });
}

function volcarAccum(
  acc: Map<string, AccDocumento>,
  tipo: "ingreso" | "costo",
  containerRef: string,
): DocumentoPyl[] {
  const out: DocumentoPyl[] = [];
  for (const [key, a] of acc) {
    const proporcion = Math.min(1, Math.max(0, a.fraccion));
    const montoAtribuidoUsd =
      a.montoUsd === null ? 0 : round2(a.montoUsd * proporcion);
    out.push({
      ...a.base,
      key: `${tipo}:${key}`,
      contenedorRef: a.base.contenedorRef || containerRef,
      montoAtribuidoUsd,
      proporcion: round2(proporcion * 10000) / 10000,
      ivaUsd: round2(a.ivaUsd * proporcion),
    });
  }
  out.sort((x, y) => {
    const fx = x.fecha ?? "";
    const fy = y.fecha ?? "";
    if (fx !== fy) return fx < fy ? 1 : -1;
    return x.codigo.localeCompare(y.codigo);
  });
  return out;
}

type PeriodoResultado = {
  contenedores: Map<
    string,
    {
      ingresos: DocumentoPyl[];
      costos: DocumentoPyl[];
      embarques: EmbarqueContenedor[];
    }
  >;
  gastosExternos: GastoExternoMes[];
};

function calcularPeriodoPyl(
  input: PylInput,
  rango: RangoFechas,
  metas: ReadonlyMap<string, ContainerMeta>,
  embarquesVivos: ReadonlyMap<string, EmbarqueRow>,
  embarquesPorCodigo: ReadonlyMap<string, EmbarqueRow[]>,
  asientos: MapaAsientos,
  filtros: FiltrosReporte,
): PeriodoResultado {
  const containers = new Map<
    string,
    {
      ingresos: Map<string, AccDocumento>;
      costos: Map<string, AccDocumento>;
      embarques: EmbarqueContenedor[];
    }
  >();
  for (const [id, meta] of metas) {
    containers.set(id, {
      ingresos: new Map(),
      costos: new Map(),
      embarques: [...meta.shipments.values()].map((s) => ({
        id: s.shipment.id,
        code: s.shipment.code,
        clientName: s.shipment.client_name ?? null,
        clientMarkbox: normalizarCliente(s.shipment.client_markbox),
        cbm: round2(s.cbm),
        fraccion: round2(s.fraccion * 10000) / 10000,
        href: hrefDocumento("embarque", { id: s.shipment.id }),
      })),
    });
  }

  const clienteFiltro = normalizarCliente(filtros.cliente);
  const coincideEmbarque = (s: EmbarqueRow): boolean =>
    compararCliente(s.client_markbox, clienteFiltro);

  // 1) Ingresos: facturas emitidas (sin borradores ni anuladas), base sin IVA.
  for (const f of input.facturas) {
    if (f.deleted_at != null) continue;
    if (!(ESTADOS_FACTURA_CON_SALDO as readonly string[]).includes(f.status)) continue;
    const fecha = diaIso(f.issued_at) ?? diaCaracas(f.created_at) ?? diaIso(f.created_at);
    if (!fechaEnRango(fecha, rango)) continue;
    if (clienteFiltro && !compararCliente(f.client_markbox, clienteFiltro)) continue;

    const baseUsd = usdOrNull(num(f.base_amount), f.currency, f.fx_rate);
    const ivaUsd = usdOrNull(num(f.iva_amount), f.currency, f.fx_rate) ?? 0;
    const allocsEmbarque = resolverEmbarquesDeFactura(f, embarquesVivos, embarquesPorCodigo);
    if (allocsEmbarque.length === 0) continue;

    const asiento = asientoRef(asientos.factura.get(f.id));
    for (const { shipment, peso } of allocsEmbarque) {
      // El cliente del ingreso es el de la factura (ya filtrado arriba); el del
      // embarque puede ser el histórico. No se descarta por esa diferencia.
      for (const { containerId, fraccion, meta } of contenedoresDeEmbarque(shipment.id, metas)) {
        const acc = containers.get(containerId);
        if (!acc) continue;
        const base: Omit<DocumentoPyl, "montoAtribuidoUsd" | "proporcion" | "key"> = {
          tipo: "factura",
          id: f.id,
          codigo: f.invoice_code,
          fecha,
          cliente: f.client_name ?? shipment.client_name ?? null,
          clienteMarkbox: normalizarCliente(f.client_markbox) ?? normalizarCliente(shipment.client_markbox),
          proveedor: null,
          proveedorId: null,
          embarqueId: shipment.id,
          embarqueCodigo: shipment.code,
          contenedorId: containerId,
          contenedorRef: meta.container.ref,
          categoria: null,
          monedaOriginal: f.currency,
          montoOriginal: num(f.base_amount),
          tasaDocumento: numOrNull(f.fx_rate),
          montoUsd: baseUsd,
          ivaUsd: 0,
          sinTasa: baseUsd === null,
          asientoId: asiento.id,
          asientoCodigo: asiento.code,
          origenHref: hrefDocumento("factura", { id: f.id, codigo: f.invoice_code }),
          origenLabel: "Ver nota de entrega",
          detalle: "Ingreso facturado · base sin IVA",
        };
        crearAccum(
          base,
          acc.ingresos,
          `factura:${f.id}`,
          peso * fraccion,
          baseUsd,
          ivaUsd,
        );
      }
    }
  }

  // 2) Costos: CxP ligadas (sin anuladas/borradas) y cobertura para no sumar
  //    dos veces el costo manual de la misma categoría.
  const cxpLive = input.cxp.filter(
    (b) =>
      b.deleted_at == null &&
      b.status !== "anulada" &&
      (Boolean(b.shipment_id) || Boolean(b.consolidation_id)),
  );
  const cobertura = new Map<string, Set<string>>();
  const marcarCobertura = (shipmentId: string, categoria: string) => {
    const set = cobertura.get(shipmentId) ?? new Set<string>();
    set.add(categoria);
    cobertura.set(shipmentId, set);
  };
  for (const b of cxpLive) {
    // Igual que `effectiveCosts` del costeo: una CxP sin tasa no cubre la
    // categoría porque no aporta monto; el costo manual sigue visible.
    const usdCobertura = usdOrNull(num(b.total_amount), b.currency, b.fx_rate);
    if (usdCobertura === null) continue;
    const categoria = etiquetaCategoriaKey(b.cost_category);
    if (b.shipment_id && embarquesVivos.has(b.shipment_id)) {
      marcarCobertura(b.shipment_id, categoria);
    } else if (!b.shipment_id && b.consolidation_id) {
      const meta = metas.get(b.consolidation_id);
      if (!meta) continue;
      for (const entry of meta.shipments.values()) {
        if (entry.cbm > 0) marcarCobertura(entry.shipment.id, categoria);
      }
    }
  }

  for (const b of cxpLive) {
    const fecha = diaIso(b.issue_date) ?? diaCaracas(b.created_at) ?? diaIso(b.created_at);
    if (!fechaEnRango(fecha, rango)) continue;
    const usd = usdOrNull(num(b.total_amount), b.currency, b.fx_rate);
    const asiento = asientoRef(asientos.cxp.get(b.id));
    const categoriaKey = etiquetaCategoriaKey(b.cost_category);
    const categoriaLabel = etiquetaCategoria(b.cost_category);
    const baseComun: Omit<DocumentoPyl, "montoAtribuidoUsd" | "proporcion" | "key"> = {
      tipo: "cxp",
      id: b.id,
      codigo: b.bill_code,
      fecha,
      cliente: null,
      clienteMarkbox: null,
      proveedor: b.supplier_name ?? null,
      proveedorId: b.supplier_id ?? null,
      embarqueId: null,
      embarqueCodigo: null,
      contenedorId: "",
      contenedorRef: "",
      categoria: categoriaKey,
      monedaOriginal: b.currency,
      montoOriginal: num(b.total_amount),
      tasaDocumento: numOrNull(b.fx_rate),
      montoUsd: usd,
      ivaUsd: 0,
      sinTasa: usd === null,
      asientoId: asiento.id,
      asientoCodigo: asiento.code,
      origenHref: hrefDocumento("cxp", { id: b.id, codigo: b.bill_code }),
      origenLabel: "Ver CxP en Tesorería",
      detalle: `CxP · ${categoriaLabel}${b.concept ? ` · ${b.concept}` : ""}`,
    };

    if (b.shipment_id) {
      const shipment = embarquesVivos.get(b.shipment_id);
      if (!shipment) continue;
      if (clienteFiltro && !coincideEmbarque(shipment)) continue;
      for (const { containerId, fraccion, meta } of contenedoresDeEmbarque(shipment.id, metas)) {
        const acc = containers.get(containerId);
        if (!acc) continue;
        crearAccum(
          {
            ...baseComun,
            cliente: shipment.client_name ?? null,
            clienteMarkbox: normalizarCliente(shipment.client_markbox),
            embarqueId: shipment.id,
            embarqueCodigo: shipment.code,
            contenedorId: containerId,
            contenedorRef: meta.container.ref,
          },
          acc.costos,
          `cxp:${b.id}`,
          fraccion,
          usd,
          0,
        );
      }
      continue;
    }

    const cid = b.consolidation_id as string;
    const meta = metas.get(cid);
    if (!meta) continue;
    const acc = containers.get(cid);
    if (!acc) continue;
    const targets = [...meta.shipments.values()].filter((s) => s.cbm > 0);
    if (targets.length === 0) {
      if (clienteFiltro) continue;
      crearAccum(
        {
          ...baseComun,
          contenedorId: cid,
          contenedorRef: meta.container.ref,
          detalle: `${baseComun.detalle} · sin CBM: imputada al contenedor`,
        },
        acc.costos,
        `cxp:${b.id}`,
        1,
        usd,
        0,
      );
      continue;
    }
    if (usd === null) {
      if (clienteFiltro) continue;
      crearAccum(
        {
          ...baseComun,
          contenedorId: cid,
          contenedorRef: meta.container.ref,
          detalle: `${baseComun.detalle} · repartida por CBM`,
        },
        acc.costos,
        `cxp:${b.id}`,
        1,
        null,
        0,
      );
      continue;
    }
    const partes = repartirPorPeso(usd, targets.map((t) => t.cbm));
    targets.forEach((t, i) => {
      if (clienteFiltro && !coincideEmbarque(t.shipment)) return;
      const parte = partes[i] ?? 0;
      if (parte <= 0) return;
      crearAccum(
        {
          ...baseComun,
          cliente: t.shipment.client_name ?? null,
          clienteMarkbox: normalizarCliente(t.shipment.client_markbox),
          contenedorId: cid,
          contenedorRef: meta.container.ref,
          detalle: `${baseComun.detalle} · repartida por CBM`,
        },
        acc.costos,
        `cxp:${b.id}`,
        usd > 0 ? parte / usd : 0,
        usd,
        0,
      );
    });
  }

  // 3) Gastos de contenedor (expense_consolidation_id) y de embarque.
  const gastosLive = input.gastos.filter((g) => g.deleted_at == null);
  for (const g of gastosLive) {
    if (esGastoExterno(g)) continue;
    const fecha = diaCaracas(g.occurred_at) ?? diaIso(g.occurred_at);
    if (!fechaEnRango(fecha, rango)) continue;
    const usd = montoGastoUsd(g);
    const asiento = asientoRef(asientos.gasto.get(g.id));
    const categoriaKey = (g.category ?? "otro").trim() || "otro";
    const categoriaLabel = etiquetaCategoriaGasto(g.category);
    const scope = (g.scope ?? "shipment").trim();

    if (esGastoContenedor(g)) {
      const cid = g.expense_consolidation_id as string;
      const meta = metas.get(cid);
      if (!meta) continue;
      const acc = containers.get(cid);
      if (!acc) continue;
      const baseComun: Omit<DocumentoPyl, "montoAtribuidoUsd" | "proporcion" | "key"> = {
        tipo: "gasto_contenedor",
        id: g.id,
        codigo: g.expense_code,
        fecha,
        cliente: null,
        clienteMarkbox: null,
        proveedor: null,
        proveedorId: null,
        embarqueId: null,
        embarqueCodigo: null,
        contenedorId: cid,
        contenedorRef: meta.container.ref,
        categoria: categoriaKey,
        monedaOriginal: g.currency,
        montoOriginal: num(g.amount),
        tasaDocumento: numOrNull(g.fx_rate),
        montoUsd: usd,
        ivaUsd: 0,
        sinTasa: usd === null,
        asientoId: asiento.id,
        asientoCodigo: asiento.code,
        origenHref: hrefDocumento("gasto", {
          id: g.id,
          codigo: g.expense_code,
          fecha,
          scope,
        }),
        origenLabel: "Ver gasto",
        detalle: `Gasto de contenedor · ${categoriaLabel}`,
      };
      const todos = [...meta.shipments.values()];
      const clienteGasto = g.expense_client_id
        ? resolverClienteGasto(g.expense_client_id, input.clientes)
        : null;
      const tieneClienteAsignado = Boolean(g.expense_client_id);

      if (tieneClienteAsignado) {
        // Un gasto con expense_client_id pertenece a un cliente concreto: solo
        // se atribuye a sus embarques en el contenedor, nunca se reparte entre
        // todos los embarques.
        const markboxCliente = clienteGasto?.markbox ?? null;
        if (clienteFiltro && !compararCliente(markboxCliente, clienteFiltro)) continue;
        const targets = markboxCliente
          ? todos.filter((t) => coincideClienteEmbarque(t, markboxCliente))
          : [];
        const clienteNombre = clienteGasto?.name ?? null;
        const clienteMarkbox = markboxCliente;
        if (targets.length === 0) {
          // Sin embarque del cliente en el contenedor: no se reparte a todos;
          // se imputa al contenedor y solo se muestra bajo ese cliente.
          crearAccum(
            {
              ...baseComun,
              cliente: clienteNombre,
              clienteMarkbox,
              detalle: marcaDetalleCliente(baseComun.detalle, clienteNombre, clienteMarkbox, "cliente sin embarque en el contenedor"),
            },
            acc.costos,
            `gasto:${g.id}`,
            1,
            usd,
            0,
          );
          continue;
        }
        if (usd === null) {
          crearAccum(
            {
              ...baseComun,
              cliente: clienteNombre ?? targets[0].shipment.client_name ?? null,
              clienteMarkbox,
              embarqueId: targets.length === 1 ? targets[0].shipment.id : null,
              embarqueCodigo: targets.length === 1 ? targets[0].shipment.code : null,
              detalle: marcaDetalleCliente(baseComun.detalle, clienteNombre, clienteMarkbox, "atribuido al cliente"),
            },
            acc.costos,
            `gasto:${g.id}`,
            1,
            null,
            0,
          );
          continue;
        }
        const partes = repartirConPesos(usd, targets.map((t) => t.cbm));
        targets.forEach((t, i) => {
          const parte = partes[i] ?? 0;
          if (parte <= 0) return;
          crearAccum(
            {
              ...baseComun,
              cliente: clienteNombre ?? t.shipment.client_name ?? null,
              clienteMarkbox,
              embarqueId: targets.length === 1 ? t.shipment.id : null,
              embarqueCodigo: targets.length === 1 ? t.shipment.code : null,
              detalle: marcaDetalleCliente(baseComun.detalle, clienteNombre, clienteMarkbox, "atribuido al cliente"),
            },
            acc.costos,
            `gasto:${g.id}`,
            usd > 0 ? parte / usd : 0,
            usd,
            0,
          );
        });
        continue;
      }

      const targets = todos.filter((s) => s.cbm > 0);
      if (targets.length === 0) {
        if (clienteFiltro) continue;
        crearAccum(
          {
            ...baseComun,
            detalle: `${baseComun.detalle} · sin CBM: imputado al contenedor`,
          },
          acc.costos,
          `gasto:${g.id}`,
          1,
          usd,
          0,
        );
        continue;
      }
      if (usd === null) {
        if (clienteFiltro) continue;
        crearAccum(
          {
            ...baseComun,
            detalle: `${baseComun.detalle} · sin tasa: imputado al contenedor`,
          },
          acc.costos,
          `gasto:${g.id}`,
          1,
          null,
          0,
        );
        continue;
      }
      const partes = repartirPorPeso(usd, targets.map((t) => t.cbm));
      targets.forEach((t, i) => {
        if (clienteFiltro && !coincideEmbarque(t.shipment)) return;
        const parte = partes[i] ?? 0;
        if (parte <= 0) return;
        crearAccum(
          {
            ...baseComun,
            cliente: t.shipment.client_name ?? null,
            clienteMarkbox: normalizarCliente(t.shipment.client_markbox),
            detalle: `${baseComun.detalle} · repartido por CBM`,
          },
          acc.costos,
          `gasto:${g.id}`,
          usd > 0 ? parte / usd : 0,
          usd,
          0,
        );
      });
      continue;
    }

    if (esGastoEmbarque(g)) {
      const sid = g.shipment_id as string;
      const shipment = embarquesVivos.get(sid);
      if (!shipment) continue;
      if (clienteFiltro && !coincideEmbarque(shipment)) continue;
      for (const { containerId, fraccion, meta } of contenedoresDeEmbarque(sid, metas)) {
        const acc = containers.get(containerId);
        if (!acc) continue;
        crearAccum(
          {
            tipo: "gasto_embarque",
            id: g.id,
            codigo: g.expense_code,
            fecha,
            cliente: shipment.client_name ?? null,
            clienteMarkbox: normalizarCliente(shipment.client_markbox),
            proveedor: null,
            proveedorId: null,
            embarqueId: shipment.id,
            embarqueCodigo: shipment.code,
            contenedorId: containerId,
            contenedorRef: meta.container.ref,
            categoria: categoriaKey,
            monedaOriginal: g.currency,
            montoOriginal: num(g.amount),
            tasaDocumento: numOrNull(g.fx_rate),
            montoUsd: usd,
            ivaUsd: 0,
            sinTasa: usd === null,
            asientoId: asiento.id,
            asientoCodigo: asiento.code,
            origenHref: hrefDocumento("gasto", {
              id: g.id,
              codigo: g.expense_code,
              fecha,
              scope,
            }),
            origenLabel: "Ver gasto",
            detalle: `Gasto de embarque · ${categoriaLabel}`,
          },
          acc.costos,
          `gasto:${g.id}`,
          fraccion,
          usd,
          0,
        );
      }
    }
  }

  // 4) Costos manuales (shipment_costs): solo categorías que ninguna CxP cubre
  //    en el embarque. Si una CxP cubre la categoría, manda la CxP.
  for (const cm of input.costosManuales) {
    const shipment = embarquesVivos.get(cm.shipment_id);
    if (!shipment) continue;
    if (clienteFiltro && !coincideEmbarque(shipment)) continue;
    const coberturaEmbarque = cobertura.get(shipment.id) ?? new Set<string>();
    const fecha =
      diaCaracas(cm.created_at) ??
      diaIso(cm.created_at) ??
      diaCaracas(shipment.created_at) ??
      diaIso(shipment.created_at);
    if (fecha != null && !fechaEnRango(fecha, rango)) continue;
    for (const k of COST_KEYS) {
      if (coberturaEmbarque.has(k)) continue;
      const monto = num((cm as Record<string, unknown>)[k]);
      if (!(monto > 0)) continue;
      for (const { containerId, fraccion, meta } of contenedoresDeEmbarque(shipment.id, metas)) {
        const acc = containers.get(containerId);
        if (!acc) continue;
        const base: Omit<DocumentoPyl, "montoAtribuidoUsd" | "proporcion" | "key"> = {
          tipo: "costo_manual",
          id: `${shipment.id}:${k}`,
          codigo: `${shipment.code} · ${COSTO_CATEGORIA_LABEL[k]}`,
          fecha,
          cliente: shipment.client_name ?? null,
          clienteMarkbox: normalizarCliente(shipment.client_markbox),
          proveedor: null,
          proveedorId: null,
          embarqueId: shipment.id,
          embarqueCodigo: shipment.code,
          contenedorId: containerId,
          contenedorRef: meta.container.ref,
          categoria: k,
          monedaOriginal: "USD",
          montoOriginal: round2(monto),
          tasaDocumento: 1,
          montoUsd: round2(monto),
          ivaUsd: 0,
          sinTasa: false,
          asientoId: null,
          asientoCodigo: null,
          origenHref: hrefDocumento("embarque", { id: shipment.id }),
          origenLabel: "Ver embarque",
          detalle: `Costo manual · ${COSTO_CATEGORIA_LABEL[k]}`,
        };
        crearAccum(base, acc.costos, `manual:${shipment.id}:${k}`, fraccion, monto, 0);
      }
    }
  }

  // 5) Gasto externo mensual (no atribuible a contenedor).
  const externosPorMes = new Map<
    string,
    {
      totalUsd: number;
      count: number;
      sinTasa: number;
      categorias: Map<string, { label: string; totalUsd: number; count: number }>;
      documentos: DocumentoPyl[];
    }
  >();
  for (const g of gastosLive) {
    if (!esGastoExterno(g)) continue;
    const fecha = diaCaracas(g.occurred_at) ?? diaIso(g.occurred_at);
    if (!fechaEnRango(fecha, rango)) continue;
    const mes = fecha!.slice(0, 7);
    const usd = montoGastoUsd(g);
    const asiento = asientoRef(asientos.gasto.get(g.id));
    const categoriaKey = (g.category ?? "otro").trim() || "otro";
    const categoriaLabel = etiquetaCategoriaGasto(g.category);
    const bucket =
      externosPorMes.get(mes) ??
      {
        totalUsd: 0,
        count: 0,
        sinTasa: 0,
        categorias: new Map<string, { label: string; totalUsd: number; count: number }>(),
        documentos: [],
      };
    bucket.count += 1;
    if (usd === null) bucket.sinTasa += 1;
    else {
      bucket.totalUsd += usd;
      const cat = bucket.categorias.get(categoriaKey) ?? {
        label: categoriaLabel,
        totalUsd: 0,
        count: 0,
      };
      cat.totalUsd += usd;
      cat.count += 1;
      bucket.categorias.set(categoriaKey, cat);
    }
    bucket.documentos.push({
      key: `externo:${g.id}`,
      tipo: "gasto_externo",
      id: g.id,
      codigo: g.expense_code,
      fecha,
      cliente: null,
      clienteMarkbox: null,
      proveedor: null,
      proveedorId: null,
      embarqueId: null,
      embarqueCodigo: null,
      contenedorId: "",
      contenedorRef: "",
      categoria: categoriaKey,
      monedaOriginal: g.currency,
      montoOriginal: num(g.amount),
      tasaDocumento: numOrNull(g.fx_rate),
      montoUsd: usd,
      montoAtribuidoUsd: usd ?? 0,
      proporcion: 1,
      ivaUsd: 0,
      sinTasa: usd === null,
      asientoId: asiento.id,
      asientoCodigo: asiento.code,
      origenHref: hrefDocumento("gasto", {
        id: g.id,
        codigo: g.expense_code,
        fecha,
        scope: "external",
      }),
      origenLabel: "Ver gasto",
      detalle: `Gasto externo · ${categoriaLabel}`,
    });
    externosPorMes.set(mes, bucket);
  }

  const gastosExternos: GastoExternoMes[] = [...externosPorMes.entries()]
    .map(([mes, b]) => ({
      mes,
      totalUsd: round2(b.totalUsd),
      count: b.count,
      sinTasa: b.sinTasa,
      porCategoria: [...b.categorias.entries()]
        .map(([categoria, c]) => ({
          categoria,
          label: c.label,
          totalUsd: round2(c.totalUsd),
          count: c.count,
        }))
        .sort((a, b2) => b2.totalUsd - a.totalUsd),
      documentos: b.documentos.sort((a, b2) =>
        (b2.fecha ?? "").localeCompare(a.fecha ?? "") || a.codigo.localeCompare(b2.codigo),
      ),
    }))
    .sort((a, b) => b.mes.localeCompare(a.mes));

  const containersOut = new Map<
    string,
    { ingresos: DocumentoPyl[]; costos: DocumentoPyl[]; embarques: EmbarqueContenedor[] }
  >();
  for (const [id, acc] of containers) {
    const meta = metas.get(id)!;
    const embarques = acc.embarques
      .filter((e) => !clienteFiltro || compararCliente(e.clientMarkbox, clienteFiltro))
      .sort((a, b) => a.code.localeCompare(b.code));
    containersOut.set(id, {
      ingresos: volcarAccum(acc.ingresos, "ingreso", meta.container.ref),
      costos: volcarAccum(acc.costos, "costo", meta.container.ref),
      embarques,
    });
  }

  return { contenedores: containersOut, gastosExternos };
}

function etiquetaCategoriaKey(raw: string | null | undefined): CostCategoryKey {
  return (COST_KEYS as string[]).includes(raw ?? "")
    ? (raw as CostCategoryKey)
    : "other";
}

function etiquetaCategoriaGasto(raw: string | null | undefined): string {
  const key = (raw ?? "otro").trim() || "otro";
  const mapa: Record<string, string> = {
    taxi: "Taxi / traslado",
    comida: "Comida",
    hotel: "Hotel",
    vuelo: "Vuelo",
    peaje: "Peaje",
    combustible: "Combustible",
    aduana: "Aduana",
    cliente: "Visita a cliente",
    otro: "Otro",
    op_rent: "Alquiler de bodega",
    op_utilities: "Servicios",
    op_salaries: "Sueldos locales",
    op_supplies: "Suministros / packing",
    op_equipment: "Equipamiento",
    op_local_transport: "Transporte local",
    op_customs_local: "Aduana local CN",
  };
  return mapa[key] ?? key;
}

/** Reparte un monto en centavos por peso; la suma de las partes es exacta. */
export function repartirPorPeso(monto: number, pesos: number[]): number[] {
  const total = pesos.reduce((s, w) => s + Math.max(0, w), 0);
  if (!(total > 0) || pesos.length === 0) return pesos.map(() => 0);
  const centavos = Math.round(monto * 100);
  const partes = pesos.map((w) => Math.floor((centavos * Math.max(0, w)) / total));
  const usado = partes.reduce((s, p) => s + p, 0);
  partes[partes.length - 1] += centavos - usado;
  return partes.map((p) => p / 100);
}

type ResumenContenedor = {
  ingresosUsd: number;
  costosUsd: number;
  utilidadUsd: number;
  margenPct: number;
  ivaFacturadoUsd: number;
  cxpUsd: number;
  gastosUsd: number;
  costosManualesUsd: number;
  sinTasaIngresos: number;
  sinTasaCostos: number;
  costosPorCategoria: Map<string, number>;
};

function resumirContenedor(
  ingresos: readonly DocumentoPyl[],
  costos: readonly DocumentoPyl[],
): ResumenContenedor {
  let ingresosUsd = 0;
  let costosUsd = 0;
  let iva = 0;
  let cxp = 0;
  let gastos = 0;
  let manuales = 0;
  let sinTasaIngresos = 0;
  let sinTasaCostos = 0;
  const porCategoria = new Map<string, number>();

  for (const d of ingresos) {
    if (d.sinTasa) sinTasaIngresos += 1;
    ingresosUsd += d.montoAtribuidoUsd;
    iva += d.ivaUsd;
  }
  for (const d of costos) {
    if (d.sinTasa) sinTasaCostos += 1;
    costosUsd += d.montoAtribuidoUsd;
    if (d.tipo === "cxp") cxp += d.montoAtribuidoUsd;
    else if (d.tipo === "costo_manual") manuales += d.montoAtribuidoUsd;
    else gastos += d.montoAtribuidoUsd;
    const cat = d.categoria ?? "other";
    porCategoria.set(cat, (porCategoria.get(cat) ?? 0) + d.montoAtribuidoUsd);
  }
  ingresosUsd = round2(ingresosUsd);
  costosUsd = round2(costosUsd);
  const utilidadUsd = round2(ingresosUsd - costosUsd);
  const margenPct = ingresosUsd > 0 ? round2((utilidadUsd / ingresosUsd) * 100) : 0;
  return {
    ingresosUsd,
    costosUsd,
    utilidadUsd,
    margenPct,
    ivaFacturadoUsd: round2(iva),
    cxpUsd: round2(cxp),
    gastosUsd: round2(gastos),
    costosManualesUsd: round2(manuales),
    sinTasaIngresos,
    sinTasaCostos,
    costosPorCategoria: porCategoria,
  };
}

/**
 * Calcula el P&L por contenedor para el período filtrado y su comparación con
 * el período anterior inmediato. PURA.
 */
export function calcularPylContenedores(input: PylInput): PylResultado {
  const filtros = input.filtros;
  const rango: RangoFechas = { desde: filtros.desde, hasta: filtros.hasta };
  const rangoPrev = rangoAnterior(rango);
  const asientos = indexarAsientos(input.asientos ?? []);

  const { metas, embarquesVivos } = construirMetaContenedores(
    input.contenedores,
    input.items,
    input.embarques,
    filtros.contenedor,
  );
  const embarquesPorCodigo = new Map<string, EmbarqueRow[]>();
  for (const s of embarquesVivos.values()) {
    const arr = embarquesPorCodigo.get(s.code) ?? [];
    arr.push(s);
    embarquesPorCodigo.set(s.code, arr);
  }

  const actual = calcularPeriodoPyl(
    input,
    rango,
    metas,
    embarquesVivos,
    embarquesPorCodigo,
    asientos,
    filtros,
  );
  const previo = calcularPeriodoPyl(
    input,
    rangoPrev,
    metas,
    embarquesVivos,
    embarquesPorCodigo,
    asientos,
    filtros,
  );

  const filtroCliente = normalizarCliente(filtros.cliente);
  const contenedoresOut: ContenedorPyl[] = [];
  const advertencias: string[] = [];

  const metasOrdenadas = [...metas.values()].sort((a, b) => {
    const ra = a.container.ref ?? "";
    const rb = b.container.ref ?? "";
    return rb.localeCompare(ra);
  });

  for (const meta of metasOrdenadas) {
    const id = meta.container.id;
    const cur = actual.contenedores.get(id);
    if (!cur) continue;
    const prev = previo.contenedores.get(id);

    const tieneDocs = cur.ingresos.length > 0 || cur.costos.length > 0;
    const tieneEmbarqueEnPeriodo = cur.embarques.some((e) => {
      const s = embarquesVivos.get(e.id);
      const f = diaIso(s?.created_at) ?? diaCaracas(s?.created_at);
      return fechaEnRango(f, rango);
    });
    const seleccionado = filtros.contenedor === id;
    const tieneEnPeriodo = cur.ingresos.length > 0 || cur.costos.length > 0;
    // Un filtro de cliente deja solo contenedores con algo de ese cliente.
    if (!seleccionado) {
      if (filtroCliente) {
        if (!tieneEnPeriodo) continue;
      } else if (!tieneDocs && !tieneEmbarqueEnPeriodo) {
        continue;
      }
    }

    const resumen = resumirContenedor(cur.ingresos, cur.costos);
    const resumenPrev = prev ? resumirContenedor(prev.ingresos, prev.costos) : null;
    const porCat = [...resumen.costosPorCategoria.entries()]
      .map(([cat, monto]) => ({
        categoria: cat,
        label: etiquetaCategoria(cat),
        montoUsd: round2(monto),
      }))
      .filter((x) => x.montoUsd !== 0)
      .sort((a, b) => b.montoUsd - a.montoUsd);

    contenedoresOut.push({
      id,
      ref: meta.container.ref,
      label: meta.label,
      containerNo: meta.container.container_no ?? null,
      status: meta.container.status ?? "",
      containerType: meta.container.container_type ?? null,
      embarques: cur.embarques,
      ingresos: cur.ingresos,
      costos: cur.costos,
      costosPorCategoria: porCat,
      ingresosUsd: resumen.ingresosUsd,
      costosUsd: resumen.costosUsd,
      utilidadUsd: resumen.utilidadUsd,
      margenPct: resumen.margenPct,
      ivaFacturadoUsd: resumen.ivaFacturadoUsd,
      cxpUsd: resumen.cxpUsd,
      gastosUsd: resumen.gastosUsd,
      costosManualesUsd: resumen.costosManualesUsd,
      sinTasaIngresos: resumen.sinTasaIngresos,
      sinTasaCostos: resumen.sinTasaCostos,
      anterior: resumenPrev
        ? {
            ingresosUsd: resumenPrev.ingresosUsd,
            costosUsd: resumenPrev.costosUsd,
            utilidadUsd: resumenPrev.utilidadUsd,
            margenPct: resumenPrev.margenPct,
          }
        : null,
      variacionUtilidad: resumenPrev
        ? variacion(resumen.utilidadUsd, resumenPrev.utilidadUsd)
        : null,
      completo: resumen.sinTasaIngresos === 0 && resumen.sinTasaCostos === 0,
    });
  }

  contenedoresOut.sort((a, b) => {
    if (b.utilidadUsd !== a.utilidadUsd) return b.utilidadUsd - a.utilidadUsd;
    return b.ref.localeCompare(a.ref);
  });

  let ingresosUsd = 0;
  let costosUsd = 0;
  let ivaFacturadoUsd = 0;
  let cxpUsd = 0;
  let gastosUsd = 0;
  let costosManualesUsd = 0;
  let sinTasaIngresos = 0;
  let sinTasaCostos = 0;
  let prevIngresos = 0;
  let prevCostos = 0;
  for (const c of contenedoresOut) {
    ingresosUsd += c.ingresosUsd;
    costosUsd += c.costosUsd;
    ivaFacturadoUsd += c.ivaFacturadoUsd;
    cxpUsd += c.cxpUsd;
    gastosUsd += c.gastosUsd;
    costosManualesUsd += c.costosManualesUsd;
    sinTasaIngresos += c.sinTasaIngresos;
    sinTasaCostos += c.sinTasaCostos;
    prevIngresos += c.anterior?.ingresosUsd ?? 0;
    prevCostos += c.anterior?.costosUsd ?? 0;
  }
  ingresosUsd = round2(ingresosUsd);
  costosUsd = round2(costosUsd);
  const utilidadUsd = round2(ingresosUsd - costosUsd);
  const margenPct = ingresosUsd > 0 ? round2((utilidadUsd / ingresosUsd) * 100) : 0;
  const prevUtilidad = round2(prevIngresos - prevCostos);

  const gastoExternoUsd = round2(
    actual.gastosExternos.reduce((s, m) => s + m.totalUsd, 0),
  );
  const gastoExternoCount = actual.gastosExternos.reduce((s, m) => s + m.count, 0);
  const gastoExternoSinTasa = actual.gastosExternos.reduce((s, m) => s + m.sinTasa, 0);
  const prevGastoExterno = round2(
    previo.gastosExternos.reduce((s, m) => s + m.totalUsd, 0),
  );
  const hayPrevio =
    prevIngresos !== 0 ||
    prevCostos !== 0 ||
    prevGastoExterno !== 0 ||
    previo.gastosExternos.length > 0;

  if (sinTasaIngresos > 0) {
    advertencias.push(
      `${sinTasaIngresos} factura${sinTasaIngresos === 1 ? "" : "s"} sin tasa quedaron fuera de los ingresos en USD; se muestran en el detalle.`,
    );
  }
  if (sinTasaCostos > 0) {
    advertencias.push(
      `${sinTasaCostos} costo${sinTasaCostos === 1 ? "" : "s"} sin tasa quedaron fuera del total en USD; se muestran en el detalle.`,
    );
  }
  if (gastoExternoSinTasa > 0) {
    advertencias.push(
      `${gastoExternoSinTasa} gasto${gastoExternoSinTasa === 1 ? "" : "s"} externo${gastoExternoSinTasa === 1 ? "" : "s"} sin tasa quedaron fuera del total externo.`,
    );
  }
  if (filtroCliente) {
    advertencias.push(
      "El filtro de cliente atribuye ingresos y costos por embarque/cliente; el gasto externo mensual se muestra completo porque no es atribuible a un cliente.",
    );
  }
  if (filtros.contenedor && gastoExternoCount > 0) {
    advertencias.push(
      "El gasto externo mensual no depende del contenedor seleccionado: se muestra el del período completo.",
    );
  }

  return {
    filtros,
    rango,
    rangoAnterior: rangoPrev,
    contenedores: contenedoresOut,
    gastosExternos: actual.gastosExternos,
    totales: {
      ingresosUsd,
      costosUsd,
      utilidadUsd,
      margenPct,
      ivaFacturadoUsd: round2(ivaFacturadoUsd),
      cxpUsd: round2(cxpUsd),
      gastosUsd: round2(gastosUsd),
      costosManualesUsd: round2(costosManualesUsd),
      sinTasaIngresos,
      sinTasaCostos,
      gastoExternoUsd,
      gastoExternoCount,
      gastoExternoSinTasa,
      anterior: hayPrevio
        ? {
            ingresosUsd: round2(prevIngresos),
            costosUsd: round2(prevCostos),
            utilidadUsd: prevUtilidad,
            margenPct: prevIngresos > 0 ? round2((prevUtilidad / prevIngresos) * 100) : 0,
            gastoExternoUsd: prevGastoExterno,
          }
        : null,
      variacionIngresos: hayPrevio ? variacion(ingresosUsd, round2(prevIngresos)) : null,
      variacionCostos: hayPrevio ? variacion(costosUsd, round2(prevCostos)) : null,
      variacionUtilidad: hayPrevio ? variacion(utilidadUsd, prevUtilidad) : null,
      variacionGastoExterno: hayPrevio
        ? variacion(gastoExternoUsd, prevGastoExterno)
        : null,
    },
    advertencias,
  };
}

// ── Aging CxC / CxP ────────────────────────────────────────────

export {
  clasificarTramo,
  TRAMOS_AGING,
  type TramoAging,
} from "../aging-tramos";

export function diasVencimiento(dueDate: string | null | undefined, corte: string): number | null {
  const due = diaIso(dueDate);
  if (!due) return null;
  const a = new Date(`${due}T00:00:00.000Z`).getTime();
  const b = new Date(`${corte}T00:00:00.000Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((b - a) / 86_400_000);
}

export type PagoAging = {
  id: string;
  codigo: string;
  fecha: string;
  montoOriginal: number;
  montoUsd: number | null;
  moneda: string;
  asientoId: string | null;
  asientoCodigo: string | null;
  origenHref: string;
};

export type ContenedorAging = {
  id: string;
  /** Identificador interno; no se muestra. */
  ref: string;
  /** Nombre visible del contenedor. */
  label: string;
  fraccion: number;
};

export type DocumentoAging = {
  lado: "cxc" | "cxp";
  id: string;
  codigo: string;
  contraparteId: string;
  contraparteNombre: string;
  clienteMarkbox: string | null;
  proveedorId: string | null;
  fechaEmision: string | null;
  fechaVence: string | null;
  diasVencido: number | null;
  tramo: TramoAging;
  monedaOriginal: string;
  montoTotalOriginal: number;
  /** Saldo completo del documento antes de prorratear por contenedor. */
  saldoOriginalDocumento: number;
  /** Saldo aplicable al filtro/reporte (prorrateado si hay filtro de contenedor). */
  saldoOriginal: number;
  saldoUsd: number | null;
  /** Fracción del saldo atribuida al contenedor filtrado (1 si no hay filtro). */
  fraccionContenedor: number;
  /** Todos los contenedores vivos a los que pertenece la factura/CxP. */
  contenedores: ContenedorAging[];
  sinTasa: boolean;
  pagos: PagoAging[];
  asientoId: string | null;
  asientoCodigo: string | null;
  origenHref: string;
  origenLabel: string;
  embarqueId: string | null;
  embarqueCodigo: string | null;
  contenedorId: string | null;
  contenedorRef: string | null;
};

export type AgingGrupo = {
  lado: "cxc" | "cxp";
  key: string;
  label: string;
  markbox: string | null;
  saldoTotalUsd: number;
  tramos: Record<TramoAging, number>;
  count: number;
  sinTasaCount: number;
  documentos: DocumentoAging[];
  anteriorTotalUsd: number | null;
  variacion: Variacion | null;
};

export type AgingTotales = {
  saldoTotalUsd: number;
  tramos: Record<TramoAging, number>;
  count: number;
  sinTasaCount: number;
};

export type AgingLadoResumen = {
  lado: "cxc" | "cxp";
  etiqueta: string;
  grupos: AgingGrupo[];
  totales: AgingTotales;
  anterior: { saldoTotalUsd: number; count: number } | null;
  variacion: Variacion | null;
};

export type AgingResultado = {
  filtros: FiltrosReporte;
  corte: string;
  corteAnterior: string;
  cxc: AgingLadoResumen;
  cxp: AgingLadoResumen;
  advertencias: string[];
};

export type AgingInput = {
  filtros: FiltrosReporte;
  corte: string;
  corteAnterior: string;
  facturas: FacturaRow[];
  recibos: ReciboRow[];
  cxp: CxpRow[];
  pagosProveedor: PagoProveedorRow[];
  /** Créditos de referido aplicados (abono no monetario en paid_amount). */
  referidos?: CreditoReferidoRow[];
  /** Reportes de pago confirmados (legado pre-0537 sin recibo). */
  reportesPago?: ReportePagoRow[];
  /**
   * Vínculos `payment_receipts.payment_report_id` de todos los recibos,
   * incluidos los anulados. Un reporte que tuvo recibo no es legado aunque su
   * recibo se haya anulado después.
   */
  vinculosReporteRecibo?: string[];
  embarques: EmbarqueRow[];
  items: ItemRow[];
  contenedores: ContenedorRow[];
  asientos?: AsientoRow[];
};

type AgingPeriodo = {
  cxcGrupos: Map<string, AgingGrupo>;
  cxpGrupos: Map<string, AgingGrupo>;
};

function tramosVacios(): Record<TramoAging, number> {
  return { al_dia: 0, "1_30": 0, "31_60": 0, "61_90": 0, "90_plus": 0 };
}

function sumarTramo(
  tramos: Record<TramoAging, number>,
  tramo: TramoAging,
  monto: number,
): void {
  tramos[tramo] = round2((tramos[tramo] ?? 0) + monto);
}

export type ContenedorAgingMeta = {
  id: string;
  ref: string;
  label: string;
  /** Fracción 0..1 que le corresponde de cada embarque (por CBM o apariciones). */
  shipments: Map<string, number>;
};

export function construirIndiceContenedoresAging(
  contenedores: readonly ContenedorRow[],
  items: readonly ItemRow[],
  embarques: readonly EmbarqueRow[],
): Map<string, ContenedorAgingMeta> {
  const lives = contenedores.filter((c) => c.deleted_at == null);
  const liveIds = new Set(lives.map((c) => c.id));
  const itemsVivos = items.filter(
    (it) => liveIds.has(it.consolidation_id) && Boolean(it.shipment_id),
  );
  const cbmTotalPorEmbarque = new Map<string, number>();
  const itemsPorEmbarque = new Map<string, number>();
  for (const it of itemsVivos) {
    const sid = it.shipment_id as string;
    cbmTotalPorEmbarque.set(
      sid,
      (cbmTotalPorEmbarque.get(sid) ?? 0) + Math.max(0, num(it.cbm)),
    );
    itemsPorEmbarque.set(sid, (itemsPorEmbarque.get(sid) ?? 0) + 1);
  }
  const embarquesPorId = new Map(
    embarques.filter((s) => s.deleted_at == null).map((s) => [s.id, s]),
  );
  const out = new Map<string, ContenedorAgingMeta>();
  for (const c of lives) {
    const shipments = new Map<string, number>();
    const porEmbarque = new Map<string, { cbm: number; apariciones: number }>();
    for (const it of itemsVivos) {
      if (it.consolidation_id !== c.id) continue;
      const sid = it.shipment_id as string;
      const prev = porEmbarque.get(sid) ?? { cbm: 0, apariciones: 0 };
      prev.cbm += Math.max(0, num(it.cbm));
      prev.apariciones += 1;
      porEmbarque.set(sid, prev);
    }
    for (const [sid, datos] of porEmbarque) {
      const totalCbm = cbmTotalPorEmbarque.get(sid) ?? 0;
      const totalItems = itemsPorEmbarque.get(sid) ?? 0;
      const fraccion =
        totalCbm > 0
          ? datos.cbm / totalCbm
          : totalItems > 0
            ? datos.apariciones / totalItems
            : 0;
      if (fraccion > 0) shipments.set(sid, fraccion);
    }
    const filas = [...shipments.keys()].flatMap((shipmentId) => {
      const shipment = embarquesPorId.get(shipmentId);
      return shipment ? [shipment] : [];
    });
    out.set(c.id, {
      id: c.id,
      ref: c.ref,
      label: rotuloContenedorReporte(c, filas),
      shipments,
    });
  }
  return out;
}

export function contenedoresDeEmbarqueAging(
  shipmentId: string | null | undefined,
  indice: ReadonlyMap<string, ContenedorAgingMeta>,
): ContenedorAging[] {
  if (!shipmentId) return [];
  const out: ContenedorAging[] = [];
  for (const meta of indice.values()) {
    const fraccion = meta.shipments.get(shipmentId) ?? 0;
    if (fraccion > 0) {
      out.push({
        id: meta.id,
        ref: meta.ref,
        label: meta.label,
        fraccion: round2(fraccion * 10000) / 10000,
      });
    }
  }
  return out.sort((a, b) => a.ref.localeCompare(b.ref) || a.id.localeCompare(b.id));
}

function calcularAgingPeriodo(
  input: AgingInput,
  corte: string,
  asientos: MapaAsientos,
): AgingPeriodo {
  const filtros = input.filtros;
  const clienteFiltro = normalizarCliente(filtros.cliente);
  const embarquesVivos = new Map(
    input.embarques.filter((s) => s.deleted_at == null).map((s) => [s.id, s]),
  );
  const embarquesPorCodigo = new Map<string, EmbarqueRow[]>();
  for (const s of embarquesVivos.values()) {
    const arr = embarquesPorCodigo.get(s.code) ?? [];
    arr.push(s);
    embarquesPorCodigo.set(s.code, arr);
  }
  const indiceContenedores = construirIndiceContenedoresAging(
    input.contenedores,
    input.items,
    input.embarques,
  );
  const recibosPorFactura = new Map<string, ReciboRow[]>();
  const recibosConReporte = new Set<string>(input.vinculosReporteRecibo ?? []);
  for (const r of input.recibos) {
    if (r.deleted_at != null || !r.invoice_id) continue;
    const arr = recibosPorFactura.get(r.invoice_id) ?? [];
    arr.push(r);
    recibosPorFactura.set(r.invoice_id, arr);
    if (r.payment_report_id) recibosConReporte.add(r.payment_report_id);
  }

  const creditosPorFactura = new Map<
    string,
    { id: string; fecha: string; monto: number }[]
  >();
  for (const c of input.referidos ?? []) {
    if (c.deleted_at != null || c.status !== "aplicado" || !c.applied_invoice_id) continue;
    const fecha = diaCaracas(c.applied_at) ?? diaIso(c.applied_at);
    if (!fecha) continue;
    const monto = num(c.reward_usd);
    if (!(monto > 0)) continue;
    const arr = creditosPorFactura.get(c.applied_invoice_id) ?? [];
    arr.push({ id: c.id, fecha, monto });
    creditosPorFactura.set(c.applied_invoice_id, arr);
  }

  const reportesPagoPorFactura = new Map<
    string,
    { id: string; fecha: string; monto: number }[]
  >();
  for (const r of input.reportesPago ?? []) {
    if (r.deleted_at != null || r.status !== "confirmado") continue;
    if (recibosConReporte.has(r.id)) continue; // ya tiene recibo (0537)
    const fecha = diaCaracas(r.confirmed_at) ?? diaIso(r.confirmed_at) ?? diaIso(r.paid_at);
    if (!fecha) continue;
    const monto = num(r.amount);
    if (!(monto > 0)) continue;
    const arr = reportesPagoPorFactura.get(r.invoice_id) ?? [];
    arr.push({ id: r.id, fecha, monto });
    reportesPagoPorFactura.set(r.invoice_id, arr);
  }

  const pagosPorBill = new Map<string, PagoProveedorRow[]>();
  for (const p of input.pagosProveedor) {
    if (p.deleted_at != null) continue;
    const arr = pagosPorBill.get(p.bill_id) ?? [];
    arr.push(p);
    pagosPorBill.set(p.bill_id, arr);
  }

  const cxc = new Map<string, AgingGrupo>();
  for (const f of input.facturas) {
    if (f.deleted_at != null) continue;
    if (!(ESTADOS_FACTURA_CON_SALDO as readonly string[]).includes(f.status)) continue;
    const emision = diaIso(f.issued_at) ?? diaCaracas(f.created_at) ?? diaIso(f.created_at);
    if (!emision || emision > corte) continue;
    if (clienteFiltro && !compararCliente(f.client_markbox, clienteFiltro)) continue;

    const allocs = resolverEmbarquesDeFactura(f, embarquesVivos, embarquesPorCodigo);
    const porContenedor = new Map<string, ContenedorAging>();
    for (const a of allocs) {
      for (const c of contenedoresDeEmbarqueAging(a.shipment.id, indiceContenedores)) {
        const aporte = a.peso * c.fraccion;
        const prev = porContenedor.get(c.id);
        if (prev) prev.fraccion += aporte;
        else porContenedor.set(c.id, { id: c.id, ref: c.ref, label: c.label, fraccion: aporte });
      }
    }
    const contenedoresFactura = [...porContenedor.values()]
      .map((c) => ({ ...c, fraccion: round2(c.fraccion * 10000) / 10000 }))
      .filter((c) => c.fraccion > 0)
      .sort((a, b) => a.ref.localeCompare(b.ref) || a.id.localeCompare(b.id));
    const fraccionContenedor = filtros.contenedor
      ? (porContenedor.get(filtros.contenedor)?.fraccion ?? 0)
      : 1;
    if (filtros.contenedor && !(fraccionContenedor > 0)) continue;
    const shipmentPrincipal = allocs.length > 0 ? allocs[0].shipment : null;

    const recibos = recibosPorFactura.get(f.id) ?? [];
    const pagadoDespuesRecibos = recibos
      .filter((r) => diaIso(r.received_at)! > corte)
      .reduce((s, r) => s + num(r.amount), 0);
    const creditosDespues = (creditosPorFactura.get(f.id) ?? [])
      .filter((c) => c.fecha > corte)
      .reduce((s, c) => s + c.monto, 0);
    const reportesDespues = (reportesPagoPorFactura.get(f.id) ?? [])
      .filter((r) => r.fecha > corte)
      .reduce((s, r) => s + r.monto, 0);
    const total = num(f.total_amount);
    const pagadoHasta = Math.max(
      0,
      Math.min(
        total,
        num(f.paid_amount) - pagadoDespuesRecibos - creditosDespues - reportesDespues,
      ),
    );
    const saldoOriginalDocumento = round2(total - pagadoHasta);
    if (!(saldoOriginalDocumento > 0.004)) continue;
    const saldoOriginal = round2(saldoOriginalDocumento * fraccionContenedor);
    if (!(saldoOriginal > 0.004)) continue;

    const saldoUsdDocumento = usdOrNull(saldoOriginalDocumento, f.currency, f.fx_rate);
    const saldoUsd =
      saldoUsdDocumento === null
        ? null
        : round2(saldoUsdDocumento * fraccionContenedor);
    const dias = diasVencimiento(f.due_date, corte);
    const tramo = clasificarTramo(dias);
    const asiento = asientoRef(asientos.factura.get(f.id));
    const pagos: PagoAging[] = recibos
      .map((r) => {
        const a = asientoRef(asientos.recibo.get(r.id));
        return {
          id: r.id,
          codigo: r.receipt_code,
          fecha: diaIso(r.received_at) ?? r.received_at,
          montoOriginal: num(r.amount),
          montoUsd: usdOrNull(num(r.amount), r.currency, r.fx_rate),
          moneda: r.currency,
          asientoId: a.id,
          asientoCodigo: a.code,
          origenHref: hrefDocumento("recibo", { id: r.id, codigo: r.receipt_code }),
        };
      })
      .sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    const markbox = normalizarCliente(f.client_markbox) ?? "SIN-CLIENTE";
    const nombre = (f.client_name ?? "").trim() || markbox;
    const contenedorPrincipal = filtros.contenedor
      ? contenedoresFactura.find((c) => c.id === filtros.contenedor) ??
        contenedoresFactura[0] ??
        null
      : contenedoresFactura[0] ?? null;
    const doc: DocumentoAging = {
      lado: "cxc",
      id: f.id,
      codigo: f.invoice_code,
      contraparteId: markbox,
      contraparteNombre: nombre,
      clienteMarkbox: normalizarCliente(f.client_markbox),
      proveedorId: null,
      fechaEmision: emision,
      fechaVence: diaIso(f.due_date),
      diasVencido: dias,
      tramo,
      monedaOriginal: f.currency,
      montoTotalOriginal: round2(total),
      saldoOriginalDocumento,
      saldoOriginal,
      saldoUsd,
      fraccionContenedor: round2(fraccionContenedor * 10000) / 10000,
      contenedores: contenedoresFactura,
      sinTasa: saldoUsd === null,
      pagos,
      asientoId: asiento.id,
      asientoCodigo: asiento.code,
      origenHref: hrefDocumento("factura", { id: f.id, codigo: f.invoice_code }),
      origenLabel: "Ver nota de entrega",
      embarqueId: shipmentPrincipal?.id ?? null,
      embarqueCodigo: shipmentPrincipal?.code ?? null,
      contenedorId: contenedorPrincipal?.id ?? null,
      contenedorRef: contenedorPrincipal?.ref ?? null,
    };
    agregarDocAging(cxc, "cxc", markbox, nombre, null, doc);
  }
  const cxp = new Map<string, AgingGrupo>();
  const filtroContenedorVivo =
    !filtros.contenedor || indiceContenedores.has(filtros.contenedor);
  for (const b of input.cxp) {
    if (b.deleted_at != null || b.status === "anulada") continue;
    const emision = diaIso(b.issue_date) ?? diaCaracas(b.created_at) ?? diaIso(b.created_at);
    if (!emision || emision > corte) continue;

    const shipment = b.shipment_id ? embarquesVivos.get(b.shipment_id) : null;
    let contenedoresCxp: ContenedorAging[] = [];
    const contsEmbarque = contenedoresDeEmbarqueAging(b.shipment_id, indiceContenedores);
    if (contsEmbarque.length > 0) {
      contenedoresCxp = contsEmbarque;
    } else if (b.consolidation_id) {
      const container = input.contenedores.find((c) => c.id === b.consolidation_id);
      const meta = indiceContenedores.get(b.consolidation_id);
      contenedoresCxp = [{
        id: b.consolidation_id,
        ref: container?.ref ?? b.consolidation_id,
        label: meta?.label ?? "Contenedor sin número",
        fraccion: 1,
      }];
    }
    const fraccionContenedor = filtros.contenedor
      ? contenedoresCxp.find((c) => c.id === filtros.contenedor)?.fraccion ?? 0
      : 1;
    if (filtros.contenedor && (!filtroContenedorVivo || !(fraccionContenedor > 0))) continue;

    const pagosBill = pagosPorBill.get(b.id) ?? [];
    const pagadoDespues = pagosBill
      .filter((p) => diaIso(p.paid_at)! > corte)
      .reduce((s, p) => s + num(p.amount), 0);
    const total = num(b.total_amount);
    const pagadoHasta = Math.max(0, Math.min(total, num(b.paid_amount) - pagadoDespues));
    const saldoOriginalDocumento = round2(total - pagadoHasta);
    if (!(saldoOriginalDocumento > 0.004)) continue;
    const saldoOriginal = round2(saldoOriginalDocumento * fraccionContenedor);
    if (!(saldoOriginal > 0.004)) continue;
    const saldoUsdDocumento = usdOrNull(saldoOriginalDocumento, b.currency, b.fx_rate);
    const saldoUsd =
      saldoUsdDocumento === null
        ? null
        : round2(saldoUsdDocumento * fraccionContenedor);
    const dias = diasVencimiento(b.due_date, corte);
    const tramo = clasificarTramo(dias);
    const asiento = asientoRef(asientos.cxp.get(b.id));
    const pagos: PagoAging[] = pagosBill
      .map((p) => {
        const a = asientoRef(asientos.pagoProveedor.get(p.id));
        return {
          id: p.id,
          codigo: p.payment_code,
          fecha: diaIso(p.paid_at) ?? p.paid_at,
          montoOriginal: num(p.amount),
          montoUsd: usdOrNull(num(p.amount), p.currency, p.fx_rate),
          moneda: p.currency,
          asientoId: a.id,
          asientoCodigo: a.code,
          origenHref: hrefDocumento("pago_proveedor", { id: p.id, codigo: p.payment_code }),
        };
      })
      .sort((a, b2) => (a.fecha < b2.fecha ? 1 : -1));
    const proveedorId = b.supplier_id ?? `SIN-PROVEEDOR:${b.supplier_name ?? b.id}`;
    const nombre = (b.supplier_name ?? "").trim() || proveedorId;
    const contenedorPrincipal = filtros.contenedor
      ? contenedoresCxp.find((c) => c.id === filtros.contenedor) ??
        contenedoresCxp[0] ??
        null
      : contenedoresCxp[0] ?? null;
    const doc: DocumentoAging = {
      lado: "cxp",
      id: b.id,
      codigo: b.bill_code,
      contraparteId: proveedorId,
      contraparteNombre: nombre,
      clienteMarkbox: null,
      proveedorId: b.supplier_id ?? null,
      fechaEmision: emision,
      fechaVence: diaIso(b.due_date),
      diasVencido: dias,
      tramo,
      monedaOriginal: b.currency,
      montoTotalOriginal: round2(total),
      saldoOriginalDocumento,
      saldoOriginal,
      saldoUsd,
      fraccionContenedor: round2(fraccionContenedor * 10000) / 10000,
      contenedores: contenedoresCxp,
      sinTasa: saldoUsd === null,
      pagos,
      asientoId: asiento.id,
      asientoCodigo: asiento.code,
      origenHref: hrefDocumento("cxp", { id: b.id, codigo: b.bill_code }),
      origenLabel: "Ver CxP en Tesorería",
      embarqueId: shipment?.id ?? null,
      embarqueCodigo: shipment?.code ?? null,
      contenedorId: contenedorPrincipal?.id ?? null,
      contenedorRef: contenedorPrincipal?.ref ?? null,
    };
    agregarDocAging(cxp, "cxp", proveedorId, nombre, null, doc);
  }
  return { cxcGrupos: cxc, cxpGrupos: cxp };
}

function agregarDocAging(
  grupos: Map<string, AgingGrupo>,
  lado: "cxc" | "cxp",
  key: string,
  label: string,
  markbox: string | null,
  doc: DocumentoAging,
): void {
  const g =
    grupos.get(key) ??
    ({
      lado,
      key,
      label,
      markbox,
      saldoTotalUsd: 0,
      tramos: tramosVacios(),
      count: 0,
      sinTasaCount: 0,
      documentos: [],
      anteriorTotalUsd: null,
      variacion: null,
    } satisfies AgingGrupo);
  g.documentos.push(doc);
  g.count += 1;
  if (doc.saldoUsd === null) g.sinTasaCount += 1;
  else {
    g.saldoTotalUsd = round2(g.saldoTotalUsd + doc.saldoUsd);
    sumarTramo(g.tramos, doc.tramo, doc.saldoUsd);
  }
  grupos.set(key, g);
}

function ordenarGrupos(grupos: Map<string, AgingGrupo>): AgingGrupo[] {
  return [...grupos.values()]
    .map((g) => ({
      ...g,
      documentos: [...g.documentos].sort((a, b) => {
        const da = a.fechaVence ?? "";
        const db = b.fechaVence ?? "";
        if (da !== db) return da < db ? -1 : 1;
        return a.codigo.localeCompare(b.codigo);
      }),
    }))
    .sort((a, b) => {
      if (b.saldoTotalUsd !== a.saldoTotalUsd) return b.saldoTotalUsd - a.saldoTotalUsd;
      return a.label.localeCompare(b.label);
    });
}

function totalesAging(grupos: readonly AgingGrupo[]): AgingTotales {
  const tramos = tramosVacios();
  let saldo = 0;
  let count = 0;
  let sinTasa = 0;
  for (const g of grupos) {
    saldo += g.saldoTotalUsd;
    count += g.count;
    sinTasa += g.sinTasaCount;
    for (const t of TRAMOS_AGING) {
      tramos[t.id] = round2(tramos[t.id] + g.tramos[t.id]);
    }
  }
  return {
    saldoTotalUsd: round2(saldo),
    tramos,
    count,
    sinTasaCount: sinTasa,
  };
}

/**
 * Calcula aging CxC y CxP a una fecha de corte y su comparación con el corte
 * anterior. PURA.
 */
export function calcularAging(input: AgingInput): AgingResultado {
  const asientos = indexarAsientos(input.asientos ?? []);
  const actual = calcularAgingPeriodo(input, input.corte, asientos);
  const previo = calcularAgingPeriodo(input, input.corteAnterior, asientos);
  const filtros = input.filtros;

  const armarLado = (
    lado: "cxc" | "cxp",
    gruposActuales: Map<string, AgingGrupo>,
    gruposPrevios: Map<string, AgingGrupo>,
    etiqueta: string,
  ): AgingLadoResumen => {
    const grupos = ordenarGrupos(gruposActuales).map((g) => {
      const prev = gruposPrevios.get(g.key);
      const anteriorTotalUsd = prev ? prev.saldoTotalUsd : null;
      return {
        ...g,
        anteriorTotalUsd,
        variacion:
          anteriorTotalUsd !== null ? variacion(g.saldoTotalUsd, anteriorTotalUsd) : null,
      };
    });
    const totales = totalesAging(grupos);
    const totalesPrev = totalesAging(ordenarGrupos(gruposPrevios));
    const hayPrev = totalesPrev.count > 0 || totalesPrev.saldoTotalUsd !== 0;
    return {
      lado,
      etiqueta,
      grupos,
      totales,
      anterior: hayPrev
        ? { saldoTotalUsd: totalesPrev.saldoTotalUsd, count: totalesPrev.count }
        : null,
      variacion: hayPrev
        ? variacion(totales.saldoTotalUsd, totalesPrev.saldoTotalUsd)
        : null,
    };
  };

  const cxc = armarLado("cxc", actual.cxcGrupos, previo.cxcGrupos, "Cuentas por cobrar");
  const cxp = armarLado("cxp", actual.cxpGrupos, previo.cxpGrupos, "Cuentas por pagar");

  const advertencias: string[] = [];
  if (cxc.totales.sinTasaCount > 0) {
    advertencias.push(
      `${cxc.totales.sinTasaCount} factura${cxc.totales.sinTasaCount === 1 ? "" : "s"} con saldo sin tasa no suma${cxc.totales.sinTasaCount === 1 ? "" : "n"} a los tramos en USD.`,
    );
  }
  if (cxp.totales.sinTasaCount > 0) {
    advertencias.push(
      `${cxp.totales.sinTasaCount} CxP con saldo sin tasa no suma${cxp.totales.sinTasaCount === 1 ? "" : "n"} a los tramos en USD.`,
    );
  }
  if (filtros.cliente) {
    advertencias.push(
      "El filtro de cliente aplica solo a CxC; las cuentas por pagar se muestran completas (filtradas por contenedor si lo elegiste).",
    );
  }
  advertencias.push(
    `Corte actual: ${input.corte}. Comparación: ${input.corteAnterior} (día anterior al inicio del período). El saldo a una fecha resta los pagos registrados después de ese corte.`,
  );

  return {
    filtros,
    corte: input.corte,
    corteAnterior: input.corteAnterior,
    cxc,
    cxp,
    advertencias,
  };
}

/**
 * Filtra los grupos/documentos de un lado para la vista de detalle. No cambia
 * el cálculo: solo recorta lo que ya está en `resultado`.
 */
export function recortarAging(
  ladoResumen: AgingLadoResumen,
  opts: { grupo?: string | null; tramo?: TramoAging | null },
): AgingGrupo[] {
  let grupos = ladoResumen.grupos;
  if (opts.grupo) grupos = grupos.filter((g) => g.key === opts.grupo);
  if (!opts.tramo) return grupos;
  const tramo = opts.tramo;
  return grupos.map((g) => {
    const docs = g.documentos.filter((d) => d.tramo === tramo);
    const tramos = tramosVacios();
    let saldo = 0;
    let sinTasa = 0;
    for (const d of docs) {
      if (d.saldoUsd === null) sinTasa += 1;
      else {
        saldo += d.saldoUsd;
        sumarTramo(tramos, d.tramo, d.saldoUsd);
      }
    }
    return {
      ...g,
      documentos: docs,
      tramos,
      saldoTotalUsd: round2(saldo),
      count: docs.length,
      sinTasaCount: sinTasa,
    };
  });
}

/** Etiqueta legible del tramo. */
export function etiquetaTramo(tramo: TramoAging): string {
  return TRAMOS_AGING.find((t) => t.id === tramo)?.label ?? tramo;
}
