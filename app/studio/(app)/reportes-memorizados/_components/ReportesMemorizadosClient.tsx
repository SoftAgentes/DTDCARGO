"use client";

/**
 * UI del Centro de Reportes Memorizados (SDD-0761 + SDD-0762).
 *
 * Guarda solo configuración (nombre, reporte base, período fijo o relativo,
 * filtros, orden, columnas, agrupación, moneda y comparación); al abrir recalcula
 * el período con la fecha de hoy y enlaza al reporte real, que vuelve a calcular
 * sus cifras. Nunca guarda ni muestra cifras antiguas como vigentes.
 *
 * SDD-0762: la persistencia de las vistas es el servidor (tablas con RLS vía
 * server actions); esta UI ya NO lee ni escribe `localStorage` para memorizados.
 * La carga inicial llega del server component y cada mutación pasa por las
 * acciones inyectadas (`acciones`). Los permisos personales/compartidos se
 * aplican con las funciones puras de `lib/studio/reportes-memorizados/permisos.ts`.
 */

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { DateField } from "@/app/studio/_components/ui/DateField";
import type { ReporteDef } from "@/lib/studio/reportes/catalogo-reportes";
import {
  listarCarpetasParaActor,
  listarMemoriasParaActor,
  presetsPeriodo,
  type CambiosMemoria,
} from "@/lib/studio/reportes-memorizados/almacen";
import type {
  EntradaAcceso,
  EstadoMemoriasServidor,
  ResultadoCarpetaServidor,
  ResultadoEstadoServidor,
  ResultadoMemoriaServidor,
} from "@/lib/studio/reportes-memorizados/almacen-servidor";
import {
  construirUrlMemoria,
  etiquetaPeriodoVigente,
} from "@/lib/studio/reportes-memorizados/resolver";
import { hoyIsoLocal } from "@/lib/studio/reportes-memorizados/periodo";
import { puedeEditarMemoria } from "@/lib/studio/reportes-memorizados/permisos";
import {
  ESTADO_MEMORIAS_VACIO,
  MONEDAS_REPORTE,
  type AccesoMemoria,
  type ActorMemoria,
  type CarpetaMemorias,
  type EntradaMemoria,
  type MemoriaReporte,
  type MonedaReporte,
  type PeriodoMemoria,
  type PermisoAcceso,
  type PresetPeriodo,
  type SujetoTipoAcceso,
  type VisibilidadMemoria,
} from "@/lib/studio/reportes-memorizados/tipos";

export interface ActorClienteMemorizados {
  usuarioId: string;
  tenantId: string;
  autorNombre: string;
  puedeVerReportes: boolean;
  puedeEditar: boolean;
  rol?: string;
  equipos?: readonly string[];
}

export interface ResultadoCargaMemoriasCliente {
  ok: boolean;
  estado?: EstadoMemoriasServidor;
  error?: string;
}

/** Acciones de servidor (inyectables en pruebas con dobles ficticios). */
export interface AccionesMemoriasCliente {
  cargar?: () => Promise<ResultadoCargaMemoriasCliente>;
  crear: (entrada: EntradaMemoria) => Promise<ResultadoMemoriaServidor>;
  editar: (id: string, cambios: CambiosMemoria) => Promise<ResultadoMemoriaServidor>;
  renombrar: (id: string, nombre: string) => Promise<ResultadoMemoriaServidor>;
  duplicar: (id: string) => Promise<ResultadoMemoriaServidor>;
  eliminar: (id: string) => Promise<ResultadoEstadoServidor>;
  crearCarpeta: (nombre: string) => Promise<ResultadoCarpetaServidor>;
  renombrarCarpeta: (id: string, nombre: string) => Promise<ResultadoCarpetaServidor>;
  eliminarCarpeta: (id: string) => Promise<ResultadoEstadoServidor>;
  compartir?: (id: string, entradas: readonly EntradaAcceso[]) => Promise<ResultadoEstadoServidor>;
  revocarAcceso?: (accesoId: string, motivo?: string) => Promise<ResultadoEstadoServidor>;
}

export interface ReportesMemorizadosClientProps {
  actor: ActorClienteMemorizados;
  reportes: readonly ReporteDef[];
  catalogoConectado: boolean;
  /** Estado inicial cargado en servidor; si falta se pide con `acciones.cargar`. */
  estadoInicial?: EstadoMemoriasServidor;
  /** Server actions del módulo; sin ellas las mutaciones fallan cerradas. */
  acciones?: AccionesMemoriasCliente;
  /** Fecha de hoy `AAAA-MM-DD`; inyectable en pruebas. */
  hoy?: string;
}

const ESTADO_CLIENTE_VACIO: EstadoMemoriasServidor = {
  ...ESTADO_MEMORIAS_VACIO,
  memorias: [],
  carpetas: [],
  accesos: [],
};

interface FormularioMemoria {
  id: string | null;
  nombre: string;
  reporteId: string;
  periodoModo: "relativo" | "fijo";
  preset: PresetPeriodo;
  desde: string;
  hasta: string;
  filtrosTexto: string;
  ordenCampo: string;
  ordenDireccion: "asc" | "desc";
  columnasTexto: string;
  agrupacion: string;
  moneda: MonedaReporte;
  comparacion: boolean;
  carpetaId: string;
  visibilidad: VisibilidadMemoria;
}

