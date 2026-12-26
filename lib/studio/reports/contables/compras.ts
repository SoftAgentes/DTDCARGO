/**
 * SDD-0754 · Módulo Reportes Fase 4 — motor puro de compras por proveedor y
 * por producto.
 *
 * Un solo cálculo para Compras por proveedor y Compras por producto, consumido
 * por pantalla, CSV y PDF:
 *  - Ordenado (OC vivas confirmadas/recibidas/facturadas/cerradas) por
 *    `created_at` (día Caracas), sin borradores ni canceladas.
 *  - Causado (CxP vivas no anuladas) por `issue_date`, pagado por `paid_at` y
 *    pendiente como saldo actual de las CxP del período.
 *  - Gasto directo (`expenses` vivas por `occurred_at`, día Caracas) con la
 *    misma deduplicación gasto–CxP de la Fase 2B.
 *  - Una CxP vinculada a una OC (`supplier_bills.purchase_order_id` o
 *    `purchase_orders.bill_id`) se atribuye al proveedor y a los productos de
 *    esa orden, repartiendo por el costo de cada línea. Lo ordenado es
 *    compromiso: el costo sin doble conteo es causado + gasto directo no
 *    vinculado.
 *
 * Puro: sin Supabase, sin React y sin `"use client"`.
 */

import { tasaValida, usdOrNull } from "@/lib/shared/fx";
import { isCalendarDate } from "@/lib/shared/fechas-caracas";
import {
  esGastoVinculadoCxp,
  montoGastoDirectoUsd,
  type CxpGastosRow,
  type CuentaGastos,
  type GastoGastosRow,
  type PagoGastosRow,
  type ProveedorRow,
} from "./gastos";
import {
  contenedoresDeEmbarqueAging,
  construirIndiceContenedoresAging,
  diaCaracas,
  diaIso,
  etiquetaCategoria,
  hrefDocumento,
  rangoAnterior,
  rotuloContenedorReporte,
  round2,
  variacion,
  type AsientoRow,
  type ContenedorAgingMeta,
  type ContenedorRow,
  type EmbarqueRow,
  type ItemRow,
  type MonedaReporte,
  type OpcionFiltro,
  type RangoFechas,
  type Variacion,
} from "./types";

// ── Constantes de producto ──────────────────────────────────────

export const CLAVE_SIN_PRODUCTO = "sin-producto";
export const ETIQUETA_SIN_PRODUCTO = "Sin producto (CxP o gasto sin orden)";

export const NOTA_BASE_COMPRAS =
  "Ordenado = OC vivas en estados confirmada, recibida, facturada o cerrada por created_at (día Caracas), sin borradores ni canceladas. Causado = CxP vivas (sin anuladas ni borradas) por issue_date. Pagado = órdenes de pago vivas por paid_at. Pendiente = saldo actual de las CxP del período (total − pagos aplicados). Gasto directo = expenses vivas por occurred_at (día Caracas), excluyendo las vinculadas a CxP. Costo sin doble conteo = causado + gasto directo no vinculado; lo ordenado es compromiso y no se suma al costo. Una CxP vinculada a una OC se atribuye al proveedor y a los productos de esa orden.";

export const NOTA_SIN_IVA_COMPRAS =
  "Las CxP no discriminan IVA en el modelo actual: el total de la CxP se toma como costo y no se fabrica IVA de compras. Los gastos directos se registran por su monto total.";

// ── Filtros y URLs ──────────────────────────────────────────────

export type FiltrosCompras = {
  desde: string;
  hasta: string;
  proveedor: string | null;
  producto: string | null;
  contenedor: string | null;
  moneda: MonedaReporte;
  tasa: number | null;
};

function leerTexto(raw: string | string[] | undefined): string | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return typeof v === "string" ? v.trim() : undefined;
}

export function parseFiltrosCompras(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosCompras; errores: string[] } {
  const errores: string[] = [];
  const baseDia = isCalendarDate(hoy) ? hoy : "2026-01-01";
  const base: RangoFechas = { desde: `${baseDia.slice(0, 7)}-01`, hasta: baseDia };
  let desde = base.desde;
  let hasta = base.hasta;
  const desdeRaw = leerTexto(raw.desde);
  const hastaRaw = leerTexto(raw.hasta);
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

  return {
    filtros: {
      desde,
      hasta,
      proveedor: leerTexto(raw.proveedor) || null,
      producto: leerTexto(raw.producto) || null,
      contenedor: leerTexto(raw.contenedor) || null,
      moneda,
      tasa,
    },
    errores,
  };
}

export function queryFiltrosCompras(f: FiltrosCompras): string {
  const sp = new URLSearchParams();
  sp.set("desde", f.desde);
  sp.set("hasta", f.hasta);
  if (f.proveedor) sp.set("proveedor", f.proveedor);
  if (f.producto) sp.set("producto", f.producto);
  if (f.contenedor) sp.set("contenedor", f.contenedor);
  if (f.moneda !== "USD") {
    sp.set("moneda", f.moneda);
    if (f.tasa != null) sp.set("tasa", String(f.tasa));
  }
  return sp.toString();
}

export function hrefPdfComprasProveedor(f: FiltrosCompras): string {
  return `/studio/reportes/compras-proveedor/pdf?${queryFiltrosCompras(f)}`;
}

export function hrefPdfComprasProducto(f: FiltrosCompras): string {
  return `/studio/reportes/compras-producto/pdf?${queryFiltrosCompras(f)}`;
}

export function hrefDetalleComprasProveedor(key: string, f: FiltrosCompras): string {
  const sp = new URLSearchParams(queryFiltrosCompras({ ...f, proveedor: null }));
  return `/studio/reportes/compras-proveedor/${encodeURIComponent(key)}?${sp.toString()}`;
}

export function hrefDetalleComprasProducto(key: string, f: FiltrosCompras): string {
  const sp = new URLSearchParams(queryFiltrosCompras({ ...f, producto: null }));
  return `/studio/reportes/compras-producto/${encodeURIComponent(key)}?${sp.toString()}`;
}

// ── Filas de entrada ────────────────────────────────────────────

export type OrdenCompraRow = {
  id: string;
  purchase_order_code: string;
  client_markbox?: string | null;
  supplier_id?: string | null;
  supplier_name?: string | null;
  status: string;
  total_cost_usd: number | string;
  bill_id?: string | null;
  created_at?: string | null;
  deleted_at?: string | null;
};

export type OrdenCompraItemRow = {
  id: string;
  purchase_order_id: string;
  description: string;
  qty: number | string;
  unit_cost_usd: number | string;
  position?: number | string | null;
};

export type CxpComprasRow = CxpGastosRow & {
  purchase_order_id?: string | null;
};

export type ProveedorCnRow = {
  id: string;
  name?: string | null;
  deleted_at?: string | null;
};

