import type { Metadata } from "next";
import type { SupabaseClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/db/server";
import {
  getMyShipment,
  getPortalClientPrincipal,
  type PortalClientPrincipal,
} from "@/lib/portal/portal-queries";
import {
  listMyShipmentEvents,
  stepDatesFromEvents,
} from "@/lib/portal/shipment-events-queries";
import { getHiddenPortalStatusesForPortal } from "@/lib/studio/notifications/portal-visibility-queries";
import { listShipmentNotificationHistory } from "@/lib/studio/notifications/notification-history-queries";
import type { ShipmentStatus } from "@/lib/shared/shipment-public";
import { showShipmentAcceptanceCta } from "@/lib/portal/demo";
import {
  getPendingAcceptanceForShipment,
  type PendingAcceptanceInvoice,
} from "@/lib/portal/portal-legal-queries";
import { PortalShipmentDetailNorte } from "./_components/PortalShipmentDetailNorte";
import {
  listShipmentDocuments,
  signDocumentUrls,
} from "@/lib/studio/shipment-document-queries";
import { createAdminClient } from "@/lib/db/admin";
import {
  getShipmentNaviera,
  getShipmentTrackingSnapshot,
} from "@/lib/studio/naviera-tracking/queries";
import type { NavieraSnapshot } from "@/lib/studio/naviera-tracking/types";
import type { TrackingSnapshotRow } from "@/lib/studio/naviera-tracking/snapshot-queries";
import {
  estimarSeguimiento,
  etaPuertoConocida,
} from "@/lib/portal/seguimiento-estimado";
import { getPublishedTrackingPlanForShipment } from "@/lib/studio/tracking-manual-queries";
import type { TrackingPlanWithMeta } from "@/lib/studio/tracking-manual";
import { estimarSeguimientoManual } from "@/lib/portal/seguimiento-manual";
import { leerPrecioDeEnvio, SIN_PRECIO, type PrecioPortal } from "@/lib/portal/precio-estimado";
import type { ShipmentService } from "@/lib/studio/shipment-types";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  return { title: `Envío ${decodeURIComponent(code)}` };
}

