"use client";

/**
 * Buscador Universal Ctrl+K del Studio (SDD-0761).
 *
 * Replica el patrón de experiencia verificado en AKX Smart
 * (SMART-BUSCADOR-01), con la base de datos y los permisos de DTD Cargo:
 * - Botón «Buscar» en la cabecera, Ctrl+K / Cmd+K y «/» fuera de campos.
 * - Escape cierra; ↑/↓ recorren; Inicio/Fin y Enter eligen.
 * - Búsqueda por descarte, sin acentos, por alias y códigos, con resaltado.
 * - Grupos: Navegación, Registros autorizados, Reportes, Memorizados,
 *   Acciones permitidas y Recientes (al abrir sin escribir).
 * - NUNCA muestra clientes, importes ni acciones fuera del permiso vigente:
 *   el índice base llega filtrado del servidor, los registros solo de las
 *   facetas permitidas y los memorizados se filtran por propietario/tenant.
 * - Abrir un resultado navega a su destino real; no crea ni modifica registros.
 * - Accesible: diálogo modal con combobox/listbox, aria-activedescendant,
 *   foco atrapado y restaurado, región viva con la cantidad de resultados.
 */

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Icon, type IconName } from "./icons";
import { useDialogA11y } from "./ui/drawer/useDialogA11y";
import { useIsMac } from "./ui/usePlatformMod";

import { searchGlobalAction } from "@/lib/studio/global-search/search-action";
import type { GlobalSearchFacetId, GlobalSearchResult } from "@/lib/studio/global-search/types";
import {
  anuncioDe,
  buscar,
  terminosDe,
  type Coincidencia,
  type Tramo,
} from "@/lib/studio/busqueda/coincidencia";
import {
  elementosDeMemorizados,
  elementosDeRegistros,
  mezclarIndice,
  type ElementoBusqueda,
  type GrupoIndice,
  type Indice,
} from "@/lib/studio/busqueda/indice";
import {
  almacenDeRecientes,
  conReciente,
  guardarRecientes,
  leerRecientes,
  resolverRecientes,
} from "@/lib/studio/busqueda/recientes";
import { hoyIsoLocal } from "@/lib/studio/reportes-memorizados/periodo";
import type { AccesoMemoria, ActorMemoria, MemoriaReporte } from "@/lib/studio/reportes-memorizados/tipos";

/** Resultado aceptado de la carga de memorizados (server action o doble de prueba). */
export type CargaMemoriasBuscador =
  | readonly MemoriaReporte[]
  | { memorias: readonly MemoriaReporte[]; accesos?: readonly AccesoMemoria[] }
  | {
      ok: boolean;
      estado?: { memorias: readonly MemoriaReporte[]; accesos?: readonly AccesoMemoria[] };
      error?: string;
    };

/** Resultados a la vista por grupo: al buscar, y en reposo (sin nada escrito). */
const MAXIMO_AL_BUSCAR = 6;
const MAXIMO_EN_REPOSO = 8;
const DEBOUNCE_MS = 250;
const GRUPO_RECIENTES = "recientes";

export interface BuscadorUniversalProps {
  /** Índice base ya filtrado por el servidor (navegación, reportes, acciones). */
  indiceBase: Indice;
  /** Facetas de registros que la sesión puede consultar; fail-closed si falta. */
  facetasPermitidas: readonly GlobalSearchFacetId[];
  /** Identidad mínima para filtrar memorizados locales por permiso y tenant. */
  actor: ActorMemoria;
  /** Inyectable en pruebas; por defecto el server action permission-aware. */
  buscarRegistros?: (q: string) => Promise<GlobalSearchResult>;
  /** Carga de memorizados desde el servidor (inyectable en pruebas con datos ficticios). */
  cargarMemorias?: () => CargaMemoriasBuscador | Promise<CargaMemoriasBuscador>;
  /** Fecha de hoy `AAAA-MM-DD` para recalcular períodos relativos (pruebas). */
  hoy?: string;
  /** Aviso opcional al abrir (p. ej. cerrar el menú móvil antes de buscar). */
  alAbrir?: () => void;
}

