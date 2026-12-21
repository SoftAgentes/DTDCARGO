"use client";

/**
 * Panel de acciones contextuales para cambiar el estado del envio.
 *
 * Muestra botones segun lib/studio/shipment-actions.ts → getNextActions().
 * Cada click llama a transitionShipment() server action.
 *
 * Caso especial: "Marcar excepcion" abre un modal pidiendo tipo + nota
 * antes de cambiar el estado. La nota queda en el timeline y se muestra
 * en un banner rojo arriba del detalle (ver page.tsx).
 *
 * Para estados terminales (delivered, cancelled) muestra mensaje de cierre.
 */

import ejemplos from "./ShipmentExamples.module.css";

import { useState, useTransition, useRef } from "react";
import Link from "next/link";
import { ActionButton } from "@/app/studio/_components/ui/ActionButton";
import { transitionShipment } from "../actions";
import {
  getNextActions,
  isTerminalStatus,
} from "@/lib/studio/shipment-actions";
import { STATUS_LABELS } from "@/lib/studio/shipment-types";
import type {
  ShipmentService,
  ShipmentStatus,
} from "@/lib/studio/shipment-types";
import { useDialogA11y } from "@/app/studio/_components/ui/drawer/useDialogA11y";

type ActionVariant = "primary" | "warning" | "neutral";
const VARIANT_TO_ACTIONBUTTON: Record<ActionVariant, "dark" | "warning" | "ghost"> = {
  primary: "dark",
  warning: "warning",
  neutral: "ghost",
};

/** Tipos de excepcion sugeridos. */
const EXCEPTION_TYPES = [
  { value: "aduana", label: "Aduana — retención / inspección" },
  { value: "documentacion", label: "Documentación faltante" },
  { value: "dano", label: "Daño / avería en mercadería" },
  { value: "pago", label: "Pago pendiente del cliente" },
  { value: "cliente", label: "Cliente no responde" },
  { value: "operativa", label: "Problema operativo (camión, ruta, etc.)" },
  { value: "otro", label: "Otro" },
] as const;
type ExceptionTypeValue = (typeof EXCEPTION_TYPES)[number]["value"];

const TYPE_LABEL_MAP: Record<ExceptionTypeValue, string> = {
  aduana: "Aduana",
  documentacion: "Documentación",
  dano: "Daño",
  pago: "Pago",
  cliente: "Cliente",
  operativa: "Operativa",
  otro: "Otro",
};

const MODAL_BACKDROP: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(15, 30, 61, 0.55)",
  display: "grid",
  placeItems: "center",
  zIndex: 50,
  padding: 20,
};

const MODAL_BOX: React.CSSProperties = {
  background: "var(--bg-surface)",
  borderRadius: 10,
  border: "1px solid var(--border)",
  padding: 24,
  width: "100%",
  maxWidth: 480,
  boxShadow: "0 12px 40px rgba(15, 30, 61, 0.25)",
};

/**
 * Mapeo variant del action → clase del sistema de botones del Studio.
 * Garantiza consistencia con el resto de botones de la app.
 */
const VARIANT_CLASS: Record<"primary" | "warning" | "neutral", string> = {
  primary: "studio-btn studio-btn-dark studio-btn-sm",
  warning: "studio-btn studio-btn-warning studio-btn-sm",
  neutral: "studio-btn studio-btn-ghost studio-btn-sm",
};

