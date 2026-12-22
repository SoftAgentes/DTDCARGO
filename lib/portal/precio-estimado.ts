/**
 * SDD-0734 · Precio ESTIMADO de la mercancía en el Portal del cliente.
 *
 * El cliente ve un monto de referencia apenas la recepción en China o el
 * consolidado tienen medida (CBM y peso), con la etiqueta «Estimado». No es un
 * cargo ni un saldo: no toca facturas, estado de cuenta ni saldos.
 *
 * Fuentes, en orden:
 *   1. La tarifa viva congelada en `shipment_rate_snapshots` (SDD-0571/0732):
 *      ya aplicó tarifa del cliente → precio público → sobrepeso configurado al
 *      congelar. Cambiar Ajustes no cambia un monto congelado.
 *   2. Si no hay tarifa viva y la medida está completa, se pide la congelación
 *      automática (`congelar_tarifa_recepcion_automatica`, SDD-0732) y se vuelve
 *      a leer el snapshot. Es la misma automatización que corre al recibir y al
 *      consolidar.
 *   3. Si la RPC no está disponible o no resolvió tarifa, se calcula con
 *      `estimarPrecioConTarifa` (SDD-0729), que usa `calcularEnvioLCL` de la
 *      calculadora con la regla de sobrepeso de `calculator_settings`. Orden de
 *      tarifa: tarifa del cliente (propia/pactada/descuento, nunca la casa) →
 *      precio público de `/tarifas` → respaldo de `CONFIG`.
 *
 * Si falta CBM o peso no se inventa un monto: el estado es `pendiente_medida`.
 * Si hay factura viva que cubre el envío o la compra, manda el monto real de la
 * factura (`facturado`) y no se muestra estimado.
 *
 * Aislamiento (SDD-0552/0554): las lecturas que usan el admin client filtran
 * EXPLÍCITAMENTE por tenant, Shipping Mark (y cliente en los snapshots). El
 * llamador sólo pasa ids ya verificados por la sesión del Portal.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CONFIG,
  CONSOLIDADO_CBM_RATE,
  DEFAULT_PARAMS,
  type CalcParams,
  type Ciudad,
} from "@/lib/calculadora";
import {
  combinarDestinos,
  getPublicCalculatorCities,
  getPublicCalculatorConfig,
  getPublicCarrierTariffs,
  getPublicCbmRate,
  type PublicCbmRate,
} from "@/lib/public/rates-queries";
import { getReglaSobrepeso } from "@/lib/studio/calculator-settings-queries";
import {
  estimarPrecioConTarifa,
  modoDeServicioEstimable,
  type TarifaEstimable,
} from "@/lib/studio/embarques-precio-estimado";
import { resolveRateForClient } from "@/lib/studio/price-books/price-book-queries";
import {
  congelarTarifaAutomaticaRecepcion,
  SERVICIO_RECEPCION,
} from "@/lib/studio/rate-snapshots/automatica";
import {
  RATE_SNAPSHOT_COLUMNS,
  normalizeSnapshot,
  type RateSnapshot,
} from "@/lib/studio/rate-snapshots/types";
import { ESTADOS_FACTURADA } from "@/lib/studio/rate-snapshots/sin-facturar";
import type { InvoiceCurrency, InvoiceStatus } from "@/lib/studio/invoice-types";
import type { ShipmentService } from "@/lib/studio/shipment-types";

/** Origenes que el Portal puede explicar al cliente. */
export type OrigenPrecioPortal = "cliente" | "publico" | "configuracion";

/** Una factura emitida que cubre el envío o la compra. */
export type FacturaPortalResumen = {
  id: string;
  code: string;
  status: InvoiceStatus;
  total: number;
  currency: InvoiceCurrency;
  fxRate: number | null;
  shipmentCode: string | null;
};

/** Resultado de precio para una recepción, una compra o un envío. */
export type PrecioPortal =
  | {
      estado: "estimado";
      montoUsd: number;
      origen: OrigenPrecioPortal;
      /** true = leído de un snapshot congelado; false = calculado al vuelo. */
      congelado: boolean;
    }
  | { estado: "pendiente_medida" }
  | { estado: "facturado"; facturas: FacturaPortalResumen[] }
  | { estado: "sin_precio" };

