/**
 * SDD-0718 — La pre-orden de un cliente del contenedor, para previsualizarla y editarla desde
 * Embarques antes de emitir.
 *
 * Tres acciones, ninguna emite:
 *  · `leerPreordenesExc0674Action`: las pre-órdenes pedidas, tal como se emitirían (líneas y los montos
 *    guardados, que son los que emite la RPC 0569), su `write_version` y el IVA del tenant con que se
 *    guardaría una edición. Comprueba con `calcInvoiceTotals` que las líneas cuadran con lo guardado.
 *  · `guardarPreordenExc0674Action`: cambia solo las líneas de la pre-orden con `updateInvoice` (la misma
 *    acción de Facturación: solo borrador, misma moneda, permisos de edición de facturas y recálculo de
 *    montos). El resto de la factura viaja tal como está. Manda la `write_version` que vio la persona: si
 *    otra persona guardó antes, no se pisa nada.
 *  · `crearPreordenExc0674Action`: un cliente sin pre-orden (§4) la crea con `createInvoice`, en
 *    borrador y ligada a un embarque suyo vigente en el contenedor, en USD.
 *
 * Las tres exigen el candado de Facturación (`moduleEditDenial("invoices")`) y el rol de la 0674
 * (accounting o admin), igual que emitir. La RLS de `invoices` vuelve a cortar por tenant.
 */

"use server";

import { conceptosPermitidos } from "@/lib/studio/catalogo-venta";
import { createClient } from "@/lib/db/server";
import { getStudioAccess, moduleEditDenial } from "@/lib/studio/rbac-guard";
import {
  claveMarkbox,
  esMarkboxComodin,
  MENSAJE_COMODIN_NO_FACTURABLE,
  rolFacturaExc0674,
} from "@/lib/studio/exc0674";
import { resolverIvaDelTenant } from "@/lib/studio/invoice-iva-tenant";
import {
  calcInvoiceTotals,
  isInvoiceIvaMode,
  normalizeLines,
  type InvoiceActionState,
  type InvoiceLine,
} from "@/lib/studio/invoice-types";
import { createInvoice, updateInvoice } from "../facturacion/actions";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** IVA con que se guarda una edición (el del tenant, como `updateInvoice`). */
export type IvaDeEdicion = { ivaOn: boolean; ivaRate: number };

/** Una pre-orden tal como se emitiría desde Embarques. */
export type PreordenParaFacturar = {
  invoiceId: string;
  invoiceCode: string;
  /** Versión leída; viaja al guardar y al emitir para no pisar el trabajo de otra persona. */
  writeVersion: string;
  clientMarkbox: string;
  clientName: string;
  currency: string;
  lines: InvoiceLine[];
  /** Montos guardados: los que emite la RPC 0569, sin recalcular. */
  base: number;
  iva: number;
  total: number;
  ivaRate: number;
  /** IVA con que `updateInvoice` recalcularía al guardar una edición. */
  ivaEdicion: IvaDeEdicion;
  /** `calcInvoiceTotals` de las líneas da lo mismo que los montos guardados. */
  cuadra: boolean;
};

export type ResultadoLeerPreordenes =
  | { ok: true; preordenes: PreordenParaFacturar[]; ivaNueva: IvaDeEdicion }
  | { ok: false; error: string };

export type ResultadoPreorden =
  | { ok: true; preorden: PreordenParaFacturar }
  | { ok: false; error: string };

type FilaPreorden = {
  id: string;
  tenant_id: string;
  invoice_code: string;
  status: string;
  client_markbox: string;
  client_name: string;
  shipment_id: string | null;
  shipment_code: string | null;
  currency: string;
  fx_rate: number | string | null;
  due_date: string | null;
  notes: string | null;
  iva_mode: string | null;
  iva_rate: number | string | null;
  base_amount: number | string | null;
  iva_amount: number | string | null;
  total_amount: number | string | null;
  lines: unknown;
  write_version: number | string;
  deleted_at: string | null;
};

const COLUMNAS =
  "id, tenant_id, invoice_code, status, client_markbox, client_name, shipment_id, shipment_code, currency, fx_rate, due_date, notes, iva_mode, iva_rate, base_amount, iva_amount, total_amount, lines, write_version, deleted_at";

type Cliente = Awaited<ReturnType<typeof createClient>>;

