"use client";

/**
 * VeRowActions — menú "···" en cada row del listado VE.
 *
 * Las acciones se muestran condicionalmente según el status actual del
 * shipment (ver availableActions en warehouse-ve-types.ts).
 *
 * Inputs adicionales (pod_signed_by, reason de incidencia) se piden con
 * un modal inline en lugar de window.prompt — refactor 2026-05-26 que
 * cierra deuda técnica `studio-tech-debt-post-sprint3` item 3 (los
 * prompts se rompían en demos con cliente).
 *
 * Cuando llegue refactor completo de TMS, "Asignar reparto" delega al
 * módulo TMS con form completo (ya hecho).
 */

import { useId, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ActionMenu, type ActionMenuItem } from "@/app/studio/_components/ui/ActionMenu";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { ConfirmDialog } from "@/app/studio/_components/ui/ConfirmDialog";
import { useDialogA11y } from "@/app/studio/_components/ui/drawer/useDialogA11y";
import {
  VE_ACTION_LABELS,
  availableActions,
  type VeAction,
} from "@/lib/studio/warehouse-ve-types";
import type { ShipmentStatus } from "@/lib/studio/shipment-types";
import {
  markCustomsReleasedAction,
  markDeliveredAction,
  reportIncidentAction,
} from "../actions";

interface Props {
  shipmentId: string;
  status: ShipmentStatus;
  /** Deprecated post-SDD-0019: el flow asignar reparto va a TMS. Se mantiene
   *  como prop opcional para no romper callers existentes. */
  currentDeliveryAddress?: string | null;
}

/** Estado del modal inline · null = cerrado. */
type PromptState =
  | null
  | {
      kind: "delivered";
      title: string;
      label: string;
      placeholder: string;
      required: boolean;
      multiline: boolean;
    }
  | {
      kind: "incident";
      title: string;
      label: string;
      placeholder: string;
      required: boolean;
      multiline: boolean;
    };