function enCampo(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
}

function Resaltado({ tramos }: { tramos: Tramo[] }) {
  return (
    <>
      {tramos.map((t, i) => (t.marca ? <mark key={i} className="buscador-universal-marca">{t.texto}</mark> : <span key={i}>{t.texto}</span>))}
    </>
  );
}

/**
 * Botón «Buscar» de la cabecera y atajos del buscador universal.
 * En PC ancho muestra icono, nombre y atajo; en pantallas angostas la barra de
 * búsqueda de la cabecera ocupa su propia fila (studio.css).
 */
export function BuscadorUniversal({
  indiceBase,
  facetasPermitidas,
  actor,
  buscarRegistros = searchGlobalAction,
  cargarMemorias,
  hoy,
  alAbrir,
}: BuscadorUniversalProps) {
  const [abierto, setAbierto] = useState(false);
  const mac = useIsMac();
  const boton = useRef<HTMLButtonElement>(null);
  const estaAbierto = useRef(false);

  const abrir = useCallback(() => {
    if (estaAbierto.current) return;
    alAbrir?.();
    estaAbierto.current = true;
    setAbierto(true);
  }, [alAbrir]);
  const cerrar = useCallback(() => {
    if (!estaAbierto.current) return;
    estaAbierto.current = false;
    setAbierto(false);
    window.setTimeout(() => {
      const activo = document.activeElement;
      const perdido = !activo || activo === document.body || !(activo instanceof HTMLElement) || !activo.isConnected;
      if (perdido) boton.current?.focus();
    }, 0);
  }, []);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      if (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        if (estaAbierto.current) cerrar();
        else abrir();
      } else if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const activo = document.activeElement;
        if (estaAbierto.current || enCampo(activo) || activo?.closest('[role="dialog"]')) return;
        e.preventDefault();
        abrir();
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [abrir, cerrar]);

  return (
    <>
      <button
        ref={boton}
        type="button"
        className="studio-buscador-trigger"
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-label={`Buscar en el Studio (atajo: ${mac ? "⌘" : "Ctrl"}+K)`}
        aria-keyshortcuts="Control+K Meta+K /"
        title={mac ? "Buscar (⌘K)" : "Buscar (Ctrl+K)"}
        onClick={abrir}
        style={{
          width: "100%",
          height: 36,
          padding: "0 12px",
          display: "flex",
          alignItems: "center",
          gap: 10,
          background: "var(--bg-surface)",
          border: "1px solid var(--ink-soft)",
          borderRadius: "var(--r-md)",
          color: "var(--ink)",
          font: "500 14px/1 var(--f-sans)",
          textAlign: "left",
          cursor: "pointer",
        }}
      >
        <span style={{ display: "inline-flex", flexShrink: 0 }}>{Icon.search(14)}</span>
        <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          Buscar
        </span>
        <kbd
          aria-hidden="true"
          style={{
            padding: "2px 6px",
            borderRadius: 4,
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            font: "600 10px/1.3 var(--f-mono)",
            color: "var(--ink-soft)",
            whiteSpace: "nowrap",
          }}
        >
          {mac ? "⌘K" : "Ctrl K"}
        </kbd>
      </button>
      {abierto ? (
        <PanelBuscador
          indiceBase={indiceBase}
          facetasPermitidas={facetasPermitidas}
          actor={actor}
          buscarRegistros={buscarRegistros}
          cargarMemorias={cargarMemorias}
          hoy={hoy}
          alCerrar={cerrar}
        />
      ) : null}
    </>
  );
}