export const SIN_PRECIO: PrecioPortal = { estado: "sin_precio" };

/** Ámbito confiable del principal Portal (sesión), nunca viene del usuario. */
export type PortalPrecioScope = {
  tenantId: string;
  clientId: string;
  markbox: string;
};

export type ResultadoPreciosCompra = {
  /**
   * Facturas vivas que cubren la compra completa (`prealertas.invoice_id` o su
   * orden de venta). Vacío = no está facturada a ese nivel.
   */
  facturado: FacturaPortalResumen[];
  /** Resultado por recepción (`estimado` / `pendiente_medida` / `facturado` / `sin_precio`). */
  porRecepcion: Record<string, PrecioPortal>;
};

type FacturaViva = FacturaPortalResumen & {
  shipmentId: string | null;
  salesOrderId: string | null;
  lineShipmentCodes: string[];
};

type FilaFactura = {
  id: string;
  invoice_code: string;
  status: string;
  currency: string;
  fx_rate: number | string | null;
  total_amount: number | string | null;
  shipment_id: string | null;
  shipment_code: string | null;
  sales_order_id: string | null;
  lines: unknown;
};

type FilaRecepcionPrecio = {
  id: string;
  total_cbm: number | string | null;
  total_weight_kg: number | string | null;
  destination_city: string | null;
  shipment_id: string | null;
  sales_order_id: string | null;
  prealerta_id: string | null;
};

type RecepcionParaPrecio = {
  id: string;
  cbm: number | null;
  weightKg: number | null;
  destinationCity: string | null;
  shipmentId: string | null;
  /** SDD-0734 · OV de la recepción en China (factura emitida por venta). */
  salesOrderId: string | null;
  prealertaId: string | null;
  /** Servicio del envío al que pertenece, si ya está consolidada. */
  service?: ShipmentService;
};

type ContextoPrecio = {
  params: CalcParams;
  ciudades: Ciudad[];
  tarifaPublica: PublicCbmRate | null;
};

function numeroONulo(v: unknown): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function redondear2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** ¿La recepción/envío tiene la medida mínima para calcular (CBM y peso > 0)? */
export function medidaCompleta(
  cbm: number | null | undefined,
  weightKg: number | null | undefined,
): boolean {
  const c = Number(cbm);
  const w = Number(weightKg);
  return Number.isFinite(c) && c > 0 && Number.isFinite(w) && w > 0;
}

/** Precio desde un snapshot congelado (SDD-0571/0732). */
export function precioDesdeSnapshot(
  snapshot: Pick<RateSnapshot, "amount_to_invoice" | "source">,
): PrecioPortal {
  const monto = Number(snapshot.amount_to_invoice);
  if (!Number.isFinite(monto) || monto <= 0) return SIN_PRECIO;
  return {
    estado: "estimado",
    montoUsd: redondear2(monto),
    origen: snapshot.source === "publico" ? "publico" : "cliente",
    congelado: true,
  };
}

/**
 * Envoltorio del cálculo de SDD-0729/0732 (`estimarPrecioConTarifa` →
 * `calcularEnvioLCL`). No duplica la fórmula: arma el input y devuelve el monto.
 */
export function estimarPrecioPortal(input: {
  service: ShipmentService | null | undefined;
  destination: string | null | undefined;
  cbm: number | null | undefined;
  weightKg: number | null | undefined;
  tarifa: { per_cbm: number; min_charge: number | null; origen: OrigenPrecioPortal };
  params: CalcParams;
  ciudades: readonly Ciudad[];
}): { montoUsd: number; origen: OrigenPrecioPortal; sinPeso?: boolean } | null {
  const tarifa: TarifaEstimable = {
    per_cbm: input.tarifa.per_cbm,
    min_charge: input.tarifa.min_charge,
    origen: input.tarifa.origen,
  };
  const estimado = estimarPrecioConTarifa({
    shipment: {
      shipment_service: input.service ?? "puerta_a_puerta_DDP",
      destination: input.destination ?? null,
      volume_m3: input.cbm ?? null,
      weight_kg: input.weightKg ?? null,
    },
    tarifa,
    params: input.params,
    ciudades: [...input.ciudades],
  });
  if (!estimado) return null;
  return {
    montoUsd: estimado.montoUsd,
    origen: input.tarifa.origen,
    ...(estimado.sinPeso ? { sinPeso: true } : {}),
  };
}