function formularioVacio(reportes: readonly ReporteDef[]): FormularioMemoria {
  return {
    id: null,
    nombre: "",
    reporteId: reportes[0]?.id ?? "",
    periodoModo: "relativo",
    preset: "mes-anterior",
    desde: "",
    hasta: "",
    filtrosTexto: "",
    ordenCampo: "",
    ordenDireccion: "asc",
    columnasTexto: "",
    agrupacion: "",
    moneda: "USD",
    comparacion: false,
    carpetaId: "",
    visibilidad: "personal",
  };
}

function formularioDesdeMemoria(m: MemoriaReporte): FormularioMemoria {
  const filtros = Object.entries(m.filtros)
    .flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => `${k}=${x}`) : [`${k}=${v}`]))
    .join("\n");
  return {
    id: m.id,
    nombre: m.nombre,
    reporteId: m.reporteId,
    periodoModo: m.periodo.tipo,
    preset: m.periodo.tipo === "relativo" ? m.periodo.preset : "mes-anterior",
    desde: m.periodo.tipo === "fijo" ? m.periodo.desde : "",
    hasta: m.periodo.tipo === "fijo" ? m.periodo.hasta : "",
    filtrosTexto: filtros,
    ordenCampo: m.orden?.campo ?? "",
    ordenDireccion: m.orden?.direccion ?? "asc",
    columnasTexto: m.columnas.join(", "),
    agrupacion: m.agrupacion ?? "",
    moneda: m.moneda,
    comparacion: m.comparacion,
    carpetaId: m.carpetaId ?? "",
    visibilidad: m.visibilidad,
  };
}

function leerFiltros(texto: string): Record<string, string | string[]> {
  const salida: Record<string, string | string[]> = {};
  for (const linea of texto.split(/\r?\n/)) {
    const limpia = linea.trim();
    if (!limpia) continue;
    const i = limpia.indexOf("=");
    if (i <= 0) continue;
    const clave = limpia.slice(0, i).trim();
    const valor = limpia.slice(i + 1).trim();
    const previo = salida[clave];
    if (previo === undefined) salida[clave] = valor;
    else if (Array.isArray(previo)) salida[clave] = [...previo, valor];
    else salida[clave] = [previo, valor];
  }
  return salida;
}

function periodoDesdeFormulario(f: FormularioMemoria): PeriodoMemoria {
  return f.periodoModo === "relativo"
    ? { tipo: "relativo", preset: f.preset }
    : { tipo: "fijo", desde: f.desde, hasta: f.hasta };
}

/**
 * Controles de compartición de una vista memorizada (SDD-0762).
 * Solo el propietario con `puedeEditar` y vista `compartida` otorga/revoca
 * accesos por rol, equipo o usuario con permiso ver/editar. El beneficiario
 * solo ve sus accesos activos en modo lectura.
 */
