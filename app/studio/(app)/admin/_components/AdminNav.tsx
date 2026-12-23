"use client";

/**
 * Menú lateral de Administración (SDD-0708, opción B «el menú acompaña»).
 *
 * Lo pinta el layout de `/studio/admin` alrededor de todas sus pantallas. Cada
 * ítem va directo a la pantalla real: sin tarjeta puente. Lo que vive fuera de
 * `/studio/admin` lleva la flecha ↗ para que salir del panel no sorprenda.
 *
 * En marco estrecho (§9 de la spec) el menú es un botón «Secciones». La lista
 * abierta se cierra sola al cambiar de sección (el layout no se desmonta al
 * navegar), con Escape y con un clic fuera del menú.
 */
import { useEffect, useId, useRef, useState } from "react";
import styles from "../AdminFrame.module.css";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Icon } from "@/app/studio/_components/icons";
import {
  activeAdminSectionId,
  adminSectionHref,
  groupedAdminSections,
} from "./admin-sections";

/** El botón «Secciones» solo se ve en marco estrecho (lo decide el CSS). */
function isCompact(button: HTMLElement | null): boolean {
  return !!button && getComputedStyle(button).display !== "none";
}

/** Conectado y pintado: `display: none` (propio o de un ancestro) no deja cajas. */
function isVisible(element: HTMLElement | null): element is HTMLElement {
  return !!element && element.isConnected && element.getClientRects().length > 0;
}

export function AdminNav({ isSuperadmin }: { isSuperadmin: boolean }) {
  const regionId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname() ?? "/studio/admin";
  const searchParams = useSearchParams();
  const sectionParam = searchParams?.get("section") ?? null;
  const activeId = activeAdminSectionId(pathname, sectionParam);
  const grouped = groupedAdminSections(isSuperadmin);

  // El menú abierto queda atado a la ubicación donde se abrió. Cualquier cambio
  // de ubicación (sección o ruta) olvida la apertura durante el render, sin
  // efecto ni desmontaje: así volver a la ubicación anterior (atrás, un enlace
  // del contenido) no lo reabre. El primer render es cerrado en servidor y cliente.
  const location = `${pathname}?${sectionParam ?? ""}`;
  const [openAt, setOpenAt] = useState<string | null>(null);
  const [prevLocation, setPrevLocation] = useState(location);
  if (location !== prevLocation) {
    setPrevLocation(location);
    setOpenAt(null);
  }
  const open = openAt === location;
  const close = () => setOpenAt(null);

  // Clic fuera del menú: lo cierra. Solo escucha mientras está abierto.
  useEffect(() => {
    if (!open) return;
    const onMouseDown = (event: MouseEvent) => {
      const root = rootRef.current;
      if (root && event.target instanceof Node && !root.contains(event.target)) setOpenAt(null);
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [open]);

  // Conserva el foco al pasar entre marco ancho y estrecho. Nunca abre el menú:
  // si el foco estaba en un enlace que se esconde, va al botón «Secciones».
  useEffect(() => {
    const root = rootRef.current;
    // Sin ResizeObserver (navegador viejo, pruebas) degrada al modo ancho.
    if (!root || typeof ResizeObserver === "undefined") return;
    let frame = 0;
    const focusIsOurs = () =>
      document.activeElement === document.body || root.contains(document.activeElement);
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const button = buttonRef.current;
        if (!button || !focusIsOurs()) return;
        const active = document.activeElement;
        const focused = active === document.body ? lastFocusRef.current : (active as HTMLElement | null);
        if (!focused || !focused.isConnected || !root.contains(focused) || isVisible(focused)) return;
        if (isCompact(button)) {
          button.focus();
          return;
        }
        const destination = root.querySelector<HTMLAnchorElement>('a[aria-current="page"]')
          ?? root.querySelector<HTMLAnchorElement>("a");
        if (isVisible(destination)) destination.focus();
      });
    });
    observer.observe(root);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={styles.menu}
      data-open={open}
      onFocusCapture={(event) => { lastFocusRef.current = event.target as HTMLElement; }}
      onBlurCapture={(event) => {
        const next = event.relatedTarget as Node | null;
        if (!next || !event.currentTarget.contains(next)) lastFocusRef.current = null;
      }}
      onKeyDown={(event) => {
        // Escucha en el propio menú y solo abierto: con un panel encima, su
        // `useDialogA11y` toma el Escape antes (captura en `document`).
        if (!open || event.key !== "Escape") return;
        event.preventDefault();
        close();
        if (isCompact(buttonRef.current)) buttonRef.current?.focus();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={`studio-btn studio-btn-ghost ${styles.toggle}`}
        aria-expanded={open}
        aria-controls={regionId}
        onClick={() => setOpenAt(open ? null : location)}
      >
        Secciones
      </button>
    <nav
      id={regionId}
      className={styles.navigation}
      aria-label="Secciones de Administración"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        overflow: "hidden",
      }}
    >
      {grouped.map(({ group, items }) => (
        <div key={group}>
          <div
            style={{
              padding: "12px 14px 6px",
              font: "700 var(--t-piso)/1 var(--f-sans)",
              color: "var(--ink-soft)",
              letterSpacing: "0.12em",
              textTransform: "uppercase",
            }}
          >
            {group}
          </div>
          {items.map((s) => {
            const isActive = s.id === activeId;
            return (
              <Link
                key={s.id}
                href={adminSectionHref(s)}
                aria-current={isActive ? "page" : undefined}
                onClick={close}
                className="studio-adminnav-item"
                title={s.external ? `${s.label}: abre otro módulo del Studio` : undefined}
                aria-label={s.external ? `${s.label} (abre otro módulo del Studio)` : undefined}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 14px",
                  background: isActive ? "color-mix(in srgb, var(--ink) 8%, transparent)" : "transparent",
                  color: "var(--ink)",
                  font: `${isActive ? "700" : "500"} 13px/1.2 var(--f-sans)`,
                  textDecoration: "none",
                  position: "relative",
                }}
              >
                {isActive && (
                  <span
                    aria-hidden
                    style={{
                      position: "absolute",
                      left: 0,
                      top: 8,
                      bottom: 8,
                      width: 3,
                      background: "var(--ink)",
                      borderRadius: 2,
                    }}
                  />
                )}
                <span
                  style={{
                    color: isActive ? "var(--ink)" : "var(--ink-soft)",
                    display: "inline-flex",
                    flexShrink: 0,
                  }}
                >
                  {Icon[s.icon]?.(15)}
                </span>
                <span style={{ flex: 1, overflowWrap: "anywhere" }}>{s.label}</span>
                {s.external && (
                  <span aria-hidden style={{ color: "var(--ink-soft)", display: "inline-flex", flexShrink: 0 }}>
                    {Icon.external?.(13)}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
    </div>
  );
}