export default async function PortalShipmentDetailPage({ params }: Props) {
  const { code: raw } = await params;
  const code = decodeURIComponent(raw);

  const supabase = await createClient();
  const [shipment, principal] = await Promise.all([
    getMyShipment(supabase, code),
    getPortalClientPrincipal(supabase),
  ]);
  // RLS sólo devuelve envíos del cliente logueado; si no hay match (ajeno o
  // inexistente) → 404, no exponemos la diferencia.
  if (!shipment) notFound();
  const client = principal?.client ?? null;

  // Documentos del envío (SDD-0042 Fase 3b). El shipment ya viene verificado por
  // markbox (getMyShipment) y la RLS de shipment_documents filtra por markbox;
  // las signed URLs se firman con admin client (un cliente puro no puede leer el
  // bucket por tenant vía storage RLS).
  const documents = await listShipmentDocuments(supabase, shipment.id);
  const docUrls = documents.length
    ? await signDocumentUrls(
        createAdminClient(),
        documents.map((d) => d.storage_path),
      )
    : {};

  // Hitos con fecha real (SDD-0132): el stepper de ambos detalles muestra la
  // fecha de cada paso (del evento más antiguo de ese status). RLS portal por
  // markbox (migr 0196) + filtro explícito.
  const events = await listMyShipmentEvents(supabase, shipment.id);
  const stepDates = stepDatesFromEvents(events);

  // Hitos ocultos del stepper (SDD-0156 · Slice D): la config por tenant puede
  // ocultar un status del portal (ej. "en aduana" → se dispara cobro anticipado
  // en su lugar). La RPC deriva cliente y tenant desde auth.uid(), sin aceptar
  // ids de entrada. Falla-seguro → set vacío (muestra todo). Sin principal
  // Portal válido no se consulta, igual que antes.
  const hiddenStatuses: ReadonlySet<ShipmentStatus> = client
    ? await getHiddenPortalStatusesForPortal(supabase)
    : new Set<ShipmentStatus>();

  // Historial de avisos enviados de este envío (SDD-0156 · Slice C · loose end).
  // Read-only, scopeado al envío PROPIO (admin, sin RLS de cliente sobre la cola).
  const admin = createAdminClient();
  const notificationHistory = await listShipmentNotificationHistory(
    admin,
    shipment.id,
  );

  // SDD-0721: la cadena naviera se usa solo en el servidor para calcular la
  // estimacion; nunca se pasa al cliente. El cliente no recibe contenedor,
  // sello, buque, viaje, BL ni booking. Si el contenedor tiene un plan manual
  // publicado, sus fechas mandan sobre la estimacion anterior.
  let naviera: NavieraSnapshot | null = null;
  let live: TrackingSnapshotRow | null = null;
  let planManual: TrackingPlanWithMeta | null = null;
  try {
    [naviera, live] = await Promise.all([
      getShipmentNaviera(admin, shipment.id),
      getShipmentTrackingSnapshot(admin, shipment.id),
    ]);
  } catch {
    naviera = null;
    live = null;
  }
  try {
    planManual = await getPublishedTrackingPlanForShipment(admin, shipment.id);
  } catch {
    planManual = null;
  }

  const estimado =
    estimarSeguimientoManual({
      plan: planManual,
      ahoraIso: new Date().toISOString(),
      status: shipment.status,
      service: shipment.service,
      stepDates,
    }) ??
    estimarSeguimiento({
      etaPuertoConocida: etaPuertoConocida(live, naviera),
      ahoraIso: new Date().toISOString(),
      status: shipment.status,
      service: shipment.service,
      stepDates,
      itinerario: naviera
        ? {
            pod: naviera.pod,
            etd: naviera.etd,
            eta: naviera.eta,
            transitDays: naviera.transitDays ?? null,
          }
        : null,
    });

  // Orden DDP de ESTE envío esperando aceptación (SDD-0075 §1 · Slice A). Gate
  // propio (`showShipmentAcceptanceCta`): NORTE_PORTAL_LIVE ya está en true, así
  // que sin él el CTA saldría vivo para todos. Best-effort → un fallo del admin
  // client no rompe el detalle del envío (el card simplemente no aparece).
  const pendingAcceptance =
    principal && showShipmentAcceptanceCta(principal.client.markbox)
      ? await loadPendingAcceptance(admin, principal, shipment.id)
      : null;

  // SDD-0734 · Precio estimado del envío (o facturado / pendiente de medida).
  // Sólo con principal Portal coherente; el scope es su tenant + Shipping Mark.
  let precio: PrecioPortal = SIN_PRECIO;
  if (principal) {
    precio = await leerPrecioDeEnvio({
      admin,
      scope: {
        tenantId: principal.tenantId,
        clientId: principal.client.id,
        markbox: principal.client.markbox,
      },
      envio: {
        id: shipment.id,
        code: shipment.code,
        service: shipment.service as ShipmentService,
        destination: shipment.destination,
        volumeM3: shipment.volumeM3,
        weightKg: shipment.weightKg,
      },
    });
  }

  return (
    <PortalShipmentDetailNorte
      shipment={shipment}
      documents={documents}
      signedUrls={docUrls}
      stepDates={stepDates}
      estimado={estimado}
      hiddenStatuses={hiddenStatuses}
      notificationHistory={notificationHistory}
      pendingAcceptance={pendingAcceptance}
      precio={precio}
    />
  );
}

/**
 * La orden DDP de este envío que espera aceptación (SDD-0075 §1 · Slice A).
 * Toma tenant y Shipping Mark del principal de sesión (SDD-0552: ya no relee
 * `clients.tenant_id` con el admin) y delega en la query, que scopea por tenant
 * + markbox — misma invariante que el dashboard. Best-effort: un fallo del admin
 * client no debe romper el detalle del envío → null (el card no se muestra).
 */
async function loadPendingAcceptance(
  admin: SupabaseClient,
  principal: PortalClientPrincipal,
  shipmentId: string,
): Promise<PendingAcceptanceInvoice | null> {
  try {
    return await getPendingAcceptanceForShipment(admin, {
      tenantId: principal.tenantId,
      markbox: principal.client.markbox,
      shipmentId,
    });
  } catch {
    return null;
  }
}