export type ComprasInput = {
  filtros: FiltrosCompras;
  ordenes: readonly OrdenCompraRow[];
  itemsOrden: readonly OrdenCompraItemRow[];
  cxp: readonly CxpComprasRow[];
  gastos: readonly GastoGastosRow[];
  pagos: readonly PagoGastosRow[];
  proveedores?: readonly ProveedorRow[];
  proveedoresCn?: readonly ProveedorCnRow[];
  cuentas?: readonly CuentaGastos[];
  contenedores?: readonly ContenedorRow[];
  items?: readonly ItemRow[];
  embarques?: readonly EmbarqueRow[];
  asientos?: readonly AsientoRow[];
};

export type DimensionCompras = "proveedor" | "producto";

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function normalizarEspacios(raw: string | null | undefined): string {
  return (raw ?? "").trim().replace(/\s+/g, " ");
}

/** Clave de grupo por descripción normalizada de la línea de OC. */
export function claveProductoDescripcion(raw: string | null | undefined): string {
  const norm = normalizarEspacios(raw).toUpperCase();
  return norm ? `desc:${norm}` : CLAVE_SIN_PRODUCTO;
}

// ── Proveedores, cuentas y contenedores ─────────────────────────

type ProveedorResuelto = { key: string; nombre: string };

function resolverProveedor(
  id: string | null | undefined,
  nombreSnapshot: string | null | undefined,
  proveedoresPorId: ReadonlyMap<string, ProveedorRow>,
  proveedoresCnPorId: ReadonlyMap<string, ProveedorCnRow>,
): ProveedorResuelto {
  const pid = (id ?? "").trim();
  const snap = normalizarEspacios(nombreSnapshot);
  if (pid) {
    const sup = proveedoresPorId.get(pid);
    if (sup) {
      return { key: `p:${pid}`, nombre: normalizarEspacios(sup.name) || snap || "Proveedor" };
    }
    const cn = proveedoresCnPorId.get(pid);
    if (cn) {
      return { key: `cn:${pid}`, nombre: normalizarEspacios(cn.name) || snap || "Proveedor" };
    }
    return { key: `p:${pid}`, nombre: snap || "Proveedor" };
  }
  if (snap) return { key: `n:${snap.toUpperCase()}`, nombre: snap };
  return { key: "sin-proveedor", nombre: "Sin proveedor" };
}

type CuentaResuelta = {
  key: string;
  nombre: string;
};

function resolverCuenta(
  accountId: string | null | undefined,
  categoria: string | null | undefined,
  cuentasPorId: ReadonlyMap<string, CuentaGastos>,
): CuentaResuelta {
  const id = (accountId ?? "").trim();
  if (id) {
    const c = cuentasPorId.get(id);
    if (c) return { key: c.id, nombre: c.code ? `${c.code} · ${c.name}` : c.name };
    return { key: "sin-cuenta", nombre: "Sin cuenta (sin clasificar)" };
  }
  const cat = (categoria ?? "").trim();
  if (cat) return { key: `cat:${cat}`, nombre: `Sin cuenta · ${etiquetaCategoria(cat)}` };
  return { key: "sin-cuenta", nombre: "Sin cuenta (sin clasificar)" };
}

type ContenedorIndice = ReadonlyMap<string, ContenedorAgingMeta>;

function contenedoresDeBill(
  b: Pick<CxpGastosRow, "shipment_id" | "consolidation_id">,
  indice: ContenedorIndice,
): { id: string; ref: string; label: string; fraccion: number }[] {
  if (b.shipment_id) {
    const lista = contenedoresDeEmbarqueAging(b.shipment_id, indice);
    if (lista.length > 0) return lista;
  }
  if (b.consolidation_id) {
    const meta = indice.get(b.consolidation_id);
    if (meta) return [{ id: meta.id, ref: meta.ref, label: meta.label, fraccion: 1 }];
  }
  return [];
}

function contenedoresDeGasto(
  g: Pick<GastoGastosRow, "expense_consolidation_id" | "shipment_id">,
  indice: ContenedorIndice,
): { id: string; ref: string; label: string; fraccion: number }[] {
  if (g.expense_consolidation_id) {
    const meta = indice.get(g.expense_consolidation_id);
    if (meta) return [{ id: meta.id, ref: meta.ref, label: meta.label, fraccion: 1 }];
  }
  if (g.shipment_id) return contenedoresDeEmbarqueAging(g.shipment_id, indice);
  return [];
}

function fraccionEnFiltro(
  lista: readonly { id: string; fraccion: number }[],
  filtro: string | null,
): number {
  if (!filtro) return 1;
  return lista.find((c) => c.id === filtro)?.fraccion ?? 0;
}

// ── Asientos ────────────────────────────────────────────────────

type RefAsiento = { id: string | null; code: string | null };

function indexarAsientosCompras(rows: readonly AsientoRow[] | undefined): {
  cxp: Map<string, RefAsiento>;
  pago: Map<string, RefAsiento>;
  gasto: Map<string, RefAsiento>;
} {
  const cxp = new Map<string, RefAsiento>();
  const pago = new Map<string, RefAsiento>();
  const gasto = new Map<string, RefAsiento>();
  const ordenados = [...(rows ?? [])]
    .filter((a) => a.deleted_at == null && (a.status == null || a.status === "asentado"))
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const a of ordenados) {
    const ref = { id: a.id, code: a.entry_code ?? null };
    if (a.bill_id && !cxp.has(a.bill_id)) cxp.set(a.bill_id, ref);
    if (a.supplier_payment_id && !pago.has(a.supplier_payment_id)) pago.set(a.supplier_payment_id, ref);
    if (a.expense_id && !gasto.has(a.expense_id)) gasto.set(a.expense_id, ref);
  }
  return { cxp, pago, gasto };
}

// ── Contexto y participaciones por producto ─────────────────────

type ParticipacionProducto = { clave: string; label: string; fraccion: number };

type OrdenResuelta = {
  row: OrdenCompraRow;
  codigo: string;
  fecha: string | null;
  proveedor: ProveedorResuelto;
  montoUsd: number;
  participaciones: ParticipacionProducto[];
  billIdVinculado: string | null;
  billCodigoVinculado: string | null;
  cxpVinculada: CxpComprasRow | null;
};

type ContextoCompras = {
  filtros: FiltrosCompras;
  proveedoresPorId: Map<string, ProveedorRow>;
  proveedoresCnPorId: Map<string, ProveedorCnRow>;
  cuentasPorId: Map<string, CuentaGastos>;
  indiceContenedores: ContenedorIndice;
  billsPorId: Map<string, CxpComprasRow>;
  billsVivosPorId: Map<string, CxpComprasRow>;
  billsConGasto: Set<string>;
  ordenesPorId: Map<string, OrdenResuelta>;
  ordenPorBillId: Map<string, OrdenResuelta>;
  asientos: ReturnType<typeof indexarAsientosCompras>;
  etiquetasProducto: Map<string, string>;
};

const ESTADOS_OC_COMPUTAN = new Set(["confirmada", "recibida", "facturada", "cerrada"]);

function montoLineaOrden(item: OrdenCompraItemRow): number {
  const total = Math.max(0, num(item.qty)) * Math.max(0, num(item.unit_cost_usd));
  return round2(Number.isFinite(total) ? total : 0);
}