export function VeRowActions({
  shipmentId,
  status,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<PromptState>(null);
  const [deliveryDecision, setDeliveryDecision] = useState<{
    receivedBy: string;
    requestRef: string;
  } | null>(null);
  const [deliveryError, setDeliveryError] = useState<string>();

  const actions = availableActions(status);

  const handle = (action: VeAction) => {
    setError(null);

    if (action === "view_detail") {
      router.push(`/studio/tracking/${shipmentId}`);
      return;
    }

    if (action === "mark_customs_released") {
      startTransition(async () => {
        const result = await markCustomsReleasedAction(shipmentId);
        if (result?.error) setError(result.error);
        else if (result?.ok) router.refresh();
      });
      return;
    }

    if (action === "assign_delivery") {
      router.push(`/studio/tms?view=route&shipment=${shipmentId}`);
      return;
    }

    if (action === "mark_delivered") {
      setPrompt({
        kind: "delivered",
        title: "Identificar receptor",
        label: "¿Quién recibió la entrega?",
        placeholder: "Nombre del receptor",
        required: true,
        multiline: false,
      });
      return;
    }

    if (action === "report_incident") {
      setPrompt({
        kind: "incident",
        title: "Reportar incidencia",
        label: "Describe qué pasó",
        placeholder: "Ej: caja dañada al recibir, falta una unidad…",
        required: true,
        multiline: true,
      });
      return;
    }
  };

  const menuItems: ActionMenuItem[] = actions.map((action) => ({
    key: action,
    label: VE_ACTION_LABELS[action],
    role: action === "report_incident" ? "destructive" : "default",
    onSelect: () => handle(action),
  }));

  /** Confirm del modal · llama la action correspondiente. */
  const onPromptConfirm = (value: string) => {
    if (!prompt) return;
    const trimmed = value.trim();
    if (prompt.required && !trimmed) {
      setError("Este campo es obligatorio.");
      return;
    }
    if (prompt.kind === "delivered") {
      setPrompt(null);
      setDeliveryError(undefined);
      setDeliveryDecision({
        receivedBy: trimmed,
        requestRef: `warehouse-ve-delivery:${shipmentId}:${crypto.randomUUID()}`,
      });
      return;
    }
    startTransition(async () => {
      const result = await reportIncidentAction(shipmentId, { reason: trimmed });
      setPrompt(null);
      if (result?.error) setError(result.error);
      else if (result?.ok) router.refresh();
    });
  };

  const confirmDelivery = (reason: string) => {
    if (!deliveryDecision || pending) return;
    startTransition(async () => {
      setDeliveryError(undefined);
      try {
        const result = await markDeliveredAction({
          shipmentId,
          from: status,
          receivedBy: deliveryDecision.receivedBy,
          reason,
          requestRef: deliveryDecision.requestRef,
        });
        if (result.error) {
          setDeliveryError(result.error);
          return;
        }
        setDeliveryDecision(null);
        router.refresh();
      } catch {
        setDeliveryError(
          "No se pudo confirmar la entrega. Conservamos la referencia para reintentar.",
        );
      }
    });
  };

  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      <ActionMenu
        items={menuItems}
        ariaLabel="Acciones del shipment VE"
        align="end"
        size="sm"
        disabled={pending}
      />

      {error &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            style={{
              position: "fixed",
              right: "var(--s-4)",
              bottom: "var(--s-4)",
              zIndex: 1200,
              maxWidth: 360,
            }}
          >
            <Aviso tono="error" compacto>
              {error}
            </Aviso>
          </div>,
          document.body,
        )}

      {prompt && (
        <PromptModal
          title={prompt.title}
          label={prompt.label}
          placeholder={prompt.placeholder}
          required={prompt.required}
          multiline={prompt.multiline}
          pending={pending}
          onCancel={() => setPrompt(null)}
          onConfirm={onPromptConfirm}
        />
      )}
      <ConfirmDialog
        open={deliveryDecision !== null}
        danger
        reason
        reasonRequired
        holdToConfirm
        initialFocus="safe"
        title="Confirmar entrega manual"
        message={
          deliveryDecision
            ? `Receptor: ${deliveryDecision.receivedBy}. Esta decisión cerrará el embarque como entregado y quedará en auditoría. Es una constancia manual y no sustituye el POD sellado con foto y firma de la PWA de Despacho.`
            : ""
        }
        confirmLabel="Confirmar entrega"
        holdLabel="Mantén para confirmar"
        reasonLabel="Evidencia o motivo de la confirmación"
        reasonPlaceholder="Ej. Receptor identificado y entrega verificada por Operaciones"
        pending={pending}
        error={deliveryError}
        onCancel={() => {
          if (pending) return;
          setDeliveryDecision(null);
          setDeliveryError(undefined);
        }}
        onConfirm={confirmDelivery}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// PromptModal · reemplazo de window.prompt() con UI nativa del Studio
// ─────────────────────────────────────────────────────────────

function PromptModal({
  title,
  label,
  placeholder,
  required,
  multiline,
  pending,
  onCancel,
  onConfirm,
}: {
  title: string;
  label: string;
  placeholder: string;
  required: boolean;
  multiline: boolean;
  pending: boolean;
  onCancel: () => void;
  onConfirm: (value: string) => void;
}) {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const inputId = useId();

  useDialogA11y(panelRef, {
    onClose: onCancel,
    pending,
    initialFocusRef: inputRef,
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(value);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending) onCancel();
      }}
      style={{
        position: "fixed",
        inset: 0,
        background: "var(--scrim)",
        backdropFilter: "var(--scrim-blur)",
        WebkitBackdropFilter: "var(--scrim-blur)",
        zIndex: 200,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--s-4)",
        overscrollBehavior: "contain",
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        style={{
          background: "var(--bg-surface)",
          color: "var(--ink)",
          width: "100%",
          maxWidth: 440,
          maxHeight: "calc(100dvh - 32px)",
          overflowY: "auto",
          borderRadius: "var(--r-lg)",
          boxShadow: "var(--shadow-pop)",
          padding: "var(--s-6)",
          display: "flex",
          flexDirection: "column",
          gap: "var(--s-4)",
          outline: "none",
        }}
      >
        <h2
          id={titleId}
          style={{
            margin: 0,
            font: "800 18px/1.2 var(--f-display)",
            color: "var(--ink)",
          }}
        >
          {title}
        </h2>

        <form
          onSubmit={submit}
          style={{ display: "flex", flexDirection: "column", gap: "var(--s-3)" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label className="studio-label" htmlFor={inputId} style={{ margin: 0 }}>
              {label}
              {required && (
                <span style={{ color: "var(--danger)", marginLeft: "var(--s-1)" }}>*</span>
              )}
            </label>
            {multiline ? (
              <textarea
                id={inputId}
                ref={inputRef as React.RefObject<HTMLTextAreaElement>}
                className="studio-input"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={placeholder}
                required={required}
                disabled={pending}
                rows={4}
                style={{ resize: "vertical", minHeight: 96 }}
              />
            ) : (
              <input
                id={inputId}
                ref={inputRef as React.RefObject<HTMLInputElement>}
                type="text"
                className="studio-input"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={placeholder}
                required={required}
                disabled={pending}
              />
            )}
          </div>

          <div
            style={{
              display: "flex",
              gap: "var(--s-2)",
              justifyContent: "flex-end",
              marginTop: "var(--s-1)",
            }}
          >
            <button
              type="button"
              onClick={onCancel}
              disabled={pending}
              className="studio-btn studio-btn-ghost studio-btn-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={pending}
              className="studio-btn studio-btn-primary studio-btn-sm"
            >
              {pending ? "Guardando…" : "Confirmar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
