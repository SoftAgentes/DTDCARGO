/**
 * SDD-0749 · Módulo Reportes Fase 2B — motor puro de ventas e ingresos.
 *
 * Un solo cálculo por reporte, consumido por la pantalla, el CSV y el PDF:
 *  - Ventas por cliente (resumen y detalle): base sin IVA, IVA informativo,
 *    cobrado y saldo por cobrar, comparativo por período, clientes fusionados
 *    resueltos y documentos sin tasa aparte.
 *  - Ingresos por cliente: base sin IVA conciliada contra el ingreso del P&L,
 *    con la fila explícita «Sin cliente / no atribuible».
 *  - Ventas por producto/servicio: agrupación por `itemId` del catálogo, grupo
 *    «Sin ítem / descripción libre» y grupo separado «Descuentos»; ignora las
 *    líneas marcador `subtotal` y reconcilia la suma de líneas con `base_amount`.
 *
 * Sin Supabase, sin React y sin `"use client"`. Las fechas de referencia y los
 * importes llegan por argumento para que las pruebas sean determinísticas.
 * La fecha de referencia de la venta es `issued_at ?? created_at` (día ISO),
 * consistente con «Facturado contra cobrado»; se excluyen borradores, anuladas
 * y borradas.
 */

import { ESTADOS_FACTURA_CON_SALDO } from "@/lib/studio/client-account";
import { isCalendarDate } from "@/lib/shared/fechas-caracas";
import { usdOrNull } from "@/lib/shared/fx";
import {
  contenedoresDeEmbarqueAging,
  construirIndiceContenedoresAging,
  filtrosAQuery,
  hrefDocumento,
  parseFiltrosReporte,
  rangoAnterior,
  resolverEmbarquesDeFactura,
  round2,
  variacion,
  type ClienteRow,
  type ContenedorRow,
  type CreditoReferidoRow,
  type EmbarqueRow,
  type FacturaLineaRow,
  type FacturaRow,
  type FiltrosReporte,
  type ItemRow,
  type OpcionFiltro,
  type ReciboRow,
  type ReportePagoRow,
  type RangoFechas,
  type Variacion,
  type AsientoRow,
} from "./types";

// ── Filtros y URLs ──────────────────────────────────────────────

/** Los filtros de ventas comparten la forma de `FiltrosReporte`. */
export type FiltrosVentas = FiltrosReporte;

export function parseFiltrosVentas(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosVentas; errores: string[] } {
  return parseFiltrosReporte(raw, hoy);
}

export function queryFiltrosVentas(f: FiltrosVentas): string {
  return filtrosAQuery(f);
}

export function hrefPdfVentasCliente(f: FiltrosVentas): string {
  return `/studio/reportes/ventas-cliente/pdf?${queryFiltrosVentas(f)}`;
}

export function hrefPdfIngresosCliente(f: FiltrosVentas): string {
  return `/studio/reportes/ingresos-cliente/pdf?${queryFiltrosVentas(f)}`;
}

export function hrefPdfVentasProducto(f: FiltrosVentas, grupo?: string | null): string {
  const sp = new URLSearchParams(queryFiltrosVentas(f));
  if (grupo) sp.set("grupo", grupo);
  return `/studio/reportes/ventas-producto/pdf?${sp.toString()}`;
}

export function hrefDetalleVentasCliente(key: string, f: FiltrosVentas): string {
  const sp = new URLSearchParams(filtrosAQuery({ ...f, cliente: null }));
  return `/studio/reportes/ventas-cliente/${encodeURIComponent(key)}?${sp.toString()}`;
}

export function hrefDetalleVentasProducto(grupo: string, f: FiltrosVentas): string {
  const sp = new URLSearchParams(filtrosAQuery(f));
  return `/studio/reportes/ventas-producto/${encodeURIComponent(grupo)}?${sp.toString()}`;
}

// ── Clientes fusionados ─────────────────────────────────────────

export type ClienteResuelto = {
  /** Shipping Mark vigente normalizado, o `SIN-CLIENTE`. */
  key: string;
  markbox: string | null;
  nombre: string;
};

const SIN_CLIENTE = "SIN-CLIENTE";

function normMarkbox(v: string | null | undefined): string | null {
  const s = (v ?? "").trim().toUpperCase();
  return s || null;
}

export type MapaClientes = {
  resolver: (markbox: string | null | undefined, nombreFallback?: string | null) => ClienteResuelto;
  normalizarFiltro: (raw: string | null | undefined) => string | null;
};

/**
 * Resuelve la cadena de fusión de clientes (`merged_into_client_id`). Las
 * facturas guardan el Shipping Mark del momento: el mapa las agrupa bajo el
 * cliente vigente y sigue cadenas con tope para evitar ciclos.
 */
export function construirMapaClientes(clientes: readonly ClienteRow[]): MapaClientes {
  const porId = new Map(clientes.map((c) => [c.id, c]));
  const porMarkbox = new Map<string, ClienteRow>();
  for (const c of clientes) {
    const m = normMarkbox(c.markbox);
    if (!m) continue;
    const prev = porMarkbox.get(m);
    // Preferir la ficha vigente (sin fusión y sin borrar) si hay duplicados.
    if (!prev || (prev.deleted_at != null || prev.merged_into_client_id) && !c.deleted_at && !c.merged_into_client_id) {
      porMarkbox.set(m, c);
    }
  }

  const porIdFinal = (id: string): ClienteRow | null => {
    let actual = porId.get(id) ?? null;
    const vistos = new Set<string>();
    while (actual && actual.merged_into_client_id && !vistos.has(actual.id)) {
      vistos.add(actual.id);
      const siguiente = porId.get(actual.merged_into_client_id);
      if (!siguiente) break;
      actual = siguiente;
    }
    return actual;
  };

  const resolver = (markbox: string | null | undefined, nombreFallback?: string | null): ClienteResuelto => {
    const normalizado = normMarkbox(markbox);
    const fallback = (nombreFallback ?? "").trim() || null;
    if (!normalizado) {
      return { key: SIN_CLIENTE, markbox: null, nombre: fallback || "Sin cliente" };
    }
    const encontrado = porMarkbox.get(normalizado);
    if (!encontrado) {
      return { key: normalizado, markbox: normalizado, nombre: fallback || normalizado };
    }
    const final = porIdFinal(encontrado.id) ?? encontrado;
    const key = normMarkbox(final.markbox) ?? normalizado;
    const nombre = (final.name ?? "").trim() || fallback || key;
    return { key, markbox: key, nombre };
  };

  const normalizarFiltro = (raw: string | null | undefined): string | null => {
    const normalizado = normMarkbox(raw);
    if (!normalizado) return null;
    if (normalizado === SIN_CLIENTE) return SIN_CLIENTE;
    const encontrado = porMarkbox.get(normalizado);
    if (!encontrado) return normalizado;
    return normMarkbox((porIdFinal(encontrado.id) ?? encontrado).markbox) ?? normalizado;
  };

  return { resolver, normalizarFiltro };
}