function prepararContexto(input: ComprasInput): ContextoCompras {
  const proveedoresPorId = new Map((input.proveedores ?? []).map((p) => [p.id, p]));
  const proveedoresCnPorId = new Map((input.proveedoresCn ?? []).map((p) => [p.id, p]));
  const cuentasPorId = new Map((input.cuentas ?? []).map((c) => [c.id, c]));
  const billsPorId = new Map<string, CxpComprasRow>();
  const billsVivosPorId = new Map<string, CxpComprasRow>();
  const billsConGasto = new Set<string>();
  for (const b of input.cxp) {
    if (b.deleted_at != null) continue;
    billsPorId.set(b.id, b);
    if (b.expense_id) billsConGasto.add(b.expense_id);
    if (b.status !== "anulada") billsVivosPorId.set(b.id, b);
  }

  const itemsPorOrden = new Map<string, OrdenCompraItemRow[]>();
  for (const it of input.itemsOrden) {
    const lista = itemsPorOrden.get(it.purchase_order_id) ?? [];
    lista.push(it);
    itemsPorOrden.set(it.purchase_order_id, lista);
  }
  for (const lista of itemsPorOrden.values()) {
    lista.sort((a, b) => {
      const pa = num(a.position);
      const pb = num(b.position);
      if (pa !== pb) return pa - pb;
      return a.id.localeCompare(b.id);
    });
  }

  const etiquetasProducto = new Map<string, string>();
  const ordenesPorId = new Map<string, OrdenResuelta>();
  const ordenPorBillId = new Map<string, OrdenResuelta>();

  const ordenesVivas = input.ordenes
    .filter((o) => o.deleted_at == null && ESTADOS_OC_COMPUTAN.has(o.status))
    .sort((a, b) => a.id.localeCompare(b.id));

  // Primera pasada: resolver órdenes, productos y montos.
  for (const o of ordenesVivas) {
    const proveedor = resolverProveedor(o.supplier_id, o.supplier_name, proveedoresPorId, proveedoresCnPorId);
    const listaItems = itemsPorOrden.get(o.id) ?? [];
    const lineas = listaItems.map((item) => {
      const label = normalizarEspacios(item.description) || "Sin descripción";
      const clave = claveProductoDescripcion(item.description);
      if (clave !== CLAVE_SIN_PRODUCTO && !etiquetasProducto.has(clave)) {
        etiquetasProducto.set(clave, label);
      }
      return { clave, label, monto: montoLineaOrden(item) };
    });
    const totalLineas = round2(lineas.reduce((s, l) => s + l.monto, 0));
    const totalOrden = num(o.total_cost_usd);
    const montoUsd = round2(totalOrden > 0 ? totalOrden : totalLineas);

    const porClave = new Map<string, { label: string; monto: number }>();
    for (const l of lineas) {
      const prev = porClave.get(l.clave) ?? { label: l.label, monto: 0 };
      prev.monto = round2(prev.monto + l.monto);
      porClave.set(l.clave, prev);
    }
    const participaciones: ParticipacionProducto[] =
      totalLineas > 0 && porClave.size > 0
        ? [...porClave.entries()].map(([clave, v]) => ({
            clave,
            label: v.label,
            fraccion: v.monto / totalLineas,
          }))
        : [{ clave: CLAVE_SIN_PRODUCTO, label: ETIQUETA_SIN_PRODUCTO, fraccion: 1 }];

    const fecha = diaCaracas(o.created_at) ?? diaIso(o.created_at);
    const orden: OrdenResuelta = {
      row: o,
      codigo: o.purchase_order_code,
      fecha,
      proveedor,
      montoUsd,
      participaciones,
      billIdVinculado: o.bill_id ?? null,
      billCodigoVinculado: o.bill_id ? (billsPorId.get(o.bill_id)?.bill_code ?? null) : null,
      cxpVinculada: null,
    };
    ordenesPorId.set(o.id, orden);
    if (o.bill_id) ordenPorBillId.set(o.bill_id, orden);
  }

  // Segunda pasada: vincular CxP por purchase_order_id y completar bill_id.
  for (const b of input.cxp) {
    if (b.deleted_at != null) continue;
    if (b.purchase_order_id) {
      const orden = ordenesPorId.get(b.purchase_order_id);
      if (orden && !ordenPorBillId.has(b.id)) ordenPorBillId.set(b.id, orden);
    }
  }
  for (const b of billsVivosPorId.values()) {
    const orden = b.purchase_order_id ? ordenesPorId.get(b.purchase_order_id) : ordenPorBillId.get(b.id);
    if (!orden) continue;
    if (!orden.cxpVinculada) orden.cxpVinculada = b;
    if (!orden.billIdVinculado) {
      orden.billIdVinculado = b.id;
      orden.billCodigoVinculado = b.bill_code;
    }
  }

  return {
    filtros: input.filtros,
    proveedoresPorId,
    proveedoresCnPorId,
    cuentasPorId,
    indiceContenedores: construirIndiceContenedoresAging(input.contenedores ?? [], input.items ?? [], input.embarques ?? []),
    billsPorId,
    billsVivosPorId,
    billsConGasto,
    ordenesPorId,
    ordenPorBillId,
    asientos: indexarAsientosCompras(input.asientos),
    etiquetasProducto,
  };
}

function ordenDeBill(
  b: Pick<CxpComprasRow, "id" | "purchase_order_id"> | null | undefined,
  ctx: Pick<ContextoCompras, "ordenesPorId" | "ordenPorBillId">,
): OrdenResuelta | null {
  if (!b) return null;
  if (b.purchase_order_id) {
    const porOrigen = ctx.ordenesPorId.get(b.purchase_order_id);
    if (porOrigen) return porOrigen;
  }
  return ctx.ordenPorBillId.get(b.id) ?? null;
}

function participacionesSinProducto(): ParticipacionProducto[] {
  return [{ clave: CLAVE_SIN_PRODUCTO, label: ETIQUETA_SIN_PRODUCTO, fraccion: 1 }];
}

/** Reparte un monto entre participaciones; la última absorbe el redondeo. */
function repartirMonto(
  montoUsd: number,
  partes: readonly ParticipacionProducto[],
): { clave: string; label: string; montoUsd: number }[] {
  if (partes.length === 0) return [];
  const base = round2(Math.max(0, montoUsd));
  if (partes.length === 1) {
    return [{ clave: partes[0].clave, label: partes[0].label, montoUsd: base }];
  }
  let acumulado = 0;
  return partes.map((p, i) => {
    if (i === partes.length - 1) {
      return { clave: p.clave, label: p.label, montoUsd: round2(base - acumulado) };
    }
    const m = round2(base * p.fraccion);
    acumulado = round2(acumulado + m);
    return { clave: p.clave, label: p.label, montoUsd: m };
  });
}

// ── Resultado del reporte ───────────────────────────────────────