/** Candado de Facturación y rol de la 0674. Devuelve el tenant o el error. */
async function acceso(supabase: Cliente): Promise<{ tenantId: string } | { error: string }> {
  const denegado = await moduleEditDenial(supabase, "invoices");
  if (denegado) return { error: denegado };
  const { role, tenantId } = await getStudioAccess(supabase);
  if (!rolFacturaExc0674(role) || !tenantId) return { error: "Tu rol no puede facturar desde Embarques." };
  return { tenantId };
}

function num(v: number | string | null | undefined): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function aPreorden(fila: FilaPreorden, ivaEdicion: IvaDeEdicion): PreordenParaFacturar {
  const lines = normalizeLines(fila.lines);
  const ivaRate = num(fila.iva_rate);
  const base = num(fila.base_amount);
  const iva = num(fila.iva_amount);
  const total = num(fila.total_amount);
  // La alícuota guardada es 0 cuando la factura no lleva IVA (resolveInvoiceIva).
  const calculado = calcInvoiceTotals({ lines, ivaRate, ivaOn: ivaRate > 0 });
  return {
    invoiceId: fila.id,
    invoiceCode: fila.invoice_code,
    writeVersion: String(fila.write_version),
    clientMarkbox: fila.client_markbox,
    clientName: fila.client_name,
    currency: fila.currency,
    lines,
    base,
    iva,
    total,
    ivaRate,
    ivaEdicion,
    cuadra: calculado.base === base && calculado.iva === iva && calculado.total === total,
  };
}

async function ivaDe(supabase: Cliente, tenantId: string, ivaMode: string | null): Promise<IvaDeEdicion> {
  const r = await resolverIvaDelTenant(supabase, tenantId, isInvoiceIvaMode(ivaMode) ? ivaMode : null);
  return { ivaOn: r.ivaOn, ivaRate: r.ivaRate };
}

async function leerFilas(supabase: Cliente, ids: string[]): Promise<FilaPreorden[] | null> {
  const { data, error } = await supabase.from("invoices").select(COLUMNAS).in("id", ids);
  if (error) return null;
  return (data ?? []) as FilaPreorden[];
}

/** Líneas que manda el editor, normalizadas como las guarda Facturación. */
function lineasDelEditor(raw: unknown): InvoiceLine[] | null {
  if (!Array.isArray(raw) || raw.length > 200) return null;
  return normalizeLines(raw);
}

function errorDeFormulario(r: InvoiceActionState): string {
  if (r.error) return r.error;
  const fe = r.fieldErrors ?? {};
  return fe.lines ?? Object.values(fe).find(Boolean) ?? "No se pudo guardar la pre-orden.";
}

/**
 * Las pre-órdenes pedidas (0 a 500), vivas y en borrador, más el IVA de una pre-orden nueva. Con una
 * lista vacía solo devuelve el IVA (el editor de un cliente sin pre-orden lo necesita).
 */
export async function leerPreordenesExc0674Action(
  consolidationId: string,
  invoiceIds: string[],
): Promise<ResultadoLeerPreordenes> {
  const supabase = await createClient();
  const a = await acceso(supabase);
  if ("error" in a) return { ok: false, error: a.error };
  if (typeof consolidationId !== "string" || !UUID.test(consolidationId)) {
    return { ok: false, error: "No se reconoce el contenedor." };
  }
  if (!Array.isArray(invoiceIds) || invoiceIds.length > 500) {
    return { ok: false, error: "La lista de pre-órdenes no es válida." };
  }
  const ids = [...new Set(invoiceIds)];
  if (ids.some((id) => typeof id !== "string" || !UUID.test(id))) {
    return { ok: false, error: "La lista de pre-órdenes no es válida." };
  }

  // El IVA depende solo del `iva_mode`: se resuelve una vez por modo, no una vez por pre-orden.
  const porModo = new Map<string, Promise<IvaDeEdicion>>();
  const ivaDelModo = (modo: string | null) => {
    const clave = isInvoiceIvaMode(modo) ? modo : "";
    if (!porModo.has(clave)) porModo.set(clave, ivaDe(supabase, a.tenantId, clave || null));
    return porModo.get(clave)!;
  };
  const ivaNueva = await ivaDelModo(null);
  if (ids.length === 0) return { ok: true, preordenes: [], ivaNueva };

  const filas = await leerFilas(supabase, ids);
  if (!filas) return { ok: false, error: "No se pudieron leer las pre-órdenes." };
  const porId = new Map(filas.map((f) => [f.id, f]));
  const preordenes: PreordenParaFacturar[] = [];
  for (const id of ids) {
    const f = porId.get(id);
    if (!f || f.deleted_at || f.tenant_id !== a.tenantId) {
      return { ok: false, error: "Una pre-orden ya no existe. Recarga la página." };
    }
    if (f.status !== "borrador") {
      return { ok: false, error: `La pre-orden ${f.invoice_code} ya no está pendiente. Recarga la página.` };
    }
    preordenes.push(aPreorden(f, await ivaDelModo(f.iva_mode)));
  }
  return { ok: true, preordenes, ivaNueva };
}

