"use client";

/**
 * Menú de acciones rápidas del Studio (SDD-0735, fase 1).
 *
 * Botón + circular con la marca DTD en el topbar (y versión en panel para el
 * widget del dashboard). Ofrece secciones Crear / Recibir / Favoritos, todas
 * filtradas EN SERVIDOR con `getStudioAccess`, overrides, grants, scope y
 * feature flags. La personalización (agregar, quitar, reordenar y marcar
 * favoritos) vive en el menú y se guarda en `user_metadata.studio_shortcuts`;
 * esa preferencia NUNCA decide acceso.
 *
 * Sigue el patrón canónico de `ActionMenu`: panel en portal con posición fija
 * (sin clipping), `role="menu"`, roving focus con flechas/Home/End, Escape
 * devuelve foco al trigger, Tab cierra sin secuestrar y clic afuera no ejecuta.
 * No reutiliza `ActionMenu` directamente porque este menú necesita secciones,
 * trigger propio con marca y diálogo de personalización.
 */

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { BrandMark } from "@/components/BrandMark";
import { Icon } from "@/app/studio/_components/icons";
import { DrawerShell } from "@/app/studio/_components/ui/drawer/DrawerShell";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import { guardarAccionesRapidasAction } from "@/app/studio/(app)/_actions/acciones-rapidas-actions";
import {
  SECCIONES_ACCIONES_RAPIDAS,
  type AccionRapidaDef,
  type PantallaFavoritaDef,
} from "@/lib/studio/acciones-rapidas/catalogo";
import {
  MAX_ACCIONES_GUARDADAS,
  MAX_FAVORITOS_GUARDADOS,
  accionesVisibles,
  favoritosVisibles,
  resolverPreferenciasAccionesRapidas,
  type AccionesRapidasServidor,
  type PreferenciasAccionesRapidas,
} from "@/lib/studio/acciones-rapidas/preferencias";

const NO_SUSCRIBE = () => () => {};
const EVENTO_ACCIONES_RAPIDAS = "studio:acciones-rapidas";

/** Serializa los guardados: el último clic es el último en llegar. */
let colaGuardado: Promise<unknown> = Promise.resolve();
function guardarEnCuenta(prefs: PreferenciasAccionesRapidas): Promise<boolean> {
  const siguiente = colaGuardado.then(async () => {
    try {
      const r = await guardarAccionesRapidasAction(prefs);
      return "ok" in r;
    } catch {
      return false;
    }
  });
  colaGuardado = siguiente;
  return siguiente;
}

export interface AccionesRapidasMenuProps extends AccionesRapidasServidor {
  preferenciasIniciales: PreferenciasAccionesRapidas | null;
  /** `topbar` = trigger circular con portal; `panel` = secciones inline (dashboard). */
  variant?: "topbar" | "panel";
}

const estiloControl: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0 8px",
  gap: 6,
  borderRadius: "var(--r-sm)",
  border: "1px solid var(--border)",
  background: "var(--bg-surface)",
  color: "var(--ink)",
  font: "600 12px/1 var(--f-sans)",
  cursor: "pointer",
};

/** Fila de opción del menú o del panel. `menu` usa role=menuitem y tabIndex -1. */
function EnlaceRapido({
  item,
  modo,
  onNavigate,
}: {
  item: AccionRapidaDef | PantallaFavoritaDef;
  modo: "menu" | "panel";
  onNavigate?: () => void;
}) {
  return (
    <a
      href={item.href}
      role={modo === "menu" ? "menuitem" : undefined}
      tabIndex={modo === "menu" ? -1 : undefined}
      onClick={onNavigate}
      className="studio-acciones-rapidas__item"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 7,
        width: "100%",
        padding: "7px 10px",
        borderRadius: "var(--r-sm)",
        border: 0,
        textDecoration: "none",
        textAlign: "left",
        font: "600 12.5px/1.2 var(--f-sans)",
        color: "var(--ink)",
        cursor: "pointer",
      }}
    >
      <span aria-hidden="true" style={{ display: "inline-flex", color: "var(--ink-soft)" }}>
        {Icon[item.icon](14)}
      </span>
      {item.label}
    </a>
  );
}