export function StateActionsPanel({
  shipmentId,
  service,
  status,
}: {
  shipmentId: string;
  service: ShipmentService;
  status: ShipmentStatus;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // Modal de excepcion
  const [excModal, setExcModal] = useState(false);
  const [excType, setExcType] = useState<ExceptionTypeValue>("aduana");
  const [excNote, setExcNote] = useState("");

  const actions = getNextActions(service, status);
  const terminal = isTerminalStatus(status);

  const panelRef = useRef<HTMLDivElement>(null);

  /**
   * SDD-0290 · Cerrar el modal, en un solo lugar.
   *
   * Antes había un `useEffect` propio sólo para Escape. Se reemplaza por
   * `useDialogA11y`, que además trae focus-trap, foco inicial y restauración —
   * lo que faltaba para WCAG 2.1.2 y 2.4.3. Dos manejadores de Escape (el
   * bespoke y el del hook) habrían competido, así que el viejo se va.
   */
  const cerrarExcModal = () => {
    setExcModal(false);
    setExcNote("");
    setError(null);
  };
  useDialogA11y(panelRef, {
    onClose: cerrarExcModal,
    pending: isPending,
    // El modal se renderiza INLINE: el hook monta con el panel de acciones,
    // no con el diálogo. Sin esto no habría foco inicial al abrir.
    enabled: excModal,
  });

  const openExceptionModal = () => {
    setExcType("aduana");
    setExcNote("");
    setError(null);
    setExcModal(true);
  };

  const handleExceptionConfirm = () => {
    setError(null);
    // Formato del note: "[Tipo] descripción del operador"
    const typeLabel = TYPE_LABEL_MAP[excType];
    const cleanNote = excNote.trim();
    const composedNote = cleanNote
      ? `[${typeLabel}] ${cleanNote}`
      : `[${typeLabel}]`;

    startTransition(async () => {
      const result = await transitionShipment(
        shipmentId,
        "exception",
        composedNote,
      );
      if (result.error) {
        setError(result.error);
      } else {
        setExcModal(false);
        setExcNote("");
      }
    });
  };

  if (terminal) {
    return (
      <div>
        <div className="studio-eyebrow" style={{ marginBottom: 10 }}>
          Acciones
        </div>
        <p
          style={{
            font: "500 12.5px/1.5 var(--f-sans)",
            color: "var(--ink-soft)",
            margin: 0,
            padding: "12px 14px",
            background: "var(--bg-elevated)",
            borderRadius: 6,
            border: "1px dashed var(--border-strong)",
          }}
        >
          Envío {status === "delivered" ? "entregado" : "cancelado"}. Operación cerrada.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="studio-eyebrow" style={{ marginBottom: 10 }}>
        Acciones
      </div>

      {actions.length === 0 ? (
        <p
          style={{
            font: "500 12.5px/1.5 var(--f-sans)",
            color: "var(--ink-soft)",
            margin: 0,
          }}
        >
          Sin acciones sugeridas. Usa &quot;Agregar evento manual&quot; abajo.
        </p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {actions.map((a) =>
            a.status === "delivered" ? (
              <Link
                key={a.status}
                href="/studio/ve"
                className="studio-btn studio-btn-dark studio-btn-sm"
                style={{ justifyContent: "flex-start" }}
              >
                Confirmar entrega en Almacén VE
              </Link>
            ) : a.status === "exception" ? (
              <button
                key={a.status}
                type="button"
                onClick={openExceptionModal}
                className={VARIANT_CLASS[a.variant]}
                style={{ justifyContent: "flex-start" }}
                title={`Cambia estado a "${STATUS_LABELS[a.status]}"`}
              >
                {a.label}
              </button>
            ) : (
              <ActionButton
                key={a.status}
                variant={VARIANT_TO_ACTIONBUTTON[a.variant]}
                size="sm"
                idleLabel={a.label}
                loadingLabel="Procesando…"
                successLabel="Listo"
                title={(s) =>
                  s === "success"
                    ? `Estado: ${STATUS_LABELS[a.status]}`
                    : `Cambia estado a "${STATUS_LABELS[a.status]}"`
                }
                onAction={async () => {
                  setError(null);
                  return transitionShipment(shipmentId, a.status);
                }}
                onError={setError}
              />
            ),
          )}
        </div>
      )}

      {error && !excModal && (
        <p
          style={{
            marginTop: 10,
            color: "var(--danger)",
            font: "500 11.5px/1.4 var(--f-sans)",
          }}
        >
          {error}
        </p>
      )}

      {/* Modal de excepcion — pide tipo + nota antes de cambiar el estado */}
      {excModal && (
        <div
          style={MODAL_BACKDROP}
          onClick={() => {
            if (!isPending) {
              setExcModal(false);
              setExcNote("");
              setError(null);
            }
          }}
        >
          <div
            ref={panelRef}
            style={MODAL_BOX}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="exc-modal-title"
          >
            <h3
              id="exc-modal-title"
              className="studio-display"
              style={{ fontSize: 20, color: "var(--ink)", marginBottom: 8 }}
            >
              ⚠ Marcar excepción
            </h3>
            <p
              style={{
                font: "500 13px/1.5 var(--f-sans)",
                color: "var(--ink-soft)",
                margin: "0 0 16px",
              }}
            >
              Una excepción es un problema activo que requiere acción humana
              antes de continuar el envío. Queda registrada en el timeline y
              visible en un banner arriba del detalle.
            </p>

            <label className="studio-label" htmlFor="exc-type">
              Tipo de excepción *
            </label>
            <select
              id="exc-type"
              className="studio-input"
              value={excType}
              onChange={(e) => setExcType(e.target.value as ExceptionTypeValue)}
              autoFocus
              style={{ marginBottom: 12 }}
            >
              {EXCEPTION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>

            <label className="studio-label" htmlFor="exc-note">
              Descripción{" "}
              <span style={{ color: "var(--ink-soft)", fontWeight: 500 }}>
                (opcional pero recomendado)
              </span>
            </label>
            <textarea
              id="exc-note"
              className={`studio-input ${ejemplos.ejemplo}`}
              rows={3}
              value={excNote}
              onChange={(e) => setExcNote(e.target.value)}
              placeholder="Ej.: revisión de documentos"
              style={{ resize: "vertical", marginBottom: 12 }}
            />

            {error && (
              <p
                style={{
                  color: "var(--danger)",
                  font: "500 12px/1.4 var(--f-sans)",
                  marginBottom: 12,
                }}
              >
                {error}
              </p>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                className="studio-btn studio-btn-ghost studio-btn-sm"
                onClick={() => {
                  setExcModal(false);
                  setExcNote("");
                  setError(null);
                }}
                disabled={isPending}
              >
                Volver
              </button>
              <button
                type="button"
                className="studio-btn studio-btn-warning studio-btn-sm"
                onClick={handleExceptionConfirm}
                disabled={isPending}
                style={{ opacity: isPending ? 0.6 : 1 }}
              >
                {isPending ? "Marcando…" : "Marcar excepción"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
