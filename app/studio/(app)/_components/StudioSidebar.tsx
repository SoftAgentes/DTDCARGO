"use client";

/**
 * StudioSidebar · DTD Studio Shell v1
 *
 * Sidebar oscuro agrupado en 5 secciones (OPERACIÓN/COMERCIAL/FINANZAS/
 * MARKETING/SISTEMA). Active state via usePathname. Collapsed state persistido
 * en localStorage. Diseño (Norte): docs/design/studio/_norte/erp/shell.jsx
 *
 * El registro de módulos vive en `lib/studio/modules.ts` (data pura, compartida
 * con la matriz RBAC). El sidebar solo ESCONDE los módulos que el rol no puede
 * ver (UX); el gate real de seguridad está en cada page.tsx vía
 * `requireModuleView` (SDD-0085). Slugs definidos en SDD-0007 §4.1.
 */

import Link from "next/link";
import { flushSync } from "react-dom";
import { registrarCierreMenuMovil } from "./mobile-navigation-dialog";
import { useDialogA11y } from "../../_components/ui/drawer/useDialogA11y";
import styles from "./StudioSidebar.module.css";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Icon } from "../../_components/icons";
import { BrandMark } from "@/components/BrandMark";
import {
  FEATURE_FLAG_DEFAULTS,
  isModuleEnabled,
  type FeatureFlags,
} from "@/lib/studio/feature-flags-types";
import { useT, t as tBase, type Locale } from "@/lib/i18n";
import {
  MODULES,
  GROUP_ORDER,
  GROUP_LABEL_KEYS,
  PARENTS,
  type Group,
  type ModuleDef,
  type ParentDef,
} from "@/lib/studio/modules";
import {
  canAccessModule,
  scopeAllowsModule,
  type RoleModuleOverrides,
  type UserModuleGrants,
} from "@/lib/studio/rbac";
import type { StudioUserRole, WarehouseScope } from "@/lib/studio/user-types";
import { BandejaBadge } from "./BandejaBadge";
import {
  GrupoFlotante,
  type EntradaMenu,
  type PosicionFlotante,
  type UnidadMenu,
} from "./GrupoFlotante";
import { GROUP_ICONS, MODULO_SUELTO_CERRADO } from "@/lib/studio/sidebar-grupos";
import { accesoCrm, destinoCrm, esRutaCrm } from "@/lib/studio/crm-acceso";
import type { ConversacionNoLeida } from "@/lib/studio/chatwoot/conversations-queries";

const STORAGE_KEY = "studio_sidebar_collapsed";
const OPEN_GROUP_KEY = "studio_sidebar_opengroup";
const PARENTS_KEY = "studio_sidebar_parents";
const SB_WIDTH_KEY = "studio_sb_w";
// Rango del slider de ancho (px). Portado del Norte: el label más largo aún
// entra en 1 línea a 200px.
const SB_MIN = 200;
const SB_MAX = 280;

/**
 * Acordeón de secciones: UN solo grupo abierto a la vez (no todos). Al navegar
 * a un módulo se abre su grupo y se colapsan los demás; `null` = todas cerradas.
 * Persistido en localStorage key `studio_sidebar_opengroup`. Patrón portado del
 * Norte vigente (`docs/design/studio/_norte/erp/shell.jsx`, estado `openGroup`).
 */

interface Props {
  /** Feature flags del tenant · sidebar oculta módulos cuyo flag esté OFF. */
  featureFlags?: FeatureFlags;
  /** Alertas de gastos activas (badge en el item "Gastos"). */
  expenseAlertCount?: number;
  /**
   * Conversaciones de Chatwoot abiertas con no leídos (SDD-0585, E2-D21), vivo por
   * Realtime. Desde SDD-0655 la Bandeja es una pestaña de CRM: el badge cuelga del
   * item «CRM» y solo se pinta si quien mira ve la Bandeja (rol + flag).
   */
  bandeja?: { tenantId: string | null; initial: ConversacionNoLeida[] };
  /**
   * Rol del user en su tenant. El sidebar esconde los módulos que el rol no
   * puede ver (matriz `ROLE_MODULE_ACCESS`, SDD-0085). El gate real lo hace la
   * page server-side; esto solo evita mostrar un link que daría redirect.
   */
  role?: StudioUserRole | null;
  /**
   * Scope de almacén del user (SDD-0139): esconde los módulos del lado que no
   * tiene asignado (cn/cola-qr/etiquetas vs ve). admin siempre ve todo.
   */
  warehouseScope?: WarehouseScope;
  /**
   * Desvíos de la matriz por rol (SDD-0252, migr 0357) — sin esto, un módulo
   * otorgado por la matriz editable no aparecería acá aunque `requireModuleView`
   * ya lo deje entrar (y viceversa con uno revocado).
   */
  overrides?: RoleModuleOverrides;
  /** Accesos adicionales de la persona (SDD-0622): suman módulos al rol. */
  grants?: UserModuleGrants;
}

