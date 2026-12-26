/**
 * SDD-0749 · Módulo Reportes Fase 2B — motor puro de gastos.
 *
 * Un solo cálculo para Gastos por proveedor y Gastos por cuenta/categoría,
 * consumido por pantalla, CSV y PDF:
 *  - Causado (CxP) por `issue_date`, pagado (órdenes de pago) por `paid_at` y
 *    gasto directo (`expenses`) por `occurred_at` (día Caracas), separados.
 *  - Deduplicación gasto–CxP: si un gasto tiene `supplier_bill_id`, modo
 *    `bill_created`/`bill_linked` o la CxP lo referencia con `expense_id`, no
 *    se suma otra vez como gasto directo; el costo es causado + directo no
 *    vinculado.
 *  - Agrupación por proveedor o por cuenta (`expense_account_id`/`account_id`)
 *    con jerarquía padre-hijo por código de cuenta y respaldo por categoría.
 *  - IVA de CxP no se fabrica: el total de la CxP se toma como costo.
 *
 * Puro: sin Supabase, sin React y sin `"use client"`.
 */

import {
  compareCodes,
  parentCode,
  type AcctType,
} from "@/lib/studio/account-types";
import { isCalendarDate } from "@/lib/shared/fechas-caracas";
import { tasaValida, usdOrNull } from "@/lib/shared/fx";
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
  type PagoProveedorRow,
  type RangoFechas,
  type Variacion,
} from "./types";

// ── Filtros y URLs ──────────────────────────────────────────────

export type FiltrosGastos = {
  desde: string;
  hasta: string;
  proveedor: string | null;
  cuenta: string | null;
  contenedor: string | null;
  moneda: MonedaReporte;
  tasa: number | null;
};

function leerTexto(raw: string | string[] | undefined): string | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return typeof v === "string" ? v.trim() : undefined;
}

export function parseFiltrosGastos(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosGastos; errores: string[] } {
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
      cuenta: leerTexto(raw.cuenta) || null,
      contenedor: leerTexto(raw.contenedor) || null,
      moneda,
      tasa,
    },
    errores,
  };
}

export function queryFiltrosGastos(f: FiltrosGastos): string {
  const sp = new URLSearchParams();
  sp.set("desde", f.desde);
  sp.set("hasta", f.hasta);
  if (f.proveedor) sp.set("proveedor", f.proveedor);
  if (f.cuenta) sp.set("cuenta", f.cuenta);
  if (f.contenedor) sp.set("contenedor", f.contenedor);
  if (f.moneda !== "USD") {
    sp.set("moneda", f.moneda);
    if (f.tasa != null) sp.set("tasa", String(f.tasa));
  }
  return sp.toString();
}

export function hrefPdfGastosProveedor(f: FiltrosGastos): string {
  return `/studio/reportes/gastos-proveedor/pdf?${queryFiltrosGastos(f)}`;
}

export function hrefPdfGastosCuenta(f: FiltrosGastos): string {
  return `/studio/reportes/gastos-cuenta/pdf?${queryFiltrosGastos(f)}`;
}

export function hrefDetalleGastosProveedor(key: string, f: FiltrosGastos): string {
  const sp = new URLSearchParams(queryFiltrosGastos({ ...f, proveedor: null }));
  return `/studio/reportes/gastos-proveedor/${encodeURIComponent(key)}?${sp.toString()}`;
}

export function hrefDetalleGastosCuenta(key: string, f: FiltrosGastos): string {
  const sp = new URLSearchParams(queryFiltrosGastos({ ...f, cuenta: null }));
  return `/studio/reportes/gastos-cuenta/${encodeURIComponent(key)}?${sp.toString()}`;
}

// ── Filas de entrada ────────────────────────────────────────────