/** Lee una sola pre-orden (después de guardar o de crear). */
async function leerUna(consolidationId: string, invoiceId: string): Promise<ResultadoPreorden> {
  const r = await leerPreordenesExc0674Action(consolidationId, [invoiceId]);
  if (!r.ok) return r;
  const preorden = r.preordenes[0];
  return preorden ? { ok: true, preorden } : { ok: false, error: "No se encontró la pre-orden." };
}

/**
 * Guarda las líneas nuevas de la pre-orden con `updateInvoice`. Todo lo demás de la factura viaja como
 * está. `writeVersion` es la que vio la persona al abrir la previsualización.
 */
export async function guardarPreordenExc0674Action(
  consolidationId: string,
  invoiceId: string,
  writeVersion: string,
  lineas: unknown,
): Promise<ResultadoPreorden> {
  const supabase = await createClient();
  const a = await acceso(supabase);
  if ("error" in a) return { ok: false, error: a.error };
  if (typeof consolidationId !== "string" || !UUID.test(consolidationId)) {
    return { ok: false, error: "No se reconoce el contenedor." };
  }
  if (typeof invoiceId !== "string" || !UUID.test(invoiceId)) {
    return { ok: false, error: "No se reconoce la pre-orden." };
  }
  if (typeof writeVersion !== "string" || !/^\d+$/.test(writeVersion)) {
    return { ok: false, error: "Falta la versión de la pre-orden. Recarga la página." };
  }
  const lines = lineasDelEditor(lineas);
  if (!lines) return { ok: false, error: "Las líneas no son válidas." };

  const filas = await leerFilas(supabase, [invoiceId]);
  const f = filas?.[0];
  if (!f || f.deleted_at || f.tenant_id !== a.tenantId) return { ok: false, error: "La pre-orden ya no existe." };
  // SDD-0731: el comodín DTD-0000 no es un cliente real; primero se reasigna el shipping mark.
  if (esMarkboxComodin(f.client_markbox)) return { ok: false, error: MENSAJE_COMODIN_NO_FACTURABLE };

  if (!conceptosPermitidos(lines, normalizeLines(f.lines))) {
    return { ok: false, error: "Selecciona los nuevos conceptos en el catálogo." };
  }
  const fd = new FormData();
  fd.set("client_markbox", f.client_markbox);
  fd.set("client_name", f.client_name);
  if (f.shipment_id) fd.set("shipment_id", f.shipment_id);
  if (f.shipment_code) fd.set("shipment_code", f.shipment_code);
  fd.set("currency", f.currency);
  if (f.fx_rate != null) fd.set("fx_rate", String(f.fx_rate));
  // La moneda no cambia: la tasa congelada se conserva (SDD-0569).
  fd.set("fx_rate_intent", "preserve");
  if (f.due_date) fd.set("due_date", f.due_date);
  if (f.notes) fd.set("notes", f.notes);
  if (f.iva_mode) fd.set("iva_mode", f.iva_mode);
  fd.set("lines", JSON.stringify(lines));
  fd.set("write_version_esperada", writeVersion);

  const r = await updateInvoice(invoiceId, {}, fd);
  if (!r.ok) return { ok: false, error: errorDeFormulario(r) };
  return leerUna(consolidationId, invoiceId);
}

/**
 * §4 · Crea la pre-orden de un cliente que no tiene, ligada a un embarque suyo cuyo contenedor vigente
 * (la asignación más reciente, la regla de Embarques y de la RPC 0569) es este. En USD y en borrador:
 * no emite.
 */