function ContenidoSecciones({
  servidor,
  preferencias,
  modo,
  onNavigate,
}: {
  servidor: AccionesRapidasServidor;
  preferencias: PreferenciasAccionesRapidas;
  modo: "menu" | "panel";
  onNavigate?: () => void;
}) {
  const acciones = accionesVisibles(servidor, preferencias);
  const favoritos = favoritosVisibles(servidor, preferencias);
  const etiquetaSeccion = new Map(SECCIONES_ACCIONES_RAPIDAS.map((s) => [s.id, s.label]));

  // Respeta el orden elegido en Personalizar: agrupa sólo tramos consecutivos
  // de la misma sección, sin reeordenar por Crear/Recibir. Mover un botón de
  // Recibir encima de uno de Crear se refleja tal cual en el menú.
  const tramos: { seccion: AccionRapidaDef["seccion"]; label: string; items: AccionRapidaDef[] }[] = [];
  for (const item of acciones) {
    const ultimo = tramos[tramos.length - 1];
    if (ultimo && ultimo.seccion === item.seccion) {
      ultimo.items.push(item);
    } else {
      tramos.push({
        seccion: item.seccion,
        label: etiquetaSeccion.get(item.seccion) ?? item.seccion,
        items: [item],
      });
    }
  }

  if (modo === "menu") {
    // Dentro de role="menu" sólo hay menuitem, group y separator: los títulos
    // visibles salen del pseudo-elemento CSS de cada group, con su aria-label.
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {tramos.map((tramo) => (
          <div
            key={`${tramo.seccion}-${tramo.items[0].id}`}
            role="group"
            aria-label={tramo.label}
            data-seccion={tramo.label}
            className="studio-acciones-rapidas__grupo"
            style={{ display: "flex", flexDirection: "column", gap: 2 }}
          >
            {tramo.items.map((item) => (
              <EnlaceRapido key={item.id} item={item} modo="menu" onNavigate={onNavigate} />
            ))}
          </div>
        ))}
        {tramos.length > 0 && (
          <div role="separator" className="studio-acciones-rapidas__separador" />
        )}
        <div
          role="group"
          aria-label="Favoritos"
          data-seccion="Favoritos"
          className="studio-acciones-rapidas__grupo"
          style={{ display: "flex", flexDirection: "column", gap: 2 }}
        >
          {favoritos.length === 0 ? (
            <button
              type="button"
              role="menuitem"
              aria-disabled="true"
              tabIndex={-1}
              className="studio-acciones-rapidas__vacio"
              style={{
                width: "100%",
                border: 0,
                background: "transparent",
                textAlign: "left",
                cursor: "default",
              }}
            >
              Sin favoritos. Marca pantallas frecuentes desde Personalizar.
            </button>
          ) : (
            favoritos.map((item) => (
              <EnlaceRapido key={item.id} item={item} modo="menu" onNavigate={onNavigate} />
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {tramos.map((tramo) => (
        <div
          key={`${tramo.seccion}-${tramo.items[0].id}`}
          role="group"
          aria-label={tramo.label}
          style={{ display: "flex", flexDirection: "column", gap: 2 }}
        >
          <div className="studio-acciones-rapidas__titulo">{tramo.label}</div>
          {tramo.items.map((item) => (
            <EnlaceRapido key={item.id} item={item} modo="panel" onNavigate={onNavigate} />
          ))}
        </div>
      ))}
      <div role="separator" className="studio-acciones-rapidas__separador" />
      <div
        role="group"
        aria-label="Favoritos"
        style={{ display: "flex", flexDirection: "column", gap: 2 }}
      >
        <div className="studio-acciones-rapidas__titulo">Favoritos</div>
        {favoritos.length === 0 ? (
          <p className="studio-acciones-rapidas__vacio">
            Sin favoritos. Marca pantallas frecuentes desde Personalizar.
          </p>
        ) : (
          favoritos.map((item) => (
            <EnlaceRapido key={item.id} item={item} modo="panel" onNavigate={onNavigate} />
          ))
        )}
      </div>
    </div>
  );
}

function PersonalizarDialog({
  accionesDisponibles,
  favoritosDisponibles,
  preferencias,
  onCambiar,
  onClose,
}: {
  accionesDisponibles: AccionRapidaDef[];
  favoritosDisponibles: PantallaFavoritaDef[];
  preferencias: PreferenciasAccionesRapidas;
  onCambiar: (prefs: PreferenciasAccionesRapidas) => void;
  onClose: () => void;
}) {
  const porId = new Map(accionesDisponibles.map((a) => [a.id, a]));
  const seleccionadas = preferencias.acciones
    .map((id) => porId.get(id))
    .filter((a): a is AccionRapidaDef => Boolean(a));
  const seleccionadasSet = new Set(seleccionadas.map((a) => a.id));
  const porAgregar = accionesDisponibles.filter((a) => !seleccionadasSet.has(a.id));
  const favoritosSet = new Set(preferencias.favoritos);

  const mover = (id: string, delta: -1 | 1) => {
    const actuales = seleccionadas.map((a) => a.id);
    const i = actuales.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= actuales.length) return;
    const next = [...actuales];
    [next[i], next[j]] = [next[j], next[i]];
    onCambiar({ ...preferencias, acciones: next });
  };
  const quitar = (id: string) => {
    onCambiar({
      ...preferencias,
      acciones: seleccionadas.map((a) => a.id).filter((x) => x !== id),
    });
  };
  const agregar = (id: string) => {
    const actuales = seleccionadas.map((a) => a.id);
    if (actuales.includes(id) || actuales.length >= MAX_ACCIONES_GUARDADAS) return;
    onCambiar({ ...preferencias, acciones: [...actuales, id] });
  };
  const alternarFavorito = (id: string, marcar: boolean) => {
    const actuales = preferencias.favoritos.filter((x) => favoritosDisponibles.some((f) => f.id === x));
    const next = marcar
      ? actuales.includes(id)
        ? actuales
        : [...actuales, id].slice(0, MAX_FAVORITOS_GUARDADOS)
      : actuales.filter((x) => x !== id);
    onCambiar({ ...preferencias, favoritos: next });
  };

  return (
    <DrawerShell
      title="Personalizar acciones rápidas"
      subtitle="Agrega, quita o reordena botones y marca tus pantallas favoritas."
      variant="centered"
      tamano="md"
      pending={false}
      className="studio-acciones-rapidas-dialog"
      onClose={onClose}
    >
      <div style={{ padding: "16px 22px", overflowY: "auto", display: "flex", flexDirection: "column", gap: 20 }}>
        <section aria-labelledby="personalizar-botones">
          <h3 id="personalizar-botones" className="studio-eyebrow" style={{ margin: "0 0 8px" }}>
            Botones del menú
          </h3>
          {seleccionadas.length === 0 ? (
            <p className="studio-acciones-rapidas__vacio">No tienes botones en el menú.</p>
          ) : (
            <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
              {seleccionadas.map((item, i) => (
                <li
                  key={item.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                    padding: "8px 10px",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--r-md)",
                    background: "var(--bg-surface)",
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 7, flex: 1, minWidth: 120 }}>
                    <span aria-hidden="true" style={{ display: "inline-flex", color: "var(--ink-soft)" }}>
                      {Icon[item.icon](14)}
                    </span>
                    <span style={{ font: "600 12.5px/1.2 var(--f-sans)", color: "var(--ink)" }}>{item.label}</span>
                  </span>
                  <button
                    type="button"
                    className="studio-acciones-rapidas__control"
                    style={estiloControl}
                    aria-label={`Subir ${item.label}`}
                    title={`Subir ${item.label}`}
                    disabled={i === 0}
                    onClick={() => mover(item.id, -1)}
                  >
                    {Icon.chevU(12)}
                  </button>
                  <button
                    type="button"
                    className="studio-acciones-rapidas__control"
                    style={estiloControl}
                    aria-label={`Bajar ${item.label}`}
                    title={`Bajar ${item.label}`}
                    disabled={i === seleccionadas.length - 1}
                    onClick={() => mover(item.id, 1)}
                  >
                    {Icon.chevD(12)}
                  </button>
                  <button
                    type="button"
                    className="studio-acciones-rapidas__control"
                    style={estiloControl}
                    aria-label={`Quitar ${item.label}`}
                    onClick={() => quitar(item.id)}
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ol>
          )}
          {porAgregar.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div className="studio-acciones-rapidas__titulo">Agregar botones</div>
              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                {porAgregar.map((item) => (
                  <li
                    key={item.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "6px 10px",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--r-md)",
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 7, flex: 1, minWidth: 120 }}>
                      <span aria-hidden="true" style={{ display: "inline-flex", color: "var(--ink-soft)" }}>
                        {Icon[item.icon](14)}
                      </span>
                      <span style={{ font: "500 12.5px/1.2 var(--f-sans)", color: "var(--ink)" }}>{item.label}</span>
                    </span>
                    <button
                      type="button"
                      className="studio-acciones-rapidas__control"
                      style={estiloControl}
                      aria-label={`Agregar ${item.label}`}
                      onClick={() => agregar(item.id)}
                      disabled={seleccionadas.length >= MAX_ACCIONES_GUARDADAS}
                    >
                      Agregar
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section aria-labelledby="personalizar-favoritos">
          <h3 id="personalizar-favoritos" className="studio-eyebrow" style={{ margin: "0 0 8px" }}>
            Pantallas favoritas
          </h3>
          {favoritosDisponibles.length === 0 ? (
            <p className="studio-acciones-rapidas__vacio">No hay pantallas frecuentes disponibles para tu rol.</p>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
              {favoritosDisponibles.map((item) => (
                <li key={item.id}>
                  <label
                    className="studio-acciones-rapidas__check"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "6px 10px",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--r-md)",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      className="studio-checkbox"
                      checked={favoritosSet.has(item.id)}
                      onChange={(e) => alternarFavorito(item.id, e.target.checked)}
                    />
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 7, flex: 1 }}>
                      <span aria-hidden="true" style={{ display: "inline-flex", color: "var(--ink-soft)" }}>
                        {Icon[item.icon](14)}
                      </span>
                      <span style={{ font: "600 12.5px/1.2 var(--f-sans)", color: "var(--ink)" }}>{item.label}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <div style={{ padding: "12px 22px", borderTop: "1px solid var(--border)", display: "flex", justifyContent: "flex-end" }}>
        <button
          type="button"
          className="studio-btn studio-btn-primary studio-acciones-rapidas__control"
          onClick={onClose}
        >
          Listo
        </button>
      </div>
    </DrawerShell>
  );
}

export function AccionesRapidasMenu({
  acciones,
  favoritos,
  porDefecto,
  preferenciasIniciales,
  variant = "topbar",
}: AccionesRapidasMenuProps) {
  const toast = useToast();
  const servidor: AccionesRapidasServidor = { acciones, favoritos, porDefecto };
  const [guardadas, setGuardadas] = useState<PreferenciasAccionesRapidas | null>(preferenciasIniciales);
  const preferencias = resolverPreferenciasAccionesRapidas(servidor, guardadas);
  const [personalizarOpen, setPersonalizarOpen] = useState(false);

  // El topbar y el widget del dashboard pueden estar montados a la vez: el
  // evento mantiene sincronizada la preferencia en la misma sesión.
  useEffect(() => {
    const alCambiar = (e: Event) => {
      const detalle = (e as CustomEvent<PreferenciasAccionesRapidas>).detail;
      if (detalle) setGuardadas(detalle);
    };
    window.addEventListener(EVENTO_ACCIONES_RAPIDAS, alCambiar);
    return () => window.removeEventListener(EVENTO_ACCIONES_RAPIDAS, alCambiar);
  }, []);

  const avisarFallo = useCallback(() => {
    toast.show({
      eventKey: "studio:acciones-rapidas-no-guardadas",
      tone: "warning",
      priority: "normal",
      scope: "system",
      dedupeKey: "studio:acciones-rapidas-no-guardadas",
      message: "No se pudo guardar en tu usuario. El cambio quedó solo en esta sesión.",
    });
  }, [toast]);

  const aplicar = (next: PreferenciasAccionesRapidas) => {
    setGuardadas(next);
    window.dispatchEvent(new CustomEvent<PreferenciasAccionesRapidas>(EVENTO_ACCIONES_RAPIDAS, { detail: next }));
    void guardarEnCuenta(next).then((ok) => {
      if (!ok) avisarFallo();
    });
  };

  const [abierto, setAbierto] = useState(false);
  const [foco, setFoco] = useState<"primera" | "ultima">("primera");
  const [caja, setCaja] = useState<{ top: number; left: number } | null>(null);
  const montado = useSyncExternalStore(NO_SUSCRIBE, () => true, () => false);
  const envoltorioRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const sinOpciones = acciones.length === 0 && favoritos.length === 0;

  const opciones = useCallback(
    () =>
      Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          '[role="menuitem"]:not([aria-disabled="true"])',
        ) ?? [],
      ),
    [],
  );

  const cerrarYDevolverFoco = useCallback(() => {
    setAbierto(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const alClicAfuera = (e: MouseEvent) => {
      const t = e.target as Node;
      if (envoltorioRef.current?.contains(t)) return;
      if (panelRef.current?.contains(t)) return;
      setAbierto(false);
    };
    document.addEventListener("mousedown", alClicAfuera);
    return () => document.removeEventListener("mousedown", alClicAfuera);
  }, [abierto]);

  const recalcular = useCallback(() => {
    const t = triggerRef.current?.getBoundingClientRect();
    const alto = panelRef.current?.offsetHeight ?? 0;
    const ancho = panelRef.current?.offsetWidth ?? 280;
    if (!t) return;
    const abajo = window.innerHeight - t.bottom;
    const arriba = abajo < alto + 8 && t.top > abajo;
    let left = t.right - ancho;
    left = Math.max(8, Math.min(left, window.innerWidth - ancho - 8));
    setCaja({ top: arriba ? Math.max(8, t.top - alto - 4) : t.bottom + 4, left });
  }, []);

  useLayoutEffect(() => {
    if (!abierto || variant !== "topbar") return;
    recalcular();
  }, [abierto, variant, recalcular, preferencias.acciones.length, preferencias.favoritos.length]);

  useEffect(() => {
    if (!abierto || variant !== "topbar") return;
    const alMover = () => recalcular();
    window.addEventListener("scroll", alMover, true);
    window.addEventListener("resize", alMover);
    return () => {
      window.removeEventListener("scroll", alMover, true);
      window.removeEventListener("resize", alMover);
    };
  }, [abierto, variant, recalcular]);

  useEffect(() => {
    if (!abierto || variant !== "topbar") return;
    const lista = opciones();
    (foco === "ultima" ? lista[lista.length - 1] : lista[0])?.focus();
  }, [abierto, foco, opciones, variant]);

  const abrir = (desde: "primera" | "ultima") => {
    if (sinOpciones) return;
    setFoco(desde);
    setAbierto(true);
  };

  const alTecleoDelTrigger = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      abrir("primera");
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      abrir("ultima");
    }
  };

  const alTecleoDelPanel = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      cerrarYDevolverFoco();
      return;
    }
    if (e.key === "Tab") {
      setAbierto(false);
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const lista = opciones();
    if (lista.length === 0) return;
    const actual = lista.indexOf(document.activeElement as HTMLElement);
    const destino =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? lista.length - 1
          : e.key === "ArrowDown"
            ? (actual + 1 + lista.length) % lista.length
            : (actual - 1 + lista.length) % lista.length;
    lista[destino]?.focus();
  };

  const cerrarPersonalizar = useCallback(() => {
    setPersonalizarOpen(false);
    const destino = variant === "topbar" ? triggerRef.current : settingsRef.current;
    queueMicrotask(() => destino?.focus());
  }, [variant]);

  const personalizacion = personalizarOpen ? (
    <PersonalizarDialog
      accionesDisponibles={acciones}
      favoritosDisponibles={favoritos}
      preferencias={preferencias}
      onCambiar={aplicar}
      onClose={cerrarPersonalizar}
    />
  ) : null;

  if (sinOpciones) return personalizacion;

  if (variant === "panel") {
    return (
      <>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <div className="studio-eyebrow">ACCIONES RÁPIDAS</div>
          <button
            ref={settingsRef}
            type="button"
            className="studio-acciones-rapidas__control"
            style={estiloControl}
            aria-label="Personalizar acciones rápidas"
            title="Personalizar acciones rápidas"
            onClick={() => setPersonalizarOpen(true)}
          >
            {Icon.cog(14)}
          </button>
        </div>
        <ContenidoSecciones servidor={servidor} preferencias={preferencias} modo="panel" />
        {personalizacion}
      </>
    );
  }

  return (
    <>
      <div ref={envoltorioRef} style={{ position: "relative", display: "inline-flex" }}>
        <button
          ref={triggerRef}
          type="button"
          className="studio-acciones-rapidas__trigger"
          aria-label="Acciones rápidas"
          title="Acciones rápidas"
          aria-haspopup="menu"
          aria-expanded={abierto}
          aria-controls={abierto ? panelId : undefined}
          onClick={() => (abierto ? setAbierto(false) : abrir("primera"))}
          onKeyDown={alTecleoDelTrigger}
          style={{
            position: "relative",
            padding: 0,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "50%",
            border: "1px solid var(--accion)",
            background: "var(--accion)",
            color: "var(--on-accion)",
            cursor: "pointer",
          }}
        >
          <BrandMark variant="mono-light" size={18} isologoOnly />
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              right: -3,
              bottom: -3,
              width: 15,
              height: 15,
              borderRadius: "50%",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              background: "var(--bg-surface)",
              color: "var(--ink)",
              border: "1px solid var(--border)",
            }}
          >
            {Icon.plus(10)}
          </span>
        </button>
      </div>

      {abierto && montado && createPortal(
        <div
          ref={panelRef}
          id={panelId}
          role="menu"
          aria-label="Acciones rápidas"
          onKeyDown={alTecleoDelPanel}
          style={{
            position: "fixed",
            top: caja?.top ?? -9999,
            left: caja?.left ?? -9999,
            zIndex: 1000,
            width: 280,
            maxWidth: "calc(100vw - 16px)",
            maxHeight: "calc(100vh - 16px)",
            overflowY: "auto",
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-md)",
            boxShadow: "var(--shadow-pop)",
            padding: "10px 6px 6px",
          }}
        >
          <ContenidoSecciones
            servidor={servidor}
            preferencias={preferencias}
            modo="menu"
            onNavigate={() => setAbierto(false)}
          />
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="studio-acciones-rapidas__control"
            aria-label="Personalizar acciones rápidas"
            title="Personalizar acciones rápidas"
            onClick={() => {
              setAbierto(false);
              setPersonalizarOpen(true);
            }}
            style={{
              ...estiloControl,
              position: "absolute",
              top: 6,
              right: 6,
              zIndex: 1,
            }}
          >
            {Icon.cog(14)}
          </button>
        </div>,
        document.body,
      )}

      {personalizacion}
    </>
  );
}