export function StudioSidebar({
  featureFlags,
  expenseAlertCount = 0,
  bandeja,
  role = null,
  warehouseScope = "all",
  overrides,
  grants,
}: Props = {}) {
  const pathname = usePathname();
  const t = useT();
  // Fallback a defaults del handoff si el layout no pasó flags (SSR / tests).
  const flags = featureFlags ?? FEATURE_FLAG_DEFAULTS;
  const [desktopCollapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const desktopReturnRef = useRef<HTMLButtonElement>(null);
  const collapsed = !mobile && desktopCollapsed;
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  useDialogA11y(dialogRef, { onClose: closeMenu, pending: false, enabled: mobile && menuOpen });

  useEffect(() => registrarCierreMenuMovil(() => {
    if (dialogRef.current?.open) flushSync(closeMenu);
  }), [closeMenu]);

  useEffect(() => {
    // jsdom y entornos sin `matchMedia` se quedan en el menú de escritorio.
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(max-width: 640px)");
    const update = () => {
      const devolverFocoDesktop = !query.matches && dialogRef.current?.open;
      setMobile(query.matches);
      setMenuOpen(false);
      if (devolverFocoDesktop) requestAnimationFrame(() => desktopReturnRef.current?.focus());
    };
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!mobile || !menuOpen || !dialog) return;
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, [mobile, menuOpen]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) closeMenu(); });
    return () => { cancelled = true; };
  }, [pathname, closeMenu]);
  const [hydrated, setHydrated] = useState(false);

  // Grupo del módulo activo (según la ruta) → sección que arranca abierta.
  const activeGroup =
    MODULES.find(
      (m) => pathname === m.slug || pathname.startsWith(m.slug + "/"),
    )?.group ?? null;

  // Acordeón: arranca en el grupo activo (o el primero). Se hidrata desde
  // localStorage solo cuando no hay grupo activo (si lo hay, manda la navegación).
  const [openGroup, setOpenGroup] = useState<Group | null>(
    activeGroup ?? GROUP_ORDER[0],
  );
  const [openParents, setOpenParents] = useState<Record<string, boolean>>({});

  // Hidratar estado collapsed + restaurar la última sección abierta.
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const v = localStorage.getItem(STORAGE_KEY);
        if (v === "1") setCollapsed(true);
      } catch {
        // ignore (SSR / disabled storage)
      }
      try {
        const saved = localStorage.getItem(OPEN_GROUP_KEY);
        if (saved && !activeGroup && GROUP_ORDER.includes(saved as Group)) {
          setOpenGroup(saved as Group);
        }
      } catch {
        // ignore (disabled storage)
      }
      try {
        const rawParents = localStorage.getItem(PARENTS_KEY);
        if (rawParents) {
          setOpenParents(JSON.parse(rawParents) as Record<string, boolean>);
        }
      } catch {
        // ignore (parse error / disabled storage)
      }
      // Restaurar ancho del sidebar (slider) escribiendo la var CSS.
      try {
        const w = parseInt(localStorage.getItem(SB_WIDTH_KEY) || "", 10);
        if (w >= SB_MIN && w <= SB_MAX) {
          document.documentElement.style.setProperty("--sb-expanded", w + "px");
        }
      } catch {
        // ignore
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Al navegar a otro módulo, abrir su grupo y colapsar los demás (acordeón).
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled && activeGroup) setOpenGroup(activeGroup);
    });
    return () => {
      cancelled = true;
    };
  }, [activeGroup]);

  // SDD-0709: con el menú cerrado, la lista flotante del grupo que se oprimió.
  const [flotante, setFlotante] = useState<{ group: Group; pos: PosicionFlotante } | null>(null);
  const cerrarFlotante = useCallback(() => setFlotante(null), []);
  // Al navegar la lista se cierra (también cuando el clic ya la cerró: es idempotente).
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setFlotante(null);
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const toggleCollapsed = () => {
    if (mobile) { closeMenu(); return; }
    setFlotante(null);
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch {
      // ignore
    }
  };

  const toggleGroup = (group: Group) => {
    // Acordeón: abre este grupo y colapsa el resto; si ya estaba abierto, cierra.
    setOpenGroup((prev) => {
      const next = prev === group ? null : group;
      try {
        localStorage.setItem(OPEN_GROUP_KEY, next ?? "");
      } catch {
        // ignore
      }
      return next;
    });
  };

  // ── Sub-grupos anidados (clusters): estado de expansión por parent ──
  const toggleParent = (pid: string) => {
    setOpenParents((prev) => {
      const next = { ...prev, [pid]: !prev[pid] };
      try {
        localStorage.setItem(PARENTS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // ── Slider de ancho: arrastrar el borde derecho ajusta --sb-expanded ──
  // (patrón Norte). Escribe la var CSS en vivo; persiste al soltar. Usa el DELTA
  // desde donde arrancó el arrastre (robusto si el sidebar no pega en x=0) y
  // captura el pointer (no se pierde el `up` si el cursor sale del viewport).
  const asideRef = useRef<HTMLElement | null>(null);
  const [resizeHover, setResizeHover] = useState(false);
  const startResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    const handle = e.currentTarget;
    // El ajuste táctil puede entregar a la tira un toque del nav contiguo.
    if (e.pointerType === "touch" && !handle.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
    e.preventDefault();
    const aside = asideRef.current;
    const startX = e.clientX;
    const startW = aside?.getBoundingClientRect().width ?? SB_MIN;
    try {
      handle.setPointerCapture(e.pointerId);
    } catch {
      // ignore (navegador viejo)
    }
    if (aside) aside.style.transition = "none"; // sin lag durante el arrastre
    document.body.style.cursor = "ew-resize";
    document.body.style.userSelect = "none";
    const move = (ev: PointerEvent) => {
      const w = Math.max(
        SB_MIN,
        Math.min(SB_MAX, Math.round(startW + (ev.clientX - startX))),
      );
      document.documentElement.style.setProperty("--sb-expanded", w + "px");
    };
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      try {
        handle.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (aside) aside.style.transition = "";
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      try {
        const w = parseInt(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--sb-expanded",
          ),
          10,
        );
        if (w) localStorage.setItem(SB_WIDTH_KEY, String(w));
      } catch {
        // ignore
      }
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  };

  // Doble-click en el handle: resetea el ancho al default del stylesheet.
  const resetWidth = () => {
    document.documentElement.style.removeProperty("--sb-expanded");
    try {
      localStorage.removeItem(SB_WIDTH_KEY);
    } catch {
      // ignore
    }
  };

  // Nombre del módulo con el menú cerrado: tooltip propio (el `title` nativo tarda ~1 s).
  // Va con `position: fixed` porque el aside recorta lo que sale de su borde.
  const [tip, setTip] = useState<{ label: string; top: number; left: number } | null>(null);
  const mostrarTip = (el: HTMLElement, label: string) => {
    const r = el.getBoundingClientRect();
    setTip({ label, top: r.top + r.height / 2, left: r.right + 10 });
  };
  useEffect(() => {
    if (collapsed) return;
    queueMicrotask(() => setTip(null));
  }, [collapsed]);
  // WCAG 1.4.13: el tooltip se puede descartar con Escape, y se cierra al hacer scroll
  // del menú (si no, quedaría flotando donde estaba el enlace).
  useEffect(() => {
    if (!tip) return;
    const cerrar = () => setTip(null);
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") cerrar();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("scroll", cerrar, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("scroll", cerrar, true);
    };
  }, [tip]);

  // Match active: exacto o prefijo + "/"
  const isActive = (slug: string) =>
    pathname === slug || pathname.startsWith(slug + "/");

  // SDD-0655: «CRM» (id `kommo`) reúne Embudos y la Bandeja. El ítem se ve si se
  // ve alguna de las dos, lleva a la primera visible y queda activo en ambas.
  const crm = accesoCrm(role, flags, overrides, grants);
  const crmDestino = destinoCrm(crm);
  const hrefDe = (m: ModuleDef) => (m.id === "kommo" ? (crmDestino ?? m.slug) : m.slug);
  const activoEn = (m: ModuleDef) => (m.id === "kommo" ? esRutaCrm(pathname) : isActive(m.slug));

  // ── Unidades de una sección: hoja (módulo suelto) o cluster (parent + hijos) ──
  // El cluster se emite en la posición del PRIMER hijo, juntando a todos sus
  // hermanos. No toca routing ni RBAC: los hijos ya vienen filtrados.
  type Unit =
    | { type: "leaf"; mod: ModuleDef }
    | { type: "parent"; parent: ParentDef; children: ModuleDef[] };
  const buildUnits = (items: ModuleDef[]): Unit[] => {
    const units: Unit[] = [];
    const emitted = new Set<string>();
    for (const m of items) {
      const p = m.parent ? PARENTS[m.parent] : undefined;
      if (p) {
        if (!emitted.has(p.id)) {
          emitted.add(p.id);
          units.push({
            type: "parent",
            parent: p,
            children: items.filter((x) => x.parent === m.parent),
          });
        }
      } else {
        units.push({ type: "leaf", mod: m });
      }
    }
    return units;
  };

  // Render de un ítem-hoja (módulo). `indent` = sangría px para hijos anidados.
  const renderLeaf = (m: ModuleDef, indent = 0) => {
    const active = activoEn(m);
    const moduleLabel = m.menuLabel ?? (m.labelKey ? t(m.labelKey) : m.label);
    return (
      <Link
        key={m.id}
        href={hrefDe(m)}
        aria-current={active ? "page" : undefined}
        aria-label={collapsed ? moduleLabel : undefined}
        className={collapsed ? "studio-sb-link--cerrado" : undefined}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: collapsed ? "10px 0" : `var(--sb-item-y) 12px var(--sb-item-y) ${12 + indent}px`,
          justifyContent: collapsed ? "center" : "flex-start",
          // SDD-0603: blanco con tinta fija, el mayor contraste de la paleta en los dos
          // temas. El icono de la selección va en la misma tinta (BD-037; sin vino desde BD-076).
          background: active ? "var(--ink-side-strong)" : "transparent",
          color: active ? "var(--on-warning)" : "var(--ink-side-strong)",
          borderRadius: "var(--r-md)",
          font: `${active ? 800 : 600} ${indent && !collapsed ? "13.5" : "14"}px/1.15 var(--f-sans)`,
          textDecoration: "none",
          boxShadow: active ? "var(--shadow-sm)" : "none",
          transition:
            "background var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease)",
        }}
        onMouseEnter={(e) => {
          if (!active)
            e.currentTarget.style.background = "var(--bg-sidebar-hover)";
          if (collapsed) mostrarTip(e.currentTarget, moduleLabel);
        }}
        onMouseLeave={(e) => {
          if (!active) e.currentTarget.style.background = "transparent";
          // Con el foco de teclado en este enlace el nombre se queda hasta que salga.
          const conFoco =
            document.activeElement === e.currentTarget && e.currentTarget.matches(":focus-visible");
          if (!conFoco) setTip(null);
        }}
        onFocus={(e) => {
          if (collapsed && e.currentTarget.matches(":focus-visible"))
            mostrarTip(e.currentTarget, moduleLabel);
        }}
        onBlur={() => setTip(null)}
      >
        <span
          className="studio-sb-icono"
          style={{
            color: active ? "var(--on-warning)" : "var(--ink-side)",
            flexShrink: 0,
            display: "inline-flex",
          }}
        >
          {Icon[m.icon]?.(indent && !collapsed ? 16 : 18)}
        </span>
        {!collapsed && (
          <span
            style={{
              flex: 1,
              textAlign: "left",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {moduleLabel}
          </span>
        )}
        {!collapsed && m.id === "kommo" && crm.bandeja && bandeja?.tenantId ? (
          <BandejaBadge tenantId={bandeja.tenantId} initial={bandeja.initial} />
        ) : null}
        {!collapsed && m.id === "expenses" && expenseAlertCount > 0 && (
          <span
            aria-label={`${expenseAlertCount}`}
            style={{
              minWidth: 18,
              height: 18,
              padding: "0 5px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 9,
              background: "var(--warning)",
              color: "var(--on-warning)",
              font: "800 10px/1 var(--f-mono)",
              flexShrink: 0,
            }}
          >
            {expenseAlertCount}
          </span>
        )}
      </Link>
    );
  };

  // Render de un sub-grupo (cluster): header toggle no-navegable + hijos
  // indentados. Si un hijo está activo, el cluster se fuerza abierto.
  const renderParent = (parent: ParentDef, children: ModuleDef[]) => {
    const parentLabel = parent.labelKey ? t(parent.labelKey) : parent.label;
    if (parent.siempreAbierto) {
      const tituloId = `sidebar-section-${parent.id}`;
      return (
        <div key={parent.id} role="group" aria-labelledby={tituloId} className={styles.fixedSection}>
          <div id={tituloId} className={styles.fixedSectionTitle}>{parentLabel}</div>
          {children.map((child) => renderLeaf(child, 0))}
        </div>
      );
    }

    const pid = parent.id;
    const childActive = children.some((c) => activoEn(c));
    const pOpen = childActive || openParents[pid] === true;
    return (
      <div key={pid}>
        <button
          type="button"
          onClick={() => toggleParent(pid)}
          aria-expanded={pOpen}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "var(--sb-item-y) 12px",
            borderRadius: "var(--r-md)",
            background: childActive ? "var(--bg-sidebar-hover)" : "transparent",
            color: "var(--ink-side-strong)",
            border: "none",
            cursor: "pointer",
            font: "600 14px/1.15 var(--f-sans)",
            transition:
              "background var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease)",
          }}
          onMouseEnter={(e) => {
            if (!childActive)
              e.currentTarget.style.background = "var(--bg-sidebar-hover)";
          }}
          onMouseLeave={(e) => {
            if (!childActive) e.currentTarget.style.background = "transparent";
          }}
        >
          <span
            style={{
              color: "var(--ink-side)",
              flexShrink: 0,
              display: "inline-flex",
            }}
          >
            {Icon[parent.icon]?.(18)}
          </span>
          <span
            style={{
              flex: 1,
              textAlign: "left",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {parentLabel}
          </span>
          <span
            aria-hidden
            style={{
              display: "inline-flex",
              color: "var(--ink-side)",
              transform: `rotate(${pOpen ? 0 : -90}deg)`,
              transition: "transform var(--dur-fast) var(--ease)",
            }}
          >
            {Icon.chevD(11)}
          </span>
        </button>
        {pOpen && children.map((c) => renderLeaf(c, 16))}
      </div>
    );
  };

  // Filtrar módulos por feature flags + RBAC + scope de almacén ANTES de
  // agrupar. Módulos sin entry en MODULE_FLAG_MAP = siempre visibles (core);
  // el filtro de rol usa la matriz ROLE_MODULE_ACCESS (admin ve todo,
  // fail-closed para roles nulos); el scope esconde el lado no asignado
  // (SDD-0139; admin no se filtra por scope).
  // SDD-0655: el ítem «CRM» se ve con Embudos O con la Bandeja (ver `accesoCrm`).
  const visibleModules = MODULES.filter(
    (m) =>
      !m.hidden &&
      !m.menuHidden && // DTD-AGT-038: fuera solo del menú, no de búsqueda/accesos
      !m.dentroDe && // SDD-0655: una pestaña de otro módulo no es ítem del menú
      (m.id === "kommo"
        ? crmDestino !== null
        : isModuleEnabled(m.id, flags) && canAccessModule(role, m.id, overrides, grants)) &&
      (role === "admin" || scopeAllowsModule(warehouseScope, m.id)),
  );

  // SDD-0709 · menú cerrado: los grupos con sus unidades (hoja o subgrupo), sin el
  // módulo suelto de arriba (Dashboard). Un grupo sin nada más que mostrar se omite.
  const entradaDe = (m: ModuleDef): EntradaMenu => ({
    id: m.id,
    href: hrefDe(m),
    label: m.menuLabel ?? (m.labelKey ? t(m.labelKey) : m.label),
    icon: m.icon,
    active: activoEn(m),
    extra:
      m.id === "kommo" && crm.bandeja && bandeja?.tenantId ? (
        <BandejaBadge tenantId={bandeja.tenantId} initial={bandeja.initial} />
      ) : m.id === "expenses" && expenseAlertCount > 0 ? (
        <span aria-label={`${expenseAlertCount}`} className="studio-sb-flot__cuenta">
          {expenseAlertCount}
        </span>
      ) : undefined,
  });
  const unidadesCerrado = (items: ModuleDef[]): UnidadMenu[] =>
    buildUnits(items.filter((m) => m.id !== MODULO_SUELTO_CERRADO)).map((u) =>
      u.type === "leaf"
        ? { tipo: "hoja" as const, entrada: entradaDe(u.mod) }
        : {
            tipo: "sub" as const,
            id: u.parent.id,
            label: u.parent.labelKey ? t(u.parent.labelKey) : u.parent.label,
            icon: u.parent.icon,
            hijos: u.children.map(entradaDe),
          },
    );
  const moduloSuelto = visibleModules.find((m) => m.id === MODULO_SUELTO_CERRADO);

  const grouped = GROUP_ORDER.map((g) => ({
    group: g,
    items: visibleModules.filter((m) => m.group === g),
    isOpen: openGroup === g, // acordeón: solo una sección abierta a la vez
  })).filter((g) => g.items.length > 0); // ocultar grupos vacíos

  const sidebar = (
    <aside
      ref={asideRef}
      className={mobile ? styles.mobilePanel : styles.desktopPanel}
      onClickCapture={(event) => {
        const link = (event.target as Element).closest("a[href]");
        if (mobile && link && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0 && (!link.getAttribute("target") || link.getAttribute("target") === "_self") && !link.hasAttribute("download")) closeMenu();
      }}
      style={{
        position: "sticky",
        top: 0,
        height: "100vh",
        width: collapsed ? "var(--sb-collapsed)" : "var(--sb-expanded)",
        // Fondo de marca (BD-034): degradado navy tonal en vez de plano.
        background: "var(--grad-navy)",
        borderRight: "1px solid var(--border-side)",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        transition: hydrated ? "width var(--dur) var(--ease)" : "none",
        overflow: "hidden",
        zIndex: 50,
      }}
    >
      {/* Fondo de marca (BD-034): brillo azul tenue en la esquina superior (el rojo
          no va de ambiente, SDD-0686) + marca de agua
          "D" (isotipo mono-light, wallpaper .03) recortada por overflow:hidden.
          Decorativa y detrás del contenido (z-index:-1 dentro del stacking del aside)
          → no toca los items del nav, no captura clicks. */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          zIndex: -1,
          pointerEvents: "none",
          background:
            "radial-gradient(55% 40% at 100% 0%, rgba(127,170,240,0.12), transparent 58%)",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: "-6%",
            bottom: "-6%",
            width: "78%",
            height: "52%",
            background:
              "url('/brand/dtdcargo-isologo-mono-light.png') left bottom / contain no-repeat",
            opacity: 0.07,
          }}
        />
      </div>

      {mobile && <button type="button" className={styles.mobileControl} onClick={closeMenu}>{t("chrome.action.close")}</button>}
      {/* Logo + collapse trigger */}
      <div
        className={collapsed ? styles.brandRow : `${styles.brandRow} ${styles.brandRowOpen}`}
        style={{
          height: "var(--topbar-h)",
          display: "flex",
          alignItems: "center",
          justifyContent: collapsed ? "center" : "space-between",
          borderBottom: "1px solid var(--border-side)",
          cursor: collapsed ? "pointer" : "default",
          flexShrink: 0,
        }}
        onClick={collapsed ? toggleCollapsed : undefined}
        title={collapsed ? t("chrome.sidebar.expand") : undefined}
      >
        <Logo collapsed={collapsed} />
        {!collapsed && !mobile && (
          <button
            type="button"
            className={styles.collapseControl}
            onClick={toggleCollapsed}
            title={t("chrome.sidebar.collapse")}
            aria-label={t("chrome.sidebar.collapse")}
            style={{
              flexShrink: 0,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "var(--r-sm)",
              color: "var(--ink-side-soft)",
              background: "var(--bg-side-btn)",
              transition:
                "background var(--dur-fast) var(--ease), color var(--dur-fast) var(--ease)",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "var(--bg-side-btn-hover)";
              e.currentTarget.style.color = "var(--ink-side-strong)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "var(--bg-side-btn)";
              e.currentTarget.style.color = "var(--ink-side-soft)";
            }}
          >
            <span style={{ transform: "rotate(180deg)", display: "inline-flex" }}>
              {Icon.chevR(13)}
            </span>
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "14px 10px",
          display: "flex",
          flexDirection: "column",
          gap: 4,
        }}
      >
        {collapsed && moduloSuelto && renderLeaf(moduloSuelto, 0)}
        {collapsed &&
          grouped.map(({ group, items }) => {
            const unidades = unidadesCerrado(items);
            if (unidades.length === 0) return null;
            const nombre = GROUP_LABEL_KEYS[group] ? t(GROUP_LABEL_KEYS[group]) : group;
            return (
              <GrupoFlotante
                key={group}
                id={group}
                label={nombre}
                icon={GROUP_ICONS[group]}
                // El Dashboard va suelto arriba: estar en él no marca a OPERACIÓN.
                activo={items.some((m) => m.id !== MODULO_SUELTO_CERRADO && activoEn(m))}
                unidades={unidades}
                abierto={flotante?.group === group}
                pos={flotante?.group === group ? flotante.pos : null}
                onAbrir={(pos) => setFlotante({ group, pos })}
                onCerrar={cerrarFlotante}
                onTip={(el, texto) => (el ? mostrarTip(el, texto) : setTip(null))}
              />
            );
          })}
        {!collapsed && grouped.map(({ group, items, isOpen }) => {
          // Menú abierto: respeta el acordeón (solo el grupo abierto).
          const showItems = isOpen;
          // Rastro de "dónde estás" cuando la sección activa está cerrada: sin
          // esto, cerrar el grupo activo borra toda pista del módulo actual.
          const isActiveClosed = group === activeGroup && !isOpen;
          return (
          <div key={group} style={{ marginBottom: 6 }}>
            {!collapsed && (
              <button
                type="button"
                onClick={() => toggleGroup(group)}
                aria-expanded={isOpen}
                aria-controls={`sidebar-group-${group}`}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "var(--s-2)",
                  padding: "10px 12px",
                  font: "800 12px/1 var(--f-sans)",
                  color: "var(--ink-side)",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  transition: "color var(--dur-fast) var(--ease)",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = "var(--ink-side-strong)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = "var(--ink-side)";
                }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    color: isActiveClosed ? "var(--ink-side-strong)" : undefined,
                  }}
                >
                  {GROUP_LABEL_KEYS[group] ? t(GROUP_LABEL_KEYS[group]) : group}
                  {isActiveClosed && (
                    <span
                      aria-hidden
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: "var(--r-pill)",
                        background: "var(--ink-side-strong)",
                        flexShrink: 0,
                      }}
                    />
                  )}
                </span>
                <span
                  aria-hidden
                  style={{
                    display: "inline-flex",
                    transform: `rotate(${isOpen ? 0 : -90}deg)`,
                    transition: "transform var(--dur-fast) var(--ease)",
                  }}
                >
                  {Icon.chevD(11)}
                </span>
              </button>
            )}
            <div id={`sidebar-group-${group}`} hidden={!showItems}>
            {showItems &&
              buildUnits(items).map((u) =>
                u.type === "leaf"
                  ? renderLeaf(u.mod, 0)
                  : renderParent(u.parent, u.children),
              )}
            </div>
          </div>
          );
        })}
        {grouped.length === 0 && !collapsed && (
          <div
            style={{
              padding: "var(--s-4) var(--s-3)",
              font: "500 12px/1.5 var(--f-sans)",
              color: "var(--ink-side-soft)",
            }}
          >
            Tu cuenta todavía no tiene módulos asignados. Escríbele a un
            administrador.
          </div>
        )}
      </nav>

      {tip && collapsed && (
        <span aria-hidden="true" className="studio-sb-tip" style={{ top: tip.top, left: tip.left }}>
          {tip.label}
        </span>
      )}

      {/* Footer: collapse toggle */}
      <div
        style={{
          padding: collapsed ? "12px 8px" : "12px 14px",
          borderTop: "1px solid var(--border-side)",
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          className={`${styles.collapseControl} ${styles.footerCollapse}`}
          ref={desktopReturnRef}
          onClick={toggleCollapsed}
          aria-label={mobile ? t("chrome.action.close") : collapsed ? t("chrome.sidebar.expand") : t("chrome.sidebar.collapse")}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            padding: "var(--s-2)",
            borderRadius: "var(--r-md)",
            color: "var(--ink-side-soft)",
            background: "var(--bg-side-btn)",
            font: "500 12px/1 var(--f-sans)",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "var(--bg-side-btn-hover)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "var(--bg-side-btn)";
          }}
        >
          <span
            style={{
              transform: collapsed ? "rotate(0deg)" : "rotate(180deg)",
              display: "inline-flex",
              transition: "transform var(--dur) var(--ease)",
            }}
          >
            {Icon.chevR(14)}
          </span>
          {!collapsed && <span>{mobile ? t("chrome.action.close") : t("chrome.sidebar.collapse_short")}</span>}
        </button>
      </div>

      {/* Tira de ajuste de ancho. El doble clic restaura el ancho inicial. */}
      {!collapsed && !mobile && (
        <div
          className={styles.resizeHandle}
          onPointerDown={startResize}
          onDoubleClick={resetWidth}
          onMouseEnter={() => setResizeHover(true)}
          onMouseLeave={() => setResizeHover(false)}
          title={t("chrome.sidebar.resize")}
          aria-hidden
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            width: "var(--s-2)",
            cursor: "ew-resize",
            zIndex: 60,
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          {/* Línea visible: hairline en reposo → azul de acción claro en hover/drag (BD-076) */}
          <span
            aria-hidden
            style={{
              width: resizeHover ? 2 : 1,
              height: "100%",
              background: resizeHover
                ? "var(--accion-soft)"
                : "var(--border-side)",
              transition:
                "background var(--dur-fast) var(--ease), width var(--dur-fast) var(--ease)",
            }}
          />
        </div>
      )}
    </aside>
  );
  return <>
    <button type="button" className={styles.mobileTrigger} aria-haspopup="dialog" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>{t("chrome.sidebar.open_menu")}</button>
    {mobile ? menuOpen && <dialog ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" className={styles.mobileDialog} aria-label={t("chrome.sidebar.open_menu")} onCancel={(event) => { event.preventDefault(); closeMenu(); }}>{sidebar}</dialog> : sidebar}
  </>;
}

