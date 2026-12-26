"use client";

/**
 * SDD-0760 · Centro de Reportes: catálogo único por áreas, búsqueda instantánea,
 * favoritos y recientes por usuario, acceso directo al resultado y metodología
 * bajo demanda.
 *
 * Reutiliza las páginas y vistas existentes del módulo Reportes: cada fila
 * enlaza a la ruta compatible del reporte (no reescribe cálculos, filtros,
 * tablas, gráficos ni exportaciones). Las preferencias solo guardan ids del
 * catálogo en el navegador, separadas por usuario.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/app/studio/_components/icons";
import {
  AREAS_REPORTES,
  buscarReportes,
  normalizarTextoReporte,
  type AreaReporte,
  type ReporteDef,
} from "@/lib/studio/reportes/catalogo-reportes";
import {
  alternarFavorito,
  guardarPreferenciasCentro,
  leerPreferenciasCentro,
  PREFERENCIAS_VACIAS,
  registrarReciente,
  type PreferenciasCentro,
} from "./centro-reportes-preferencias";
import { MetodologiaDrawer } from "./MetodologiaDrawer";
import cls from "./CentroReportes.module.css";

type Modo = "todos" | "favoritos" | "recientes";

const CORE = [
  { id: "estado-flujos-efectivo", eyebrow: "Tesorería" },
  { id: "balance-general", eyebrow: "Contabilidad" },
  { id: "estado-resultados", eyebrow: "Dirección" },
] as const;

export function CentroReportes({
  reportes,
  usuarioId,
  puedeVerRendiciones = false,
}: {
  reportes: readonly ReporteDef[];
  usuarioId: string | null;
  /** DTD-AGT-038: acceso admin-only a Rendiciones (SDD-0069), fuera del catálogo. */
  puedeVerRendiciones?: boolean;
}) {
  const [modo, setModo] = useState<Modo>("todos");
  const [area, setArea] = useState<AreaReporte | "Todas">("Todas");
  const [query, setQuery] = useState("");
  const [prefs, setPrefs] = useState<PreferenciasCentro>(PREFERENCIAS_VACIAS);
  const [metodo, setMetodo] = useState<ReporteDef | null>(null);

  const idsValidos = useMemo(() => reportes.map((r) => r.id), [reportes]);

  useEffect(() => {
    // localStorage solo existe en el cliente; se lee después de hidratar para
    // no divergir del HTML del servidor.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPrefs(leerPreferenciasCentro(usuarioId, idsValidos));
  }, [usuarioId, idsValidos]);

  const aplicarPrefs = (siguiente: PreferenciasCentro) => {
    setPrefs(siguiente);
    guardarPreferenciasCentro(usuarioId, siguiente);
  };

  const porId = useMemo(() => {
    const m = new Map<string, ReporteDef>();
    for (const r of reportes) m.set(r.id, r);
    return m;
  }, [reportes]);

  const favoritos = useMemo(() => new Set(prefs.favoritos), [prefs.favoritos]);

  const list = useMemo(() => {
    const base = buscarReportes(query, reportes);
    const porArea = area === "Todas" ? base : base.filter((r) => r.area === area);
    if (modo === "favoritos") return porArea.filter((r) => favoritos.has(r.id));
    if (modo === "recientes") {
      const orden = new Map(prefs.recientes.map((id, i) => [id, i]));
      return porArea
        .filter((r) => orden.has(r.id))
        .sort((a, b) => (orden.get(a.id) ?? 0) - (orden.get(b.id) ?? 0));
    }
    return porArea;
  }, [query, reportes, area, modo, favoritos, prefs.recientes]);

  const totalFormales = reportes.filter((r) => r.tipo === "formal").length;
  const totalAnalisis = reportes.filter((r) => r.tipo === "analisis").length;

  const conteoArea = (a: AreaReporte | "Todas") =>
    a === "Todas" ? reportes.length : reportes.filter((r) => r.area === a).length;

  const abrir = (id: string) => {
    aplicarPrefs(registrarReciente(prefs, id));
  };

  const alternar = (id: string) => {
    aplicarPrefs(alternarFavorito(prefs, id));
  };

  const mostrarQuick = modo === "todos" && !query.trim() && area === "Todas";
  const quick = CORE.flatMap((c) => {
    const reporte = porId.get(c.id);
    return reporte ? [{ id: c.id, eyebrow: c.eyebrow, reporte }] : [];
  });

  const fila = (r: ReporteDef) => {
    const esFav = favoritos.has(r.id);
    return (
      <div className={cls.row} key={r.id} data-reporte-id={r.id}>
        <Link href={r.ruta} className={cls.reportLink} onClick={() => abrir(r.id)}>
          <span className={cls.reportIcon} aria-hidden="true">
            {r.tipo === "formal" ? Icon.doc(16) : Icon.chart(16)}
          </span>
          <span className={cls.reportText}>
            <span className={cls.reportTitle}>{r.titulo}</span>
            <span className={cls.reportMeta}>{r.tipo === "formal" ? "Reporte formal" : "Análisis"}</span>
          </span>
          <span className={cls.rowArrow} aria-hidden="true">
            {Icon.arrowR(14)}
          </span>
        </Link>
        <button
          type="button"
          className={cls.rowAction}
          aria-label={`Metodología de ${r.titulo}`}
          title="Metodología"
          onClick={() => setMetodo(r)}
        >
          {Icon.info(15)}
        </button>
        <button
          type="button"
          className={`${cls.rowAction} ${esFav ? cls.starOn : ""}`}
          aria-label={`${esFav ? "Quitar de favoritos" : "Añadir a favoritos"}: ${r.titulo}`}
          aria-pressed={esFav}
          title={esFav ? "Quitar de favoritos" : "Añadir a favoritos"}
          onClick={() => alternar(r.id)}
        >
          <span aria-hidden="true">{esFav ? "★" : "☆"}</span>
        </button>
      </div>
    );
  };

  return (
    <div className={cls.page}>
      <div className={cls.head}>
        <div>
          <span className={cls.eyebrow}>Analítica</span>
          <h1 className={cls.title}>Centro de reportes</h1>
          <p className={cls.subtitle}>
            Encuentra, consulta y guarda tus reportes en un solo lugar.
          </p>
        </div>
        <div className={cls.toolbar}>
          <Link href="/studio/reportes?cat=build" className="studio-btn studio-btn-primary studio-btn-sm">
            ＋ Crear reporte
          </Link>
        </div>
      </div>

      <div className={cls.search}>
        <span className={cls.searchIcon} aria-hidden="true">
          {Icon.search(16)}
        </span>
        <input
          type="search"
          className={cls.searchInput}
          aria-label="Buscar reportes"
          placeholder="Buscar por nombre, área o palabra clave…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
        />
      </div>

      <div className={cls.tabs} role="group" aria-label="Vistas del catálogo">
        {(
          [
            ["todos", "Todos"],
            ["favoritos", "Favoritos"],
            ["recientes", "Recientes"],
          ] as [Modo, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={modo === id}
            className={`${cls.tab} ${modo === id ? cls.tabActive : ""}`}
            onClick={() => setModo(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {mostrarQuick && quick.length > 0 && (
        <div className={cls.quick}>
          {quick.map((q) => (
            <Link
              key={q.id}
              href={q.reporte.ruta}
              className={cls.quickCard}
              onClick={() => abrir(q.reporte.id)}
            >
              <span className={cls.quickEyebrow}>{q.eyebrow}</span>
              <span className={cls.quickTitle}>{q.reporte.titulo}</span>
              <span className={cls.quickSmall}>Abrir reporte directamente →</span>
            </Link>
          ))}
        </div>
      )}

      <div className={cls.layout}>
        <aside className={cls.side} aria-label="Áreas de reportes">
          {(["Todas", ...AREAS_REPORTES] as (AreaReporte | "Todas")[]).map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={area === a}
              className={`${cls.sideBtn} ${area === a ? cls.sideBtnActive : ""}`}
              onClick={() => setArea(a)}
            >
              <span>{a}</span>
              <span className={cls.sideCount}>{conteoArea(a)}</span>
            </button>
          ))}
        </aside>

        <section aria-label="Catálogo de reportes">
          <p className={cls.count}>
            {list.length} {list.length === 1 ? "resultado" : "resultados"} ·{" "}
            {modo === "todos"
              ? `${totalFormales} reportes formales + ${totalAnalisis} análisis existentes`
              : modo === "favoritos"
                ? "favoritos"
                : "recientes"}
          </p>

          {list.length === 0 && (
            <div className={cls.empty}>
              {modo === "favoritos"
                ? "Todavía no tienes reportes favoritos. Marca la estrella en cualquier reporte."
                : modo === "recientes"
                  ? "Todavía no hay reportes recientes. Abre un reporte del catálogo."
                  : "No encontramos reportes. Prueba otro término o categoría."}
            </div>
          )}

          {modo === "recientes" && list.length > 0 && (
            <div className={cls.card}>
              <div className={cls.category}>
                <h2>Recientes</h2>
                <span>{list.length}</span>
              </div>
              {list.map(fila)}
            </div>
          )}

          {modo !== "recientes" &&
            AREAS_REPORTES.map((a) => {
              const delArea = list.filter((r) => r.area === a);
              if (delArea.length === 0) return null;
              return (
                <div className={cls.card} key={a}>
                  <div className={cls.category}>
                    <h2>{a}</h2>
                    <span>
                      {delArea.length} {delArea.length === 1 ? "reporte" : "reportes"}
                    </span>
                  </div>
                  {delArea.map(fila)}
                </div>
              );
            })}

          {modo !== "recientes" && puedeVerRendiciones && (
            <div className={cls.card} data-acceso="rendiciones">
              <div className={cls.category}>
                <h2>Informes a la Operadora</h2>
                <span>1 acceso</span>
              </div>
              <Link href="/studio/rendiciones" className={cls.reportLink}>
                <span className={cls.reportIcon} aria-hidden="true">
                  {Icon.doc(16)}
                </span>
                <span className={cls.reportText}>
                  <span className={cls.reportTitle}>Rendiciones</span>
                  <span className={cls.reportMeta}>
                    Informe quincenal a la Operadora
                  </span>
                </span>
                <span className={cls.rowArrow} aria-hidden="true">
                  {Icon.arrowR(14)}
                </span>
              </Link>
            </div>
          )}
        </section>
      </div>

      <MetodologiaDrawer reporte={metodo} onClose={() => setMetodo(null)} />
    </div>
  );
}

/** Exportado para pruebas: normaliza el texto del buscador como la UI. */
export const normalizarBusquedaCentro = (texto: string) => normalizarTextoReporte(texto);