function lineShipmentCodes(lines: unknown): string[] {
  if (!Array.isArray(lines)) return [];
  const codes: string[] = [];
  for (const line of lines) {
    if (!line || typeof line !== "object") continue;
    const code = (line as { shipmentCode?: unknown }).shipmentCode;
    if (typeof code === "string" && code.trim()) codes.push(code.trim());
  }
  return codes;
}

/** Facturas vivas (no borrador, no anuladas) del principal, scope EXPLÍCITO. */
async function leerFacturasVivas(
  admin: SupabaseClient,
  scope: PortalPrecioScope,
): Promise<FacturaViva[]> {
  const { data, error } = await admin
    .from("invoices")
    .select(
      "id, invoice_code, status, currency, fx_rate, total_amount, shipment_id, shipment_code, sales_order_id, lines",
    )
    .eq("tenant_id", scope.tenantId)
    .eq("client_markbox", scope.markbox)
    .neq("status", "borrador")
    .is("deleted_at", null);
  if (error) throw error;
  const vivas = new Set<string>(ESTADOS_FACTURADA);
  return ((data as FilaFactura[] | null) ?? [])
    .filter((f) => vivas.has(String(f.status)))
    .map((f) => {
      const total = Number(f.total_amount ?? 0);
      return {
        id: f.id,
        code: f.invoice_code,
        status: f.status as InvoiceStatus,
        total: Number.isFinite(total) ? total : 0,
        currency: (f.currency as InvoiceCurrency) ?? "USD",
        fxRate: f.fx_rate == null ? null : Number(f.fx_rate),
        shipmentCode: f.shipment_code ?? null,
        shipmentId: f.shipment_id ?? null,
        salesOrderId: f.sales_order_id ?? null,
        lineShipmentCodes: lineShipmentCodes(f.lines),
      };
    });
}

function aResumen(f: FacturaViva): FacturaPortalResumen {
  return {
    id: f.id,
    code: f.code,
    status: f.status,
    total: f.total,
    currency: f.currency,
    fxRate: f.fxRate,
    shipmentCode: f.shipmentCode,
  };
}

function facturaCubreEnvio(
  f: FacturaViva,
  envio: { id: string; code: string },
): boolean {
  if (f.shipmentId && envio.id && f.shipmentId === envio.id) return true;
  if (f.shipmentCode && envio.code && f.shipmentCode === envio.code) return true;
  if (envio.code && f.lineShipmentCodes.includes(envio.code)) return true;
  return false;
}

function facturaCubreCompra(
  f: FacturaViva,
  args: { invoiceId: string | null; salesOrderId: string | null },
): boolean {
  if (args.invoiceId && f.id === args.invoiceId) return true;
  if (args.salesOrderId && f.salesOrderId === args.salesOrderId) return true;
  return false;
}

async function leerSnapshotsVivos(
  admin: SupabaseClient,
  scope: PortalPrecioScope,
  receiptIds: readonly string[],
): Promise<Record<string, RateSnapshot>> {
  const ids = [...new Set(receiptIds.filter((id) => !!id))];
  const out: Record<string, RateSnapshot> = {};
  for (let i = 0; i < ids.length; i += 150) {
    const lote = ids.slice(i, i + 150);
    const { data, error } = await admin
      .from("shipment_rate_snapshots")
      .select(RATE_SNAPSHOT_COLUMNS)
      .eq("tenant_id", scope.tenantId)
      .eq("client_markbox", scope.markbox)
      .eq("client_id", scope.clientId)
      .in("receipt_id", lote)
      .is("superseded_at", null);
    if (error) throw error;
    for (const row of (data ?? []) as unknown as Record<string, unknown>[]) {
      const snap = normalizeSnapshot(row);
      if (!out[snap.receipt_id]) out[snap.receipt_id] = snap;
    }
  }
  return out;
}