function CompartirMemoria({
  memoria,
  accesos,
  actorId,
  puedeEditar,
  acciones,
  onEstado,
  onAviso,
}: {
  memoria: MemoriaReporte;
  accesos: readonly AccesoMemoria[];
  actorId: string;
  puedeEditar: boolean;
  acciones?: AccionesMemoriasCliente;
  onEstado: (estado: EstadoMemoriasServidor) => void;
  onAviso: (aviso: { tono: "exito" | "error"; texto: string }) => void;
}) {
  const [sujetoTipo, setSujetoTipo] = useState<SujetoTipoAcceso>("rol");
  const [sujetoId, setSujetoId] = useState("");
  const [permiso, setPermiso] = useState<PermisoAcceso>("ver");
  const [enviando, setEnviando] = useState(false);
  const esPropietario = memoria.propietarioId === actorId;
  const activos = useMemo(
    () => accesos.filter((a) => a.memoriaId === memoria.id && a.revocadoEn === null),
    [accesos, memoria.id],
  );

  if (!esPropietario) {
    if (activos.length === 0) return null;
    return (
      <div style={{ padding: "8px 10px", border: "1px solid var(--border)", borderRadius: "var(--r-md)" }}>
        <p style={{ margin: 0, font: "600 12px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
          Accesos activos: {activos.map((a) => `${a.sujetoTipo} ${a.sujetoId} · ${a.permiso}`).join("; ")}
        </p>
      </div>
    );
  }

  if (!puedeEditar) return null;
  if (memoria.visibilidad !== "compartida") {
    return (
      <p style={{ margin: 0, font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
        Cambia la visibilidad a Compartida para compartir esta vista con destinatarios.
      </p>
    );
  }
  if (!acciones?.compartir && !acciones?.revocarAcceso) return null;

  const agregarAcceso = async (e: FormEvent) => {
    e.preventDefault();
    if (!acciones?.compartir) {
      onAviso({ tono: "error", texto: "La persistencia del servidor no está conectada." });
      return;
    }
    const limpio = sujetoId.trim();
    if (!limpio) {
      onAviso({ tono: "error", texto: "Indica el destinatario del acceso." });
      return;
    }
    setEnviando(true);
    try {
      const r = await acciones.compartir(memoria.id, [{ sujetoTipo, sujetoId: limpio, permiso }]);
      if (!r.ok) {
        onAviso({ tono: "error", texto: r.error });
        return;
      }
      onEstado(r.estado);
      setSujetoId("");
      onAviso({ tono: "exito", texto: "Acceso compartido." });
    } catch {
      onAviso({ tono: "error", texto: "No se pudo compartir el reporte memorizado." });
    } finally {
      setEnviando(false);
    }
  };

  const revocar = async (accesoId: string) => {
    if (!acciones?.revocarAcceso) {
      onAviso({ tono: "error", texto: "La persistencia del servidor no está conectada." });
      return;
    }
    setEnviando(true);
    try {
      const r = await acciones.revocarAcceso(accesoId);
      if (!r.ok) {
        onAviso({ tono: "error", texto: r.error });
        return;
      }
      onEstado(r.estado);
      onAviso({ tono: "exito", texto: "Acceso revocado." });
    } catch {
      onAviso({ tono: "error", texto: "No se pudo revocar la compartición." });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div
      aria-label={`Compartir y accesos de ${memoria.nombre}`}
      style={{
        padding: "10px 12px",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-md)",
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <p style={{ margin: 0, font: "700 12px/1.3 var(--f-sans)", color: "var(--ink)" }}>Compartir y accesos</p>
      {activos.length === 0 ? (
        <p style={{ margin: 0, font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
          Sin accesos activos. Al compartir con destinatarios, solo el propietario y los accesos activos podrán verla.
        </p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
          {activos.map((a) => (
            <li key={a.id} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ font: "500 12px/1.3 var(--f-sans)", color: "var(--ink-soft)", flex: 1 }}>
                {a.sujetoTipo} {a.sujetoId} · {a.permiso}
              </span>
              {acciones?.revocarAcceso ? (
                <button
                  type="button"
                  className="studio-btn studio-btn-danger studio-btn-xs"
                  aria-label={`Revocar acceso a ${a.sujetoId}`}
                  disabled={enviando}
                  onClick={() => revocar(a.id)}
                >
                  Revocar
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {acciones?.compartir ? (
        <form
          onSubmit={agregarAcceso}
          aria-label={`Compartir ${memoria.nombre}`}
          style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "flex-end" }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span className="studio-label">Tipo de destinatario</span>
            <select
              className="studio-input"
              value={sujetoTipo}
              onChange={(e) => setSujetoTipo(e.target.value as SujetoTipoAcceso)}
            >
              <option value="rol">Rol</option>
              <option value="equipo">Equipo</option>
              <option value="usuario">Usuario</option>
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span className="studio-label">Destinatario</span>
            <input
              className="studio-input"
              value={sujetoId}
              onChange={(e) => setSujetoId(e.target.value)}
              placeholder={sujetoTipo === "usuario" ? "id de usuario" : sujetoTipo === "rol" ? "accounting, admin…" : "clave de equipo"}
              maxLength={120}
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span className="studio-label">Permiso</span>
            <select
              className="studio-input"
              value={permiso}
              onChange={(e) => setPermiso(e.target.value as PermisoAcceso)}
            >
              <option value="ver">Ver</option>
              <option value="editar">Editar</option>
            </select>
          </label>
          <button type="submit" className="studio-btn studio-btn-primary studio-btn-sm" disabled={enviando}>
            Agregar acceso
          </button>
        </form>
      ) : null}
    </div>
  );
}

export function ReportesMemorizadosClient({
  actor,
  reportes,
  catalogoConectado,
  estadoInicial,
  acciones,
  hoy,
}: ReportesMemorizadosClientProps) {
  const [estado, setEstado] = useState<EstadoMemoriasServidor>(() => estadoInicial ?? ESTADO_CLIENTE_VACIO);
  const [listo, setListo] = useState(() => Boolean(estadoInicial) || !actor.puedeVerReportes);
  const [hoyVigente, setHoyVigente] = useState(hoy ?? "");
  const [vista, setVista] = useState<"todas" | "personales" | "compartidas">("todas");
  const [carpetaFiltro, setCarpetaFiltro] = useState<string>("");
  const [formulario, setFormulario] = useState<FormularioMemoria | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ tono: "exito" | "error"; texto: string } | null>(null);
  const [renombrandoId, setRenombrandoId] = useState<string | null>(null);
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);
  const [nuevaCarpeta, setNuevaCarpeta] = useState("");
  const [carpetaRenombrando, setCarpetaRenombrando] = useState<string | null>(null);
  const [nombreCarpetaNuevo, setNombreCarpetaNuevo] = useState("");

  const actorMemoria = useMemo<ActorMemoria>(
    () => ({
      usuarioId: actor.usuarioId,
      tenantId: actor.tenantId,
      autor: actor.autorNombre,
      puedeVerReportes: actor.puedeVerReportes,
      puedeEditar: actor.puedeEditar,
      ...(actor.rol ? { rol: actor.rol } : {}),
      ...(actor.equipos ? { equipos: actor.equipos } : {}),
      ...(catalogoConectado ? { reportesPermitidos: reportes.map((r) => r.id) } : {}),
    }),
    [actor, catalogoConectado, reportes],
  );

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (!actor.puedeVerReportes) {
        setListo(true);
        return;
      }
      setHoyVigente(hoy ?? hoyIsoLocal());
      if (estadoInicial) {
        setEstado(estadoInicial);
        setListo(true);
        return;
      }
      if (!acciones?.cargar) {
        setEstado(ESTADO_CLIENTE_VACIO);
        setListo(true);
        return;
      }
      setListo(false);
      Promise.resolve()
        .then(() => acciones.cargar?.())
        .then((r) => {
          if (cancelled) return;
          if (r?.ok && r.estado) setEstado(r.estado);
          else if (r && !r.ok) setAviso({ tono: "error", texto: r.error ?? "No se pudieron cargar los reportes memorizados." });
          setListo(true);
        })
        .catch(() => {
          if (cancelled) return;
          setAviso({ tono: "error", texto: "No se pudieron cargar los reportes memorizados." });
          setListo(true);
        });
    });
    return () => {
      cancelled = true;
    };
  }, [acciones, actor.puedeVerReportes, estadoInicial, hoy]);

  const persistir = (nuevo: EstadoMemoriasServidor) => {
    setEstado(nuevo);
  };

  const aplicarMemoria = (resultado: ResultadoMemoriaServidor, mensaje: string) => {
    if (!resultado.ok) {
      setFormError(resultado.error);
      return;
    }
    persistir(resultado.estado);
    setFormulario(null);
    setFormError(null);
    setAviso({ tono: "exito", texto: mensaje });
  };

  const aplicarEstado = (resultado: ResultadoEstadoServidor, mensaje: string) => {
    if (!resultado.ok) {
      setAviso({ tono: "error", texto: resultado.error });
      return;
    }
    persistir(resultado.estado);
    setAviso({ tono: "exito", texto: mensaje });
  };

  const errorSinAcciones = "La persistencia del servidor no está conectada.";
  const errorRed = "No se pudo completar la operación con el servidor. Inténtalo de nuevo.";

  const carpetas = useMemo(() => listarCarpetasParaActor(estado, actorMemoria), [estado, actorMemoria]);
  const memorias = useMemo(() => {
    return listarMemoriasParaActor(estado, actorMemoria, estado.accesos).filter((m) => {
      if (vista === "personales" && !(m.propietarioId === actor.usuarioId && m.visibilidad === "personal")) return false;
      if (vista === "compartidas" && m.visibilidad !== "compartida") return false;
      if (carpetaFiltro === "__sin__" && m.carpetaId !== null) return false;
      if (carpetaFiltro && carpetaFiltro !== "__sin__" && m.carpetaId !== carpetaFiltro) return false;
      return true;
    });
  }, [estado, actorMemoria, vista, carpetaFiltro, actor.usuarioId]);

  const nombreCarpeta = (id: string | null) =>
    id ? (carpetas.find((c) => c.id === id)?.nombre ?? "Carpeta del propietario") : "Sin carpeta";

  const abrirNuevo = () => {
    setFormError(null);
    setFormulario(formularioVacio(reportes));
  };

  const abrirEditar = (m: MemoriaReporte) => {
    setFormError(null);
    setFormulario(formularioDesdeMemoria(m));
  };

  const enviarFormulario = async (e: FormEvent) => {
    e.preventDefault();
    if (!formulario) return;
    if (!acciones) {
      setFormError(errorSinAcciones);
      return;
    }
    const actual = formulario.id ? estado.memorias.find((m) => m.id === formulario.id) : undefined;
    const rutaBase =
      actual && actual.reporteId === formulario.reporteId
        ? actual.rutaBase
        : (reportes.find((r) => r.id === formulario.reporteId)?.ruta ?? "");
    const entrada: EntradaMemoria = {
      nombre: formulario.nombre,
      reporteId: formulario.reporteId,
      rutaBase,
      periodo: periodoDesdeFormulario(formulario),
      filtros: leerFiltros(formulario.filtrosTexto),
      orden: formulario.ordenCampo.trim()
        ? { campo: formulario.ordenCampo.trim(), direccion: formulario.ordenDireccion }
        : null,
      columnas: formulario.columnasTexto
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean),
      agrupacion: formulario.agrupacion.trim() || null,
      moneda: formulario.moneda,
      comparacion: formulario.comparacion,
      carpetaId: formulario.carpetaId || null,
      visibilidad: formulario.visibilidad,
    };
    try {
      if (formulario.id) {
        const r = await acciones.editar(formulario.id, entrada);
        aplicarMemoria(r, "Cambios guardados.");
      } else {
        const r = await acciones.crear(entrada);
        aplicarMemoria(r, "Reporte guardado. Al abrirlo se recalculan los datos.");
      }
    } catch {
      setFormError(errorRed);
    }
  };

  const guardarRenombre = async (m: MemoriaReporte) => {
    if (!acciones) {
      setAviso({ tono: "error", texto: errorSinAcciones });
      return;
    }
    try {
      const r = await acciones.renombrar(m.id, nombreNuevo);
      if (!r.ok) {
        setAviso({ tono: "error", texto: r.error });
        return;
      }
      persistir(r.estado);
      setRenombrandoId(null);
      setNombreNuevo("");
      setAviso({ tono: "exito", texto: "Reporte renombrado." });
    } catch {
      setAviso({ tono: "error", texto: errorRed });
    }
  };

  const duplicar = async (m: MemoriaReporte) => {
    if (!acciones) {
      setAviso({ tono: "error", texto: errorSinAcciones });
      return;
    }
    try {
      const r = await acciones.duplicar(m.id);
      if (!r.ok) {
        setAviso({ tono: "error", texto: r.error });
        return;
      }
      persistir(r.estado);
      setAviso({ tono: "exito", texto: `Copia creada: ${r.memoria.nombre}.` });
    } catch {
      setAviso({ tono: "error", texto: errorRed });
    }
  };

  const moverCarpeta = async (m: MemoriaReporte, carpetaId: string) => {
    if (!acciones) {
      setAviso({ tono: "error", texto: errorSinAcciones });
      return;
    }
    try {
      const r = await acciones.editar(m.id, { carpetaId: carpetaId || null });
      if (!r.ok) {
        setAviso({ tono: "error", texto: r.error });
        return;
      }
      persistir(r.estado);
    } catch {
      setAviso({ tono: "error", texto: errorRed });
    }
  };

  const confirmarEliminar = async (m: MemoriaReporte) => {
    if (!acciones) {
      setEliminandoId(null);
      setAviso({ tono: "error", texto: errorSinAcciones });
      return;
    }
    setEliminandoId(null);
    try {
      const r = await acciones.eliminar(m.id);
      aplicarEstado(r, "Reporte memorizado eliminado.");
    } catch {
      setAviso({ tono: "error", texto: errorRed });
    }
  };

  const agregarCarpeta = async () => {
    if (!acciones) {
      setAviso({ tono: "error", texto: errorSinAcciones });
      return;
    }
    try {
      const r = await acciones.crearCarpeta(nuevaCarpeta);
      if (!r.ok) {
        setAviso({ tono: "error", texto: r.error });
        return;
      }
      persistir(r.estado);
      setNuevaCarpeta("");
      setAviso({ tono: "exito", texto: "Carpeta creada." });
    } catch {
      setAviso({ tono: "error", texto: errorRed });
    }
  };

  const guardarRenombreCarpeta = async (c: CarpetaMemorias) => {
    if (!acciones) {
      setAviso({ tono: "error", texto: errorSinAcciones });
      return;
    }
    try {
      const r = await acciones.renombrarCarpeta(c.id, nombreCarpetaNuevo);
      if (!r.ok) {
        setAviso({ tono: "error", texto: r.error });
        return;
      }
      persistir(r.estado);
      setCarpetaRenombrando(null);
      setNombreCarpetaNuevo("");
    } catch {
      setAviso({ tono: "error", texto: errorRed });
    }
  };

  const confirmarEliminarCarpeta = async (c: CarpetaMemorias) => {
    if (!acciones) {
      setAviso({ tono: "error", texto: errorSinAcciones });
      return;
    }
    try {
      const r = await acciones.eliminarCarpeta(c.id);
      if (!r.ok) {
        setAviso({ tono: "error", texto: r.error });
        return;
      }
      persistir(r.estado);
      setCarpetaFiltro("");
      setAviso({ tono: "exito", texto: `Carpeta eliminada. Sus reportes quedaron sin carpeta.` });
    } catch {
      setAviso({ tono: "error", texto: errorRed });
    }
  };

  const puedeCrear = actor.puedeEditar && actor.puedeVerReportes && catalogoConectado;
  const memoriaEnEdicion = formulario?.id ? estado.memorias.find((m) => m.id === formulario.id) : undefined;
  const carpetaBloqueada = Boolean(memoriaEnEdicion && memoriaEnEdicion.propietarioId !== actor.usuarioId);

  // Fail-closed (SDD-0760/0761): los memorizados son configuración de reportes
  // de dinero. Un perfil con vista a `reports` pero sin lectura de dinero
  // (no Contabilidad/Administración) no ve lista, carpetas, avisos de
  // solo-vista ni controles: nada de contenido de memorizados.
  if (!actor.puedeVerReportes) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 720 }}>
        <h1 style={{ margin: 0, font: "900 26px/1.1 var(--f-display)", color: "var(--ink)" }}>
          Reportes memorizados
        </h1>
        <Aviso tono="error" titulo="Sin permiso para ver reportes memorizados">
          Los reportes memorizados guardan configuraciones de reportes de dinero y
          requieren un perfil de Contabilidad o Administración.
        </Aviso>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 1120 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0, font: "900 26px/1.1 var(--f-display)", color: "var(--ink)" }}>Reportes memorizados</h1>
          <p style={{ margin: "6px 0 0", color: "var(--ink-soft)", font: "500 13px/1.45 var(--f-sans)" }}>
            Guarda la configuración de un reporte y ábrelo siempre con datos actualizados. Los favoritos y recientes del catálogo son aparte.
          </p>
        </div>
        <button
          type="button"
          className="studio-btn studio-btn-primary"
          onClick={abrirNuevo}
          disabled={!puedeCrear}
          title={!catalogoConectado ? "El catálogo de reportes aún no está conectado" : undefined}
        >
          + Nuevo reporte memorizado
        </button>
      </header>

      {!catalogoConectado ? (
        <Aviso tono="info" titulo="Catálogo de reportes pendiente de integrar">
          Cuando se conecte el catálogo único de Reportes podrás crear memorizados eligiendo un reporte base. Los memorizados ya guardados se pueden seguir abriendo.
        </Aviso>
      ) : null}
      {!actor.puedeEditar ? (
        <Aviso tono="info">Tu perfil puede ver reportes memorizados, pero no crearlos ni editarlos.</Aviso>
      ) : null}
      {aviso ? (
        <Aviso tono={aviso.tono} accion={{ etiqueta: "Cerrar aviso", onClick: () => setAviso(null) }}>
          {aviso.texto}
        </Aviso>
      ) : null}

      {formulario ? (
        <form
          onSubmit={enviarFormulario}
          aria-label={formulario.id ? "Editar reporte memorizado" : "Nuevo reporte memorizado"}
          style={{
            padding: 18,
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--r-lg)",
            display: "grid",
            gap: 12,
          }}
        >
          <h2 style={{ margin: 0, font: "800 17px/1.2 var(--f-display)", color: "var(--ink)" }}>
            {formulario.id ? "Editar reporte memorizado" : "Nuevo reporte memorizado"}
          </h2>
          {formError ? <Aviso tono="error">{formError}</Aviso> : null}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <span className="studio-label">Nombre</span>
              <input
                className="studio-input"
                value={formulario.nombre}
                onChange={(e) => setFormulario({ ...formulario, nombre: e.target.value })}
                required
                maxLength={120}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <span className="studio-label">Reporte base</span>
              <select
                className="studio-input"
                value={formulario.reporteId}
                onChange={(e) => setFormulario({ ...formulario, reporteId: e.target.value })}
                required
              >
                {reportes.length === 0 ? <option value="">Sin catálogo conectado</option> : null}
                {reportes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.titulo} · {r.area}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <span className="studio-label">Tipo de período</span>
              <select
                className="studio-input"
                value={formulario.periodoModo}
                onChange={(e) =>
                  setFormulario({ ...formulario, periodoModo: e.target.value as "relativo" | "fijo" })
                }
              >
                <option value="relativo">Relativo (se recalcula al abrir)</option>
                <option value="fijo">Fijo (fechas elegidas)</option>
              </select>
            </label>
            {formulario.periodoModo === "relativo" ? (
              <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                <span className="studio-label">Período relativo</span>
                <select
                  className="studio-input"
                  value={formulario.preset}
                  onChange={(e) => setFormulario({ ...formulario, preset: e.target.value as PresetPeriodo })}
                >
                  {presetsPeriodo().map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                  <label className="studio-label" htmlFor="mem-desde">Desde</label>
                  <DateField
                    id="mem-desde"
                    value={formulario.desde}
                    onChange={(iso) => setFormulario({ ...formulario, desde: iso })}
                  />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                  <label className="studio-label" htmlFor="mem-hasta">Hasta</label>
                  <DateField
                    id="mem-hasta"
                    value={formulario.hasta}
                    onChange={(iso) => setFormulario({ ...formulario, hasta: iso })}
                  />
                </div>
              </>
            )}
            <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <span className="studio-label">Moneda</span>
              <select
                className="studio-input"
                value={formulario.moneda}
                onChange={(e) => setFormulario({ ...formulario, moneda: e.target.value as MonedaReporte })}
              >
                {MONEDAS_REPORTE.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <span className="studio-label">Carpeta</span>
              <select
                className="studio-input"
                value={formulario.carpetaId}
                disabled={carpetaBloqueada}
                onChange={(e) => setFormulario({ ...formulario, carpetaId: e.target.value })}
              >
                <option value="">Sin carpeta</option>
                {formulario.carpetaId && !carpetas.some((c) => c.id === formulario.carpetaId) ? (
                  <option value={formulario.carpetaId}>Carpeta del propietario (se conserva)</option>
                ) : null}
                {carpetas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <span className="studio-label">Visibilidad</span>
              <select
                className="studio-input"
                value={formulario.visibilidad}
                disabled={carpetaBloqueada}
                onChange={(e) =>
                  setFormulario({ ...formulario, visibilidad: e.target.value as VisibilidadMemoria })
                }
              >
                <option value="personal">Personal</option>
                <option value="compartida">Compartida con quien pueda ver reportes</option>
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <span className="studio-label">Orden</span>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  className="studio-input"
                  aria-label="Campo de orden"
                  placeholder="Campo (opcional)"
                  value={formulario.ordenCampo}
                  onChange={(e) => setFormulario({ ...formulario, ordenCampo: e.target.value })}
                />
                <select
                  className="studio-input"
                  aria-label="Dirección del orden"
                  value={formulario.ordenDireccion}
                  onChange={(e) =>
                    setFormulario({ ...formulario, ordenDireccion: e.target.value as "asc" | "desc" })
                  }
                >
                  <option value="asc">Asc</option>
                  <option value="desc">Desc</option>
                </select>
              </div>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <span className="studio-label">Agrupación</span>
              <input
                className="studio-input"
                placeholder="Ej.: ruta, cliente, mes"
                value={formulario.agrupacion}
                onChange={(e) => setFormulario({ ...formulario, agrupacion: e.target.value })}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <span className="studio-label">Columnas (separadas por coma)</span>
              <input
                className="studio-input"
                placeholder="fecha, documento, monto"
                value={formulario.columnasTexto}
                onChange={(e) => setFormulario({ ...formulario, columnasTexto: e.target.value })}
              />
            </label>
          </div>
          <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <span className="studio-label">Filtros (uno por línea como clave=valor)</span>
            <textarea
              className="studio-input"
              rows={3}
              placeholder={"cliente=DTD-0001\nestado=abierto"}
              value={formulario.filtrosTexto}
              onChange={(e) => setFormulario({ ...formulario, filtrosTexto: e.target.value })}
            />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <input
              type="checkbox"
              checked={formulario.comparacion}
              onChange={(e) => setFormulario({ ...formulario, comparacion: e.target.checked })}
            />
            <span>Comparar con el período anterior</span>
          </label>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button
              type="button"
              className="studio-btn studio-btn-ghost"
              onClick={() => {
                setFormulario(null);
                setFormError(null);
              }}
            >
              Cancelar
            </button>
            <button type="submit" className="studio-btn studio-btn-primary" disabled={!puedeCrear && !formulario.id}>
              {formulario.id ? "Guardar cambios" : "Guardar reporte"}
            </button>
          </div>
        </form>
      ) : null}

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 220px) minmax(0, 1fr)", gap: 16 }}>
        <aside aria-label="Carpetas" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h2 style={{ margin: 0, font: "800 14px/1.2 var(--f-display)", color: "var(--ink)" }}>Carpetas</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {[
              { id: "", nombre: "Todas", count: listarMemoriasParaActor(estado, actorMemoria, estado.accesos).length },
              { id: "__sin__", nombre: "Sin carpeta", count: 0 },
              ...carpetas.map((c) => ({ id: c.id, nombre: c.nombre, count: 0 })),
            ].map((opcion) => (
              <button
                key={opcion.id || "todas"}
                type="button"
                className="studio-btn studio-btn-ghost studio-btn-sm"
                aria-pressed={carpetaFiltro === opcion.id}
                onClick={() => setCarpetaFiltro(opcion.id)}
                style={{ justifyContent: "space-between" }}
              >
                <span>{opcion.nombre}</span>
              </button>
            ))}
          </div>
          {actor.puedeEditar ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 4 }}>
              <label className="studio-label" htmlFor="mem-nueva-carpeta">Nueva carpeta</label>
              <input
                id="mem-nueva-carpeta"
                className="studio-input"
                value={nuevaCarpeta}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setNuevaCarpeta(e.target.value)}
                maxLength={80}
              />
              <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm" onClick={agregarCarpeta} disabled={!nuevaCarpeta.trim()}>
                Crear carpeta
              </button>
            </div>
          ) : null}
          {carpetas.length > 0 ? (
            <ul style={{ listStyle: "none", padding: 0, margin: "6px 0 0", display: "flex", flexDirection: "column", gap: 6 }}>
              {carpetas.map((c) => (
                <li key={c.id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {carpetaRenombrando === c.id ? (
                    <div style={{ display: "flex", gap: 4 }}>
                      <input
                        className="studio-input"
                        aria-label={`Nuevo nombre de ${c.nombre}`}
                        value={nombreCarpetaNuevo}
                        onChange={(e) => setNombreCarpetaNuevo(e.target.value)}
                      />
                      <button type="button" className="studio-btn studio-btn-ghost studio-btn-xs" onClick={() => guardarRenombreCarpeta(c)}>
                        Guardar
                      </button>
                      <button type="button" className="studio-btn studio-btn-ghost studio-btn-xs" onClick={() => setCarpetaRenombrando(null)}>
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      <span style={{ font: "600 12px/1.3 var(--f-sans)", color: "var(--ink-soft)", flex: 1 }}>{c.nombre}</span>
                      {actor.puedeEditar && actor.usuarioId === c.propietarioId ? (
                        <>
                          <button
                            type="button"
                            className="studio-btn studio-btn-ghost studio-btn-xs"
                            onClick={() => {
                              setCarpetaRenombrando(c.id);
                              setNombreCarpetaNuevo(c.nombre);
                            }}
                          >
                            Renombrar
                          </button>
                          <button
                            type="button"
                            className="studio-btn studio-btn-danger studio-btn-xs"
                            onClick={() => confirmarEliminarCarpeta(c)}
                          >
                            Eliminar
                          </button>
                        </>
                      ) : null}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </aside>

        <section aria-label="Reportes memorizados">
          <div
            role="tablist"
            aria-label="Vistas"
            className="studio-tabs"
            style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}
          >
            {(
              [
                ["todas", "Todas"],
                ["personales", "Personales"],
                ["compartidas", "Compartidas"],
              ] as const
            ).map(([id, etiqueta]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={vista === id}
                data-activa={vista === id ? "true" : undefined}
                className="studio-tab"
                onClick={() => setVista(id)}
              >
                {etiqueta}
              </button>
            ))}
          </div>
          {!listo ? (
            <p style={{ color: "var(--ink-soft)" }}>Cargando reportes memorizados…</p>
          ) : memorias.length === 0 ? (
            <div style={{ padding: 20, background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: "var(--r-lg)" }}>
              <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 13px/1.45 var(--f-sans)" }}>
                No hay reportes memorizados en esta vista. Guarda una configuración para abrirla luego con los datos actualizados.
              </p>
            </div>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
              {memorias.map((m) => {
                const editable = puedeEditarMemoria(m, actorMemoria, estado.accesos) && actor.puedeEditar;
                const fechaHoy = hoyVigente || hoy || "";
                let url = "";
                try {
                  url = fechaHoy ? construirUrlMemoria(m, fechaHoy) : "";
                } catch {
                  url = "";
                }
                const base = reportes.find((r) => r.id === m.reporteId);
                return (
                  <li
                    key={m.id}
                    style={{
                      padding: 14,
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--r-lg)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                      <div style={{ minWidth: 0 }}>
                        {renombrandoId === m.id ? (
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <input
                              className="studio-input"
                              aria-label={`Nuevo nombre para ${m.nombre}`}
                              value={nombreNuevo}
                              onChange={(e) => setNombreNuevo(e.target.value)}
                              maxLength={120}
                            />
                            <button type="button" className="studio-btn studio-btn-primary studio-btn-sm" onClick={() => guardarRenombre(m)}>
                              Guardar nombre
                            </button>
                            <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm" onClick={() => setRenombrandoId(null)}>
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <h3 style={{ margin: 0, font: "800 15px/1.2 var(--f-display)", color: "var(--ink)" }}>{m.nombre}</h3>
                        )}
                        <p style={{ margin: "4px 0 0", color: "var(--ink-soft)", font: "500 12px/1.4 var(--f-sans)" }}>
                          {base?.titulo ?? m.reporteId} · {fechaHoy ? etiquetaPeriodoVigente(m, fechaHoy) : "Período"} · {m.moneda} ·{" "}
                          {m.visibilidad === "compartida" ? "Compartida" : "Personal"} · {nombreCarpeta(m.carpetaId)}
                        </p>
                        <p style={{ margin: "4px 0 0", color: "var(--ink-soft)", font: "500 11.5px/1.4 var(--f-sans)" }}>
                          Autor: {m.autor} · Creado: {m.creadoEn.slice(0, 10)} · Actualizado: {m.actualizadoEn.slice(0, 10)}
                        </p>
                      </div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "flex-start" }}>
                        {url ? (
                          <a className="studio-btn studio-btn-primary studio-btn-sm" href={url}>
                            Abrir
                          </a>
                        ) : null}
                        {editable ? (
                          <>
                            <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm" onClick={() => abrirEditar(m)}>
                              Editar
                            </button>
                            <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm" onClick={() => duplicar(m)}>
                              Duplicar
                            </button>
                            <button
                              type="button"
                              className="studio-btn studio-btn-ghost studio-btn-sm"
                              onClick={() => {
                                setRenombrandoId(m.id);
                                setNombreNuevo(m.nombre);
                              }}
                            >
                              Renombrar
                            </button>
                            {eliminandoId === m.id ? (
                              <>
                                <button type="button" className="studio-btn studio-btn-danger studio-btn-sm" onClick={() => confirmarEliminar(m)}>
                                  Confirmar eliminación
                                </button>
                                <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm" onClick={() => setEliminandoId(null)}>
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <button type="button" className="studio-btn studio-btn-danger studio-btn-sm" onClick={() => setEliminandoId(m.id)}>
                                Eliminar
                              </button>
                            )}
                          </>
                        ) : null}
                      </div>
                    </div>
                    {editable && m.propietarioId === actor.usuarioId && carpetas.length > 0 ? (
                      <label style={{ display: "inline-flex", alignItems: "center", gap: 6, font: "500 12px/1.2 var(--f-sans)", color: "var(--ink-soft)" }}>
                        Carpeta
                        <select
                          className="studio-input"
                          aria-label={`Carpeta de ${m.nombre}`}
                          value={m.carpetaId ?? ""}
                          onChange={(e) => moverCarpeta(m, e.target.value)}
                          style={{ maxWidth: 220 }}
                        >
                          <option value="">Sin carpeta</option>
                          {carpetas.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nombre}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                    {editable && m.propietarioId !== actor.usuarioId && m.carpetaId ? (
                      <p style={{ margin: 0, font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
                        Carpeta del propietario: se conserva (solo el propietario puede cambiarla).
                      </p>
                    ) : null}
                    <CompartirMemoria
                      memoria={m}
                      accesos={estado.accesos}
                      actorId={actor.usuarioId}
                      puedeEditar={actor.puedeEditar}
                      acciones={acciones}
                      onEstado={persistir}
                      onAviso={setAviso}
                    />
                    <details>
                      <summary style={{ cursor: "pointer", font: "600 12px/1.3 var(--f-sans)", color: "var(--ink-soft)" }}>
                        Historial de cambios ({m.historial.length})
                      </summary>
                      <ul style={{ margin: "6px 0 0", paddingLeft: 18, color: "var(--ink-soft)", font: "500 12px/1.5 var(--f-sans)" }}>
                        {m.historial.map((h, i) => (
                          <li key={`${h.fecha}-${i}`}>
                            {h.fecha.slice(0, 16).replace("T", " ")} · {h.autor} · {h.accion}: {h.detalle}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