export type TotalesCompras = {
  ordenadoUsd: number;
  ordenadoConCxpUsd: number;
  ordenadoSinCxpUsd: number;
  causadoUsd: number;
  pagadoUsd: number;
  pendienteUsd: number;
  gastoDirectoUsd: number;
  vinculadosExcluidosUsd: number;
  /** Costo sin doble conteo: causado (CxP) + gasto directo no vinculado. */
  costoUsd: number;
  ocDocs: number;
  cxpDocs: number;
  pagosDocs: number;
  gastosDocs: number;
  vinculadosDocs: number;
  sinTasaCxp: number;
  sinTasaPagos: number;
  sinTasaGastos: number;
};

export function totalesComprasVacios(): TotalesCompras {
  return {
    ordenadoUsd: 0,
    ordenadoConCxpUsd: 0,
    ordenadoSinCxpUsd: 0,
    causadoUsd: 0,
    pagadoUsd: 0,
    pendienteUsd: 0,
    gastoDirectoUsd: 0,
    vinculadosExcluidosUsd: 0,
    costoUsd: 0,
    ocDocs: 0,
    cxpDocs: 0,
    pagosDocs: 0,
    gastosDocs: 0,
    vinculadosDocs: 0,
    sinTasaCxp: 0,
    sinTasaPagos: 0,
    sinTasaGastos: 0,
  };
}

function cerrarTotalesCompras(t: TotalesCompras): TotalesCompras {
  t.ordenadoSinCxpUsd = round2(t.ordenadoUsd - t.ordenadoConCxpUsd);
  t.costoUsd = round2(t.causadoUsd + t.gastoDirectoUsd);
  return t;
}

export type DocOrdenCompra = {
  id: string;
  codigo: string;
  fecha: string | null;
  proveedorClave: string;
  proveedorNombre: string;
  productoClave: string | null;
  productoNombre: string | null;
  estado: string;
  clienteMarkbox: string | null;
  moneda: "USD";
  montoUsd: number;
  vinculadaCxp: boolean;
  billId: string | null;
  billCodigo: string | null;
  fraccionContenedor: number;
  origenHref: string;
};

export type DocCxpCompra = {
  id: string;
  codigo: string;
  fecha: string | null;
  proveedorClave: string;
  proveedorNombre: string;
  ordenId: string | null;
  ordenCodigo: string | null;
  productoClave: string | null;
  productoNombre: string | null;
  cuentaTexto: string;
  concepto: string | null;
  estado: string;
  moneda: string;
  totalOriginal: number;
  montoUsd: number | null;
  saldoUsd: number | null;
  sinTasa: boolean;
  fraccionContenedor: number;
  asientoId: string | null;
  asientoCodigo: string | null;
  origenHref: string;
};

export type DocPagoCompra = {
  id: string;
  codigo: string;
  fecha: string | null;
  billId: string | null;
  billCodigo: string | null;
  ordenCodigo: string | null;
  proveedorClave: string;
  proveedorNombre: string;
  productoClave: string | null;
  productoNombre: string | null;
  moneda: string;
  montoOriginal: number;
  montoUsd: number | null;
  sinTasa: boolean;
  fraccionContenedor: number;
  asientoId: string | null;
  asientoCodigo: string | null;
  origenHref: string;
};

export type DocGastoCompra = {
  id: string;
  codigo: string;
  fecha: string | null;
  proveedorClave: string;
  proveedorNombre: string;
  productoClave: string | null;
  productoNombre: string | null;
  cuentaTexto: string;
  categoria: string | null;
  billingMode: string | null;
  vinculadoCxp: boolean;
  billId: string | null;
  moneda: string;
  montoOriginal: number;
  montoUsd: number | null;
  sinTasa: boolean;
  fraccionContenedor: number;
  asientoId: string | null;
  asientoCodigo: string | null;
  origenHref: string;
};

export type VariacionesCompras = {
  ordenado: Variacion;
  causado: Variacion;
  pagado: Variacion;
  pendiente: Variacion;
  gastoDirecto: Variacion;
  costo: Variacion;
};

export type GrupoCompras = {
  key: string;
  dimension: DimensionCompras;
  label: string;
  proveedorClave: string | null;
  proveedorNombre: string | null;
  productoClave: string | null;
  productoNombre: string | null;
  actual: TotalesCompras;
  anterior: TotalesCompras;
  variaciones: VariacionesCompras;
  ordenes: DocOrdenCompra[];
  cxp: DocCxpCompra[];
  pagos: DocPagoCompra[];
  gastosDirectos: DocGastoCompra[];
  vinculados: DocGastoCompra[];
};

export type ComprasReporte = {
  dimension: DimensionCompras;
  filtros: FiltrosCompras;
  rango: RangoFechas;
  rangoAnterior: RangoFechas;
  grupos: GrupoCompras[];
  totales: TotalesCompras;
  totalesAnterior: TotalesCompras;
  variaciones: VariacionesCompras;
  advertencias: string[];
  notaBase: string;
  notaSinIva: string;
};

function variacionesCompras(actual: TotalesCompras, anterior: TotalesCompras): VariacionesCompras {
  return {
    ordenado: variacion(actual.ordenadoUsd, anterior.ordenadoUsd),
    causado: variacion(actual.causadoUsd, anterior.causadoUsd),
    pagado: variacion(actual.pagadoUsd, anterior.pagadoUsd),
    pendiente: variacion(actual.pendienteUsd, anterior.pendienteUsd),
    gastoDirecto: variacion(actual.gastoDirectoUsd, anterior.gastoDirectoUsd),
    costo: variacion(actual.costoUsd, anterior.costoUsd),
  };
}

// ── Acumulación por rango ───────────────────────────────────────

type AcumuladoComprasGrupo = {
  key: string;
  label: string;
  proveedorClave: string | null;
  proveedorNombre: string | null;
  productoClave: string | null;
  productoNombre: string | null;
  totales: TotalesCompras;
  ordenes: DocOrdenCompra[];
  cxp: DocCxpCompra[];
  pagos: DocPagoCompra[];
  gastosDirectos: DocGastoCompra[];
  vinculados: DocGastoCompra[];
};

type ResultadoRangoCompras = {
  grupos: Map<string, AcumuladoComprasGrupo>;
  totales: TotalesCompras;
};

type ApunteCompras = {
  proveedor: ProveedorResuelto;
  productoClave: string;
  productoLabel: string;
  montoUsd: number;
};

function armarApuntes(
  ctx: ContextoCompras,
  proveedor: ProveedorResuelto,
  partes: readonly ParticipacionProducto[],
  montoEfectivoUsd: number,
  filtroProducto: string | null,
): ApunteCompras[] {
  const reparto = repartirMonto(montoEfectivoUsd, partes);
  const filtradas = filtroProducto
    ? reparto.filter((p) => p.clave === filtroProducto)
    : reparto;
  return filtradas.map((p) => ({
    proveedor,
    productoClave: p.clave,
    productoLabel: p.label || ctx.etiquetasProducto.get(p.clave) || (p.clave === CLAVE_SIN_PRODUCTO ? ETIQUETA_SIN_PRODUCTO : p.clave),
    montoUsd: p.montoUsd,
  }));
}

