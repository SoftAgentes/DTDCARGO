/**
 * SDD-0720 · Consultas de solo lectura de la API v1.
 *
 * Regla de oro: estas funciones corren con el admin client (`service_role`,
 * que bypasea RLS). Por eso TODA consulta filtra explícitamente por
 * `tenant_id` (el que sale de la llave, nunca del cliente) y por
 * `deleted_at is null`. Además seleccionan una lista blanca de columnas y
 * arman la respuesta campo por campo: nunca devuelven la fila cruda.
 *
 * Fuera de esta API, a propósito: facturación (montos, pagos, asientos),
 * contabilidad, tesorería, nómina, administración y usuarios. Las
 * pre-órdenes solo exponen su identidad y su vínculo al embarque, sin dinero.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { STATUS_LABELS, isShipmentService, SHIPMENT_SERVICES } from "@/lib/shared/shipment-public";
import { CONTAINER_STATUSES } from "@/lib/studio/naviera/types";
import { numeroDtdDeNotas } from "@/lib/studio/embarques-contenedores";
import {
  esFechaDia,
  filtroCursor,
  limpiarTextoBusqueda,
  paginarFilas,
  parsePaginacion,
} from "./pagination";
import { ErrorConsulta } from "./respond";

type Fila = Record<string, unknown>;
type Supa = SupabaseClient;

const ESTADOS_EMBARQUE = Object.keys(STATUS_LABELS) as string[];
const ESTADOS_CONTENEDOR = new Set<string>(CONTAINER_STATUSES);

const SHIPMENT_COLUMNS =
  "id, code, client_name, client_markbox, origin, destination, shipment_service, status, weight_kg, volume_m3, vehicle_category, vehicle_model, arrived_destination_at, planned_departure_at, planned_arrival_at, planned_delivery_at, created_at, updated_at";

const SHIPMENT_DETAIL_COLUMNS = `${SHIPMENT_COLUMNS}, notes, cancellation_reason, delivered_at`;

const SHIPMENT_EVENT_COLUMNS = "id, status, note, occurred_at";

const CONTAINER_COLUMNS =
  "id, ref, container_no, container_type, status, notes, sailing_id, created_at, updated_at";

const CLIENT_COLUMNS =
  "id, markbox, name, email, phone, address, rif, contact_name, tier, registration_channel, created_at, updated_at";

const PREORDER_COLUMNS =
  "id, invoice_code, client_markbox, client_name, shipment_id, shipment_code, status, created_at, updated_at";

/** Campos de `shipments` expuestos al cliente. */
function mapEmbarque(row: Fila) {
  return {
    id: texto(row.id),
    code: texto(row.code),
    client_name: textoONulo(row.client_name),
    client_markbox: textoONulo(row.client_markbox),
    origin: textoONulo(row.origin),
    destination: textoONulo(row.destination),
    shipment_service: texto(row.shipment_service),
    status: texto(row.status),
    weight_kg: numeroONulo(row.weight_kg),
    volume_m3: numeroONulo(row.volume_m3),
    vehicle_category: textoONulo(row.vehicle_category),
    vehicle_model: textoONulo(row.vehicle_model),
    arrived_destination_at: textoONulo(row.arrived_destination_at),
    planned_departure_at: textoONulo(row.planned_departure_at),
    planned_arrival_at: textoONulo(row.planned_arrival_at),
    planned_delivery_at: textoONulo(row.planned_delivery_at),
    created_at: textoONulo(row.created_at),
    updated_at: textoONulo(row.updated_at),
  };
}

type EmbarqueBase = ReturnType<typeof mapEmbarque>;

interface EmbarquePaginable extends EmbarqueBase {
  id: string;
  created_at: string;
}

function comoPaginable<T extends { id: string; created_at: string | null }>(
  row: T,
): T & { created_at: string } {
  return { ...row, created_at: row.created_at ?? "" };
}

