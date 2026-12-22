import { formatCbm } from "@/lib/shared/cbm";
import { fmtNumero } from "@/lib/shared/cifras";
import type { ComponentProps } from "react";
import Link from "next/link";
import { buildWhatsAppLink } from "@/lib/design-tokens";
import { ArrowIcon, WhatsAppIcon } from "@/components/Icon";
import {
  SERVICE_LABELS,
  SERVICE_SHORT_LABELS,
  STATUS_LABELS,
  buildTimeline,
  estimatePortalEta,
  type PortalShipmentDetail,
  type ShipmentService,
  type ShipmentStatus,
} from "@/lib/portal/portal-types";
import type { PendingAcceptanceInvoice } from "@/lib/portal/portal-legal-queries";
import {
  rotuloFuente,
  type SeguimientoEstimado,
} from "@/lib/portal/seguimiento-estimado";
import type { PortalNotificationHistoryItem } from "@/lib/studio/notifications/notification-history-queries";
import type { PrecioPortal } from "@/lib/portal/precio-estimado";
import { PortalPrecioEstimado } from "../../../../_components/PortalPrecioEstimado";
import { StatusBadge } from "../../../../_components/StatusBadge";
import { PortalDocsCard } from "../../../../_components/PortalDocsCard";
import { PortalNotificationHistory } from "../../../../_components/PortalNotificationHistory";
import { PortalTrackingEnConstruccion } from "../../../../_components/PortalTrackingEnConstruccion";
import { PendingAcceptanceCard } from "../../../_components/PendingAcceptanceCard";

/**
 * Detalle de envío — REDISEÑO NORTE (founder 2026-06-20). GATEADO al demo; los
 * clientes reales siguen con el detalle actual. Eleva el detalle a la imagen del
 * Norte (`PortalShipmentDetail` de `_norte/portal/app.jsx`): STEPPER HORIZONTAL de
 * seguimiento (en vez del timeline vertical) + 2 columnas (detalle de la carga ·
 * documentos). Server component: recibe lo que ya calculó la página (envío +
 * documentos + URLs firmadas) — cero query nueva.
 *
 * El stepper sale de `buildTimeline(status, service)` (flow canónico del repo).
 * Honesto donde no hay data: sin Naviera/ETD/Valor declarado (Tier 1 Naviera).
 */
type DocsProps = ComponentProps<typeof PortalDocsCard>;