export function opcionesDeClientesVentas(
  facturas: readonly FacturaRow[],
  clientes: readonly ClienteRow[],
): OpcionFiltro[] {
  const mapa = construirMapaClientes(clientes);
  const porKey = new Map<string, string>();
  for (const c of clientes) {
    if (c.deleted_at != null) continue;
    const r = mapa.resolver(c.markbox, c.name);
    porKey.set(r.key, r.nombre);
  }
  for (const f of facturas) {
    if (f.deleted_at != null) continue;
    const r = mapa.resolver(f.client_markbox, f.client_name);
    if (!porKey.has(r.key) || porKey.get(r.key) === r.key) porKey.set(r.key, r.nombre);
  }
  return [...porKey.entries()]
    .map(([value, nombre]) => ({
      value,
      label: nombre && nombre.toUpperCase() !== value ? `${nombre} · ${value}` : value,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

// ── Base común de ventas ────────────────────────────────────────

export type CatalogoItemRow = {
  id: string;
  code?: string | null;
  name?: string | null;
  kind?: string | null;
  unit?: string | null;
  account_id?: string | null;
  deactivated_at?: string | null;
};

export type VentasInput = {
  filtros: FiltrosVentas;
  facturas: readonly FacturaRow[];
  recibos: readonly ReciboRow[];
  referidos?: readonly CreditoReferidoRow[];
  reportesPago?: readonly ReportePagoRow[];
  vinculosReporteRecibo?: readonly string[];
  clientes?: readonly ClienteRow[];
  embarques?: readonly EmbarqueRow[];
  items?: readonly ItemRow[];
  contenedores?: readonly ContenedorRow[];
  asientos?: readonly AsientoRow[];
};

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function txt(v: unknown): string {
  return v == null ? "" : String(v);
}

/** Día de referencia de la factura, coherente con «Facturado contra cobrado». */
export function fechaRefFactura(f: Pick<FacturaRow, "issued_at" | "created_at">): string | null {
  const raw = f.issued_at || f.created_at || null;
  if (!raw) return null;
  const dia = String(raw).slice(0, 10);
  return isCalendarDate(dia) ? dia : null;
}

export function facturaCuentaParaVentas(f: Pick<FacturaRow, "deleted_at" | "status">): boolean {
  if (f.deleted_at != null) return false;
  return (ESTADOS_FACTURA_CON_SALDO as readonly string[]).includes(f.status);
}

type RefAsiento = { id: string | null; code: string | null };

function indexarAsientosVentas(rows: readonly AsientoRow[] | undefined): {
  factura: Map<string, RefAsiento>;
  recibo: Map<string, RefAsiento>;
} {
  const factura = new Map<string, RefAsiento>();
  const recibo = new Map<string, RefAsiento>();
  const ordenados = [...(rows ?? [])]
    .filter((a) => a.deleted_at == null && (a.status == null || a.status === "asentado"))
    .sort((a, b) => a.id.localeCompare(b.id));
  for (const a of ordenados) {
    const ref = { id: a.id, code: a.entry_code ?? null };
    if (a.invoice_id && !factura.has(a.invoice_id)) factura.set(a.invoice_id, ref);
    if (a.receipt_id && !recibo.has(a.receipt_id)) recibo.set(a.receipt_id, ref);
  }
  return { factura, recibo };
}

type FraccionFactura = {
  fraccion: number;
  contenedores: { id: string; ref: string; fraccion: number }[];
};

function resolverContenedoresDeFactura(
  f: FacturaRow,
  filtros: FiltrosVentas,
  embarquesVivos: ReadonlyMap<string, EmbarqueRow>,
  embarquesPorCodigo: ReadonlyMap<string, EmbarqueRow[]>,
  indice: ReadonlyMap<string, { id: string; ref: string; shipments: Map<string, number> }>,
): FraccionFactura {
  const allocs = resolverEmbarquesDeFactura(f, embarquesVivos, embarquesPorCodigo);
  const porCont = new Map<string, { id: string; ref: string; fraccion: number }>();
  for (const a of allocs) {
    for (const c of contenedoresDeEmbarqueAging(a.shipment.id, indice)) {
      const aporte = a.peso * c.fraccion;
      const prev = porCont.get(c.id);
      if (prev) prev.fraccion += aporte;
      else porCont.set(c.id, { id: c.id, ref: c.ref, fraccion: aporte });
    }
  }
  const contenedores = [...porCont.values()]
    .map((c) => ({ ...c, fraccion: round2(c.fraccion * 10000) / 10000 }))
    .filter((c) => c.fraccion > 0)
    .sort((a, b) => a.ref.localeCompare(b.ref) || a.id.localeCompare(b.id));
  if (!filtros.contenedor) return { fraccion: 1, contenedores };
  return {
    fraccion: porCont.get(filtros.contenedor)?.fraccion ?? 0,
    contenedores,
  };
}

type ContextoVentas = {
  filtros: FiltrosVentas;
  clienteFiltro: string | null;
  mapaClientes: MapaClientes;
  embarquesVivos: Map<string, EmbarqueRow>;
  embarquesPorCodigo: Map<string, EmbarqueRow[]>;
  indiceContenedores: Map<string, { id: string; ref: string; shipments: Map<string, number> }>;
  asientos: ReturnType<typeof indexarAsientosVentas>;
  recibosPorFactura: Map<string, ReciboRow[]>;
  creditosPorFactura: Map<string, number>;
  reportesLegadoPorFactura: Map<string, number>;
};

function prepararContexto(input: VentasInput): ContextoVentas {
  const filtros = input.filtros;
  const mapaClientes = construirMapaClientes(input.clientes ?? []);
  const embarquesVivos = new Map(
    (input.embarques ?? []).filter((s) => s.deleted_at == null).map((s) => [s.id, s]),
  );
  const embarquesPorCodigo = new Map<string, EmbarqueRow[]>();
  for (const s of embarquesVivos.values()) {
    const arr = embarquesPorCodigo.get(s.code) ?? [];
    arr.push(s);
    embarquesPorCodigo.set(s.code, arr);
  }
  const indiceContenedores = construirIndiceContenedoresAging(
    input.contenedores ?? [],
    input.items ?? [],
  );
  const recibosConReporte = new Set<string>(input.vinculosReporteRecibo ?? []);
  const recibosPorFactura = new Map<string, ReciboRow[]>();
  for (const r of input.recibos) {
    if (r.deleted_at != null || !r.invoice_id) continue;
    const arr = recibosPorFactura.get(r.invoice_id) ?? [];
    arr.push(r);
    recibosPorFactura.set(r.invoice_id, arr);
    if (r.payment_report_id) recibosConReporte.add(r.payment_report_id);
  }
  const creditosPorFactura = new Map<string, number>();
  for (const c of input.referidos ?? []) {
    if (c.deleted_at != null || c.status !== "aplicado" || !c.applied_invoice_id) continue;
    const monto = num(c.reward_usd);
    if (!(monto > 0)) continue;
    creditosPorFactura.set(c.applied_invoice_id, round2((creditosPorFactura.get(c.applied_invoice_id) ?? 0) + monto));
  }
  const reportesLegadoPorFactura = new Map<string, number>();
  for (const r of input.reportesPago ?? []) {
    if (r.deleted_at != null || r.status !== "confirmado") continue;
    if (recibosConReporte.has(r.id)) continue;
    const monto = num(r.amount);
    if (!(monto > 0)) continue;
    // Se convierte abajo con la moneda/tasa del documento de factura.
    reportesLegadoPorFactura.set(
      r.invoice_id,
      round2((reportesLegadoPorFactura.get(r.invoice_id) ?? 0) + monto),
    );
  }
  return {
    filtros,
    clienteFiltro: mapaClientes.normalizarFiltro(filtros.cliente),
    mapaClientes,
    embarquesVivos,
    embarquesPorCodigo,
    indiceContenedores,
    asientos: indexarAsientosVentas(input.asientos),
    recibosPorFactura,
    creditosPorFactura,
    reportesLegadoPorFactura,
  };
}

// ── Ventas por cliente ──────────────────────────────────────────

export type TotalesVentas = {
  facturadoBaseUsd: number;
  ivaUsd: number;
  totalFacturadoUsd: number;
  cobradoUsd: number;
  saldoUsd: number;
  facturas: number;
  sinTasa: number;
  recibos: number;
  recibosSinTasa: number;
  creditosUsd: number;
  reportesLegadoUsd: number;
};

export function totalesVentasVacios(): TotalesVentas {
  return {
    facturadoBaseUsd: 0,
    ivaUsd: 0,
    totalFacturadoUsd: 0,
    cobradoUsd: 0,
    saldoUsd: 0,
    facturas: 0,
    sinTasa: 0,
    recibos: 0,
    recibosSinTasa: 0,
    creditosUsd: 0,
    reportesLegadoUsd: 0,
  };
}

export type ReciboVentaDetalle = {
  id: string;
  codigo: string;
  fecha: string | null;
  moneda: string;
  montoOriginal: number;
  montoUsd: number | null;
  sinTasa: boolean;
  asientoId: string | null;
  asientoCodigo: string | null;
  origenHref: string;
};

export type DocumentoVenta = {
  facturaId: string;
  codigo: string;
  fecha: string | null;
  estado: string;
  clienteKey: string;
  clienteNombre: string;
  monedaOriginal: string;
  baseOriginal: number;
  ivaOriginal: number;
  totalOriginal: number;
  baseUsd: number | null;
  ivaUsd: number | null;
  totalUsd: number | null;
  cobradoUsd: number;
  saldoUsd: number;
  creditosUsd: number;
  reportesLegadoUsd: number;
  sinTasa: boolean;
  fraccionContenedor: number;
  contenedores: { id: string; ref: string; fraccion: number }[];
  recibos: ReciboVentaDetalle[];
  asientoId: string | null;
  asientoCodigo: string | null;
  origenHref: string;
};

export type VariacionesVentas = {
  facturadoBase: Variacion;
  iva: Variacion;
  totalFacturado: Variacion;
  cobrado: Variacion;
  saldo: Variacion;
};

export function variacionesVentas(actual: TotalesVentas, anterior: TotalesVentas): VariacionesVentas {
  return {
    facturadoBase: variacion(actual.facturadoBaseUsd, anterior.facturadoBaseUsd),
    iva: variacion(actual.ivaUsd, anterior.ivaUsd),
    totalFacturado: variacion(actual.totalFacturadoUsd, anterior.totalFacturadoUsd),
    cobrado: variacion(actual.cobradoUsd, anterior.cobradoUsd),
    saldo: variacion(actual.saldoUsd, anterior.saldoUsd),
  };
}

export type GrupoVentasCliente = {
  key: string;
  markbox: string | null;
  nombre: string;
  actual: TotalesVentas;
  anterior: TotalesVentas;
  variaciones: VariacionesVentas;
  documentos: DocumentoVenta[];
};

export type VentasPorClienteReporte = {
  filtros: FiltrosVentas;
  rango: RangoFechas;
  rangoAnterior: RangoFechas;
  grupos: GrupoVentasCliente[];
  totales: TotalesVentas;
  totalesAnterior: TotalesVentas;
  variaciones: VariacionesVentas;
  advertencias: string[];
  notaBase: string;
};

type AcumuladoGrupo = {
  key: string;
  markbox: string | null;
  nombre: string;
  totales: TotalesVentas;
  documentos: DocumentoVenta[];
};

function sumarTotales(dest: TotalesVentas, src: TotalesVentas): void {
  dest.facturadoBaseUsd = round2(dest.facturadoBaseUsd + src.facturadoBaseUsd);
  dest.ivaUsd = round2(dest.ivaUsd + src.ivaUsd);
  dest.totalFacturadoUsd = round2(dest.totalFacturadoUsd + src.totalFacturadoUsd);
  dest.cobradoUsd = round2(dest.cobradoUsd + src.cobradoUsd);
  dest.saldoUsd = round2(dest.saldoUsd + src.saldoUsd);
  dest.facturas += src.facturas;
  dest.sinTasa += src.sinTasa;
  dest.recibos += src.recibos;
  dest.recibosSinTasa += src.recibosSinTasa;
  dest.creditosUsd = round2(dest.creditosUsd + src.creditosUsd);
  dest.reportesLegadoUsd = round2(dest.reportesLegadoUsd + src.reportesLegadoUsd);
}

type OpcionesRangoVenta = { incluirDocumentos: boolean };

function agregarRangoVentas(
  input: VentasInput,
  ctx: ContextoVentas,
  rango: RangoFechas,
  opts: OpcionesRangoVenta,
): Map<string, AcumuladoGrupo> {
  const grupos = new Map<string, AcumuladoGrupo>();
  const obtener = (cliente: ClienteResuelto): AcumuladoGrupo => {
    const prev = grupos.get(cliente.key);
    if (prev) return prev;
    const nuevo: AcumuladoGrupo = {
      key: cliente.key,
      markbox: cliente.markbox,
      nombre: cliente.nombre,
      totales: totalesVentasVacios(),
      documentos: [],
    };
    grupos.set(cliente.key, nuevo);
    return nuevo;
  };

  for (const f of input.facturas) {
    if (!facturaCuentaParaVentas(f)) continue;
    const fecha = fechaRefFactura(f);
    if (!fecha || fecha < rango.desde || fecha > rango.hasta) continue;
    const cliente = ctx.mapaClientes.resolver(f.client_markbox, f.client_name);
    if (ctx.clienteFiltro && cliente.key !== ctx.clienteFiltro) continue;
    const cont = resolverContenedoresDeFactura(
      f,
      ctx.filtros,
      ctx.embarquesVivos,
      ctx.embarquesPorCodigo,
      ctx.indiceContenedores,
    );
    if (ctx.filtros.contenedor && !(cont.fraccion > 0)) continue;
    const fraccion = ctx.filtros.contenedor ? cont.fraccion : 1;
    const grupo = obtener(cliente);

    const baseOriginal = num(f.base_amount);
    const ivaOriginal = num(f.iva_amount);
    const totalOriginal = num(f.total_amount);
    const baseUsdDoc = usdOrNull(baseOriginal, f.currency, f.fx_rate);
    const ivaUsdDoc = usdOrNull(ivaOriginal, f.currency, f.fx_rate);
    const totalUsdDoc = usdOrNull(totalOriginal, f.currency, f.fx_rate);
    const sinTasa = baseUsdDoc === null || totalUsdDoc === null;

    const recibos = ctx.recibosPorFactura.get(f.id) ?? [];
    const recibosDetalle: ReciboVentaDetalle[] = [];
    let cobradoRecibosUsd = 0;
    let recibosSinTasa = 0;
    for (const r of recibos) {
      const montoUsd = usdOrNull(num(r.amount), r.currency, r.fx_rate);
      const asiento = ctx.asientos.recibo.get(r.id) ?? null;
      recibosDetalle.push({
        id: r.id,
        codigo: r.receipt_code,
        fecha: r.received_at ? String(r.received_at).slice(0, 10) : null,
        moneda: r.currency,
        montoOriginal: round2(num(r.amount)),
        montoUsd,
        sinTasa: montoUsd === null,
        asientoId: asiento?.id ?? null,
        asientoCodigo: asiento?.code ?? null,
        origenHref: hrefDocumento("recibo", { id: r.id, codigo: r.receipt_code }),
      });
      if (montoUsd === null) recibosSinTasa += 1;
      else cobradoRecibosUsd = round2(cobradoRecibosUsd + montoUsd * fraccion);
    }
    const creditosOriginal = ctx.creditosPorFactura.get(f.id) ?? 0;
    const creditosUsd = round2(creditosOriginal * fraccion);
    const legadoOriginal = ctx.reportesLegadoPorFactura.get(f.id) ?? 0;
    const legadoUsdDoc = legadoOriginal > 0
      ? usdOrNull(legadoOriginal, f.currency, f.fx_rate)
      : 0;
    const reportesLegadoUsd = round2((legadoUsdDoc ?? 0) * fraccion);

    let baseUsdAtribuida: number | null = null;
    let ivaUsdAtribuida: number | null = null;
    let totalUsdAtribuida: number | null = null;
    let cobradoUsd = 0;
    let saldoUsd = 0;
    if (!sinTasa) {
      baseUsdAtribuida = round2((baseUsdDoc ?? 0) * fraccion);
      ivaUsdAtribuida = round2((ivaUsdDoc ?? 0) * fraccion);
      totalUsdAtribuida = round2((totalUsdDoc ?? 0) * fraccion);
      cobradoUsd = round2(cobradoRecibosUsd + creditosUsd + reportesLegadoUsd);
      saldoUsd = round2(Math.max(0, totalUsdAtribuida - cobradoUsd));
      grupo.totales.facturadoBaseUsd = round2(grupo.totales.facturadoBaseUsd + baseUsdAtribuida);
      grupo.totales.ivaUsd = round2(grupo.totales.ivaUsd + ivaUsdAtribuida);
      grupo.totales.totalFacturadoUsd = round2(grupo.totales.totalFacturadoUsd + totalUsdAtribuida);
      grupo.totales.cobradoUsd = round2(grupo.totales.cobradoUsd + cobradoUsd);
      grupo.totales.saldoUsd = round2(grupo.totales.saldoUsd + saldoUsd);
      grupo.totales.creditosUsd = round2(grupo.totales.creditosUsd + creditosUsd);
      grupo.totales.reportesLegadoUsd = round2(grupo.totales.reportesLegadoUsd + reportesLegadoUsd);
    }
    grupo.totales.facturas += 1;
    if (sinTasa) grupo.totales.sinTasa += 1;
    grupo.totales.recibos += recibos.length;
    grupo.totales.recibosSinTasa += recibosSinTasa;

    if (opts.incluirDocumentos) {
      const asiento = ctx.asientos.factura.get(f.id) ?? null;
      grupo.documentos.push({
        facturaId: f.id,
        codigo: f.invoice_code,
        fecha,
        estado: f.status,
        clienteKey: cliente.key,
        clienteNombre: cliente.nombre,
        monedaOriginal: f.currency,
        baseOriginal: round2(baseOriginal),
        ivaOriginal: round2(ivaOriginal),
        totalOriginal: round2(totalOriginal),
        baseUsd: baseUsdAtribuida,
        ivaUsd: ivaUsdAtribuida,
        totalUsd: totalUsdAtribuida,
        cobradoUsd,
        saldoUsd,
        creditosUsd,
        reportesLegadoUsd,
        sinTasa,
        fraccionContenedor: round2(fraccion * 10000) / 10000,
        contenedores: cont.contenedores,
        recibos: recibosDetalle,
        asientoId: asiento?.id ?? null,
        asientoCodigo: asiento?.code ?? null,
        origenHref: hrefDocumento("factura", { id: f.id, codigo: f.invoice_code }),
      });
    }
  }

  for (const g of grupos.values()) {
    g.documentos.sort((a, b) => {
      const fa = a.fecha ?? "";
      const fb = b.fecha ?? "";
      if (fa !== fb) return fa < fb ? 1 : -1;
      return a.codigo.localeCompare(b.codigo);
    });
  }
  return grupos;
}

function advertenciasVentasCliente(
  resultado: Pick<VentasPorClienteReporte, "totales" | "totalesAnterior" | "filtros">,
): string[] {
  const adv: string[] = [];
  if (resultado.totales.sinTasa > 0) {
    adv.push(
      `${resultado.totales.sinTasa} factura${resultado.totales.sinTasa === 1 ? "" : "s"} sin tasa quedaron fuera de los totales en USD.`,
    );
  }
  if (resultado.totales.recibosSinTasa > 0) {
    adv.push(
      `${resultado.totales.recibosSinTasa} recibo${resultado.totales.recibosSinTasa === 1 ? "" : "s"} sin tasa quedaron fuera del cobrado en USD.`,
    );
  }
  if (resultado.filtros.contenedor) {
    adv.push(
      "El filtro por contenedor prorratea cada factura y sus cobros por la fracción del contenedor en los embarques, igual que el P&L por contenedor (Fase 1).",
    );
  }
  if (resultado.filtros.moneda !== "USD") {
    adv.push(
      `Los importes en USD se convierten a ${resultado.filtros.moneda} con la tasa explícita del reporte; la base de cada documento usa su propia moneda y tasa guardada.`,
    );
  }
  return adv;
}

export const NOTA_BASE_VENTAS_CLIENTE =
  "Facturado = base sin IVA de facturas emitidas, parciales, pagadas o vencidas (sin borradores, anuladas ni borradas), por fecha de referencia issued_at ?? created_at. El IVA es informativo y no forma parte del ingreso. Cobrado = recibos vivos, créditos de referido aplicados y reportes de pago legados de esas facturas; saldo por cobrar = total con IVA − cobrado (nunca negativo).";

/**
 * Ventas por cliente con comparativo contra el período anterior de igual
 * duración. Resuelve clientes fusionados y separa documentos sin tasa.
 */
export function calcularVentasPorCliente(input: VentasInput): VentasPorClienteReporte {
  const filtros = input.filtros;
  const rango: RangoFechas = { desde: filtros.desde, hasta: filtros.hasta };
  const previo = rangoAnterior(rango);
  const ctx = prepararContexto(input);
  const actuales = agregarRangoVentas(input, ctx, rango, { incluirDocumentos: true });
  const anteriores = agregarRangoVentas(input, ctx, previo, { incluirDocumentos: false });

  const claves = new Set<string>([...actuales.keys(), ...anteriores.keys()]);
  const grupos: GrupoVentasCliente[] = [...claves].map((key) => {
    const act = actuales.get(key);
    const ant = anteriores.get(key);
    const actual = act?.totales ?? totalesVentasVacios();
    const anterior = ant?.totales ?? totalesVentasVacios();
    return {
      key,
      markbox: act?.markbox ?? ant?.markbox ?? (key === SIN_CLIENTE ? null : key),
      nombre: act?.nombre ?? ant?.nombre ?? key,
      actual,
      anterior,
      variaciones: variacionesVentas(actual, anterior),
      documentos: act?.documentos ?? [],
    };
  });
  grupos.sort((a, b) => {
    if (b.actual.facturadoBaseUsd !== a.actual.facturadoBaseUsd) {
      return b.actual.facturadoBaseUsd - a.actual.facturadoBaseUsd;
    }
    return a.nombre.localeCompare(b.nombre);
  });

  const totales = totalesVentasVacios();
  const totalesAnterior = totalesVentasVacios();
  for (const g of grupos) {
    sumarTotales(totales, g.actual);
    sumarTotales(totalesAnterior, g.anterior);
  }

  const resultado: VentasPorClienteReporte = {
    filtros,
    rango,
    rangoAnterior: previo,
    grupos,
    totales,
    totalesAnterior,
    variaciones: variacionesVentas(totales, totalesAnterior),
    advertencias: [],
    notaBase: NOTA_BASE_VENTAS_CLIENTE,
  };
  resultado.advertencias = advertenciasVentasCliente(resultado);
  return resultado;
}

// ── Ingresos por cliente ────────────────────────────────────────

export type IngresosPorClienteInput = VentasInput & {
  /** Ingreso de cuentas tipo I del P&L del mayor, en USD, período actual. */
  ingresoPnlUsd: number;
  /** Ingreso de cuentas tipo I del P&L del mayor, período anterior. */
  ingresoPnlAnteriorUsd: number;
};

export type FilaIngresoCliente = {
  key: string;
  markbox: string | null;
  nombre: string;
  facturadoBaseUsd: number;
  facturadoBaseAnteriorUsd: number;
  variacion: Variacion;
  facturas: number;
  sinTasa: number;
};

export type IngresosPorClienteReporte = {
  filtros: FiltrosVentas;
  rango: RangoFechas;
  rangoAnterior: RangoFechas;
  grupos: FilaIngresoCliente[];
  totalAtribuidoUsd: number;
  totalAtribuidoAnteriorUsd: number;
  variacionAtribuido: Variacion;
  ingresoPnlUsd: number;
  ingresoPnlAnteriorUsd: number;
  variacionPnl: Variacion;
  /** null cuando `conciliado` es false (con filtros no aplica conciliación global). */
  sinClienteUsd: number | null;
  sinClienteAnteriorUsd: number | null;
  /** true solo sin filtro de cliente ni contenedor (se compara contra todo el P&L). */
  conciliado: boolean;
  totalConciliadoUsd: number | null;
  diferenciaUsd: number | null;
  advertencias: string[];
  notaBase: string;
};

export const ETIQUETA_SIN_CLIENTE = "Sin cliente / no atribuible";

/**
 * Ingresos por cliente: reutiliza el motor de ventas (base sin IVA) y concilia
 * contra el ingreso del P&L. La diferencia positiva se muestra como «Sin
 * cliente / no atribuible» (asientos manuales u otros ingresos).
 */
export function calcularIngresosPorCliente(input: IngresosPorClienteInput): IngresosPorClienteReporte {
  const ventas = calcularVentasPorCliente(input);
  const grupos: FilaIngresoCliente[] = ventas.grupos.map((g) => ({
    key: g.key,
    markbox: g.markbox,
    nombre: g.nombre,
    facturadoBaseUsd: g.actual.facturadoBaseUsd,
    facturadoBaseAnteriorUsd: g.anterior.facturadoBaseUsd,
    variacion: variacion(g.actual.facturadoBaseUsd, g.anterior.facturadoBaseUsd),
    facturas: g.actual.facturas,
    sinTasa: g.actual.sinTasa,
  }));
  grupos.sort((a, b) => {
    if (b.facturadoBaseUsd !== a.facturadoBaseUsd) return b.facturadoBaseUsd - a.facturadoBaseUsd;
    return a.nombre.localeCompare(b.nombre);
  });

  const conciliado = !input.filtros.cliente && !input.filtros.contenedor;
  const totalAtribuidoUsd = ventas.totales.facturadoBaseUsd;
  const totalAtribuidoAnteriorUsd = ventas.totalesAnterior.facturadoBaseUsd;
  const ingresoPnlUsd = round2(input.ingresoPnlUsd);
  const ingresoPnlAnteriorUsd = round2(input.ingresoPnlAnteriorUsd);

  const sinClienteUsd = conciliado
    ? round2(Math.max(0, ingresoPnlUsd - totalAtribuidoUsd))
    : null;
  const sinClienteAnteriorUsd = conciliado
    ? round2(Math.max(0, ingresoPnlAnteriorUsd - totalAtribuidoAnteriorUsd))
    : null;
  const totalConciliadoUsd = conciliado
    ? round2(totalAtribuidoUsd + (sinClienteUsd ?? 0))
    : null;
  const diferenciaUsd = conciliado
    ? round2(ingresoPnlUsd - (totalConciliadoUsd ?? 0))
    : null;

  const advertencias: string[] = [];
  if (!conciliado) {
    advertencias.push(
      "La conciliación contra el ingreso del P&L no aplica con filtros activos de cliente o contenedor; las cifras mostradas son del subconjunto seleccionado y no se comparan contra el ingreso global del P&L.",
    );
  } else {
    const diferencia = diferenciaUsd ?? 0;
    const sinCliente = sinClienteUsd ?? 0;
    if (Math.abs(diferencia) > 0.01) {
      if (ingresoPnlUsd === 0 && totalAtribuidoUsd > 0) {
        advertencias.push(
          "El ingreso del P&L (mayor) está en cero o incompleto mientras hay facturas del período; la diferencia no se asigna a clientes. Revisa el control del ingreso oficial en el estado de resultados.",
        );
      } else {
        advertencias.push(
          `Lo facturado por cliente supera el ingreso del P&L del mayor en ${Math.abs(diferencia).toFixed(2)} USD; revisa el mayor o la base documento contra mayor.`,
        );
      }
    }
    if (sinCliente > 0.004) {
      advertencias.push(
        `Hay ${sinCliente.toFixed(2)} USD de ingreso del P&L sin cliente atribuible (asientos manuales u otros ingresos).`,
      );
    }
  }
  if (ventas.totales.sinTasa > 0) {
    advertencias.push(
      `${ventas.totales.sinTasa} factura${ventas.totales.sinTasa === 1 ? "" : "s"} sin tasa quedaron fuera de la base por cliente en USD.`,
    );
  }

  return {
    filtros: input.filtros,
    rango: ventas.rango,
    rangoAnterior: ventas.rangoAnterior,
    grupos,
    totalAtribuidoUsd,
    totalAtribuidoAnteriorUsd,
    variacionAtribuido: variacion(totalAtribuidoUsd, totalAtribuidoAnteriorUsd),
    ingresoPnlUsd,
    ingresoPnlAnteriorUsd,
    variacionPnl: variacion(ingresoPnlUsd, ingresoPnlAnteriorUsd),
    sinClienteUsd,
    sinClienteAnteriorUsd,
    conciliado,
    totalConciliadoUsd,
    diferenciaUsd,
    advertencias,
    notaBase:
      "Ingresos = base sin IVA por cliente (misma base y fecha de las ventas) conciliada contra el ingreso de cuentas tipo I del P&L del mayor en USD. La diferencia positiva se muestra como «Sin cliente / no atribuible».",
  };
}

// ── Ventas por producto/servicio ────────────────────────────────

export type VentasProductoInput = VentasInput & {
  catalogo?: readonly CatalogoItemRow[];
};

export type TotalesProducto = {
  cantidad: number;
  baseUsd: number;
  lineas: number;
  facturas: number;
  sinTasa: number;
};

export type LineaVentaProducto = {
  facturaId: string;
  facturaCodigo: string;
  fecha: string | null;
  clienteKey: string;
  clienteNombre: string;
  desc: string;
  itemId: string | null;
  itemCodigo: string | null;
  itemNombre: string | null;
  unit: string | null;
  qty: number;
  unitPrice: number;
  esDescuento: boolean;
  moneda: string;
  montoOriginal: number;
  montoUsd: number | null;
  fraccionContenedor: number;
  montoAtribuidoUsd: number | null;
  sinTasa: boolean;
  asientoId: string | null;
  asientoCodigo: string | null;
  facturaHref: string;
};

export type GrupoVentasProducto = {
  key: string;
  tipo: "item" | "sin_item" | "descuento";
  itemId: string | null;
  codigo: string | null;
  nombre: string;
  actual: TotalesProducto;
  anterior: TotalesProducto;
  variaciones: { base: Variacion; cantidad: Variacion };
  lineas: LineaVentaProducto[];
};

export type VentasPorProductoReporte = {
  filtros: FiltrosVentas;
  rango: RangoFechas;
  rangoAnterior: RangoFechas;
  grupos: GrupoVentasProducto[];
  totales: TotalesProducto;
  totalesAnterior: TotalesProducto;
  variaciones: { base: Variacion; cantidad: Variacion };
  /** Suma de líneas (incluye descuentos) en USD del período actual. */
  sumaLineasUsd: number;
  /** Base facturada de las mismas facturas en USD. */
  baseFacturasUsd: number;
  /** base_amount − suma de líneas; se explica si no es cero. */
  diferenciaReconciliacionUsd: number;
  /** Líneas con marca de cierre `subtotal` que se contaron una sola vez. */
  lineasConMarcaSubtotal: number;
  lineasSinItem: number;
  lineasDescuento: number;
  conciliado: boolean;
  advertencias: string[];
  notaBase: string;
};

export const GRUPO_SIN_ITEM = "sin-item";
export const GRUPO_DESCUENTO = "descuento";
export const ETIQUETA_SIN_ITEM = "Sin ítem / descripción libre";
export const ETIQUETA_DESCUENTO = "Descuentos";

function totalesProductoVacios(): TotalesProducto {
  return { cantidad: 0, baseUsd: 0, lineas: 0, facturas: 0, sinTasa: 0 };
}

function sumarTotalesProducto(dest: TotalesProducto, src: TotalesProducto): void {
  dest.cantidad = round2(dest.cantidad + src.cantidad);
  dest.baseUsd = round2(dest.baseUsd + src.baseUsd);
  dest.lineas += src.lineas;
  dest.facturas += src.facturas;
  dest.sinTasa += src.sinTasa;
}

type AcumuladoProducto = {
  key: string;
  tipo: GrupoVentasProducto["tipo"];
  itemId: string | null;
  codigo: string | null;
  nombre: string;
  totales: TotalesProducto;
  facturas: Set<string>;
  lineas: LineaVentaProducto[];
};

type ResultadoRangoProducto = {
  grupos: Map<string, AcumuladoProducto>;
  sumaLineasUsd: number;
  baseFacturasUsd: number;
  lineasConMarcaSubtotal: number;
  lineasSinItem: number;
  lineasDescuento: number;
};

function agregarRangoProducto(
  input: VentasProductoInput,
  ctx: ContextoVentas,
  rango: RangoFechas,
  incluirLineas: boolean,
): ResultadoRangoProducto {
  const grupos = new Map<string, AcumuladoProducto>();
  const catalogo = new Map((input.catalogo ?? []).map((c) => [c.id, c]));
  let sumaLineasUsd = 0;
  let baseFacturasUsd = 0;
  let lineasConMarcaSubtotal = 0;
  let lineasSinItem = 0;
  let lineasDescuento = 0;

  const obtener = (
    key: string,
    tipo: GrupoVentasProducto["tipo"],
    itemId: string | null,
    codigo: string | null,
    nombre: string,
  ): AcumuladoProducto => {
    const prev = grupos.get(key);
    if (prev) return prev;
    const nuevo: AcumuladoProducto = {
      key,
      tipo,
      itemId,
      codigo,
      nombre,
      totales: totalesProductoVacios(),
      facturas: new Set<string>(),
      lineas: [],
    };
    grupos.set(key, nuevo);
    return nuevo;
  };

  for (const f of input.facturas) {
    if (!facturaCuentaParaVentas(f)) continue;
    const fecha = fechaRefFactura(f);
    if (!fecha || fecha < rango.desde || fecha > rango.hasta) continue;
    const cliente = ctx.mapaClientes.resolver(f.client_markbox, f.client_name);
    if (ctx.clienteFiltro && cliente.key !== ctx.clienteFiltro) continue;
    const cont = resolverContenedoresDeFactura(
      f,
      ctx.filtros,
      ctx.embarquesVivos,
      ctx.embarquesPorCodigo,
      ctx.indiceContenedores,
    );
    if (ctx.filtros.contenedor && !(cont.fraccion > 0)) continue;
    const fraccion = ctx.filtros.contenedor ? cont.fraccion : 1;
    const sinTasaFactura = usdOrNull(num(f.base_amount), f.currency, f.fx_rate) === null;
    const baseFacturaUsd = sinTasaFactura
      ? null
      : round2((usdOrNull(num(f.base_amount), f.currency, f.fx_rate) ?? 0) * fraccion);
    if (baseFacturaUsd !== null) baseFacturasUsd = round2(baseFacturasUsd + baseFacturaUsd);
    const asiento = ctx.asientos.factura.get(f.id) ?? null;
    const lineas: FacturaLineaRow[] = Array.isArray(f.lines) ? f.lines : [];

    for (const l of lineas) {
      if (!l) continue;
      // `subtotal: true` es la marca de cierre del grupo sobre la última línea
      // facturable: esa línea suma una sola vez (no es una fila marcador aparte).
      const esDescuento = l.descuento != null;
      const qty = num(l.qty);
      const unitPrice = num(l.unitPrice);
      const montoOriginal = round2(qty * unitPrice);
      const montoUsd = usdOrNull(montoOriginal, f.currency, f.fx_rate);
      const sinTasa = sinTasaFactura || montoUsd === null;

      let key: string;
      let tipo: GrupoVentasProducto["tipo"];
      let itemId: string | null = null;
      let codigo: string | null = null;
      let nombre: string;
      if (l.subtotal === true) lineasConMarcaSubtotal += 1;
      if (esDescuento) {
        key = GRUPO_DESCUENTO;
        tipo = "descuento";
        nombre = ETIQUETA_DESCUENTO;
        lineasDescuento += 1;
      } else if (typeof l.itemId === "string" && l.itemId.trim()) {
        itemId = l.itemId.trim();
        key = `item:${itemId}`;
        tipo = "item";
        const item = catalogo.get(itemId);
        codigo = item?.code ?? null;
        nombre = (item?.name ?? "").trim() || `Ítem ${itemId}`;
      } else {
        key = GRUPO_SIN_ITEM;
        tipo = "sin_item";
        nombre = ETIQUETA_SIN_ITEM;
        lineasSinItem += 1;
      }

      const grupo = obtener(key, tipo, itemId, codigo, nombre);
      const atribuidoUsd = sinTasa ? null : round2((montoUsd ?? 0) * fraccion);
      if (atribuidoUsd !== null) {
        grupo.totales.baseUsd = round2(grupo.totales.baseUsd + atribuidoUsd);
        sumaLineasUsd = round2(sumaLineasUsd + atribuidoUsd);
        if (!esDescuento) grupo.totales.cantidad = round2(grupo.totales.cantidad + qty * fraccion);
      } else {
        grupo.totales.sinTasa += 1;
      }
      grupo.totales.lineas += 1;
      grupo.facturas.add(f.id);

      if (incluirLineas) {
        grupo.lineas.push({
          facturaId: f.id,
          facturaCodigo: f.invoice_code,
          fecha,
          clienteKey: cliente.key,
          clienteNombre: cliente.nombre,
          desc: txt(l.desc) || (esDescuento ? ETIQUETA_DESCUENTO : "Sin descripción"),
          itemId,
          itemCodigo: codigo,
          itemNombre: tipo === "item" ? nombre : null,
          unit: l.unit ?? null,
          qty,
          unitPrice,
          esDescuento,
          moneda: f.currency,
          montoOriginal,
          montoUsd,
          fraccionContenedor: round2(fraccion * 10000) / 10000,
          montoAtribuidoUsd: atribuidoUsd,
          sinTasa,
          asientoId: asiento?.id ?? null,
          asientoCodigo: asiento?.code ?? null,
          facturaHref: hrefDocumento("factura", { id: f.id, codigo: f.invoice_code }),
        });
      }
    }
  }

  for (const g of grupos.values()) {
    g.totales.facturas = g.facturas.size;
    g.lineas.sort((a, b) => {
      const fa = a.fecha ?? "";
      const fb = b.fecha ?? "";
      if (fa !== fb) return fa < fb ? 1 : -1;
      return a.facturaCodigo.localeCompare(b.facturaCodigo);
    });
  }

  return {
    grupos,
    sumaLineasUsd,
    baseFacturasUsd,
    lineasConMarcaSubtotal,
    lineasSinItem,
    lineasDescuento,
  };
}

export const NOTA_BASE_VENTAS_PRODUCTO =
  "Ventas por producto/servicio = líneas de facturas emitidas, parciales, pagadas o vencidas (sin borradores, anuladas ni borradas), por fecha de referencia issued_at ?? created_at. La marca «subtotal» es cierre de grupo sobre la última línea facturable: esa línea suma una sola vez. Los descuentos van en el grupo separado «Descuentos». La suma de líneas se reconcilia con base_amount de las mismas facturas.";

/**
 * Ventas por producto/servicio agrupadas por `itemId` del catálogo, con grupo
 * explícito «Sin ítem / descripción libre» y grupo «Descuentos». Trata
 * `subtotal` como marca de cierre sobre la propia línea (sin fila adicional) y
 * reconcilia la suma de líneas con `base_amount`.
 */
export function calcularVentasPorProducto(input: VentasProductoInput): VentasPorProductoReporte {
  const filtros = input.filtros;
  const rango: RangoFechas = { desde: filtros.desde, hasta: filtros.hasta };
  const previo = rangoAnterior(rango);
  const ctx = prepararContexto(input);
  const actual = agregarRangoProducto(input, ctx, rango, true);
  const anterior = agregarRangoProducto(input, ctx, previo, false);

  const claves = new Set<string>([...actual.grupos.keys(), ...anterior.grupos.keys()]);
  const grupos: GrupoVentasProducto[] = [...claves].map((key) => {
    const act = actual.grupos.get(key);
    const ant = anterior.grupos.get(key);
    const tActual = act?.totales ?? totalesProductoVacios();
    const tAnterior = ant?.totales ?? totalesProductoVacios();
    return {
      key,
      tipo: act?.tipo ?? ant?.tipo ?? (key.startsWith("item:") ? "item" : "sin_item"),
      itemId: act?.itemId ?? ant?.itemId ?? null,
      codigo: act?.codigo ?? ant?.codigo ?? null,
      nombre: act?.nombre ?? ant?.nombre ?? key,
      actual: tActual,
      anterior: tAnterior,
      variaciones: {
        base: variacion(tActual.baseUsd, tAnterior.baseUsd),
        cantidad: variacion(tActual.cantidad, tAnterior.cantidad),
      },
      lineas: act?.lineas ?? [],
    };
  });
  grupos.sort((a, b) => {
    // Descuentos al final; el resto por base descendente y nombre.
    if ((a.tipo === "descuento") !== (b.tipo === "descuento")) {
      return a.tipo === "descuento" ? 1 : -1;
    }
    if (b.actual.baseUsd !== a.actual.baseUsd) return b.actual.baseUsd - a.actual.baseUsd;
    return a.nombre.localeCompare(b.nombre);
  });

  const totales = totalesProductoVacios();
  const totalesAnterior = totalesProductoVacios();
  for (const g of grupos) {
    sumarTotalesProducto(totales, g.actual);
    sumarTotalesProducto(totalesAnterior, g.anterior);
  }
  const diferenciaReconciliacionUsd = round2(actual.baseFacturasUsd - actual.sumaLineasUsd);
  const conciliado = Math.abs(diferenciaReconciliacionUsd) <= 0.01;

  const advertencias: string[] = [];
  if (!conciliado) {
    advertencias.push(
      `La suma de líneas (${actual.sumaLineasUsd.toFixed(2)} USD) no coincide con la base facturada (${actual.baseFacturasUsd.toFixed(2)} USD): diferencia de ${diferenciaReconciliacionUsd.toFixed(2)} USD. Puede deberse a facturas legadas con líneas incompletas o redondeos; revisa el detalle por factura.`,
    );
  }
  if (actual.lineasConMarcaSubtotal > 0) {
    advertencias.push(
      `${actual.lineasConMarcaSubtotal} línea(s) con marca de cierre «subtotal» se contaron una sola vez como línea facturable.`,
    );
  }
  if (actual.lineasSinItem > 0) {
    advertencias.push(
      `${actual.lineasSinItem} línea(s) sin ítem de catálogo se agruparon en «${ETIQUETA_SIN_ITEM}».`,
    );
  }
  if (totales.sinTasa > 0) {
    advertencias.push(
      `${totales.sinTasa} línea(s) de facturas sin tasa quedaron fuera de los totales en USD.`,
    );
  }

  return {
    filtros,
    rango,
    rangoAnterior: previo,
    grupos,
    totales,
    totalesAnterior,
    variaciones: {
      base: variacion(totales.baseUsd, totalesAnterior.baseUsd),
      cantidad: variacion(totales.cantidad, totalesAnterior.cantidad),
    },
    sumaLineasUsd: actual.sumaLineasUsd,
    baseFacturasUsd: actual.baseFacturasUsd,
    diferenciaReconciliacionUsd,
    lineasConMarcaSubtotal: actual.lineasConMarcaSubtotal,
    lineasSinItem: actual.lineasSinItem,
    lineasDescuento: actual.lineasDescuento,
    conciliado,
    advertencias,
    notaBase: NOTA_BASE_VENTAS_PRODUCTO,
  };
}