function mapEmbarqueDetalle(row: Fila) {
  return {
    ...mapEmbarque(row),
    notes: textoONulo(row.notes),
    cancellation_reason: textoONulo(row.cancellation_reason),
    delivered_at: textoONulo(row.delivered_at),
  };
}

function mapEvento(row: Fila) {
  return {
    id: texto(row.id),
    status: texto(row.status),
    note: textoONulo(row.note),
    occurred_at: textoONulo(row.occurred_at),
  };
}

function mapContenedor(row: Fila) {
  const notes = textoONulo(row.notes);
  return {
    id: texto(row.id),
    ref: texto(row.ref),
    container_no: textoONulo(row.container_no),
    container_type: textoONulo(row.container_type),
    status: texto(row.status),
    numero_dtd: numeroDtdDeNotas(notes),
    notes,
    sailing_id: textoONulo(row.sailing_id),
    created_at: textoONulo(row.created_at),
    updated_at: textoONulo(row.updated_at),
  };
}

function mapCliente(row: Fila) {
  return {
    id: texto(row.id),
    markbox: textoONulo(row.markbox),
    name: textoONulo(row.name),
    email: textoONulo(row.email),
    phone: textoONulo(row.phone),
    address: textoONulo(row.address),
    rif: textoONulo(row.rif),
    contact_name: textoONulo(row.contact_name),
    tier: textoONulo(row.tier),
    registration_channel: textoONulo(row.registration_channel),
    created_at: textoONulo(row.created_at),
    updated_at: textoONulo(row.updated_at),
  };
}

/** Pre-orden: identidad y vínculo con el embarque. Sin montos ni moneda. */
function mapPreorden(row: Fila) {
  return {
    id: texto(row.id),
    invoice_code: texto(row.invoice_code),
    client_markbox: textoONulo(row.client_markbox),
    client_name: textoONulo(row.client_name),
    shipment_id: textoONulo(row.shipment_id),
    shipment_code: textoONulo(row.shipment_code),
    status: texto(row.status),
    created_at: textoONulo(row.created_at),
    updated_at: textoONulo(row.updated_at),
  };
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor : valor == null ? "" : String(valor);
}

function textoONulo(valor: unknown): string | null {
  return typeof valor === "string" && valor.length > 0 ? valor : null;
}

function numeroONulo(valor: unknown): number | null {
  if (valor == null) return null;
  const n = typeof valor === "number" ? valor : Number(valor);
  return Number.isFinite(n) ? n : null;
}

function errorDeDb(contexto: string, error: { message?: string }): Error {
  console.error(`[api-lectura] ${contexto}:`, error.message ?? "error desconocido");
  return new Error(`No se pudo leer ${contexto}.`);
}

function validarFechaParam(url: URL, nombre: string): string | null {
  const raw = url.searchParams.get(nombre);
  if (raw === null || raw === "") return null;
  if (!esFechaDia(raw)) {
    throw new ErrorConsulta(400, `\`${nombre}\` debe tener formato YYYY-MM-DD.`);
  }
  return raw;
}

// ── Embarques ─────────────────────────────────────────────────

export async function leerEmbarques(db: Supa, tenantId: string, url: URL) {
  const pag = parsePaginacion(url);
  if (!pag.ok) throw new ErrorConsulta(400, pag.error);

  const status = url.searchParams.get("status");
  if (status !== null && status !== "" && !ESTADOS_EMBARQUE.includes(status)) {
    throw new ErrorConsulta(400, "`status` inválido.");
  }
  const service = url.searchParams.get("service");
  if (service !== null && service !== "" && !isShipmentService(service)) {
    throw new ErrorConsulta(400, "`service` inválido.");
  }
  const desde = validarFechaParam(url, "created_from");
  const hasta = validarFechaParam(url, "created_to");
  const q = limpiarTextoBusqueda(url.searchParams.get("q"));

  let query = db
    .from("shipments")
    .select(SHIPMENT_COLUMNS)
    .eq("tenant_id", tenantId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pag.limit + 1);

  if (status) query = query.eq("status", status);
  if (service) query = query.eq("shipment_service", service);
  if (desde) query = query.gte("created_at", `${desde}T00:00:00.000Z`);
  if (hasta) query = query.lte("created_at", `${hasta}T23:59:59.999Z`);
  if (q) {
    query = query.or(
      [
        `code.ilike.%${q}%`,
        `client_name.ilike.%${q}%`,
        `client_markbox.ilike.%${q}%`,
        `origin.ilike.%${q}%`,
        `destination.ilike.%${q}%`,
      ].join(","),
    );
  }
  if (pag.cursor) query = query.or(filtroCursor(pag.cursor));

  const { data, error } = await query;
  if (error) throw errorDeDb("embarques", error);

  const filas = ((data as Fila[] | null) ?? []).map((f) => comoPaginable(mapEmbarque(f)));
  return paginarFilas<EmbarquePaginable>(filas, pag.limit);
}

