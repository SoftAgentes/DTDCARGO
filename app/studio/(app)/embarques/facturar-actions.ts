/**
 * SDD-0674 · EXC-0674 — Server action del botón «Facturar» en Embarques.
 *
 * Factura un cliente del contenedor, o todos los clientes a la vez (modo contenedor completo), con
 * la RPC `exc0674_facturar` (migr 0564). La RPC hace todo o nada en una transacción: correlativo,
 * factura emitida en USD, asiento y rastro. Antes de llamarla se comprueba el rol (accounting o
 * admin; Sam, 2026-11-18: operaciones no factura) y se parsea cada monto. La base vuelve a comprobarlo todo.
 *
 * Después, como `emitInvoice`, avisa por correo cada factura emitida según las reglas de Mailing
 * (best-effort: si el correo falla, la factura ya se emitió).
 *
 * Excepción con nombre: estas facturas NO pasan por el gate legal AUT-04 de la app. Lo decidió Sam
 * el 2026-11-18 y queda como `legal_ack = 'exc_0674'` en `exc0674_facturas` (spec §3.1 a).
 *
 * SDD-0690: `emitirPreordenesExc0674Action` emite pre-órdenes que ya existen (los precios del Excel),
 * por cliente o todas las del contenedor («Facturar todo»), con la RPC `exc0674_emitir_borradores`
 * (migr 0569). No recibe montos: emite lo que diga la pre-orden. Misma excepción, ampliada por Sam el
 * 2026-11-20 (spec 0690 §3.4).
 *
 * SDD-0718: Embarques ya no usa `facturarExc0674Action` (el monto tecleado); un cliente sin pre-orden la
 * crea en el editor (`preorden-actions.ts`) y se emite por aquí. `emitirPreordenesExc0674Action` recibe
 * además la `write_version` que vio la persona en la previsualización: si alguna cambió, no emite nada.
 * Es una comprobación previa (la RPC 0569 no recibe la versión); queda una ventana de milisegundos entre
 * esa lectura y la RPC, que no se cierra sin migración.
 */

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { getStudioAccess, moduleEditDenial } from "@/lib/studio/rbac-guard";
import { fireMailEvent } from "@/lib/studio/mail/mail-rule-engine";
import { varsDeFacturaEmitida } from "@/lib/studio/invoice-mail-vars";
import {
  claveMarkbox,
  esMarkboxComodin,
  MENSAJE_COMODIN_NO_FACTURABLE,
  mensajeErrorExc0674,
  parsearMontoUsd,
  rolFacturaExc0674,
} from "@/lib/studio/exc0674";

export type MontoAFacturar = { clientMarkbox: string; total: string };

export type ResultadoFacturarExc0674 =
  | { ok: true; facturas: { clientMarkbox: string; invoiceCode: string; totalUsd: number }[] }
  | { ok: false; error: string };