async function cargarContextoPrecio(
  admin: SupabaseClient,
  tenantId: string,
): Promise<ContextoPrecio> {
  let params: CalcParams = DEFAULT_PARAMS;
  let ciudades: Ciudad[] = combinarDestinos([], []);
  let tarifaPublica: PublicCbmRate | null = null;
  try {
    const [rate, config, ciudadesDb, tarifas] = await Promise.all([
      getPublicCbmRate(),
      getPublicCalculatorConfig(),
      getPublicCalculatorCities(),
      getPublicCarrierTariffs(),
    ]);
    tarifaPublica = rate;
    if (config) params = config;
    ciudades = combinarDestinos(ciudadesDb, tarifas);
  } catch {
    // Sin la fuente pública se sigue con la tarifa del cliente y el respaldo CONFIG.
  }
  try {
    // La regla de sobrepeso del tenant (Ajustes). `getReglaSobrepeso` ya trae
    // fallback a los defaults aprobados si no hay fila o falla la lectura.
    const regla = await getReglaSobrepeso(admin, tenantId);
    params = {
      ...params,
      pesoIncluidoKg: regla.pesoIncluidoKg,
      recargoExcedenteKg: regla.recargoExcedenteKg,
    };
  } catch {
    // Se conserva la configuración pública / defaults.
  }
  return { params, ciudades, tarifaPublica };
}

type TarifaPortal = { per_cbm: number; min_charge: number | null; origen: OrigenPrecioPortal };

/**
 * Orden de tarifa del Portal, igual a SDD-0729/0732:
 * tarifa del cliente (propia/pactada/descuento; la casa no compite con el
 * público) → precio público de `/tarifas` → CONFIG de la calculadora.
 */
async function resolverTarifaPortal(args: {
  admin: SupabaseClient;
  scope: PortalPrecioScope;
  service: ShipmentService;
  destination: string | null | undefined;
  contexto: ContextoPrecio;
}): Promise<TarifaPortal | null> {
  const { admin, scope, service, destination, contexto } = args;
  const modo = modoDeServicioEstimable(service);
  if (!modo) return null;
  const destino = (destination ?? "").trim();
  if (destino) {
    try {
      const resuelta = await resolveRateForClient(admin, {
        service,
        destination: destino,
        clientId: scope.clientId,
        tenantId: scope.tenantId,
      });
      const perCbm = resuelta?.rate.per_cbm == null ? null : Number(resuelta.rate.per_cbm);
      if (
        resuelta &&
        resuelta.origen !== "casa" &&
        perCbm != null &&
        Number.isFinite(perCbm) &&
        perCbm > 0
      ) {
        const min = resuelta.rate.min_charge == null ? null : Number(resuelta.rate.min_charge);
        return {
          per_cbm: perCbm,
          min_charge: min != null && Number.isFinite(min) ? min : null,
          origen: "cliente",
        };
      }
    } catch {
      // Sin tarifa del cliente se cae al precio público.
    }
  }
  if (modo === "ddp") {
    const perPublico =
      contexto.tarifaPublica &&
      Number.isFinite(Number(contexto.tarifaPublica.per_cbm)) &&
      Number(contexto.tarifaPublica.per_cbm) > 0
        ? Number(contexto.tarifaPublica.per_cbm)
        : null;
    if (perPublico != null) {
      const minPublico =
        contexto.tarifaPublica?.min_charge == null ? null : Number(contexto.tarifaPublica.min_charge);
      return {
        per_cbm: perPublico,
        min_charge:
          minPublico != null && Number.isFinite(minPublico) && minPublico > 0
            ? minPublico
            : CONFIG.minimoFacturable,
        origen: "publico",
      };
    }
    return {
      per_cbm: CONFIG.tarifaBaseCBM,
      min_charge: CONFIG.minimoFacturable,
      origen: "configuracion",
    };
  }
  // Consolidado público de /tarifas: constante de la calculadora.
  return { per_cbm: CONSOLIDADO_CBM_RATE, min_charge: null, origen: "configuracion" };
}