export async function crearPreordenExc0674Action(
  consolidationId: string,
  clientMarkbox: string,
  shipmentId: string,
  lineas: unknown,
): Promise<ResultadoPreorden> {
  const supabase = await createClient();
  const a = await acceso(supabase);
  if ("error" in a) return { ok: false, error: a.error };
  if (typeof consolidationId !== "string" || !UUID.test(consolidationId)) {
    return { ok: false, error: "No se reconoce el contenedor." };
  }
  if (typeof shipmentId !== "string" || !UUID.test(shipmentId)) {
    return { ok: false, error: "No se reconoce el embarque." };
  }
  const mb = claveMarkbox(clientMarkbox);
  if (!mb) return { ok: false, error: "No se reconoce el cliente." };
  // SDD-0731: no se crea una pre-orden para el comodín DTD-0000.
  if (esMarkboxComodin(mb)) return { ok: false, error: MENSAJE_COMODIN_NO_FACTURABLE };
  const lines = lineasDelEditor(lineas);
  if (!lines) return { ok: false, error: "Las líneas no son válidas." };

  const { data: envio } = await supabase
    .from("shipments")
    .select("id, code, client_markbox, client_name, deleted_at")
    .eq("id", shipmentId)
    .maybeSingle<{ id: string; code: string | null; client_markbox: string | null; client_name: string | null; deleted_at: string | null }>();
  if (!envio || envio.deleted_at || claveMarkbox(envio.client_markbox) !== mb) {
    return { ok: false, error: "Ese embarque no es del cliente." };
  }
  const { data: asignacion } = await supabase
    .from("consolidation_items")
    .select("consolidation_id")
    .eq("shipment_id", shipmentId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle<{ consolidation_id: string }>();
  if (asignacion?.consolidation_id !== consolidationId) {
    return { ok: false, error: "Ese embarque ya no está en este contenedor. Recarga la página." };
  }

  // Una sola pre-orden por cliente y contenedor: si ya hay una viva (otra persona la creó o la cargó el
  // Excel), no se crea otra.
  const { data: items } = await supabase
    .from("consolidation_items")
    .select("shipment_id")
    .eq("consolidation_id", consolidationId);
  const idsContenedor = [...new Set((items ?? []).map((i: { shipment_id: string | null }) => i.shipment_id).filter((x): x is string => !!x))];
  if (idsContenedor.length > 0) {
    const { data: envios } = await supabase.from("shipments").select("id, client_markbox").in("id", idsContenedor);
    const delCliente = (envios ?? [])
      .filter((s: { client_markbox: string | null }) => claveMarkbox(s.client_markbox) === mb)
      .map((s: { id: string }) => s.id);
    if (delCliente.length > 0) {
      const { data: vivas } = await supabase
        .from("invoices")
        .select("id")
        .in("shipment_id", delCliente)
        .eq("status", "borrador")
        .is("deleted_at", null)
        .limit(1);
      if ((vivas ?? []).length > 0) {
        return { ok: false, error: "Este cliente ya tiene una pre-orden en el contenedor. Recarga la página." };
      }
    }
  }

  if (!conceptosPermitidos(lines, [])) {
    return { ok: false, error: "Selecciona los conceptos en el catálogo." };
  }
  const fd = new FormData();
  fd.set("client_markbox", (envio.client_markbox ?? mb).trim());
  fd.set("client_name", (envio.client_name ?? "").trim() || mb);
  fd.set("shipment_id", envio.id);
  if (envio.code) fd.set("shipment_code", envio.code);
  fd.set("currency", "USD");
  fd.set("lines", JSON.stringify(lines));

  const r = await createInvoice({}, fd);
  if (!r.ok || !r.createdCode) return { ok: false, error: errorDeFormulario(r) };

  const { data: creada } = await supabase
    .from("invoices")
    .select("id")
    .eq("invoice_code", r.createdCode)
    .eq("tenant_id", a.tenantId)
    .maybeSingle<{ id: string }>();
  if (!creada) return { ok: false, error: `Se creó la pre-orden ${r.createdCode}, pero no se pudo abrir. Recarga la página.` };
  return leerUna(consolidationId, creada.id);
}