export function etiquetaProductoCompras(
  clave: string | null | undefined,
  etiquetas?: ReadonlyMap<string, string>,
): string {
  if (!clave || clave === CLAVE_SIN_PRODUCTO) return ETIQUETA_SIN_PRODUCTO;
  const deMapa = etiquetas?.get(clave);
  if (deMapa) return deMapa;
  if (clave.startsWith("desc:")) return clave.slice(5);
  return clave;
}

function agregarRangoCompras(
  input: ComprasInput,
  ctx: ContextoCompras,
  rango: RangoFechas,
  dimension: DimensionCompras,
  incluirDocs: boolean,
): ResultadoRangoCompras {
  const grupos = new Map<string, AcumuladoComprasGrupo>();
  const totales = totalesComprasVacios();
  const filtros = ctx.filtros;

  const obtener = (
    proveedor: ProveedorResuelto,
    productoClave: string,
    productoLabel: string,
  ): AcumuladoComprasGrupo => {
    const esProveedor = dimension === "proveedor";
    const key = esProveedor ? proveedor.key : productoClave;
    const prev = grupos.get(key);
    if (prev) return prev;
    const label = esProveedor
      ? proveedor.nombre
      : productoLabel || etiquetaProductoCompras(productoClave, ctx.etiquetasProducto);
    const nuevo: AcumuladoComprasGrupo = {
      key,
      label,
      proveedorClave: esProveedor ? proveedor.key : null,
      proveedorNombre: esProveedor ? proveedor.nombre : null,
      productoClave: esProveedor ? null : productoClave,
      productoNombre: esProveedor ? null : label,
      totales: totalesComprasVacios(),
      ordenes: [],
      cxp: [],
      pagos: [],
      gastosDirectos: [],
      vinculados: [],
    };
    grupos.set(key, nuevo);
    return nuevo;
  };

  const pasaProveedor = (proveedor: ProveedorResuelto) =>
    !filtros.proveedor || proveedor.key === filtros.proveedor;

  const apuntesPorGrupo = (apuntes: readonly ApunteCompras[]) => {
    const porGrupo = new Map<string, { grupo: AcumuladoComprasGrupo; montoUsd: number; producto: { clave: string; label: string } }>();
    for (const a of apuntes) {
      const grupo = obtener(a.proveedor, a.productoClave, a.productoLabel);
      const key = grupo.key;
      const prev = porGrupo.get(key);
      if (prev) prev.montoUsd = round2(prev.montoUsd + a.montoUsd);
      else {
        porGrupo.set(key, {
          grupo,
          montoUsd: a.montoUsd,
          producto: { clave: a.productoClave, label: a.productoLabel },
        });
      }
    }
    return [...porGrupo.values()];
  };

  // 1) Órdenes de compra (ordenado)
  for (const orden of ctx.ordenesPorId.values()) {
    if (!orden.fecha || orden.fecha < rango.desde || orden.fecha > rango.hasta) continue;
    if (!pasaProveedor(orden.proveedor)) continue;
    const bill = billsSeguro(orden, ctx);
    const conts = bill ? contenedoresDeBill(bill, ctx.indiceContenedores) : [];
    const fraccion = fraccionEnFiltro(conts, filtros.contenedor);
    if (filtros.contenedor && !(fraccion > 0)) continue;
    const montoEfectivo = round2(orden.montoUsd * fraccion);
    const apuntes = armarApuntes(ctx, orden.proveedor, orden.participaciones, montoEfectivo, filtros.producto);
    if (apuntes.length === 0) continue;
    const vinculadaCxp = orden.cxpVinculada != null;

    let montoDocumento = 0;
    for (const a of apuntes) montoDocumento = round2(montoDocumento + a.montoUsd);
    // Conteo y totales del reporte una vez por documento.
    totales.ocDocs += 1;
    totales.ordenadoUsd = round2(totales.ordenadoUsd + montoDocumento);
    if (vinculadaCxp) {
      totales.ordenadoConCxpUsd = round2(totales.ordenadoConCxpUsd + montoDocumento);
    }

    for (const item of apuntesPorGrupo(apuntes)) {
      const g = item.grupo;
      g.totales.ocDocs += 1;
      g.totales.ordenadoUsd = round2(g.totales.ordenadoUsd + item.montoUsd);
      if (vinculadaCxp) {
        g.totales.ordenadoConCxpUsd = round2(g.totales.ordenadoConCxpUsd + item.montoUsd);
      }
      if (incluirDocs) {
        g.ordenes.push({
          id: orden.row.id,
          codigo: orden.codigo,
          fecha: orden.fecha,
          proveedorClave: orden.proveedor.key,
          proveedorNombre: orden.proveedor.nombre,
          productoClave: dimension === "producto" ? item.producto.clave : null,
          productoNombre: dimension === "producto" ? item.producto.label : null,
          estado: orden.row.status,
          clienteMarkbox: orden.row.client_markbox ?? null,
          moneda: "USD",
          montoUsd: item.montoUsd,
          vinculadaCxp,
          billId: orden.billIdVinculado,
          billCodigo: orden.billCodigoVinculado,
          fraccionContenedor: round2(fraccion * 10000) / 10000,
          origenHref: "/studio/ordenes-compra",
        });
      }
    }
  }

  // 2) CxP (causado y pendiente)
  for (const b of input.cxp) {
    if (b.deleted_at != null || b.status === "anulada") continue;
    const fecha = diaIso(b.issue_date) ?? diaCaracas(b.created_at) ?? diaIso(b.created_at);
    if (!fecha || fecha < rango.desde || fecha > rango.hasta) continue;
    const orden = ordenDeBill(b, ctx);
    const proveedor = orden
      ? orden.proveedor
      : resolverProveedor(b.supplier_id, b.supplier_name, ctx.proveedoresPorId, ctx.proveedoresCnPorId);
    if (!pasaProveedor(proveedor)) continue;
    const conts = contenedoresDeBill(b, ctx.indiceContenedores);
    const fraccion = fraccionEnFiltro(conts, filtros.contenedor);
    if (filtros.contenedor && !(fraccion > 0)) continue;

    const usdDoc = usdOrNull(num(b.total_amount), b.currency, b.fx_rate);
    const sinTasa = usdDoc === null;
    const saldoDoc = sinTasa
      ? null
      : usdOrNull(Math.max(0, num(b.total_amount) - num(b.paid_amount)), b.currency, b.fx_rate);
    const montoEfectivo = sinTasa ? 0 : round2((usdDoc ?? 0) * fraccion);
    const saldoEfectivo = saldoDoc === null ? null : round2(saldoDoc * fraccion);
    const participaciones = orden ? orden.participaciones : participacionesSinProducto();
    const apuntes = armarApuntes(ctx, proveedor, participaciones, montoEfectivo, filtros.producto);
    if (apuntes.length === 0) continue;
    const saldoApuntes =
      saldoEfectivo === null || sinTasa
        ? []
        : armarApuntes(ctx, proveedor, participaciones, saldoEfectivo, filtros.producto);
    const saldoPorGrupo = new Map<string, number>();
    for (const s of saldoApuntes) {
      const gKey = dimension === "proveedor" ? s.proveedor.key : s.productoClave;
      saldoPorGrupo.set(gKey, round2((saldoPorGrupo.get(gKey) ?? 0) + s.montoUsd));
    }

    let montoDocumento = 0;
    for (const a of apuntes) montoDocumento = round2(montoDocumento + a.montoUsd);
    let saldoDocumento = 0;
    for (const v of saldoPorGrupo.values()) saldoDocumento = round2(saldoDocumento + v);
    totales.cxpDocs += 1;
    if (sinTasa) totales.sinTasaCxp += 1;
    else {
      totales.causadoUsd = round2(totales.causadoUsd + montoDocumento);
      totales.pendienteUsd = round2(totales.pendienteUsd + saldoDocumento);
    }

    const cuenta = resolverCuenta(b.expense_account_id, b.cost_category, ctx.cuentasPorId);
    const asiento = ctx.asientos.cxp.get(b.id) ?? null;

    for (const item of apuntesPorGrupo(apuntes)) {
      const g = item.grupo;
      const saldoGrupo = saldoPorGrupo.get(g.key) ?? 0;
      g.totales.cxpDocs += 1;
      if (sinTasa) g.totales.sinTasaCxp += 1;
      else {
        g.totales.causadoUsd = round2(g.totales.causadoUsd + item.montoUsd);
        g.totales.pendienteUsd = round2(g.totales.pendienteUsd + saldoGrupo);
      }
      if (incluirDocs) {
        g.cxp.push({
          id: b.id,
          codigo: b.bill_code,
          fecha,
          proveedorClave: proveedor.key,
          proveedorNombre: proveedor.nombre,
          ordenId: orden?.row.id ?? null,
          ordenCodigo: orden?.codigo ?? null,
          productoClave: dimension === "producto" ? item.producto.clave : null,
          productoNombre: dimension === "producto" ? item.producto.label : null,
          cuentaTexto: cuenta.nombre,
          concepto: b.concept ?? null,
          estado: b.status,
          moneda: b.currency,
          totalOriginal: round2(num(b.total_amount)),
          montoUsd: sinTasa ? null : item.montoUsd,
          saldoUsd: sinTasa ? null : saldoGrupo,
          sinTasa,
          fraccionContenedor: round2(fraccion * 10000) / 10000,
          asientoId: asiento?.id ?? null,
          asientoCodigo: asiento?.code ?? null,
          origenHref: hrefDocumento("cxp", { id: b.id, codigo: b.bill_code }),
        });
      }
    }
  }

  // 3) Pagos (pagado) por paid_at
  for (const p of input.pagos) {
    if (p.deleted_at != null) continue;
    const fecha = diaIso(p.paid_at);
    if (!fecha || fecha < rango.desde || fecha > rango.hasta) continue;
    const bill = ctx.billsPorId.get(p.bill_id) ?? null;
    const orden = ordenDeBill(bill, ctx);
    const proveedor = orden
      ? orden.proveedor
      : resolverProveedor(
          p.supplier_id ?? bill?.supplier_id,
          p.supplier_name ?? bill?.supplier_name,
          ctx.proveedoresPorId,
          ctx.proveedoresCnPorId,
        );
    if (!pasaProveedor(proveedor)) continue;
    const conts = bill ? contenedoresDeBill(bill, ctx.indiceContenedores) : [];
    const fraccion = fraccionEnFiltro(conts, filtros.contenedor);
    if (filtros.contenedor && !(fraccion > 0)) continue;

    const usdDoc = usdOrNull(num(p.amount), p.currency, p.fx_rate);
    const sinTasa = usdDoc === null;
    const montoEfectivo = sinTasa ? 0 : round2((usdDoc ?? 0) * fraccion);
    const participaciones = orden ? orden.participaciones : participacionesSinProducto();
    const apuntes = armarApuntes(ctx, proveedor, participaciones, montoEfectivo, filtros.producto);
    if (apuntes.length === 0) continue;

    let montoDocumento = 0;
    for (const a of apuntes) montoDocumento = round2(montoDocumento + a.montoUsd);
    totales.pagosDocs += 1;
    if (sinTasa) totales.sinTasaPagos += 1;
    else totales.pagadoUsd = round2(totales.pagadoUsd + montoDocumento);

    const asiento = ctx.asientos.pago.get(p.id) ?? null;
    for (const item of apuntesPorGrupo(apuntes)) {
      const g = item.grupo;
      g.totales.pagosDocs += 1;
      if (sinTasa) g.totales.sinTasaPagos += 1;
      else g.totales.pagadoUsd = round2(g.totales.pagadoUsd + item.montoUsd);
      if (incluirDocs) {
        g.pagos.push({
          id: p.id,
          codigo: p.payment_code,
          fecha,
          billId: bill?.id ?? p.bill_id ?? null,
          billCodigo: bill?.bill_code ?? null,
          ordenCodigo: orden?.codigo ?? null,
          proveedorClave: proveedor.key,
          proveedorNombre: proveedor.nombre,
          productoClave: dimension === "producto" ? item.producto.clave : null,
          productoNombre: dimension === "producto" ? item.producto.label : null,
          moneda: p.currency,
          montoOriginal: round2(num(p.amount)),
          montoUsd: sinTasa ? null : item.montoUsd,
          sinTasa,
          fraccionContenedor: round2(fraccion * 10000) / 10000,
          asientoId: asiento?.id ?? null,
          asientoCodigo: asiento?.code ?? null,
          origenHref: hrefDocumento("pago_proveedor", { id: p.id, codigo: p.payment_code }),
        });
      }
    }
  }

  // 4) Gastos directos (no vinculados a CxP) y vinculados excluidos
  for (const exp of input.gastos) {
    if (exp.deleted_at != null) continue;
    const fecha = diaCaracas(exp.occurred_at) ?? diaIso(exp.occurred_at);
    if (!fecha || fecha < rango.desde || fecha > rango.hasta) continue;
    const proveedor = resolverProveedor(
      exp.supplier_id,
      null,
      ctx.proveedoresPorId,
      ctx.proveedoresCnPorId,
    );
    if (!pasaProveedor(proveedor)) continue;
    if (filtros.producto && filtros.producto !== CLAVE_SIN_PRODUCTO) continue;
    const conts = contenedoresDeGasto(exp, ctx.indiceContenedores);
    const fraccion = fraccionEnFiltro(conts, filtros.contenedor);
    if (filtros.contenedor && !(fraccion > 0)) continue;
    const vinculado = esGastoVinculadoCxp(exp, ctx.billsConGasto);
    const usdDoc = montoGastoDirectoUsd(exp);
    const sinTasa = usdDoc === null;
    const montoEfectivo = sinTasa ? 0 : round2((usdDoc ?? 0) * fraccion);
    const apuntes = armarApuntes(
      ctx,
      proveedor,
      participacionesSinProducto(),
      montoEfectivo,
      filtros.producto,
    );
    if (apuntes.length === 0) continue;

    let montoDocumento = 0;
    for (const a of apuntes) montoDocumento = round2(montoDocumento + a.montoUsd);
    if (vinculado) {
      totales.vinculadosDocs += 1;
      if (sinTasa) totales.sinTasaGastos += 1;
      else totales.vinculadosExcluidosUsd = round2(totales.vinculadosExcluidosUsd + montoDocumento);
    } else {
      totales.gastosDocs += 1;
      if (sinTasa) totales.sinTasaGastos += 1;
      else totales.gastoDirectoUsd = round2(totales.gastoDirectoUsd + montoDocumento);
    }

    const cuenta = resolverCuenta(exp.account_id, exp.category, ctx.cuentasPorId);
    const asiento = ctx.asientos.gasto.get(exp.id) ?? null;
    for (const item of apuntesPorGrupo(apuntes)) {
      const g = item.grupo;
      if (vinculado) {
        g.totales.vinculadosDocs += 1;
        if (sinTasa) g.totales.sinTasaGastos += 1;
        else {
          g.totales.vinculadosExcluidosUsd = round2(
            g.totales.vinculadosExcluidosUsd + item.montoUsd,
          );
        }
      } else {
        g.totales.gastosDocs += 1;
        if (sinTasa) g.totales.sinTasaGastos += 1;
        else g.totales.gastoDirectoUsd = round2(g.totales.gastoDirectoUsd + item.montoUsd);
      }
      if (incluirDocs) {
        const doc: DocGastoCompra = {
          id: exp.id,
          codigo: exp.expense_code,
          fecha,
          proveedorClave: proveedor.key,
          proveedorNombre: proveedor.nombre,
          productoClave: dimension === "producto" ? item.producto.clave : null,
          productoNombre: dimension === "producto" ? item.producto.label : null,
          cuentaTexto: cuenta.nombre,
          categoria: exp.category ?? null,
          billingMode: exp.billing_mode ?? null,
          vinculadoCxp: vinculado,
          billId: exp.supplier_bill_id ?? null,
          moneda: exp.currency,
          montoOriginal: round2(num(exp.amount)),
          montoUsd: sinTasa ? null : item.montoUsd,
          sinTasa,
          fraccionContenedor: round2(fraccion * 10000) / 10000,
          asientoId: asiento?.id ?? null,
          asientoCodigo: asiento?.code ?? null,
          origenHref: hrefDocumento("gasto", {
            id: exp.id,
            codigo: exp.expense_code,
            fecha: exp.occurred_at,
            scope: exp.scope ?? null,
          }),
        };
        if (vinculado) g.vinculados.push(doc);
        else g.gastosDirectos.push(doc);
      }
    }
  }

  cerrarTotalesCompras(totales);
  for (const g of grupos.values()) {
    cerrarTotalesCompras(g.totales);
    const porFecha = <T extends { fecha: string | null; codigo: string }>(a: T, b: T) => {
      const fa = a.fecha ?? "";
      const fb = b.fecha ?? "";
      if (fa !== fb) return fa < fb ? 1 : -1;
      return a.codigo.localeCompare(b.codigo);
    };
    g.ordenes.sort(porFecha);
    g.cxp.sort(porFecha);
    g.pagos.sort(porFecha);
    g.gastosDirectos.sort(porFecha);
    g.vinculados.sort(porFecha);
  }

  return { grupos, totales };
}