async function calcularFallback(args: {
  admin: SupabaseClient;
  scope: PortalPrecioScope;
  service: ShipmentService;
  destination: string | null | undefined;
  cbm: number | null | undefined;
  weightKg: number | null | undefined;
  contexto: ContextoPrecio;
}): Promise<PrecioPortal> {
  const tarifa = await resolverTarifaPortal({
    admin: args.admin,
    scope: args.scope,
    service: args.service,
    destination: args.destination,
    contexto: args.contexto,
  });
  if (!tarifa) return SIN_PRECIO;
  const estimado = estimarPrecioPortal({
    service: args.service,
    destination: args.destination,
    cbm: args.cbm,
    weightKg: args.weightKg,
    tarifa,
    params: args.contexto.params,
    ciudades: args.contexto.ciudades,
  });
  if (!estimado) return SIN_PRECIO;
  return {
    estado: "estimado",
    montoUsd: redondear2(estimado.montoUsd),
    origen: estimado.origen,
    congelado: false,
  };
}

async function leerDetalleRecepciones(
  admin: SupabaseClient,
  scope: PortalPrecioScope,
  ids: readonly string[],
): Promise<Map<string, FilaRecepcionPrecio>> {
  const out = new Map<string, FilaRecepcionPrecio>();
  const unicos = [...new Set(ids.filter((id) => !!id))];
  if (unicos.length === 0) return out;
  const { data, error } = await admin
    .from("warehouse_receipts_cn")
    .select(
      "id, total_cbm, total_weight_kg, destination_city, shipment_id, sales_order_id, prealerta_id",
    )
    .eq("tenant_id", scope.tenantId)
    .eq("client_markbox", scope.markbox)
    .in("id", unicos)
    .is("deleted_at", null);
  if (error) throw error;
  for (const row of (data as FilaRecepcionPrecio[] | null) ?? []) {
    out.set(row.id, row);
  }
  return out;
}

async function congelarFaltantes(args: {
  admin: SupabaseClient;
  recepciones: readonly RecepcionParaPrecio[];
  snapshots: Record<string, RateSnapshot>;
  service: ShipmentService;
}): Promise<string[]> {
  const intentadas: string[] = [];
  for (const r of args.recepciones) {
    if (args.snapshots[r.id]) continue;
    if (!medidaCompleta(r.cbm, r.weightKg)) continue;
    intentadas.push(r.id);
    try {
      await congelarTarifaAutomaticaRecepcion(
        args.admin,
        r.id,
        r.service ?? args.service,
      );
    } catch {
      // La RPC es best-effort: si no está, se calcula el fallback local.
    }
  }
  return intentadas;
}

async function resolverRecepcionesSinFactura(args: {
  admin: SupabaseClient;
  scope: PortalPrecioScope;
  recepciones: readonly RecepcionParaPrecio[];
  snapshots: Record<string, RateSnapshot>;
  contexto: () => Promise<ContextoPrecio>;
  service: ShipmentService;
}): Promise<Record<string, PrecioPortal>> {
  const out: Record<string, PrecioPortal> = {};
  for (const r of args.recepciones) {
    const snap = args.snapshots[r.id];
    if (snap) {
      out[r.id] = precioDesdeSnapshot(snap);
      continue;
    }
    if (!medidaCompleta(r.cbm, r.weightKg)) {
      out[r.id] = { estado: "pendiente_medida" };
      continue;
    }
    try {
      out[r.id] = await calcularFallback({
        admin: args.admin,
        scope: args.scope,
        service: r.service ?? args.service,
        destination: r.destinationCity,
        cbm: r.cbm,
        weightKg: r.weightKg,
        contexto: await args.contexto(),
      });
    } catch {
      out[r.id] = SIN_PRECIO;
    }
  }
  return out;
}