type FacturaDeRpc = {
  client_markbox: string;
  invoice_id: string;
  invoice_code: string;
  billed_markbox: string;
  billed_name: string | null;
  shipment_code: string | null;
  issued_at: string;
  due_date: string;
  total_usd: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PREORDEN_CAMBIO =
  "Una pre-orden cambió mientras la revisabas. No se emitió ninguna factura: vuelve a abrir la previsualización.";

export async function facturarExc0674Action(
  consolidationId: string,
  montos: MontoAFacturar[],
  confirmacion: string,
): Promise<ResultadoFacturarExc0674> {
  const supabase = await createClient();
  // Candado RBAC de Facturación: un accounting al que le quitaron «invoices» por override no emite.
  const denegado = await moduleEditDenial(supabase, "invoices");
  if (denegado) return { ok: false, error: denegado };
  const { role, tenantId } = await getStudioAccess(supabase);
  if (!rolFacturaExc0674(role) || !tenantId) {
    return { ok: false, error: "Tu rol no puede facturar desde Embarques." };
  }
  if (confirmacion !== "Confirmado") {
    return { ok: false, error: "Falta la confirmación. No se emitió ninguna factura." };
  }
  if (typeof consolidationId !== "string" || !UUID.test(consolidationId)) {
    return { ok: false, error: "No se reconoce el contenedor." };
  }
  if (!Array.isArray(montos) || montos.length === 0 || montos.length > 500) {
    return { ok: false, error: "No hay clientes para facturar." };
  }

  const vistos = new Set<string>();
  const pMontos: { client_markbox: string; total_usd: number }[] = [];
  for (const m of montos) {
    const mb = claveMarkbox(m?.clientMarkbox);
    if (!mb || vistos.has(mb)) return { ok: false, error: "La lista de clientes no es válida." };
    // SDD-0731: el comodín DTD-0000 no es un cliente real y no se factura.
    if (esMarkboxComodin(mb)) return { ok: false, error: MENSAJE_COMODIN_NO_FACTURABLE };
    vistos.add(mb);
    const p = parsearMontoUsd(String(m?.total ?? ""));
    if (!p.ok) return { ok: false, error: `${mb}: ${p.error}` };
    pMontos.push({ client_markbox: mb, total_usd: p.centavos / 100 });
  }

  const { data, error } = await supabase.rpc("exc0674_facturar", {
    p_consolidation_id: consolidationId,
    p_montos: pMontos,
    p_confirmacion: "Confirmado",
  });
  if (error) return { ok: false, error: mensajeErrorExc0674(error.message) };

  const facturas = (((data ?? {}) as { facturas?: FacturaDeRpc[] }).facturas ?? []);
  return cerrarEmision(tenantId, facturas);
}

const SIN_COMPROBAR_EMBARQUE =
  "No se pudo comprobar el Shipping Mark del embarque de la pre-orden. No se emitió ninguna factura.";
const MARCA_DISTINTA =
  "La pre-orden tiene un Shipping Mark distinto al de su embarque. Corrígela antes de emitir; no se emitió ninguna factura.";

/**
 * SDD-0731 · La RPC 0569 atribuye la emisión al Shipping Mark del embarque (`shipments.client_markbox`),
 * mientras la factura puede estar a nombre del aliado raíz del cliente (ese es el caso legítimo en que
 * difieren). Devuelve true si el emisor facturado coincide con el cliente del embarque o con su aliado raíz.
 */
async function markboxFacturadoCompatible(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  mbFacturada: string,
  mbEnvio: string,
): Promise<boolean> {
  if (mbFacturada === mbEnvio) return true;
  const { data: clientes, error: errCli } = await supabase
    .from("clients")
    .select("id, markbox, aliado_id")
    .eq("tenant_id", tenantId)
    .is("deleted_at", null)
    .ilike("markbox", mbEnvio);
  if (errCli) return false;
  const cliente = ((clientes ?? []) as { id: string; markbox: string | null; aliado_id: string | null }[]).find(
    (c) => claveMarkbox(c.markbox) === mbEnvio,
  );
  if (!cliente?.aliado_id) return false;

  const { data: aliados, error: errAli } = await supabase
    .from("aliados")
    .select("id, parent_aliado_id, client_id")
    .eq("tenant_id", tenantId);
  if (errAli) return false;
  const filas = (aliados ?? []) as { id: string; parent_aliado_id: string | null; client_id: string | null }[];
  let actual = filas.find((a) => a.id === cliente.aliado_id);
  for (let n = 0; actual && n < 10 && actual.parent_aliado_id; n++) {
    const padre = filas.find((a) => a.id === actual!.parent_aliado_id);
    if (!padre) return false;
    actual = padre;
  }
  if (!actual || actual.parent_aliado_id || !actual.client_id) return false;
  const { data: raiz, error: errRaiz } = await supabase
    .from("clients")
    .select("markbox")
    .eq("id", actual.client_id)
    .eq("tenant_id", tenantId)
    .is("deleted_at", null)
    .maybeSingle<{ markbox: string | null }>();
  if (errRaiz || !raiz) return false;
  return claveMarkbox(raiz.markbox) === mbFacturada;
}

/**
 * SDD-0690 · «Facturar» de una pre-orden, o «Facturar todo» (todas las del contenedor): las emite tal
 * como están, todo o nada. La base vuelve a comprobar rol, lista, confirmación y estado `borrador`.
 */
export async function emitirPreordenesExc0674Action(
  consolidationId: string,
  invoiceIds: string[],
  confirmacion: string,
  /**
   * SDD-0718 · id → `write_version` que vio la persona en la previsualización. Si alguna pre-orden
   * cambió desde entonces, no se emite ninguna: lo emitido tiene que ser lo que se vio.
   */
  versiones?: Record<string, string>,
): Promise<ResultadoFacturarExc0674> {
  const supabase = await createClient();
  const denegado = await moduleEditDenial(supabase, "invoices");
  if (denegado) return { ok: false, error: denegado };
  const { role, tenantId } = await getStudioAccess(supabase);
  if (!rolFacturaExc0674(role) || !tenantId) {
    return { ok: false, error: "Tu rol no puede facturar desde Embarques." };
  }
  if (confirmacion !== "Confirmado") {
    return { ok: false, error: "Falta la confirmación. No se emitió ninguna factura." };
  }
  if (typeof consolidationId !== "string" || !UUID.test(consolidationId)) {
    return { ok: false, error: "No se reconoce el contenedor." };
  }
  if (!Array.isArray(invoiceIds) || invoiceIds.length === 0 || invoiceIds.length > 500) {
    return { ok: false, error: "No hay pre-órdenes para facturar." };
  }
  const ids = new Set<string>();
  for (const id of invoiceIds) {
    if (typeof id !== "string" || !UUID.test(id) || ids.has(id)) {
      return { ok: false, error: "La lista de pre-órdenes no es válida." };
    }
    ids.add(id);
  }

  if (versiones !== undefined) {
    const vistos = Object.keys(versiones ?? {});
    // Exactamente los ids que se emiten, cada uno con su versión: ninguno pasa sin comprobar.
    if (
      vistos.length !== ids.size ||
      vistos.some((id) => !ids.has(id) || !/^\d+$/.test(String(versiones[id])))
    ) {
      return { ok: false, error: "La lista de pre-órdenes no es válida." };
    }
  }
  // SDD-0731 · Una pre-orden del comodín DTD-0000 no se emite, ni sola ni en lote. La consulta
  // también sirve para la comprobación previa de `write_version` (SDD-0718).
  const { data: filas, error: errLectura } = await supabase
    .from("invoices")
    .select("id, write_version, client_markbox, shipment_id")
    .in("id", [...ids]);
  if (errLectura) return { ok: false, error: "No se pudieron comprobar las pre-órdenes. No se emitió ninguna factura." };
  const leidas = (filas ?? []) as {
    id: string;
    write_version: number | string;
    client_markbox: string | null;
    shipment_id: string | null;
  }[];
  if (leidas.some((f) => esMarkboxComodin(f.client_markbox))) {
    return { ok: false, error: MENSAJE_COMODIN_NO_FACTURABLE };
  }
  if (versiones !== undefined) {
    const actuales = new Map(leidas.map((f) => [f.id, String(f.write_version)]));
    if (Object.keys(versiones).some((id) => actuales.get(id) !== String(versiones[id]))) {
      return { ok: false, error: PREORDEN_CAMBIO };
    }
  }
  // SDD-0731 · La RPC 0569 resuelve el cliente por `shipments.client_markbox`: se comprueba también
  // aquí, no solo `invoices.client_markbox`. Si difieren, solo se admite el caso de aliado raíz.
  if (leidas.some((f) => !f.shipment_id)) {
    return { ok: false, error: SIN_COMPROBAR_EMBARQUE };
  }
  const shipmentIds = [...new Set(leidas.map((f) => f.shipment_id!).filter(Boolean))];
  if (shipmentIds.length > 0) {
    const { data: envios, error: errEnvios } = await supabase
      .from("shipments")
      .select("id, client_markbox")
      .eq("tenant_id", tenantId)
      .is("deleted_at", null)
      .in("id", shipmentIds);
    if (errEnvios) return { ok: false, error: SIN_COMPROBAR_EMBARQUE };
    const markboxEnvio = new Map(
      ((envios ?? []) as { id: string; client_markbox: string | null }[]).map((s) => [s.id, s.client_markbox]),
    );
    for (const f of leidas) {
      const crudo = markboxEnvio.get(f.shipment_id!);
      if (crudo === undefined) return { ok: false, error: SIN_COMPROBAR_EMBARQUE };
      const mbEnvio = claveMarkbox(crudo);
      if (esMarkboxComodin(mbEnvio)) return { ok: false, error: MENSAJE_COMODIN_NO_FACTURABLE };
      const mbFacturada = claveMarkbox(f.client_markbox);
      if (mbFacturada !== mbEnvio) {
        const compatible = await markboxFacturadoCompatible(supabase, tenantId, mbFacturada, mbEnvio);
        if (!compatible) return { ok: false, error: MARCA_DISTINTA };
      }
    }
  }

  const { data, error } = await supabase.rpc("exc0674_emitir_borradores", {
    p_consolidation_id: consolidationId,
    p_invoice_ids: [...ids],
    p_confirmacion: "Confirmado",
  });
  if (error) return { ok: false, error: mensajeErrorExc0674(error.message) };

  const facturas = (((data ?? {}) as { facturas?: FacturaDeRpc[] }).facturas ?? []);
  return cerrarEmision(tenantId, facturas);
}

/** Correo por factura emitida (best-effort), revalidación y resultado. Común a las dos acciones. */
async function cerrarEmision(
  tenantId: string,
  facturas: FacturaDeRpc[],
): Promise<ResultadoFacturarExc0674> {
  // Correo de factura emitida, igual que emitInvoice (SDD-0305). Best-effort.
  try {
    const admin = createAdminClient();
    for (const f of facturas) {
      await fireMailEvent(admin, tenantId, {
        event: "invoice_emitted",
        vars: varsDeFacturaEmitida(
          {
            invoice_code: f.invoice_code,
            client_markbox: f.billed_markbox,
            client_name: f.billed_name,
            shipment_code: f.shipment_code,
            currency: "USD",
            fx_rate: null,
            total_amount: Number(f.total_usd),
            due_date: f.due_date,
          },
          f.issued_at,
          f.due_date,
        ),
        clientMarkbox: f.billed_markbox,
        clientName: f.billed_name ?? "",
        sourceRef: { kind: "invoice", id: f.invoice_id },
      });
    }
  } catch (e) {
    console.error("[exc0674] fireMailEvent falló:", e);
  }

  revalidatePath("/studio/embarques");
  revalidatePath("/studio/facturacion");
  return {
    ok: true,
    facturas: facturas.map((f) => ({
      clientMarkbox: f.client_markbox,
      invoiceCode: f.invoice_code,
      totalUsd: Number(f.total_usd),
    })),
  };
}