export async function leerEmbarque(db: Supa, tenantId: string, id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new ErrorConsulta(400, "`id` inválido.");
  }

  const { data, error } = await db
    .from("shipments")
    .select(SHIPMENT_DETAIL_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw errorDeDb("el embarque", error);
  if (!data) throw new ErrorConsulta(404, "No se encontró el embarque.");

  const { data: eventos, error: eventosError } = await db
    .from("shipment_events")
    .select(SHIPMENT_EVENT_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("shipment_id", id)
    .is("deleted_at", null)
    .order("occurred_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(100);
  if (eventosError) throw errorDeDb("los eventos del embarque", eventosError);

  return {
    shipment: mapEmbarqueDetalle(data as Fila),
    events: ((eventos as Fila[] | null) ?? []).map(mapEvento),
  };
}

// ── Contenedores ──────────────────────────────────────────────

export async function leerContenedores(db: Supa, tenantId: string, url: URL) {
  const pag = parsePaginacion(url);
  if (!pag.ok) throw new ErrorConsulta(400, pag.error);

  const status = url.searchParams.get("status");
  if (status !== null && status !== "" && !ESTADOS_CONTENEDOR.has(status)) {
    throw new ErrorConsulta(400, "`status` inválido.");
  }
  const q = limpiarTextoBusqueda(url.searchParams.get("q"));

  let query = db
    .from("consolidations")
    .select(CONTAINER_COLUMNS)
    .eq("tenant_id", tenantId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pag.limit + 1);

  if (status) query = query.eq("status", status);
  if (q) query = query.or(`ref.ilike.%${q}%,container_no.ilike.%${q}%`);
  if (pag.cursor) query = query.or(filtroCursor(pag.cursor));

  const { data, error } = await query;
  if (error) throw errorDeDb("contenedores", error);

  const filas = ((data as Fila[] | null) ?? []).map((f) => comoPaginable(mapContenedor(f)));
  return paginarFilas(filas, pag.limit);
}

// ── Clientes ──────────────────────────────────────────────────

export async function leerClientes(db: Supa, tenantId: string, url: URL) {
  const pag = parsePaginacion(url);
  if (!pag.ok) throw new ErrorConsulta(400, pag.error);

  const tier = url.searchParams.get("tier");
  if (tier !== null && tier.length > 30) {
    throw new ErrorConsulta(400, "`tier` inválido.");
  }
  const q = limpiarTextoBusqueda(url.searchParams.get("q"));

  let query = db
    .from("clients")
    .select(CLIENT_COLUMNS)
    .eq("tenant_id", tenantId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pag.limit + 1);

  if (tier) query = query.eq("tier", tier);
  if (q) {
    query = query.or(
      [
        `markbox.ilike.%${q}%`,
        `name.ilike.%${q}%`,
        `email.ilike.%${q}%`,
        `phone.ilike.%${q}%`,
        `rif.ilike.%${q}%`,
      ].join(","),
    );
  }
  if (pag.cursor) query = query.or(filtroCursor(pag.cursor));

  const { data, error } = await query;
  if (error) throw errorDeDb("clientes", error);

  const filas = ((data as Fila[] | null) ?? []).map((f) => comoPaginable(mapCliente(f)));
  return paginarFilas(filas, pag.limit);
}

// ── Pre-órdenes (borradores; sin dinero) ──────────────────────

export async function leerPreordenes(db: Supa, tenantId: string, url: URL) {
  const pag = parsePaginacion(url);
  if (!pag.ok) throw new ErrorConsulta(400, pag.error);

  const clientMarkbox = url.searchParams.get("client_markbox");
  if (clientMarkbox !== null && clientMarkbox.length > 40) {
    throw new ErrorConsulta(400, "`client_markbox` inválido.");
  }
  const q = limpiarTextoBusqueda(url.searchParams.get("q"));

  let query = db
    .from("invoices")
    .select(PREORDER_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("status", "borrador")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pag.limit + 1);

  if (clientMarkbox) query = query.eq("client_markbox", clientMarkbox);
  if (q) {
    query = query.or(
      [
        `invoice_code.ilike.%${q}%`,
        `client_name.ilike.%${q}%`,
        `client_markbox.ilike.%${q}%`,
        `shipment_code.ilike.%${q}%`,
      ].join(","),
    );
  }
  if (pag.cursor) query = query.or(filtroCursor(pag.cursor));

  const { data, error } = await query;
  if (error) throw errorDeDb("pre-órdenes", error);

  const filas = ((data as Fila[] | null) ?? []).map((f) => comoPaginable(mapPreorden(f)));
  return paginarFilas(filas, pag.limit);
}

// ── Reportes operativos (sin dinero) ──────────────────────────

async function contar(
  query: PromiseLike<{ count: number | null; error: { message?: string } | null }>,
  contexto: string,
): Promise<number> {
  const { count, error } = await query;
  if (error) throw errorDeDb(contexto, error);
  return count ?? 0;
}

export async function leerResumenOperativo(db: Supa, tenantId: string) {
  const baseEmbarques = () =>
    db
      .from("shipments")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .is("deleted_at", null);

  const [totalEmbarques, porStatus, porServicio, totalClientes, totalPreordenes, contenedores] =
    await Promise.all([
      contar(baseEmbarques(), "el total de embarques"),
      Promise.all(
        ESTADOS_EMBARQUE.map(async (status) => ({
          status,
          count: await contar(baseEmbarques().eq("status", status), `embarques ${status}`),
        })),
      ),
      Promise.all(
        SHIPMENT_SERVICES.map(async (service) => ({
          service,
          count: await contar(
            baseEmbarques().eq("shipment_service", service),
            `embarques ${service}`,
          ),
        })),
      ),
      contar(
        db
          .from("clients")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", tenantId)
          .is("deleted_at", null),
        "el total de clientes",
      ),
      contar(
        db
          .from("invoices")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", tenantId)
          .eq("status", "borrador")
          .is("deleted_at", null),
        "el total de pre-órdenes",
      ),
      db
        .from("consolidations")
        .select("status")
        .eq("tenant_id", tenantId)
        .is("deleted_at", null),
    ]);

  if (contenedores.error) throw errorDeDb("los contenedores", contenedores.error);

  const conteoContenedores: Record<string, number> = {};
  for (const c of (contenedores.data as Fila[] | null) ?? []) {
    const status = texto(c.status) || "desconocido";
    conteoContenedores[status] = (conteoContenedores[status] ?? 0) + 1;
  }

  return {
    generated_at: new Date().toISOString(),
    shipments: {
      total: totalEmbarques,
      by_status: Object.fromEntries(porStatus.map((r) => [r.status, r.count])),
      by_service: Object.fromEntries(porServicio.map((r) => [r.service, r.count])),
    },
    containers: {
      total: Object.values(conteoContenedores).reduce((a, b) => a + b, 0),
      by_status: conteoContenedores,
    },
    clients: { total: totalClientes },
    preorders: { total: totalPreordenes },
  };
}