/**
 * Precios de las recepciones de UNA compra ya verificada como del cliente.
 *
 * - Si la compra tiene factura viva (`prealerta.invoice_id` o su orden de venta)
 *   devuelve `facturado` una sola vez y no estima recepciones.
 * - Si una recepción pertenece a un envío con factura viva, su resultado es
 *   `facturado` (monto real, no estimado).
 * - Si no, usa snapshot congelado / congela la tarifa automática / calcula con
 *   la misma lógica de la calculadora.
 */
export async function leerPreciosDeCompra(args: {
  admin: SupabaseClient;
  scope: PortalPrecioScope;
  prealerta: { id: string; sales_order_id?: string | null };
  recepciones: readonly { id: string; cbm: number | null; weightKg: number | null }[];
}): Promise<ResultadoPreciosCompra> {
  const vacio: ResultadoPreciosCompra = {
    facturado: [],
    porRecepcion: Object.fromEntries(args.recepciones.map((r) => [r.id, SIN_PRECIO])),
  };
  if (args.recepciones.length === 0) return vacio;

  try {
    const facturas = await leerFacturasVivas(args.admin, args.scope);
    const relacionPre = await args.admin
      .from("prealertas")
      .select("id, invoice_id, sales_order_id")
      .eq("id", args.prealerta.id)
      .eq("tenant_id", args.scope.tenantId)
      .eq("client_markbox", args.scope.markbox)
      .is("deleted_at", null)
      .maybeSingle<{ id: string; invoice_id: string | null; sales_order_id: string | null }>();
    const invoiceId = relacionPre.data?.invoice_id ?? null;
    const salesOrderId =
      relacionPre.data?.sales_order_id ?? args.prealerta.sales_order_id ?? null;

    const facturado = facturas.filter((f) =>
      facturaCubreCompra(f, { invoiceId, salesOrderId }),
    );
    if (facturado.length > 0) {
      return { facturado: facturado.map(aResumen), porRecepcion: {} };
    }

    const detalles = await leerDetalleRecepciones(
      args.admin,
      args.scope,
      args.recepciones.map((r) => r.id),
    );
    const recepciones: RecepcionParaPrecio[] = args.recepciones.map((r) => {
      const fila = detalles.get(r.id);
      return {
        id: r.id,
        cbm: numeroONulo(fila?.total_cbm ?? r.cbm),
        weightKg: numeroONulo(fila?.total_weight_kg ?? r.weightKg),
        destinationCity: fila?.destination_city ?? null,
        shipmentId: fila?.shipment_id ?? null,
        salesOrderId: fila?.sales_order_id ?? null,
        prealertaId: fila?.prealerta_id ?? null,
      };
    });

    const shipmentIds = [
      ...new Set(
        recepciones
          .map((r) => r.shipmentId)
          .filter((id): id is string => typeof id === "string" && id.length > 0),
      ),
    ];
    const envioPorId = new Map<string, { code: string | null; service: ShipmentService | null }>();
    if (shipmentIds.length > 0) {
      const { data: envios, error: enviosErr } = await args.admin
        .from("shipments")
        .select("id, code, shipment_service")
        .eq("tenant_id", args.scope.tenantId)
        .eq("client_markbox", args.scope.markbox)
        .in("id", shipmentIds)
        .is("deleted_at", null);
      if (!enviosErr) {
        for (const env of (envios as {
          id: string;
          code: string;
          shipment_service: ShipmentService;
        }[] | null) ?? []) {
          if (env?.id) {
            envioPorId.set(env.id, {
              code: env.code ?? null,
              service: env.shipment_service ?? null,
            });
          }
        }
      }
    }

    // Factura por envío de la recepción (monto real, no estimado).
    const porRecepcion: Record<string, PrecioPortal> = {};
    const sinFactura: RecepcionParaPrecio[] = [];
    for (const r of recepciones) {
      const envioId = r.shipmentId;
      const envio = envioId ? envioPorId.get(envioId) : null;
      if (envio?.service) r.service = envio.service;
      const envioCode = envio?.code ?? null;
      const cubren = facturas.filter(
        (f) =>
          (envioId
            ? facturaCubreEnvio(f, { id: envioId, code: envioCode ?? "" })
            : false) ||
          // SDD-0734 · La OV del recibo de China también cubre la recepción.
          (r.salesOrderId ? f.salesOrderId === r.salesOrderId : false),
      );
      if (cubren.length > 0) {
        porRecepcion[r.id] = { estado: "facturado", facturas: cubren.map(aResumen) };
      } else {
        sinFactura.push(r);
      }
    }
    if (sinFactura.length === 0) return { facturado: [], porRecepcion };

    let snapshots = await leerSnapshotsVivos(
      args.admin,
      args.scope,
      sinFactura.map((r) => r.id),
    );
    const intentadas = await congelarFaltantes({
      admin: args.admin,
      recepciones: sinFactura,
      snapshots,
      service: SERVICIO_RECEPCION,
    });
    if (intentadas.length > 0) {
      const refrescados = await leerSnapshotsVivos(args.admin, args.scope, intentadas);
      snapshots = { ...snapshots, ...refrescados };
    }

    let contextoPromesa: Promise<ContextoPrecio> | null = null;
    const contexto = () => {
      contextoPromesa ??= cargarContextoPrecio(args.admin, args.scope.tenantId);
      return contextoPromesa;
    };
    const resueltas = await resolverRecepcionesSinFactura({
      admin: args.admin,
      scope: args.scope,
      recepciones: sinFactura,
      snapshots,
      contexto,
      service: SERVICIO_RECEPCION,
    });
    return { facturado: [], porRecepcion: { ...porRecepcion, ...resueltas } };
  } catch {
    return vacio;
  }
}