export type CxpGastosRow = {
  id: string;
  bill_code: string;
  status: string;
  deleted_at?: string | null;
  supplier_id?: string | null;
  supplier_name?: string | null;
  concept?: string | null;
  expense_account_id?: string | null;
  expense_id?: string | null;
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

export type GastoGastosRow = {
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
  supplier_id?: string | null;
  supplier_bill_id?: string | null;
  billing_mode?: string | null;
  account_id?: string | null;
  occurred_at: string;
};

export type PagoGastosRow = PagoProveedorRow & {
  supplier_id?: string | null;
  supplier_name?: string | null;
};

export type ProveedorRow = {
  id: string;
  name?: string | null;
  supplier_code?: string | null;
  deleted_at?: string | null;
};

export type CuentaGastos = {
  id: string;
  code: string;
  name: string;
  type: AcctType;
  is_postable?: boolean;
};

export type GastosInput = {
  filtros: FiltrosGastos;
  cxp: readonly CxpGastosRow[];
  gastos: readonly GastoGastosRow[];
  pagos: readonly PagoGastosRow[];
  proveedores?: readonly ProveedorRow[];
  cuentas?: readonly CuentaGastos[];
  contenedores?: readonly ContenedorRow[];
  items?: readonly ItemRow[];
  embarques?: readonly EmbarqueRow[];
  asientos?: readonly AsientoRow[];
};

export type DimensionGastos = "proveedor" | "cuenta";

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function numOrNull(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function montoGastoDirectoUsd(g: GastoGastosRow): number | null {
  const guardado = numOrNull(g.amount_usd);
  if (guardado !== null && guardado > 0) return round2(guardado);
  const monto = num(g.amount);
  if (!(monto > 0)) return null;
  const moneda = (g.currency ?? "").trim().toUpperCase();
  if (moneda === "USD" || moneda === "USDT") return round2(monto);
  return usdOrNull(monto, g.currency, g.fx_rate);
}

// ── Contexto (proveedores, cuentas, contenedores, asientos) ─────

export type CuentaResuelta = {
  key: string;
  accountId: string | null;
  code: string | null;
  nombre: string;
  tipo: AcctType | null;
};

function resolverCuenta(
  accountId: string | null | undefined,
  categoria: string | null | undefined,
  cuentasPorId: ReadonlyMap<string, CuentaGastos>,
): CuentaResuelta {
  const id = (accountId ?? "").trim();
  if (id) {
    const c = cuentasPorId.get(id);
    if (c) {
      return { key: id, accountId: c.id, code: c.code, nombre: c.name, tipo: c.type };
    }
    return { key: "sin-cuenta", accountId: null, code: null, nombre: "Sin cuenta (sin clasificar)", tipo: null };
  }
  const cat = (categoria ?? "").trim();
  if (cat) {
    return {
      key: `cat:${cat}`,
      accountId: null,
      code: null,
      nombre: `Sin cuenta · ${etiquetaCategoria(cat)}`,
      tipo: null,
    };
  }
  return { key: "sin-cuenta", accountId: null, code: null, nombre: "Sin cuenta (sin clasificar)", tipo: null };
}

type ProveedorResuelto = { key: string; nombre: string };

function resolverProveedor(
  id: string | null | undefined,
  nombreSnapshot: string | null | undefined,
  proveedoresPorId: ReadonlyMap<string, ProveedorRow>,
): ProveedorResuelto {
  const pid = (id ?? "").trim();
  const snap = (nombreSnapshot ?? "").trim();
  if (pid) {
    const p = proveedoresPorId.get(pid);
    const nombre = (p?.name ?? "").trim() || snap || "Proveedor";
    return { key: pid, nombre };
  }
  if (snap) {
    const norm = snap.toUpperCase();
    return { key: `nombre:${norm}`, nombre: snap };
  }
  return { key: "sin-proveedor", nombre: "Sin proveedor" };
}

type RefAsientoGasto = { id: string | null; code: string | null };

function indexarAsientosGastos(rows: readonly AsientoRow[] | undefined): {
  cxp: Map<string, RefAsientoGasto>;
  pago: Map<string, RefAsientoGasto>;
  gasto: Map<string, RefAsientoGasto>;
} {
  const cxp = new Map<string, RefAsientoGasto>();
  const pago = new Map<string, RefAsientoGasto>();
  const gasto = new Map<string, RefAsientoGasto>();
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

type ContextoGastos = {
  filtros: FiltrosGastos;
  proveedoresPorId: Map<string, ProveedorRow>;
  cuentasPorId: Map<string, CuentaGastos>;
  cuentasPorCode: Map<string, CuentaGastos>;
  indiceContenedores: ReadonlyMap<string, ContenedorAgingMeta>;
  billsPorId: Map<string, CxpGastosRow>;
  billsConGasto: Set<string>;
  asientos: ReturnType<typeof indexarAsientosGastos>;
};

function prepararContexto(input: GastosInput): ContextoGastos {
  const proveedoresPorId = new Map((input.proveedores ?? []).map((p) => [p.id, p]));
  const cuentas = input.cuentas ?? [];
  const cuentasPorId = new Map(cuentas.map((c) => [c.id, c]));
  const cuentasPorCode = new Map(cuentas.map((c) => [c.code, c]));
  const billsPorId = new Map<string, CxpGastosRow>();
  const billsConGasto = new Set<string>();
  for (const b of input.cxp) {
    if (b.deleted_at != null) continue;
    billsPorId.set(b.id, b);
    if (b.expense_id) billsConGasto.add(b.expense_id);
  }
  return {
    filtros: input.filtros,
    proveedoresPorId,
    cuentasPorId,
    cuentasPorCode,
    indiceContenedores: construirIndiceContenedoresAging(input.contenedores ?? [], input.items ?? [], input.embarques ?? []),
    billsPorId,
    billsConGasto,
    asientos: indexarAsientosGastos(input.asientos),
  };
}

function contenedoresDeCxp(
  b: Pick<CxpGastosRow, "shipment_id" | "consolidation_id">,
  indice: ReadonlyMap<string, ContenedorAgingMeta>,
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
  indice: ReadonlyMap<string, ContenedorAgingMeta>,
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

type FiltroCuenta = ((res: CuentaResuelta) => boolean) | null;

function crearFiltroCuenta(filtro: string | null, cuentas: readonly CuentaGastos[]): FiltroCuenta {
  if (!filtro) return null;
  const porId = cuentas.find((c) => c.id === filtro);
  const porCode = porId ?? cuentas.find((c) => c.code === filtro);
  if (porCode) {
    return (res) =>
      res.accountId === porCode.id ||
      Boolean(res.code && res.code.startsWith(`${porCode.code}.`));
  }
  return (res) => res.key === filtro;
}

function pasaFiltroProveedor(filtro: string | null, key: string): boolean {
  return !filtro || filtro === key;
}

export function esGastoVinculadoCxp(
  g: Pick<GastoGastosRow, "id" | "supplier_bill_id" | "billing_mode">,
  billsConGasto: ReadonlySet<string>,
): boolean {
  const modo = (g.billing_mode ?? "").trim();
  return (
    Boolean(g.supplier_bill_id) ||
    modo === "bill_created" ||
    modo === "bill_linked" ||
    billsConGasto.has(g.id)
  );
}

// ── Resultado del reporte ───────────────────────────────────────

export type TotalesGastos = {
  causadoUsd: number;
  pagadoUsd: number;
  gastoDirectoUsd: number;
  vinculadosExcluidosUsd: number;
  /** Costo sin doble conteo: causado (CxP) + gasto directo no vinculado. */
  costoUsd: number;
  cxpDocs: number;
  pagosDocs: number;
  gastosDocs: number;
  vinculadosDocs: number;
  sinTasaCxp: number;
  sinTasaPagos: number;
  sinTasaGastos: number;
};

export function totalesGastosVacios(): TotalesGastos {
  return {
    causadoUsd: 0,
    pagadoUsd: 0,
    gastoDirectoUsd: 0,
    vinculadosExcluidosUsd: 0,
    costoUsd: 0,
    cxpDocs: 0,
    pagosDocs: 0,
    gastosDocs: 0,
    vinculadosDocs: 0,
    sinTasaCxp: 0,
    sinTasaPagos: 0,
    sinTasaGastos: 0,
  };
}

function sumarTotalesGastos(dest: TotalesGastos, src: TotalesGastos): void {
  dest.causadoUsd = round2(dest.causadoUsd + src.causadoUsd);
  dest.pagadoUsd = round2(dest.pagadoUsd + src.pagadoUsd);
  dest.gastoDirectoUsd = round2(dest.gastoDirectoUsd + src.gastoDirectoUsd);
  dest.vinculadosExcluidosUsd = round2(dest.vinculadosExcluidosUsd + src.vinculadosExcluidosUsd);
  dest.costoUsd = round2(dest.costoUsd + src.costoUsd);
  dest.cxpDocs += src.cxpDocs;
  dest.pagosDocs += src.pagosDocs;
  dest.gastosDocs += src.gastosDocs;
  dest.vinculadosDocs += src.vinculadosDocs;
  dest.sinTasaCxp += src.sinTasaCxp;
  dest.sinTasaPagos += src.sinTasaPagos;
  dest.sinTasaGastos += src.sinTasaGastos;
}

export type DocCxpGasto = {
  id: string;
  codigo: string;
  fecha: string | null;
  proveedorClave: string;
  proveedorNombre: string;
  cuentaClave: string;
  cuentaTexto: string;
  cuentaCodigo: string | null;
  concepto: string | null;
  estado: string;
  moneda: string;
  totalOriginal: number;
  totalUsd: number | null;
  saldoUsd: number | null;
  sinTasa: boolean;
  fraccionContenedor: number;
  asientoId: string | null;
  asientoCodigo: string | null;
  origenHref: string;
};

export type DocPagoGasto = {
  id: string;
  codigo: string;
  fecha: string | null;
  billId: string | null;
  billCodigo: string | null;
  proveedorClave: string;
  proveedorNombre: string;
  cuentaClave: string;
  cuentaTexto: string;
  moneda: string;
  montoOriginal: number;
  montoUsd: number | null;
  sinTasa: boolean;
  fraccionContenedor: number;
  asientoId: string | null;
  asientoCodigo: string | null;
  origenHref: string;
};

export type DocGastoDirecto = {
  id: string;
  codigo: string;
  fecha: string | null;
  proveedorClave: string;
  proveedorNombre: string;
  cuentaClave: string;
  cuentaTexto: string;
  cuentaCodigo: string | null;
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

export type VariacionesGastos = {
  causado: Variacion;
  pagado: Variacion;
  gastoDirecto: Variacion;
  costo: Variacion;
};

export type GrupoGastos = {
  key: string;
  /** Proveedor o cuenta (si es cuenta) con su jerarquía. */
  dimension: DimensionGastos;
  label: string;
  proveedorClave: string | null;
  proveedorNombre: string | null;
  cuentaId: string | null;
  cuentaCodigo: string | null;
  cuentaNombre: string | null;
  tipoCuenta: AcctType | null;
  nivel: number;
  esGrupo: boolean;
  actual: TotalesGastos;
  anterior: TotalesGastos;
  variaciones: VariacionesGastos;
  cxp: DocCxpGasto[];
  pagos: DocPagoGasto[];
  gastosDirectos: DocGastoDirecto[];
  vinculados: DocGastoDirecto[];
};

export type GastosReporte = {
  dimension: DimensionGastos;
  filtros: FiltrosGastos;
  rango: RangoFechas;
  rangoAnterior: RangoFechas;
  grupos: GrupoGastos[];
  totales: TotalesGastos;
  totalesAnterior: TotalesGastos;
  variaciones: VariacionesGastos;
  advertencias: string[];
  notaBase: string;
  notaSinIva: string;
};

export const NOTA_BASE_GASTOS =
  "Causado = CxP vivas (sin anuladas ni borradas) por issue_date. Pagado = órdenes de pago vivas por paid_at. Gasto directo = expenses vivas por occurred_at (día Caracas), excluyendo las vinculadas a CxP para no contar dos veces el mismo costo. Costo = causado + gasto directo no vinculado.";

export const NOTA_SIN_IVA_GASTOS =
  "Las CxP no discriminan IVA en el modelo actual: el total de la CxP se toma como costo y no se fabrica IVA de compras. Los gastos directos se registran por su monto total.";

function variacionesGastos(actual: TotalesGastos, anterior: TotalesGastos): VariacionesGastos {
  return {
    causado: variacion(actual.causadoUsd, anterior.causadoUsd),
    pagado: variacion(actual.pagadoUsd, anterior.pagadoUsd),
    gastoDirecto: variacion(actual.gastoDirectoUsd, anterior.gastoDirectoUsd),
    costo: variacion(actual.costoUsd, anterior.costoUsd),
  };
}

type AcumuladoGastoGrupo = {
  key: string;
  label: string;
  proveedorClave: string | null;
  proveedorNombre: string | null;
  cuentaId: string | null;
  cuentaCodigo: string | null;
  cuentaNombre: string | null;
  tipoCuenta: AcctType | null;
  totales: TotalesGastos;
  cxp: DocCxpGasto[];
  pagos: DocPagoGasto[];
  gastosDirectos: DocGastoDirecto[];
  vinculados: DocGastoDirecto[];
};

type ResultadoRangoGastos = {
  grupos: Map<string, AcumuladoGastoGrupo>;
  totales: TotalesGastos;
};

function claveDeApunte(
  dimension: DimensionGastos,
  claveProveedor: string,
  proveedorNombre: string,
  cuenta: CuentaResuelta,
): { key: string; label: string; cuentaId: string | null; cuentaCodigo: string | null; cuentaNombre: string | null; tipoCuenta: AcctType | null; proveedorClave: string | null; proveedorNombre: string | null } {
  if (dimension === "proveedor") {
    return {
      key: claveProveedor,
      label: proveedorNombre,
      cuentaId: null,
      cuentaCodigo: null,
      cuentaNombre: null,
      tipoCuenta: null,
      proveedorClave: claveProveedor,
      proveedorNombre,
    };
  }
  return {
    key: cuenta.key,
    label: cuenta.nombre,
    cuentaId: cuenta.accountId,
    cuentaCodigo: cuenta.code,
    cuentaNombre: cuenta.nombre,
    tipoCuenta: cuenta.tipo,
    proveedorClave: null,
    proveedorNombre: null,
  };
}

function agregarRangoGastos(
  input: GastosInput,
  ctx: ContextoGastos,
  rango: RangoFechas,
  dimension: DimensionGastos,
  incluirDocs: boolean,
): ResultadoRangoGastos {
  const grupos = new Map<string, AcumuladoGastoGrupo>();
  const totales = totalesGastosVacios();
  const filtroCuenta = crearFiltroCuenta(ctx.filtros.cuenta, input.cuentas ?? []);

  const obtener = (
    info: ReturnType<typeof claveDeApunte>,
  ): AcumuladoGastoGrupo => {
    const prev = grupos.get(info.key);
    if (prev) return prev;
    const nuevo: AcumuladoGastoGrupo = {
      key: info.key,
      label: info.label,
      proveedorClave: info.proveedorClave,
      proveedorNombre: info.proveedorNombre,
      cuentaId: info.cuentaId,
      cuentaCodigo: info.cuentaCodigo,
      cuentaNombre: info.cuentaNombre,
      tipoCuenta: info.tipoCuenta,
      totales: totalesGastosVacios(),
      cxp: [],
      pagos: [],
      gastosDirectos: [],
      vinculados: [],
    };
    grupos.set(info.key, nuevo);
    return nuevo;
  };

  const cuentaPermitida = (res: CuentaResuelta) => !filtroCuenta || filtroCuenta(res);

  // CxP (causado) por issue_date
  for (const b of input.cxp) {
    if (b.deleted_at != null || b.status === "anulada") continue;
    const fecha = diaIso(b.issue_date) ?? diaCaracas(b.created_at) ?? diaIso(b.created_at);
    if (!fecha || fecha < rango.desde || fecha > rango.hasta) continue;
    const prov = resolverProveedor(b.supplier_id, b.supplier_name, ctx.proveedoresPorId);
    if (!pasaFiltroProveedor(ctx.filtros.proveedor, prov.key)) continue;
    const cuenta = resolverCuenta(b.expense_account_id, b.cost_category, ctx.cuentasPorId);
    if (!cuentaPermitida(cuenta)) continue;
    const conts = contenedoresDeCxp(b, ctx.indiceContenedores);
    const fraccion = fraccionEnFiltro(conts, ctx.filtros.contenedor);
    if (ctx.filtros.contenedor && !(fraccion > 0)) continue;
    const usdDoc = usdOrNull(num(b.total_amount), b.currency, b.fx_rate);
    const sinTasa = usdDoc === null;
    const totalUsd = sinTasa ? null : round2(usdDoc * fraccion);
    // El saldo se calcula en moneda del documento y luego se convierte con la tasa.
    const saldoDocUsd = sinTasa
      ? null
      : usdOrNull(Math.max(0, num(b.total_amount) - num(b.paid_amount)), b.currency, b.fx_rate);

    const info = claveDeApunte(dimension, prov.key, prov.nombre, cuenta);
    const g = obtener(info);
    const delta = totalesGastosVacios();
    delta.cxpDocs += 1;
    if (sinTasa) delta.sinTasaCxp += 1;
    else {
      delta.causadoUsd = round2(totalUsd ?? 0);
      delta.costoUsd = round2(totalUsd ?? 0);
    }
    sumarTotalesGastos(g.totales, delta);
    sumarTotalesGastos(totales, delta);

    if (incluirDocs) {
      const asiento = ctx.asientos.cxp.get(b.id) ?? null;
      g.cxp.push({
        id: b.id,
        codigo: b.bill_code,
        fecha,
        proveedorClave: prov.key,
        proveedorNombre: prov.nombre,
        cuentaClave: cuenta.key,
        cuentaTexto: cuenta.nombre,
        cuentaCodigo: cuenta.code,
        concepto: b.concept ?? null,
        estado: b.status,
        moneda: b.currency,
        totalOriginal: round2(num(b.total_amount)),
        totalUsd,
        saldoUsd: saldoDocUsd === null ? null : round2(saldoDocUsd * fraccion),
        sinTasa,
        fraccionContenedor: round2(fraccion * 10000) / 10000,
        asientoId: asiento?.id ?? null,
        asientoCodigo: asiento?.code ?? null,
        origenHref: hrefDocumento("cxp", { id: b.id, codigo: b.bill_code }),
      });
    }
  }

  // Órdenes de pago (pagado) por paid_at
  for (const p of input.pagos) {
    if (p.deleted_at != null) continue;
    const fecha = diaIso(p.paid_at);
    if (!fecha || fecha < rango.desde || fecha > rango.hasta) continue;
    const bill = ctx.billsPorId.get(p.bill_id) ?? null;
    const prov = resolverProveedor(
      p.supplier_id ?? bill?.supplier_id,
      p.supplier_name ?? bill?.supplier_name,
      ctx.proveedoresPorId,
    );
    if (!pasaFiltroProveedor(ctx.filtros.proveedor, prov.key)) continue;
    const cuenta = resolverCuenta(
      bill?.expense_account_id,
      bill?.cost_category,
      ctx.cuentasPorId,
    );
    if (!cuentaPermitida(cuenta)) continue;
    const conts = bill ? contenedoresDeCxp(bill, ctx.indiceContenedores) : [];
    const fraccion = fraccionEnFiltro(conts, ctx.filtros.contenedor);
    if (ctx.filtros.contenedor && !(fraccion > 0)) continue;
    const usdDoc = usdOrNull(num(p.amount), p.currency, p.fx_rate);
    const sinTasa = usdDoc === null;
    const montoUsd = sinTasa ? null : round2(usdDoc * fraccion);

    const info = claveDeApunte(dimension, prov.key, prov.nombre, cuenta);
    const g = obtener(info);
    const delta = totalesGastosVacios();
    delta.pagosDocs += 1;
    if (sinTasa) delta.sinTasaPagos += 1;
    else delta.pagadoUsd = round2(montoUsd ?? 0);
    sumarTotalesGastos(g.totales, delta);
    sumarTotalesGastos(totales, delta);

    if (incluirDocs) {
      const asiento = ctx.asientos.pago.get(p.id) ?? null;
      g.pagos.push({
        id: p.id,
        codigo: p.payment_code,
        fecha,
        billId: bill?.id ?? p.bill_id ?? null,
        billCodigo: bill?.bill_code ?? null,
        proveedorClave: prov.key,
        proveedorNombre: prov.nombre,
        cuentaClave: cuenta.key,
        cuentaTexto: cuenta.nombre,
        moneda: p.currency,
        montoOriginal: round2(num(p.amount)),
        montoUsd,
        sinTasa,
        fraccionContenedor: round2(fraccion * 10000) / 10000,
        asientoId: asiento?.id ?? null,
        asientoCodigo: asiento?.code ?? null,
        origenHref: hrefDocumento("pago_proveedor", { id: p.id, codigo: p.payment_code }),
      });
    }
  }

  // Gastos directos por occurred_at (día Caracas), excluyendo los vinculados a CxP
  for (const exp of input.gastos) {
    if (exp.deleted_at != null) continue;
    const fecha = diaCaracas(exp.occurred_at) ?? diaIso(exp.occurred_at);
    if (!fecha || fecha < rango.desde || fecha > rango.hasta) continue;
    const prov = resolverProveedor(exp.supplier_id, null, ctx.proveedoresPorId);
    if (!pasaFiltroProveedor(ctx.filtros.proveedor, prov.key)) continue;
    const cuenta = resolverCuenta(exp.account_id, exp.category, ctx.cuentasPorId);
    if (!cuentaPermitida(cuenta)) continue;
    const conts = contenedoresDeGasto(exp, ctx.indiceContenedores);
    const fraccion = fraccionEnFiltro(conts, ctx.filtros.contenedor);
    if (ctx.filtros.contenedor && !(fraccion > 0)) continue;
    const vinculado = esGastoVinculadoCxp(exp, ctx.billsConGasto);
    const usdDoc = montoGastoDirectoUsd(exp);
    const sinTasa = usdDoc === null;
    const montoUsd = sinTasa ? null : round2(usdDoc * fraccion);

    const info = claveDeApunte(dimension, prov.key, prov.nombre, cuenta);
    const g = obtener(info);
    const delta = totalesGastosVacios();
    if (vinculado) {
      delta.vinculadosDocs += 1;
      if (sinTasa) delta.sinTasaGastos += 1;
      else {
        delta.vinculadosExcluidosUsd = round2(montoUsd ?? 0);
      }
    } else {
      delta.gastosDocs += 1;
      if (sinTasa) delta.sinTasaGastos += 1;
      else {
        delta.gastoDirectoUsd = round2(montoUsd ?? 0);
        delta.costoUsd = round2(montoUsd ?? 0);
      }
    }
    sumarTotalesGastos(g.totales, delta);
    sumarTotalesGastos(totales, delta);

    if (incluirDocs) {
      const asiento = ctx.asientos.gasto.get(exp.id) ?? null;
      const doc: DocGastoDirecto = {
        id: exp.id,
        codigo: exp.expense_code,
        fecha,
        proveedorClave: prov.key,
        proveedorNombre: prov.nombre,
        cuentaClave: cuenta.key,
        cuentaTexto: cuenta.nombre,
        cuentaCodigo: cuenta.code,
        categoria: exp.category ?? null,
        billingMode: exp.billing_mode ?? null,
        vinculadoCxp: vinculado,
        billId: exp.supplier_bill_id ?? null,
        moneda: exp.currency,
        montoOriginal: round2(num(exp.amount)),
        montoUsd,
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

  for (const g of grupos.values()) {
    g.cxp.sort((a, b) => {
      const fa = a.fecha ?? "";
      const fb = b.fecha ?? "";
      if (fa !== fb) return fa < fb ? 1 : -1;
      return a.codigo.localeCompare(b.codigo);
    });
    g.pagos.sort((a, b) => {
      const fa = a.fecha ?? "";
      const fb = b.fecha ?? "";
      if (fa !== fb) return fa < fb ? 1 : -1;
      return a.codigo.localeCompare(b.codigo);
    });
    g.gastosDirectos.sort((a, b) => {
      const fa = a.fecha ?? "";
      const fb = b.fecha ?? "";
      if (fa !== fb) return fa < fb ? 1 : -1;
      return a.codigo.localeCompare(b.codigo);
    });
    g.vinculados.sort((a, b) => {
      const fa = a.fecha ?? "";
      const fb = b.fecha ?? "";
      if (fa !== fb) return fa < fb ? 1 : -1;
      return a.codigo.localeCompare(b.codigo);
    });
  }

  return { grupos, totales };
}

function advertenciasGastos(
  reporte: Pick<GastosReporte, "totales" | "filtros">,
  dimension: DimensionGastos,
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
      "El filtro por contenedor prorratea cada CxP, pago y gasto por la fracción del contenedor en los embarques.",
    );
  }
  if (reporte.filtros.moneda !== "USD") {
    adv.push(
      `Los importes en USD se convierten a ${reporte.filtros.moneda} con la tasa explícita del reporte; cada documento usa su moneda y tasa guardada.`,
    );
  }
  if (dimension === "cuenta") {
    adv.push(
      "Las cuentas grupo muestran el total con hijas; cada cuenta hoja o sintética muestra su importe directo. Los gastos sin cuenta se agrupan por categoría operativa.",
    );
  }
  return adv;
}

function gruposProveedor(
  input: GastosInput,
  ctx: ContextoGastos,
  actual: ResultadoRangoGastos,
  anterior: ResultadoRangoGastos,
): GrupoGastos[] {
  const claves = new Set<string>([...actual.grupos.keys(), ...anterior.grupos.keys()]);
  const out: GrupoGastos[] = [];
  for (const key of claves) {
    const act = actual.grupos.get(key);
    const ant = anterior.grupos.get(key);
    const tActual = act?.totales ?? totalesGastosVacios();
    const tAnterior = ant?.totales ?? totalesGastosVacios();
    const nombre = act?.label ?? ant?.label ?? key;
    out.push({
      key,
      dimension: "proveedor",
      label: nombre,
      proveedorClave: key,
      proveedorNombre: nombre,
      cuentaId: null,
      cuentaCodigo: null,
      cuentaNombre: null,
      tipoCuenta: null,
      nivel: 0,
      esGrupo: false,
      actual: tActual,
      anterior: tAnterior,
      variaciones: variacionesGastos(tActual, tAnterior),
      cxp: act?.cxp ?? [],
      pagos: act?.pagos ?? [],
      gastosDirectos: act?.gastosDirectos ?? [],
      vinculados: act?.vinculados ?? [],
    });
  }
  out.sort((a, b) => {
    if (b.actual.costoUsd !== a.actual.costoUsd) return b.actual.costoUsd - a.actual.costoUsd;
    return a.label.localeCompare(b.label);
  });
  void input;
  void ctx;
  return out;
}

function gruposCuenta(
  input: GastosInput,
  actual: ResultadoRangoGastos,
  anterior: ResultadoRangoGastos,
): GrupoGastos[] {
  const cuentas = input.cuentas ?? [];
  const cuentasPorCode = new Map(cuentas.map((c) => [c.code, c]));
  const exactos = new Map<string, AcumuladoGastoGrupo>();
  const claves = new Set<string>([...actual.grupos.keys(), ...anterior.grupos.keys()]);
  for (const key of claves) {
    const act = actual.grupos.get(key);
    const ant = anterior.grupos.get(key);
    const base = act ?? ant;
    if (!base) continue;
    exactos.set(key, {
      ...base,
      totales: act?.totales ?? totalesGastosVacios(),
      cxp: act?.cxp ?? [],
      pagos: act?.pagos ?? [],
      gastosDirectos: act?.gastosDirectos ?? [],
      vinculados: act?.vinculados ?? [],
    });
  }
  // Acumulado anterior separado (los docs solo vienen del actual).
  const anteriores = new Map<string, TotalesGastos>();
  for (const key of claves) {
    anteriores.set(key, anterior.grupos.get(key)?.totales ?? totalesGastosVacios());
  }

  // Asegurar cuentas padre presentes en el plan para la jerarquía.
  const nodos = new Map<string, AcumuladoGastoGrupo>();
  for (const [key, g] of exactos) nodos.set(key, g);
  for (const g of [...exactos.values()]) {
    if (!g.cuentaId || !g.cuentaCodigo) continue;
    let code = g.cuentaCodigo;
    const vistos = new Set<string>();
    while (true) {
      const padreCode = parentCode(code);
      if (!padreCode || vistos.has(padreCode)) break;
      vistos.add(padreCode);
      const padre = cuentasPorCode.get(padreCode);
      if (!padre) break;
      if (!nodos.has(padre.id)) {
        nodos.set(padre.id, {
          key: padre.id,
          label: padre.name,
          proveedorClave: null,
          proveedorNombre: null,
          cuentaId: padre.id,
          cuentaCodigo: padre.code,
          cuentaNombre: padre.name,
          tipoCuenta: padre.type,
          totales: totalesGastosVacios(),
          cxp: [],
          pagos: [],
          gastosDirectos: [],
          vinculados: [],
        });
        if (!anteriores.has(padre.id)) anteriores.set(padre.id, totalesGastosVacios());
      }
      code = padre.code;
    }
  }

  // Hijos incluidos por código.
  const porCode = new Map<string, AcumuladoGastoGrupo>();
  for (const g of nodos.values()) {
    if (g.cuentaCodigo) porCode.set(g.cuentaCodigo, g);
  }
  const hijos = new Map<string, AcumuladoGastoGrupo[]>();
  const raices: AcumuladoGastoGrupo[] = [];
  for (const g of nodos.values()) {
    if (g.cuentaCodigo) {
      const pc = parentCode(g.cuentaCodigo);
      const padre = pc ? porCode.get(pc) : undefined;
      if (padre && padre.key !== g.key) {
        const lista = hijos.get(padre.key) ?? [];
        lista.push(g);
        hijos.set(padre.key, lista);
        continue;
      }
    }
    raices.push(g);
  }
  raices.sort((a, b) => {
    if (a.cuentaCodigo && b.cuentaCodigo) return compareCodes(a.cuentaCodigo, b.cuentaCodigo);
    if (a.cuentaCodigo) return -1;
    if (b.cuentaCodigo) return 1;
    return a.label.localeCompare(b.label);
  });
  for (const lista of hijos.values()) {
    lista.sort((a, b) => compareCodes(a.cuentaCodigo ?? "", b.cuentaCodigo ?? ""));
  }

  const salida: GrupoGastos[] = [];
  const visitar = (
    g: AcumuladoGastoGrupo,
  ): { actual: TotalesGastos; anterior: TotalesGastos } => {
    const listaHijos = (hijos.get(g.key) ?? []).sort((a, b) =>
      compareCodes(a.cuentaCodigo ?? "", b.cuentaCodigo ?? ""),
    );
    let actual = g.totales;
    let anterior = anteriores.get(g.key) ?? totalesGastosVacios();
    for (const h of listaHijos) {
      const res = visitar(h);
      actual = { ...actual };
      sumarTotalesGastos(actual, res.actual);
      anterior = { ...anterior };
      sumarTotalesGastos(anterior, res.anterior);
    }
    const esGrupo = listaHijos.length > 0;
    salida.push({
      key: g.key,
      dimension: "cuenta",
      label: g.cuentaCodigo ? `${g.cuentaCodigo} · ${g.cuentaNombre ?? g.label}` : g.label,
      proveedorClave: null,
      proveedorNombre: null,
      cuentaId: g.cuentaId,
      cuentaCodigo: g.cuentaCodigo,
      cuentaNombre: g.cuentaNombre,
      tipoCuenta: g.tipoCuenta,
      nivel: g.cuentaCodigo ? Math.max(0, g.cuentaCodigo.split(".").length - 1) : 0,
      esGrupo,
      actual,
      anterior,
      variaciones: variacionesGastos(actual, anterior),
      // El grupo padre muestra totales con hijas en el resumen, pero solo sus
      // documentos propios: los de las hijas quedan en sus propios grupos para
      // no duplicarlos al aplanar el detalle.
      cxp: [...g.cxp],
      pagos: [...g.pagos],
      gastosDirectos: [...g.gastosDirectos],
      vinculados: [...g.vinculados],
    });
    return { actual, anterior };
  };

  for (const r of raices) visitar(r);
  return salida;
}

function construirReporte(
  dimension: DimensionGastos,
  input: GastosInput,
  ctx: ContextoGastos,
  rango: RangoFechas,
  rangoAnteriorRango: RangoFechas,
): GastosReporte {
  const actual = agregarRangoGastos(input, ctx, rango, dimension, true);
  const anterior = agregarRangoGastos(input, ctx, rangoAnteriorRango, dimension, false);
  const grupos =
    dimension === "proveedor"
      ? gruposProveedor(input, ctx, actual, anterior)
      : gruposCuenta(input, actual, anterior);
  const reporte: GastosReporte = {
    dimension,
    filtros: input.filtros,
    rango,
    rangoAnterior: rangoAnteriorRango,
    grupos,
    totales: actual.totales,
    totalesAnterior: anterior.totales,
    variaciones: variacionesGastos(actual.totales, anterior.totales),
    advertencias: [],
    notaBase: NOTA_BASE_GASTOS,
    notaSinIva: NOTA_SIN_IVA_GASTOS,
  };
  reporte.advertencias = advertenciasGastos(reporte, dimension);
  return reporte;
}

export type DocumentosGastosUnicos = {
  cxp: DocCxpGasto[];
  pagos: DocPagoGasto[];
  gastosDirectos: DocGastoDirecto[];
  vinculados: DocGastoDirecto[];
};

/**
 * Aplana los documentos de todos los grupos deduplicando por tipo e id. Con la
 * jerarquía de cuentas los grupos padre exponen solo sus documentos propios,
 * pero esta pasada protege además pantalla, CSV y PDF ante cualquier solape.
 */
export function documentosUnicosGastos(
  grupos: readonly GrupoGastos[],
): DocumentosGastosUnicos {
  const cxp = new Map<string, DocCxpGasto>();
  const pagos = new Map<string, DocPagoGasto>();
  const gastosDirectos = new Map<string, DocGastoDirecto>();
  const vinculados = new Map<string, DocGastoDirecto>();
  for (const g of grupos) {
    for (const d of g.cxp) if (!cxp.has(d.id)) cxp.set(d.id, d);
    for (const d of g.pagos) if (!pagos.has(d.id)) pagos.set(d.id, d);
    for (const d of g.gastosDirectos) if (!gastosDirectos.has(d.id)) gastosDirectos.set(d.id, d);
    for (const d of g.vinculados) if (!vinculados.has(d.id)) vinculados.set(d.id, d);
  }
  return {
    cxp: [...cxp.values()],
    pagos: [...pagos.values()],
    gastosDirectos: [...gastosDirectos.values()],
    vinculados: [...vinculados.values()],
  };
}

/** Gastos por proveedor (resumen/detalle) con comparativo. */
export function calcularGastosPorProveedor(input: GastosInput): GastosReporte {
  const ctx = prepararContexto(input);
  const rango: RangoFechas = { desde: input.filtros.desde, hasta: input.filtros.hasta };
  const previo = rangoAnterior(rango);
  return construirReporte("proveedor", input, ctx, rango, previo);
}

/** Gastos por cuenta/categoría con jerarquía y misma deduplicación. */
export function calcularGastosPorCuenta(input: GastosInput): GastosReporte {
  const ctx = prepararContexto(input);
  const rango: RangoFechas = { desde: input.filtros.desde, hasta: input.filtros.hasta };
  const previo = rangoAnterior(rango);
  return construirReporte("cuenta", input, ctx, rango, previo);
}

// ── Opciones de filtros ─────────────────────────────────────────

export type OpcionesGastos = {
  proveedores: OpcionFiltro[];
  cuentas: OpcionFiltro[];
  contenedores: OpcionFiltro[];
};

export function opcionesDeGastos(input: GastosInput): OpcionesGastos {
  const ctx = prepararContexto(input);
  const proveedores = new Map<string, string>();
  const cuentas = new Map<string, string>();
  for (const b of input.cxp) {
    if (b.deleted_at != null || b.status === "anulada") continue;
    const p = resolverProveedor(b.supplier_id, b.supplier_name, ctx.proveedoresPorId);
    proveedores.set(p.key, p.nombre);
    const c = resolverCuenta(b.expense_account_id, b.cost_category, ctx.cuentasPorId);
    cuentas.set(c.key, c.code ? `${c.code} · ${c.nombre}` : c.nombre);
  }
  for (const p of input.pagos) {
    if (p.deleted_at != null) continue;
    const bill = ctx.billsPorId.get(p.bill_id) ?? null;
    const pr = resolverProveedor(p.supplier_id ?? bill?.supplier_id, p.supplier_name ?? bill?.supplier_name, ctx.proveedoresPorId);
    proveedores.set(pr.key, pr.nombre);
  }
  for (const g of input.gastos) {
    if (g.deleted_at != null) continue;
    const pr = resolverProveedor(g.supplier_id, null, ctx.proveedoresPorId);
    proveedores.set(pr.key, pr.nombre);
    const c = resolverCuenta(g.account_id, g.category, ctx.cuentasPorId);
    cuentas.set(c.key, c.code ? `${c.code} · ${c.nombre}` : c.nombre);
  }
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
    cuentas: [...cuentas.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    contenedores,
  };
}