// Pequeño ayudante para no repetir el acceso al bill vinculado de una OC.
function billsSeguro(orden: OrdenResuelta, ctx: ContextoCompras): CxpComprasRow | null {
  if (orden.cxpVinculada) return orden.cxpVinculada;
  if (orden.billIdVinculado) return ctx.billsPorId.get(orden.billIdVinculado) ?? null;
  return null;
}

function advertenciasCompras(
  reporte: Pick<ComprasReporte, "totales" | "filtros">,
  dimension: DimensionCompras,
): string[] {
  const adv: string[] = [];
  const t = reporte.totales;
  if (t.sinTasaCxp > 0) {
    adv.push(`${t.sinTasaCxp} CxP sin tasa quedaron fuera de los totales en USD.`);
  }
  if (t.sinTasaPagos > 0) {
    adv.push(`${t.sinTasaPagos} orden(es) de pago sin tasa quedaron fuera de los totales en USD.`);
  }
  if (t.sinTasaGastos > 0) {
    adv.push(`${t.sinTasaGastos} gasto(s) sin tasa quedaron fuera de los totales en USD.`);
  }
  if (t.vinculadosDocs > 0) {
    adv.push(
      `${t.vinculadosDocs} gasto(s) vinculados a CxP (por supplier_bill_id, billing_mode o expense_id) quedaron fuera del gasto directo para evitar doble conteo; su costo ya está en la CxP.`,
    );
  }
  if (reporte.filtros.contenedor) {
    adv.push(
      "El filtro por contenedor prorratea cada CxP, pago y gasto por la fracción del contenedor en los embarques; una OC entra por el contenedor de su CxP vinculada.",
    );
  }
  if (reporte.filtros.moneda !== "USD") {
    adv.push(
      `Los importes en USD se convierten a ${reporte.filtros.moneda} con la tasa explícita del reporte; cada documento usa su moneda y tasa guardada.`,
    );
  }
  if (reporte.filtros.producto) {
    adv.push(
      "El filtro por producto aplica la participación de ese producto en cada OC y CxP vinculada; las CxP sin orden y los gastos directos solo entran con «Sin producto».",
    );
  }
  if (dimension === "producto") {
    adv.push(
      "Los productos se agrupan por la descripción normalizada de las líneas de OC; las CxP sin orden y los gastos directos van a «Sin producto (CxP o gasto sin orden)».",
    );
  }
  return adv;
}

