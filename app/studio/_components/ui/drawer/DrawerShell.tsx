"use client";

/**
 * DrawerShell + DrawerFooter — scaffolding compartido para drawers y modales.
 *
 * Extraído de TMS (SDD-0019) para que cualquier módulo lo use con el mismo
 * patrón: backdrop scrim, panel (lateral o centrado), header con título +
 * cerrar, footer con form="..." HTML5 estándar (sin requestSubmit hacks).
 *
 * A11y (Fase C · rediseño ERP): focus-trap (Tab cicla dentro), Escape para
 * cerrar, foco inicial al panel, restauración de foco al desmontar,
 * `overscroll-behavior:contain`. Cualquier modal `role="dialog"` del Studio
 * debe usar este shell en vez de hand-rollear scrim + stopPropagation.
 */

import { useId, useRef } from "react";
import { Icon } from "@/app/studio/_components/icons";
import { useT } from "@/lib/i18n";
import { useDialogA11y } from "./useDialogA11y";
import { EtiquetaEstable } from "../EtiquetaEstable";

export function DrawerShell({
  title,
  subtitle,
  onClose,
  pending,
  children,
  width = 620,
  tamano,
  initialFocusRef,
  closeLabel,
  variant = "drawer",
  titleAccessory,
  closeOnBackdrop = true,
  className,
}: {
  title: string;
  subtitle?: React.ReactNode;
  onClose: () => void;
  pending: boolean;
  children: React.ReactNode;
  width?: number;
  /** SDD-0688: prevalece sobre width; omitir conserva el contrato anterior. */
  tamano?: "sm" | "md" | "lg";
  /** Clase extra en el panel (SDD-0735: objetivo táctil del diálogo). */
  className?: string;
  /** aria-label del botón cerrar. Default: traducido `chrome.action.close`. */
  closeLabel?: string;
  /** Campo inicial del formulario; se enfoca luego de guardar el disparador. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  /** `drawer` = panel lateral derecho (default). `centered` = modal centrado. */
  variant?: "drawer" | "centered";
  /** Nodo inline a la derecha del título (ej. un badge de estado). */
  titleAccessory?: React.ReactNode;
  /**
   * `false` = un clic en el fondo no cierra: solo el botón cerrar o Escape
   * (SDD-0648, D8: la ficha del CRM se cerraba por error). Default `true`.
   */
  closeOnBackdrop?: boolean;
}) {
  const t = useT();
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);

  useDialogA11y(panelRef, { onClose, pending, initialFocusRef });

  const centered = variant === "centered";

  return (
    <div
      onClick={() => closeOnBackdrop && !pending && onClose()}
      style={{
        position: "fixed",
        inset: 0,
        background: "var(--scrim)",
        // Frost del fondo al abrir el drawer/modal (BD-031). El panel sigue opaco
        // → cero riesgo de legibilidad. -webkit- de respaldo para Safari.
        backdropFilter: "var(--scrim-blur)",
        WebkitBackdropFilter: "var(--scrim-blur)",
        zIndex: 100,
        display: "flex",
        justifyContent: centered ? "center" : "flex-end",
        alignItems: centered ? "center" : "stretch",
        padding: centered ? "var(--s-4)" : 0,
        overscrollBehavior: "contain",
      }}
    >
      <aside
        ref={panelRef}
        className={[tamano ? "studio-panel-medido" : null, className ?? null].filter(Boolean).join(" ") || undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: tamano ? `min(var(--panel-${tamano}), 96vw)` : `min(${width}px, 96vw)`,
          height: centered ? "auto" : "100vh",
          maxHeight: centered ? "90vh" : undefined,
          background: "var(--bg-surface)",
          border: centered ? "1px solid var(--border)" : undefined,
          borderLeft: centered ? undefined : "1px solid var(--border)",
          borderRadius: centered ? "var(--r-lg)" : undefined,
          boxShadow: "var(--shadow-pop)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          outline: "none",
        }}
      >
        <header
          style={{
            padding: "18px 22px",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexShrink: 0,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <h2
                id={titleId}
                className="studio-display"
                style={{ fontSize: 18, margin: 0, color: "var(--ink)" }}
              >
                {title}
              </h2>
              {titleAccessory}
            </div>
            {subtitle && (
              <div
                style={{
                  font: "500 11.5px/1.3 var(--f-sans)",
                  color: "var(--ink-soft)",
                  margin: "4px 0 0",
                }}
              >
                {subtitle}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            aria-label={closeLabel ?? t("chrome.action.close")}
            className="studio-cerrar-panel"
            style={{ cursor: pending ? "wait" : undefined }}
          >
            {Icon.close(14)}
            {closeLabel ?? t("chrome.action.close")}
          </button>
        </header>
        {children}
      </aside>
    </div>
  );
}

type DrawerFooterProps = {
  onClose: () => void;
  isPending: boolean;
  /** Texto del botón cancelar. Default: traducido `chrome.action.cancel`. */
  cancelLabel?: string;
  /** Separa la acción destructiva de Cancelar y de la acción principal. */
  destructiveAction?: React.ReactNode;
  /** Ajustes locales del consumidor, sin cambiar la geometría ordinaria. */
  className?: string;
} & (
  | {
      primaryAction: React.ReactElement;
      formId?: never;
      canSubmit?: never;
      submitLabel?: never;
      pendingLabel?: never;
    }
  | {
      primaryAction?: never;
      formId: string;
      canSubmit: boolean;
      submitLabel: string;
      /** Texto del submit mientras isPending. Default: traducido `chrome.drawer.submitting`. */
      pendingLabel?: string;
    }
);

export function DrawerFooter(props: DrawerFooterProps) {
  const t = useT();
  const { onClose, isPending, cancelLabel, destructiveAction, className } = props;
  const actions = <>
    <button
      type="button"
      className="studio-btn studio-btn-ghost"
      onClick={onClose}
      disabled={isPending}
    >
      {cancelLabel ?? t("chrome.action.cancel")}
    </button>
    {props.primaryAction !== undefined ? props.primaryAction : (
      <button
        type="submit"
        form={props.formId}
        className="studio-btn studio-btn-primary"
        disabled={isPending || !props.canSubmit}
        aria-busy={isPending}
        style={{ minWidth: "max-content" }}
      >
        <EtiquetaEstable
          enCurso={isPending}
          reposo={props.submitLabel}
          textoEnCurso={props.pendingLabel ?? t("chrome.drawer.submitting")}
        />
      </button>
    )}
  </>;
  return (
    <footer
      className={className}
      style={{
        padding: "14px 22px",
        borderTop: "1px solid var(--border)",
        display: "flex",
        justifyContent: destructiveAction ? "space-between" : "flex-end",
        gap: 10,
        background: "var(--bg-surface)",
        flexShrink: 0,
      }}
    >
      {destructiveAction && <div>{destructiveAction}</div>}
      {destructiveAction ? <div className="studio-drawer-footer-acciones" style={{ display: "flex", gap: 10 }}>{actions}</div> : actions}
    </footer>
  );
}