/**
 * Logo del Studio sidebar — alineado al Brand Book vigente (Norte).
 *
 * Reusa el componente `<BrandMark>` con variant "reverse" (cream sobre
 * navy oscuro). Solo lockup oficial — el contexto "estás en el ERP" ya
 * está cubierto por URL (/studio/*), topbar (MÓDULO · X), avatar
 * (hailuway.com) y el chrome navy distintivo del Studio.
 */
function Logo({ collapsed }: { collapsed: boolean }) {
  return (
    <div
      className={collapsed ? undefined : styles.brandLogoOpen}
      style={{
        display: "flex",
        alignItems: "center",
        minWidth: 0,
      }}
    >
      <BrandMark
        variant="reverse"
        size={collapsed ? 28 : "min(30px, calc(100cqi / 6))"}
        isologoOnly={collapsed}
      />
    </div>
  );
}

/**
 * Helper: pathname → module label (para topbar y otros).
 *
 * Si se pasa `locale`, devuelve el label traducido vía catálogo i18n;
 * si no, devuelve el label es-VE hardcoded (compat con callers viejos).
 *
 * Server components: pasar `locale` resuelto via resolveLocale().
 * Client components: usar el wrapper hook `useModuleLabel(pathname)` que
 * inyecta el locale activo del LocaleProvider.
 */
export function pathToModuleLabel(pathname: string, locale?: Locale): string {
  const match = MODULES.find(
    (m) => pathname === m.slug || pathname.startsWith(m.slug + "/"),
  );
  if (match) {
    if (locale && match.labelKey) return tBase(locale, match.labelKey);
    return match.label;
  }
  if (pathname.startsWith("/studio/ajustes")) {
    return locale ? tBase(locale, "chrome.module.settings") : "Ajustes";
  }
  return locale ? tBase(locale, "chrome.module.studio") : "DTD Studio";
}