/**
 * Precio de UN envío verificado como del cliente (por code + tenant + markbox).
 * La factura viva manda; si no hay, se leen los snapshots de sus recepciones o
 * se calcula con la misma lógica de la calculadora.
 */
export async function leerPrecioDeEnvio(args: {
  admin: SupabaseClient;
  scope: PortalPrecioScope;
  envio: {
    id: string;
    code: string;
    service: ShipmentService;
    destination: string | null;
    volumeM3: number | null;
    weightKg: number | null;
  };
}): Promise<PrecioPortal> {
  try {
    const facturas = await leerFacturasVivas(args.admin, args.scope);
    const cubren = facturas.filter((f) => facturaCubreEnvio(f, args.envio));
    if (cubren.length > 0) {
      return { estado: "facturado", facturas: cubren.map(aResumen) };
    }

    if (!modoDeServicioEstimable(args.envio.service)) return SIN_PRECIO;

    const { data: filas, error: filasErr } = await args.admin
      .from("warehouse_receipts_cn")
      .select(
        "id, total_cbm, total_weight_kg, destination_city, shipment_id, sales_order_id, prealerta_id",
      )
      .eq("tenant_id", args.scope.tenantId)
      .eq("client_markbox", args.scope.markbox)
      .eq("shipment_id", args.envio.id)
      .is("deleted_at", null);
    if (filasErr) throw filasErr;

    const recepciones: RecepcionParaPrecio[] = (
      (filas as FilaRecepcionPrecio[] | null) ?? []
    ).map((r) => ({
      id: r.id,
      cbm: numeroONulo(r.total_cbm),
      weightKg: numeroONulo(r.total_weight_kg),
      destinationCity: r.destination_city ?? null,
      shipmentId: r.shipment_id ?? null,
      salesOrderId: r.sales_order_id ?? null,
      prealertaId: r.prealerta_id ?? null,
    }));

    // SDD-0734 · Factura emitida por la OV del recibo de China (directa o vía
    // su prealerta): el envío ya está facturado y no debe mostrar estimado.
    if (recepciones.length > 0) {
      const salesOrderIds = new Set<string>();
      const invoiceIds = new Set<string>();
      for (const r of recepciones) {
        if (r.salesOrderId) salesOrderIds.add(r.salesOrderId);
      }
      const prealertaIds = [
        ...new Set(
          recepciones
            .map((r) => r.prealertaId)
            .filter((id): id is string => typeof id === "string" && id.length > 0),
        ),
      ];
      if (prealertaIds.length > 0) {
        try {
          const { data: prealertas } = await args.admin
            .from("prealertas")
            .select("id, invoice_id, sales_order_id")
            .eq("tenant_id", args.scope.tenantId)
            .eq("client_markbox", args.scope.markbox)
            .in("id", prealertaIds)
            .is("deleted_at", null);
          for (const p of (prealertas as {
            id: string;
            invoice_id: string | null;
            sales_order_id: string | null;
          }[] | null) ?? []) {
            if (p.invoice_id) invoiceIds.add(p.invoice_id);
            if (p.sales_order_id) salesOrderIds.add(p.sales_order_id);
          }
        } catch {
          // Sin la relación de prealerta se conserva la OV directa del recibo.
        }
      }
      const porOrden = facturas.filter(
        (f) =>
          (f.salesOrderId != null && salesOrderIds.has(f.salesOrderId)) ||
          invoiceIds.has(f.id),
      );
      if (porOrden.length > 0) {
        return { estado: "facturado", facturas: porOrden.map(aResumen) };
      }
    }

    let contextoPromesa: Promise<ContextoPrecio> | null = null;
    const contexto = () => {
      contextoPromesa ??= cargarContextoPrecio(args.admin, args.scope.tenantId);
      return contextoPromesa;
    };

    if (recepciones.length > 0) {
      let snapshots = await leerSnapshotsVivos(
        args.admin,
        args.scope,
        recepciones.map((r) => r.id),
      );
      const intentadas = await congelarFaltantes({
        admin: args.admin,
        recepciones,
        snapshots,
        service: args.envio.service,
      });
      if (intentadas.length > 0) {
        const refrescados = await leerSnapshotsVivos(args.admin, args.scope, intentadas);
        snapshots = { ...snapshots, ...refrescados };
      }

      const resueltas = await resolverRecepcionesSinFactura({
        admin: args.admin,
        scope: args.scope,
        recepciones,
        snapshots,
        contexto,
        service: args.envio.service,
      });
      const valores = Object.values(resueltas);
      if (
        valores.length > 0 &&
        valores.every((v) => v.estado === "estimado")
      ) {
        const estimados = valores as Extract<PrecioPortal, { estado: "estimado" }>[];
        const total = redondear2(estimados.reduce((s, e) => s + e.montoUsd, 0));
        const origenes = new Set(estimados.map((e) => e.origen));
        const origen: OrigenPrecioPortal =
          origenes.size === 1
            ? estimados[0].origen
            : origenes.has("cliente")
              ? "cliente"
              : origenes.has("publico")
                ? "publico"
                : "configuracion";
        return {
          estado: "estimado",
          montoUsd: total,
          origen,
          congelado: estimados.every((e) => e.congelado),
        };
      }
      // Con recepciones vinculadas NO se cae al fallback del envío entero: un
      // snapshot parcial no se descarta para recalcular con la medida del
      // envío, y una recepción que no es estimable no inventa un monto.
      if (valores.some((v) => v.estado === "pendiente_medida")) {
        return { estado: "pendiente_medida" };
      }
      return SIN_PRECIO;
    }

    if (!medidaCompleta(args.envio.volumeM3, args.envio.weightKg)) {
      return { estado: "pendiente_medida" };
    }

    // Consolidado sin recepciones vinculadas: se calcula con la medida del
    // propio envío y la misma lógica de la calculadora.
    const calculado = await calcularFallback({
      admin: args.admin,
      scope: args.scope,
      service: args.envio.service,
      destination: args.envio.destination,
      cbm: args.envio.volumeM3,
      weightKg: args.envio.weightKg,
      contexto: await contexto(),
    });
    return calculado;
  } catch {
    return SIN_PRECIO;
  }
}