export function PortalShipmentDetailNorte({
  shipment,
  documents,
  signedUrls,
  stepDates,
  estimado,
  hiddenStatuses,
  notificationHistory,
  pendingAcceptance,
  precio,
}: {
  shipment: PortalShipmentDetail;
  documents: DocsProps["documents"];
  signedUrls: DocsProps["signedUrls"];
  /**
   * SDD-0734 · Precio estimado del envío (o facturado / pendiente de medida).
   * null/undefined = no se muestra (datos no disponibles o fuera de alcance).
   */
  precio?: PrecioPortal | null;
  /** Fecha real (ISO) por status del stepper (SDD-0132). Opcional. */
  stepDates?: Partial<Record<ShipmentStatus, string>>;
  /**
   * Seguimiento estimado desde el zarpe (SDD-0627). null = todavía no zarpó o
   * ya no aplica: el stepper queda como antes, sólo con fechas reales.
   */
  estimado?: SeguimientoEstimado | null;
  /** Statuses ocultos por config del tenant (SDD-0156 · visible_in_portal). */
  hiddenStatuses?: ReadonlySet<ShipmentStatus>;
  /** Historial de avisos enviados de este envío (SDD-0156 · Slice C). */
  notificationHistory?: PortalNotificationHistoryItem[];
  /**
   * Orden DDP de ESTE envío esperando aceptación (SDD-0075 §1 · Slice A). null =
   * nada que aceptar (o el CTA aún no está prendido para este cliente). La página
   * ya resolvió el gate `showShipmentAcceptanceCta` + la query.
   */
  pendingAcceptance?: PendingAcceptanceInvoice | null;
}) {
  const svc = SERVICE_LABELS[shipment.service];
  const serviceLabel = svc.sub ? `${svc.primary} · ${svc.sub}` : svc.primary;
  const route =
    shipment.origin || shipment.destination
      ? `${shipment.origin ?? "—"} → ${shipment.destination ?? "—"}`
      : null;
  // SDD-0627 · después del zarpe manda la estimación desde el zarpe; antes, la
  // heurística de siempre por servicio. Una entrega estimada que ya pasó no se
  // muestra con su fecha vencida: dice «Pendiente de confirmar».
  const eta = estimado ? estimado.entregaIso : estimatePortalEta(shipment);
  const entregaPorConfirmar = estimado?.entregaVencida ?? false;
  const waLink = buildWhatsAppLink(
    `Hola DTD Cargo, tengo una consulta sobre mi envío ${shipment.code}.`,
  );

  return (
    <div>
      <Link
        href="/portal/envios"
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-grey-500 hover:text-ink transition-colors"
      >
        <ArrowIcon size={15} className="rotate-180" /> Volver a mis envíos
      </Link>

      {/* Header: código + ruta + tipo + estado */}
      <div className="mt-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="min-w-0">
          <div
            className="text-[30px] sm:text-[40px] leading-none text-ink"
            style={{
              fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
              letterSpacing: "-0.02em",
            }}
          >
            {shipment.code}
          </div>
          <div className="mt-3 flex items-center gap-2.5 flex-wrap text-[15px]">
            <span className="font-bold text-ink">{cityOf(shipment.origin)}</span>
            <span className="text-grey-500">→</span>
            <span className="font-bold text-ink">
              {cityOf(shipment.destination)}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold text-grey-700 bg-grey-100">
              {SERVICE_SHORT_LABELS[shipment.service]}
            </span>
          </div>
        </div>
        <StatusBadge status={shipment.status} />
      </div>

      {/* Aceptación cosida al ciclo del envío (SDD-0075 §1 · Slice A): arriba del
          stepper porque es lo ÚNICO que frena el avance de la carga — sin aceptar,
          no se emite la factura. Mismo card del dashboard (acceso duplicado, no
          movido: /portal/facturas/[code]/aceptar sigue siendo la pantalla). */}
      {pendingAcceptance ? (
        <div className="mt-6">
          <PendingAcceptanceCard
            pending={[pendingAcceptance]}
            heading="Este envío espera tu aceptación para que podamos facturarlo."
          />
        </div>
      ) : null}

      {/* SDD-0514 · aviso de seguimiento en construcción. Va ARRIBA del stepper
          y no en su lugar: si el envío ya tiene hitos con fecha, se siguen
          viendo debajo. */}
      <PortalTrackingEnConstruccion className="mt-8" />

      {/* Stepper de seguimiento (horizontal, canónico) */}
      <div className="mt-8 card-shadow bg-white border border-grey-200 rounded-[18px] p-6 sm:p-8">
        <h2 className="text-[12px] font-bold tracking-[0.12em] uppercase text-grey-500 mb-7">
          Seguimiento
        </h2>
        <Stepper
          status={shipment.status}
          service={shipment.service}
          stepDates={stepDates}
          estimatedDates={estimado?.porEtapa}
          overdueSteps={estimado?.vencidas}
          hiddenStatuses={hiddenStatuses}
        />
        {estimado ? (
          <p
            className="mt-6 text-[12px] text-grey-700 leading-[1.5]"
            data-testid="seguimiento-estimado-nota"
          >
            <span className="font-bold">Fechas estimadas.</span> Las marcadas
            «Est.» las calculamos {rotuloFuente(estimado.fuente)}.
            {estimado.fuente === "terrestre" ? (
              <> Pueden moverse con la ruta.</>
            ) : (
              <>
                {estimado.puertoReal
                  ? null
                  : estimado.etaPuertoIso
                    ? ` Llegada estimada a puerto: ${formatDate(estimado.etaPuertoIso)}.`
                    : " La llegada a puerto está por confirmar."}{" "}
                Pueden moverse con la aduana y la operación.
              </>
            )}
          </p>
        ) : null}
        <p
          className={`${estimado ? "mt-2" : "mt-6"} text-[12px] text-grey-500 leading-[1.5]`}
        >
          Las actualizaciones de estado las carga nuestro equipo a medida que tu
          carga avanza.
        </p>
      </div>

      {/* 2 columnas: detalle de la carga · documentos */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="card-shadow bg-white border border-grey-200 rounded-[18px] p-6 sm:p-8">
          <h2 className="text-[12px] font-bold tracking-[0.12em] uppercase text-grey-500">
            Detalle de la carga
          </h2>
          <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            <Field label="Servicio" value={serviceLabel} />
            {route ? <Field label="Ruta" value={route} mono /> : null}
            {shipment.volumeM3 != null ? (
              <Field
                label="Volumen"
                value={formatCbm(shipment.volumeM3, { unit: true })}
                mono
              />
            ) : null}
            {shipment.weightKg != null ? (
              <Field
                label="Peso"
                value={`${fmtNumero(shipment.weightKg, { max: 0 })} kg`}
                mono
              />
            ) : null}
            {shipment.arrivedDestinationAt ? (
              <Field
                label="Llegó a bodega VE"
                value={formatDate(shipment.arrivedDestinationAt)}
                highlight
              />
            ) : entregaPorConfirmar ? (
              <Field
                label="Entrega estimada"
                value="Pendiente de confirmar"
                highlight
                hint="La fecha estimada ya pasó; se actualiza cuando tu carga avance."
              />
            ) : eta ? (
              <Field
                label="Entrega estimada"
                value={formatDate(eta)}
                highlight
                hint="Estimada, sujeta a aduana y tránsito."
              />
            ) : null}
          </dl>

          {precio && precio.estado !== "sin_precio" ? (
            <div className="mt-6">
              <PortalPrecioEstimado precio={precio} />
            </div>
          ) : null}

          <div className="mt-8 pt-6 border-t border-grey-200">
            <p className="text-[13.5px] text-grey-700 leading-[1.55]">
              ¿Necesitas un cambio o tienes una duda sobre este envío? Escríbele
              a tu asesor.
            </p>
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost mt-4 inline-flex items-center gap-2"
            >
              <WhatsAppIcon size={18} /> Consultar por WhatsApp
            </a>
          </div>
        </div>

        <PortalDocsCard documents={documents} signedUrls={signedUrls} />
      </div>

      {/* Historial de avisos enviados (SDD-0156 · Slice C). Se oculta si no hay. */}
      {notificationHistory && notificationHistory.length > 0 ? (
        <div className="mt-6">
          <PortalNotificationHistory items={notificationHistory} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Instante a mostrar. Una `date` pura ('YYYY-MM-DD', como `sailings.eta`) se
 * ancla a mediodía UTC: con la zona de Caracas, la medianoche UTC caería en el
 * día anterior.
 */
function instante(iso: string): Date {
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00Z` : iso);
}

/** Fecha del hito (ISO) → "12 jun" corto para el stepper, o null si no parseable. */
function formatStepDate(iso: string | undefined): string | null {
  if (!iso) return null;
  try {
    const d = instante(iso);
    if (Number.isNaN(d.getTime())) return null;
    // SDD-0627 · en hora de Caracas: el servidor corre en UTC.
    return d.toLocaleDateString("es-VE", {
      day: "2-digit",
      month: "short",
      timeZone: "America/Caracas",
    });
  } catch {
    return null;
  }
}

/**
 * Stepper horizontal de seguimiento. Usa `buildTimeline` (estados done/active/
 * pending/exception del flow canónico por servicio). Scroll horizontal en pantallas
 * chicas para no apretar los pasos.
 */
function Stepper({
  status,
  service,
  stepDates,
  estimatedDates,
  overdueSteps,
  hiddenStatuses,
}: {
  status: ShipmentStatus;
  service: ShipmentService;
  stepDates?: Partial<Record<ShipmentStatus, string>>;
  /** Fecha ESTIMADA de las etapas que faltan (SDD-0627). */
  estimatedDates?: Partial<Record<ShipmentStatus, string>>;
  /** Etapas cuya fecha estimada ya pasó sin ocurrir (SDD-0627): «Por confirmar». */
  overdueSteps?: readonly ShipmentStatus[];
  hiddenStatuses?: ReadonlySet<ShipmentStatus>;
}) {
  const steps = buildTimeline(status, service, hiddenStatuses);
  return (
    <div className="overflow-x-auto -mx-1 px-1">
      <div className="flex">
        {steps.map((step, i) => {
          const done = step.state === "done";
          const active = step.state === "active";
          const exception = step.state === "exception";
          const reached = done || active || exception;
          const dotBg = active
            ? "var(--color-white)"
            : exception
              ? "var(--color-status-danger)"
              : reached
                ? "var(--color-ink)"
                : "var(--color-grey-100)";
          const dotBorder = exception
            ? "var(--color-status-danger)"
            : reached
              ? "var(--color-ink)"
              : "var(--color-grey-300)";
          // El paso ACTUAL se distingue como anillo de tinta hueco ("estás aquí"); los
          // completados van en tinta sólida con ✓.
          const dotColor = active
            ? "var(--color-ink)"
            : reached
              ? "var(--color-paper)"
              : "var(--color-grey-500)";
          return (
            <div
              key={step.status}
              className="relative flex flex-col items-center text-center px-1"
              style={{ flex: "1 0 auto", minWidth: 72 }}
            >
              {i > 0 ? (
                <span
                  className="absolute h-0.5"
                  style={{
                    top: 12,
                    left: "calc(-50% + 13px)",
                    right: "calc(50% + 13px)",
                    background: reached
                      ? "var(--color-ink)"
                      : "var(--color-grey-200)",
                  }}
                />
              ) : null}
              <span
                className="grid place-items-center rounded-full text-[11px] font-bold"
                style={{
                  width: 26,
                  height: 26,
                  background: dotBg,
                  border: `2px solid ${dotBorder}`,
                  color: dotColor,
                  boxShadow: active
                    ? "0 0 0 3px color-mix(in srgb, var(--color-ink) 22%, transparent)"
                    : undefined,
                }}
              >
                {done ? "✓" : exception ? "!" : i + 1}
              </span>
              <span
                className="mt-2 text-[10.5px] leading-tight"
                style={{
                  fontWeight: active ? 800 : 600,
                  color: active
                    ? "var(--color-ink)"
                    : reached
                      ? "var(--color-grey-700)"
                      : "var(--color-grey-500)",
                }}
              >
                {STATUS_LABELS[step.status]}
              </span>
              {/* Fecha real del hito (SDD-0132) — solo si la operación la registró. */}
              {formatStepDate(stepDates?.[step.status]) ? (
                <span className="mt-0.5 text-[9.5px] font-semibold text-grey-500 leading-tight">
                  {formatStepDate(stepDates?.[step.status])}
                </span>
              ) : !reached && formatStepDate(estimatedDates?.[step.status]) ? (
                // SDD-0627 · fecha ESTIMADA de una etapa que falta: se rotula
                // «Est.» y se lee entera para lectores de pantalla.
                <span
                  className="mt-0.5 text-[9.5px] italic text-grey-500 leading-tight"
                  aria-label={`Fecha estimada: ${formatStepDate(estimatedDates?.[step.status])}`}
                  data-testid={`stepper-estimado-${step.status}`}
                >
                  Est. {formatStepDate(estimatedDates?.[step.status])}
                </span>
              ) : !reached && overdueSteps?.includes(step.status) ? (
                // SDD-0627 · la fecha estimada ya pasó y la etapa no ocurrió: no
                // se muestra una fecha vencida.
                <span
                  className="mt-0.5 text-[9.5px] italic text-grey-500 leading-tight"
                  data-testid={`stepper-por-confirmar-${step.status}`}
                >
                  Por confirmar
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  highlight = false,
  mono = false,
  hint,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  mono?: boolean;
  hint?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-[11px] font-semibold tracking-[0.12em] uppercase text-grey-500">
        {label}
      </dt>
      <dd
        className={`text-[15.5px] ${
          highlight ? "font-extrabold text-ink" : "font-semibold text-ink"
        }`}
        style={
          mono
            ? { fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }
            : undefined
        }
      >
        {value}
      </dd>
      {hint ? <span className="text-[11.5px] text-grey-500">{hint}</span> : null}
    </div>
  );
}

/** Ciudad (parte antes de la coma) para el header. */
function cityOf(loc: string | null): string {
  if (!loc) return "—";
  return loc.split(",")[0]?.trim() || loc;
}

function formatDate(iso: string): string {
  try {
    const d = instante(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("es-VE", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "America/Caracas",
    });
  } catch {
    return "—";
  }
}