function PanelBuscador({
  indiceBase,
  facetasPermitidas,
  actor,
  buscarRegistros,
  cargarMemorias,
  hoy,
  alCerrar,
}: {
  indiceBase: Indice;
  facetasPermitidas: readonly GlobalSearchFacetId[];
  actor: ActorMemoria;
  buscarRegistros: (q: string) => Promise<GlobalSearchResult>;
  cargarMemorias?: () => CargaMemoriasBuscador | Promise<CargaMemoriasBuscador>;
  hoy?: string;
  alCerrar: () => void;
}) {
  const router = useRouter();
  const id = useId();
  const idLista = `${id}-lista`;
  const idInput = `${id}-campo`;
  const campo = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const reqRef = useRef(0);

  const [consulta, setConsulta] = useState("");
  const [recientes, setRecientes] = useState<string[]>(() => leerRecientes(almacenDeRecientes()));
  const [memoriasServidor, setMemoriasServidor] = useState<{
    memorias: readonly MemoriaReporte[];
    accesos: readonly AccesoMemoria[];
  }>({ memorias: [], accesos: [] });

  // SDD-0762: los memorizados se leen del servidor (server action con RLS),
  // nunca de localStorage. Si la carga falla, el grupo queda vacío (fail-closed).
  useEffect(() => {
    let cancelado = false;
    queueMicrotask(() => {
      if (cancelado) return;
      if (!cargarMemorias || !actor.puedeVerReportes) {
        setMemoriasServidor({ memorias: [], accesos: [] });
        return;
      }
      Promise.resolve()
        .then(() => cargarMemorias())
        .then((res) => {
          if (cancelado) return;
          if (Array.isArray(res)) {
            setMemoriasServidor({ memorias: res as readonly MemoriaReporte[], accesos: [] });
            return;
          }
          const r = res as Exclude<CargaMemoriasBuscador, readonly MemoriaReporte[]>;
          if ("estado" in r && r.estado) {
            setMemoriasServidor({
              memorias: r.estado.memorias ?? [],
              accesos: r.estado.accesos ?? [],
            });
          } else if ("memorias" in r) {
            setMemoriasServidor({
              memorias: r.memorias ?? [],
              accesos: r.accesos ?? [],
            });
          } else {
            setMemoriasServidor({ memorias: [], accesos: [] });
          }
        })
        .catch(() => {
          if (!cancelado) setMemoriasServidor({ memorias: [], accesos: [] });
        });
    });
    return () => {
      cancelado = true;
    };
  }, [cargarMemorias, actor.puedeVerReportes]);

  const memorizados = useMemo<readonly ElementoBusqueda[]>(() => {
    const fecha = hoy ?? hoyIsoLocal();
    return elementosDeMemorizados(memoriasServidor.memorias, actor, fecha, memoriasServidor.accesos);
  }, [memoriasServidor, actor, hoy]);
  const [activa, setActiva] = useState<string | null>(null);
  const [resultado, setResultado] = useState<GlobalSearchResult | null>(null);
  const [cargando, setCargando] = useState(false);
  const [errorRegistros, setErrorRegistros] = useState<string | null>(null);

  useDialogA11y(panelRef, { onClose: alCerrar, pending: false, initialFocusRef: campo });

  // Teléfono: ajusta el panel al alto visible cuando sale el teclado virtual.
  useEffect(() => {
    const raiz = document.documentElement;
    const ventana = window.visualViewport;
    const medir = () => raiz.style.setProperty("--buscador-alto", `${Math.round(ventana?.height ?? window.innerHeight)}px`);
    medir();
    ventana?.addEventListener("resize", medir);
    window.addEventListener("resize", medir);
    return () => {
      ventana?.removeEventListener("resize", medir);
      window.removeEventListener("resize", medir);
      raiz.style.removeProperty("--buscador-alto");
    };
  }, []);

  // Búsqueda remota de registros autorizados: debounce, cancelación lógica y descarte de respuestas viejas.
  useEffect(() => {
    const myReq = ++reqRef.current;
    const texto = consulta.trim();
    if (texto.length < 2) return;
    const timer = window.setTimeout(() => {
      setCargando(true);
      setErrorRegistros(null);
      Promise.resolve()
        .then(() => buscarRegistros(texto))
        .then((res) => {
          if (myReq !== reqRef.current) return;
          setResultado(res);
          setCargando(false);
        })
        .catch(() => {
          if (myReq !== reqRef.current) return;
          setResultado(null);
          setCargando(false);
          setErrorRegistros("No se pudo completar la búsqueda. Tu consulta se conserva; vuelve a intentarlo.");
        });
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      reqRef.current += 1;
    };
  }, [consulta, buscarRegistros]);

  const elementosRegistros = useMemo(
    () => elementosDeRegistros(resultado, facetasPermitidas),
    [resultado, facetasPermitidas],
  );

  const indice = useMemo(
    () => mezclarIndice(indiceBase, { registros: elementosRegistros, memorizados }),
    [indiceBase, elementosRegistros, memorizados],
  );

  const enReposo = terminosDe(consulta).length === 0;
  const gruposBuscables = useMemo<GrupoIndice[]>(() => {
    if (!enReposo) return indice.grupos;
    const todos = indice.grupos.flatMap((g) => g.elementos);
    const ultimos = resolverRecientes(recientes, todos);
    if (ultimos.length === 0) return indice.grupos;
    return [
      { id: GRUPO_RECIENTES, titulo: "Recientes", elementos: ultimos },
      ...indice.grupos,
    ];
  }, [indice, enReposo, recientes]);

  const hallazgos = useMemo(
    () => buscar(gruposBuscables, consulta, enReposo ? MAXIMO_EN_REPOSO : MAXIMO_AL_BUSCAR),
    [gruposBuscables, consulta, enReposo],
  );

  const opciones = useMemo(
    () =>
      hallazgos.grupos.flatMap((g) =>
        g.coincidencias.map((c) => ({ clave: `${g.grupo.id}:${c.elemento.clave}`, c })),
      ),
    [hallazgos],
  );
  const idOpcion = (n: number) => `${id}-opcion-${n}`;
  const elegida = Math.max(0, opciones.findIndex((o) => o.clave === activa));

  useEffect(() => {
    if (opciones.length === 0) return;
    const nodo = document.getElementById(`${id}-opcion-${elegida}`);
    if (nodo && typeof nodo.scrollIntoView === "function") nodo.scrollIntoView({ block: "nearest" });
  }, [elegida, opciones.length, id]);

  const elegir = useCallback(
    (e: ElementoBusqueda) => {
      const nuevas = conReciente(recientes, e.clave);
      guardarRecientes(nuevas, almacenDeRecientes());
      setRecientes(nuevas);
      alCerrar();
      if (e.ruta) router.push(e.ruta);
    },
    [recientes, alCerrar, router],
  );

  function alTeclear(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return;
    const n = opciones.length;
    const ir = (a: number) => {
      e.preventDefault();
      if (n > 0) setActiva(opciones[(a + n) % n].clave);
    };
    if (e.key === "ArrowDown") ir(elegida + 1);
    else if (e.key === "ArrowUp") ir(elegida - 1);
    else if (e.key === "Home" && n > 0) ir(0);
    else if (e.key === "End" && n > 0) ir(n - 1);
    else if (e.key === "Enter") {
      e.preventDefault();
      if (n > 0) elegir(opciones[elegida].c.elemento);
    }
  }

  const borrar = () => {
    setConsulta("");
    setActiva(null);
    setResultado(null);
    setCargando(false);
    setErrorRegistros(null);
    campo.current?.focus();
  };

  const espera = cargando ? "Buscando registros autorizados…" : "";
  const sinResultados = !espera && !errorRegistros && opciones.length === 0;
  const anuncio = hallazgos && (!espera || opciones.length > 0) ? anuncioDe(hallazgos, consulta) : "";
  const pista = "módulos, reportes, memorizados, acciones y registros autorizados";

  const indicePorClave = new Map(opciones.map((o, i) => [o.clave, i]));
  const panel = (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) alCerrar();
      }}
      style={{
        position: "fixed",
        inset: 0,
        background: "var(--scrim-soft)",
        zIndex: 100,
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        padding: "min(10vh, 56px) 8px 8px",
        overflowY: "auto",
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Buscador global del Studio"
        onMouseDown={(e) => e.stopPropagation()}
        style={{
          width: "min(640px, 100%)",
          maxHeight: "min(70vh, calc(var(--buscador-alto, 100vh) - 24px))",
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          color: "var(--ink)",
          borderRadius: "var(--r-lg)",
          boxShadow: "var(--shadow-lg)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            padding: "12px 16px",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <span style={{ color: "var(--ink-soft)", display: "inline-flex", flexShrink: 0 }}>{Icon.search(16)}</span>
          <input
            ref={campo}
            id={idInput}
            value={consulta}
            onChange={(e) => {
              const valor = e.target.value;
              setConsulta(valor);
              setActiva(null);
              setResultado(null);
              setCargando(false);
              setErrorRegistros(null);
            }}
            onKeyDown={alTeclear}
            placeholder={`Buscar ${pista}…`}
            role="combobox"
            aria-label="Buscar en DTD Studio"
            aria-expanded={opciones.length > 0}
            aria-controls={idLista}
            aria-autocomplete="list"
            aria-activedescendant={opciones.length > 0 ? idOpcion(elegida) : undefined}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
            style={{
              flex: 1,
              minWidth: 0,
              border: 0,
              outline: 0,
              background: "transparent",
              font: "500 15px/1.3 var(--f-sans)",
              color: "var(--ink)",
            }}
          />
          {consulta ? (
            <button
              type="button"
              onClick={borrar}
              aria-label="Borrar búsqueda"
              style={{
                minWidth: 32,
                minHeight: 32,
                border: "1px solid var(--border)",
                borderRadius: "var(--r-sm)",
                background: "transparent",
                color: "var(--ink-soft)",
                cursor: "pointer",
                font: "600 12px/1 var(--f-sans)",
              }}
            >
              ×
            </button>
          ) : null}
          <kbd
            aria-hidden="true"
            style={{
              padding: "2px 6px",
              borderRadius: 4,
              background: "var(--bg-elevated)",
              border: "1px solid var(--border)",
              font: "600 10px/1.3 var(--f-mono)",
              color: "var(--ink-soft)",
            }}
          >
            ESC
          </kbd>
        </div>

        <p
          role="status"
          aria-live="polite"
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            overflow: "hidden",
            clip: "rect(0 0 0 0)",
            whiteSpace: "nowrap",
          }}
        >
          {[anuncio, espera].filter(Boolean).join(" ")}
        </p>

        <div
          id={idLista}
          role="listbox"
          aria-label="Resultados"
          tabIndex={-1}
          style={{ overflowY: "auto", padding: "6px 6px 10px", flex: 1, minHeight: 0 }}
        >
          {hallazgos.grupos.map((g) => {
            const idGrupo = `${id}-grupo-${g.grupo.id}`;
            return (
              <div key={g.grupo.id} role="group" aria-labelledby={idGrupo} style={{ marginBottom: 4 }}>
                <div
                  id={idGrupo}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 10px 4px",
                    font: "700 10.5px/1 var(--f-sans)",
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    color: "var(--ink-soft)",
                  }}
                >
                  <span>{g.grupo.titulo}</span>
                  {g.total > g.coincidencias.length ? (
                    <span style={{ fontWeight: 500, letterSpacing: 0, textTransform: "none" }}>
                      {g.coincidencias.length} de {g.total}
                      {enReposo ? " · escribe para ver el resto" : ""}
                    </span>
                  ) : null}
                </div>
                {g.coincidencias.map((c: Coincidencia<ElementoBusqueda>) => {
                  const e = c.elemento;
                  const orden = indicePorClave.get(`${g.grupo.id}:${e.clave}`) ?? 0;
                  const esActiva = orden === elegida;
                  return (
                    <div
                      key={e.clave}
                      id={idOpcion(orden)}
                      role="option"
                      aria-label={[e.titulo, e.detalle, e.etiqueta].filter(Boolean).join(", ")}
                      aria-selected={esActiva}
                      data-clave={e.clave}
                      onPointerMove={() => {
                        if (!esActiva) setActiva(opciones[orden].clave);
                      }}
                      onMouseDown={(evento) => evento.preventDefault()}
                      onClick={() => elegir(e)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        minHeight: 44,
                        padding: "8px 10px",
                        borderRadius: "var(--r-sm)",
                        cursor: "pointer",
                        background: esActiva ? "var(--accion-tint)" : "transparent",
                      }}
                    >
                      <span style={{ color: "var(--ink-soft)", display: "inline-flex", flexShrink: 0 }}>
                        <IconoBusqueda icono={e.icono} />
                      </span>
                      <span style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
                        <span style={{ font: "600 13.5px/1.25 var(--f-sans)", color: "var(--ink)" }}>
                          <Resaltado tramos={c.titulo} />
                        </span>
                        {e.detalle ? (
                          <span style={{ font: "500 12px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
                            <Resaltado tramos={c.detalle} />
                          </span>
                        ) : null}
                      </span>
                      {e.etiqueta ? (
                        <span
                          style={{
                            font: "600 10.5px/1 var(--f-sans)",
                            color: "var(--ink-soft)",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border)",
                            borderRadius: 999,
                            padding: "4px 8px",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {e.etiqueta}
                        </span>
                      ) : null}
                      <span aria-hidden="true" style={{ color: "var(--ink-soft)" }}>
                        ↵
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
          {sinResultados ? (
            <div style={{ padding: "18px 12px", color: "var(--ink-soft)", font: "500 13px/1.45 var(--f-sans)" }}>
              <p style={{ margin: "0 0 6px", fontWeight: 700, color: "var(--ink)" }}>
                {enReposo ? "No hay nada que buscar con tu perfil" : `Sin resultados para «${consulta.trim()}»`}
              </p>
              <p style={{ margin: 0 }}>
                Prueba con otra palabra, menos letras o un código. Se busca en {pista}.
              </p>
              {enReposo ? null : (
                <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm" onClick={borrar} style={{ marginTop: 10 }}>
                  Borrar y ver todo
                </button>
              )}
            </div>
          ) : null}
          {errorRegistros ? (
            <p
              role="alert"
              style={{ margin: "8px 10px", padding: "8px 10px", borderRadius: "var(--r-sm)", background: "var(--danger-bg)", color: "var(--danger-text)", font: "600 12.5px/1.4 var(--f-sans)" }}
            >
              {errorRegistros}
            </p>
          ) : null}
          {espera ? (
            <p style={{ margin: "8px 10px", color: "var(--ink-soft)", font: "500 12px/1.3 var(--f-sans)" }}>{espera}</p>
          ) : null}
        </div>

        <div
          style={{
            padding: "8px 16px",
            borderTop: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            gap: 14,
            flexWrap: "wrap",
            font: "500 11px/1.2 var(--f-sans)",
            color: "var(--ink-soft)",
          }}
        >
          <span aria-hidden="true">↑↓ recorrer</span>
          <span aria-hidden="true">Inicio/Fin extremos</span>
          <span aria-hidden="true">Enter abrir</span>
          <span aria-hidden="true">Esc cerrar</span>
        </div>
      </div>
    </div>
  );
  return typeof document !== "undefined" ? createPortal(panel, document.body) : panel;
}

function IconoBusqueda({ icono }: { icono?: IconName }) {
  const fn = icono ? Icon[icono] : undefined;
  return <>{typeof fn === "function" ? fn(15) : Icon.search(15)}</>;
}