function construirGruposCompras(
  dimension: DimensionCompras,
  actual: ResultadoRangoCompras,
  anterior: ResultadoRangoCompras,
): GrupoCompras[] {
  const claves = new Set<string>([...actual.grupos.keys(), ...anterior.grupos.keys()]);
  const out: GrupoCompras[] = [];
  for (const key of claves) {
    const act = actual.grupos.get(key);
    const ant = anterior.grupos.get(key);
    const tActual = cerrarTotalesCompras(act ? { ...act.totales } : totalesComprasVacios());
    const tAnterior = cerrarTotalesCompras(ant ? { ...ant.totales } : totalesComprasVacios());
    const base = act ?? ant!;
    out.push({
      key,
      dimension,
      label: base.label,
      proveedorClave: base.proveedorClave,
      proveedorNombre: base.proveedorNombre,
      productoClave: base.productoClave,
      productoNombre: base.productoNombre,
      actual: tActual,
      anterior: tAnterior,
      variaciones: variacionesCompras(tActual, tAnterior),
      ordenes: act?.ordenes ?? [],
      cxp: act?.cxp ?? [],
      pagos: act?.pagos ?? [],
      gastosDirectos: act?.gastosDirectos ?? [],
      vinculados: act?.vinculados ?? [],
    });
  }
  out.sort((a, b) => {
    if (b.actual.costoUsd !== a.actual.costoUsd) return b.actual.costoUsd - a.actual.costoUsd;
    if (b.actual.ordenadoUsd !== a.actual.ordenadoUsd) return b.actual.ordenadoUsd - a.actual.ordenadoUsd;
    return a.label.localeCompare(b.label);
  });
  return out;
}

function construirReporte(
  dimension: DimensionCompras,
  input: ComprasInput,
  ctx: ContextoCompras,
  rango: RangoFechas,
  rangoPrevio: RangoFechas,
): ComprasReporte {
  const actual = agregarRangoCompras(input, ctx, rango, dimension, true);
  const anterior = agregarRangoCompras(input, ctx, rangoPrevio, dimension, false);
  const grupos = construirGruposCompras(dimension, actual, anterior);
  const reporte: ComprasReporte = {
    dimension,
    filtros: input.filtros,
    rango,
    rangoAnterior: rangoPrevio,
    grupos,
    totales: cerrarTotalesCompras(actual.totales),
    totalesAnterior: cerrarTotalesCompras(anterior.totales),
    variaciones: variacionesCompras(actual.totales, anterior.totales),
    advertencias: [],
    notaBase: NOTA_BASE_COMPRAS,
    notaSinIva: NOTA_SIN_IVA_COMPRAS,
  };
  reporte.advertencias = advertenciasCompras(reporte, dimension);
  return reporte;
}

/** Compras por proveedor (resumen/detalle) con comparativo. */
export function calcularComprasPorProveedor(input: ComprasInput): ComprasReporte {
  const ctx = prepararContexto(input);
  const rango: RangoFechas = { desde: input.filtros.desde, hasta: input.filtros.hasta };
  return construirReporte("proveedor", input, ctx, rango, rangoAnterior(rango));
}

/** Compras por producto (resumen/detalle) con comparativo. */
export function calcularComprasPorProducto(input: ComprasInput): ComprasReporte {
  const ctx = prepararContexto(input);
  const rango: RangoFechas = { desde: input.filtros.desde, hasta: input.filtros.hasta };
  return construirReporte("producto", input, ctx, rango, rangoAnterior(rango));
}

// ── Documentos únicos para detalle/CSV/PDF ──────────────────────

export type DocumentosComprasUnicos = {
  ordenes: DocOrdenCompra[];
  cxp: DocCxpCompra[];
  pagos: DocPagoCompra[];
  gastosDirectos: DocGastoCompra[];
  vinculados: DocGastoCompra[];
};

/**
 * Aplana los documentos de todos los grupos. En la dimensión proveedor cada
 * documento aparece una vez por id; en la dimensión producto una CxP u OC
 * repartida entre varios productos conserva una fila por producto (clave
 * tipo:id:producto) para que las participaciones no se colapsen.
 */
export function documentosUnicosCompras(
  grupos: readonly GrupoCompras[],
  dimension: DimensionCompras = "proveedor",
): DocumentosComprasUnicos {
  const clave = (tipo: string, id: string, productoClave: string | null) =>
    dimension === "producto" ? `${tipo}:${id}:${productoClave ?? ""}` : `${tipo}:${id}`;
  const ordenes = new Map<string, DocOrdenCompra>();
  const cxp = new Map<string, DocCxpCompra>();
  const pagos = new Map<string, DocPagoCompra>();
  const gastosDirectos = new Map<string, DocGastoCompra>();
  const vinculados = new Map<string, DocGastoCompra>();
  for (const g of grupos) {
    for (const d of g.ordenes) {
      const k = clave("oc", d.id, d.productoClave);
      if (!ordenes.has(k)) ordenes.set(k, d);
    }
    for (const d of g.cxp) {
      const k = clave("cxp", d.id, d.productoClave);
      if (!cxp.has(k)) cxp.set(k, d);
    }
    for (const d of g.pagos) {
      const k = clave("pago", d.id, d.productoClave);
      if (!pagos.has(k)) pagos.set(k, d);
    }
    for (const d of g.gastosDirectos) {
      const k = clave("gasto", d.id, d.productoClave);
      if (!gastosDirectos.has(k)) gastosDirectos.set(k, d);
    }
    for (const d of g.vinculados) {
      const k = clave("gasto", d.id, d.productoClave);
      if (!vinculados.has(k)) vinculados.set(k, d);
    }
  }
  return {
    ordenes: [...ordenes.values()],
    cxp: [...cxp.values()],
    pagos: [...pagos.values()],
    gastosDirectos: [...gastosDirectos.values()],
    vinculados: [...vinculados.values()],
  };
}

// ── Opciones de filtros ─────────────────────────────────────────

export type OpcionesCompras = {
  proveedores: OpcionFiltro[];
  productos: OpcionFiltro[];
  contenedores: OpcionFiltro[];
};

export function opcionesDeCompras(input: ComprasInput): OpcionesCompras {
  const ctx = prepararContexto(input);
  const proveedores = new Map<string, string>();
  const productos = new Map<string, string>();
  let haySinProducto = false;

  const registrarProveedor = (prov: ProveedorResuelto) => {
    if (!proveedores.has(prov.key)) proveedores.set(prov.key, prov.nombre);
  };
  const registrarProducto = (clave: string, label: string) => {
    if (clave === CLAVE_SIN_PRODUCTO) haySinProducto = true;
    else if (!productos.has(clave)) productos.set(clave, label);
  };

  for (const orden of ctx.ordenesPorId.values()) {
    registrarProveedor(orden.proveedor);
    for (const p of orden.participaciones) {
      registrarProducto(p.clave, p.label || etiquetaProductoCompras(p.clave, ctx.etiquetasProducto));
    }
  }
  for (const b of input.cxp) {
    if (b.deleted_at != null || b.status === "anulada") continue;
    const orden = ordenDeBill(b, ctx);
    const prov = orden
      ? orden.proveedor
      : resolverProveedor(b.supplier_id, b.supplier_name, ctx.proveedoresPorId, ctx.proveedoresCnPorId);
    registrarProveedor(prov);
    if (orden) {
      for (const p of orden.participaciones) registrarProducto(p.clave, p.label);
    } else {
      haySinProducto = true;
    }
  }
  for (const p of input.pagos) {
    if (p.deleted_at != null) continue;
    const bill = ctx.billsPorId.get(p.bill_id) ?? null;
    const orden = ordenDeBill(bill, ctx);
    const prov = orden
      ? orden.proveedor
      : resolverProveedor(
          p.supplier_id ?? bill?.supplier_id,
          p.supplier_name ?? bill?.supplier_name,
          ctx.proveedoresPorId,
          ctx.proveedoresCnPorId,
        );
    registrarProveedor(prov);
  }
  for (const g of input.gastos) {
    if (g.deleted_at != null) continue;
    const prov = resolverProveedor(g.supplier_id, null, ctx.proveedoresPorId, ctx.proveedoresCnPorId);
    registrarProveedor(prov);
    haySinProducto = true;
  }

  if (haySinProducto) productos.set(CLAVE_SIN_PRODUCTO, ETIQUETA_SIN_PRODUCTO);

  const embarquesPorId = new Map((input.embarques ?? []).map((s) => [s.id, s]));
  const contenedores = (input.contenedores ?? [])
    .filter((c) => c.deleted_at == null)
    .map((c) => {
      const ids = new Set(
        (input.items ?? [])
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

  return {
    proveedores: [...proveedores.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    productos: [...productos.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    contenedores,
  };
}
