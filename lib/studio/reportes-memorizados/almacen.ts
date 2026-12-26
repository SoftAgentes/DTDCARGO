/**
 * Operaciones puras y almacén local de Reportes Memorizados (SDD-0761).
 *
 * Cada mutación devuelve un estado nuevo (no muta el anterior) y registra en
 * `historial` el autor, la fecha y qué cambió. El estado guardado solo contiene
 * configuración; al leerlo se sanea y se descartan campos desconocidos, de modo
 * que cifras o filas antiguas nunca pueden quedar guardadas como vigentes.
 *
 * SDD-0762: la persistencia de producción es el almacén del servidor
 * (`almacen-servidor.ts` + migración 0606). `crearAlmacenLocal` queda como
 * adaptador local legado mientras la UI se conecta a las acciones del servidor
 * (pendiente de wiring); no es la fuente de verdad multi-dispositivo.
 */

import { rutaInternaSegura } from "@/lib/studio/busqueda/contrato-catalogo";
import { esFechaIsoValida, esPeriodoValido } from "./periodo";
import { puedeDuplicarMemoria, puedeEditarMemoria, puedeEliminarMemoria, puedeVerMemoria } from "./permisos";
import {
  ESTADO_MEMORIAS_VACIO,
  MONEDAS_REPORTE,
  PRESETS_PERIODO,
  type AccesoMemoria,
  type ActorMemoria,
  type CambioMemoria,
  type CarpetaMemorias,
  type EntradaMemoria,
  type EstadoMemorias,
  type MemoriaReporte,
  type MonedaReporte,
  type OrdenMemoria,
  type PeriodoMemoria,
  type PresetPeriodo,
  type VisibilidadMemoria,
} from "./tipos";

export type ResultadoMemoria =
  | { ok: true; estado: EstadoMemorias; memoria: MemoriaReporte }
  | { ok: false; error: string };

export type ResultadoCarpeta =
  | { ok: true; estado: EstadoMemorias; carpeta: CarpetaMemorias }
  | { ok: false; error: string };

export type ResultadoEstado = { ok: true; estado: EstadoMemorias } | { ok: false; error: string };

export interface OpcionesMutacion {
  /** ISO de fecha y hora; las pruebas lo fijan. */
  ahora?: string;
  /** Id explícito; si falta se genera uno nuevo. */
  id?: string;
}

const ahoraIso = (op?: string) => (op && op.length > 0 ? op : new Date().toISOString());
const autorDe = (actor: ActorMemoria) => actor.autor?.trim() || actor.usuarioId;

function nuevoId(prefijo: string, opcional?: string): string {
  if (opcional && opcional.trim().length > 0) return opcional.trim().slice(0, 80);
  const aleatorio =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefijo}-${aleatorio}`;
}

const PRESET_LABEL = new Map(PRESETS_PERIODO.map((p) => [p.id, p.label]));

export function etiquetaPeriodo(periodo: PeriodoMemoria): string {
  if (periodo.tipo === "fijo") return `${periodo.desde} a ${periodo.hasta}`;
  return PRESET_LABEL.get(periodo.preset) ?? periodo.preset;
}

/** Sanea filtros: solo claves y valores de texto; descarta claves peligrosas. */
/** Claves que nunca pueden guardarse en filtros: cifras o resultados calculados. */
export const CLAVES_FILTRO_PROHIBIDAS: ReadonlySet<string> = new Set([
  "cifras",
  "filas",
  "resultados",
  "totales",
  "valores",
  "datos",
  "montos",
  "importes",
  "favorito",
  "favoritos",
]);

export function sanearFiltros(valor: unknown): Record<string, string | string[]> | null {
  if (valor === undefined || valor === null) return {};
  if (typeof valor !== "object" || Array.isArray(valor)) return null;
  const salida: Record<string, string | string[]> = {};
  let n = 0;
  for (const [clave, v] of Object.entries(valor as Record<string, unknown>)) {
    if (n >= 100) break;
    if (!/^[a-zA-Z0-9_.-]{1,80}$/.test(clave)) continue;
    if (clave === "__proto__" || clave === "constructor" || clave === "prototype") continue;
    if (CLAVES_FILTRO_PROHIBIDAS.has(clave.toLowerCase())) continue;
    if (typeof v === "string") {
      salida[clave] = v.slice(0, 500);
      n += 1;
    } else if (Array.isArray(v) && v.every((x) => typeof x === "string")) {
      salida[clave] = (v as string[]).slice(0, 100).map((x) => x.slice(0, 500));
      n += 1;
    }
  }
  return salida;
}

function sanearColumnas(valor: unknown): string[] | null {
  if (valor === undefined || valor === null) return [];
  if (!Array.isArray(valor)) return null;
  const vistas = new Set<string>();
  for (const c of valor) {
    if (typeof c !== "string") return null;
    const limpio = c.trim().slice(0, 80);
    if (limpio) vistas.add(limpio);
    if (vistas.size >= 100) break;
  }
  return [...vistas];
}

function sanearOrden(valor: unknown): OrdenMemoria | null | undefined {
  if (valor === undefined || valor === null) return null;
  if (typeof valor !== "object") return undefined;
  const o = valor as Record<string, unknown>;
  if (typeof o.campo !== "string" || !o.campo.trim()) return undefined;
  if (o.direccion !== "asc" && o.direccion !== "desc") return undefined;
  return { campo: o.campo.trim().slice(0, 80), direccion: o.direccion };
}

function esMoneda(valor: unknown): valor is MonedaReporte {
  return typeof valor === "string" && (MONEDAS_REPORTE as readonly string[]).includes(valor);
}

function esVisibilidad(valor: unknown): valor is VisibilidadMemoria {
  return valor === "personal" || valor === "compartida";
}

interface ConfigValidada {
  nombre: string;
  reporteId: string;
  rutaBase: string;
  periodo: PeriodoMemoria;
  filtros: Record<string, string | string[]>;
  orden: OrdenMemoria | null;
  columnas: string[];
  agrupacion: string | null;
  moneda: MonedaReporte;
  comparacion: boolean;
  carpetaId: string | null;
  visibilidad: VisibilidadMemoria;
}

interface OpcionesValidacionEntrada {
  /** Dueño de las carpetas válidas (el propietario de la memoria al editar). */
  duenoCarpetaId?: string;
  /**
   * Carpeta que se conserva tal cual la del propietario: al editar como
   * beneficiario con permiso `editar`, no se exige tener la carpeta en el
   * estado visible del actor.
   */
  conservarCarpetaId?: string | null;
}

function validarEntrada(
  entrada: EntradaMemoria,
  estado: EstadoMemorias,
  actor: ActorMemoria,
  opciones: OpcionesValidacionEntrada = {},
): { ok: true; config: ConfigValidada } | { ok: false; error: string } {
  const duenoCarpetaId = opciones.duenoCarpetaId ?? actor.usuarioId;
  if (!actor.usuarioId || !actor.tenantId) return { ok: false, error: "Sesión sin usuario o tenant." };
  if (!actor.puedeVerReportes) return { ok: false, error: "No tienes permiso para guardar reportes." };
  if (!actor.puedeEditar) return { ok: false, error: "No tienes permiso para crear o editar reportes memorizados." };
  const nombre = typeof entrada.nombre === "string" ? entrada.nombre.trim() : "";
  if (!nombre) return { ok: false, error: "El nombre es obligatorio." };
  if (nombre.length > 120) return { ok: false, error: "El nombre no puede superar 120 caracteres." };
  const reporteId = typeof entrada.reporteId === "string" ? entrada.reporteId.trim() : "";
  if (!reporteId) return { ok: false, error: "Elige un reporte base." };
  if (!rutaInternaSegura(entrada.rutaBase)) return { ok: false, error: "La ruta del reporte no es válida." };
  if (!esPeriodoValido(entrada.periodo)) return { ok: false, error: "El período no es válido." };
  const filtros = sanearFiltros(entrada.filtros);
  if (!filtros) return { ok: false, error: "Los filtros no son válidos." };
  const columnas = sanearColumnas(entrada.columnas);
  if (!columnas) return { ok: false, error: "Las columnas no son válidas." };
  const orden = sanearOrden(entrada.orden);
  if (orden === undefined) return { ok: false, error: "El orden no es válido." };
  const agrupacion =
    entrada.agrupacion === undefined || entrada.agrupacion === null
      ? null
      : typeof entrada.agrupacion === "string"
        ? entrada.agrupacion.trim().slice(0, 80) || null
        : null;
  const moneda = entrada.moneda === undefined ? "USD" : entrada.moneda;
  if (!esMoneda(moneda)) return { ok: false, error: "La moneda no es válida." };
  const comparacion = entrada.comparacion === true;
  const visibilidad = entrada.visibilidad === undefined ? "personal" : entrada.visibilidad;
  if (!esVisibilidad(visibilidad)) return { ok: false, error: "La visibilidad no es válida." };
  const carpetaId = entrada.carpetaId ?? null;
  if (carpetaId) {
    const conservada =
      opciones.conservarCarpetaId !== undefined &&
      opciones.conservarCarpetaId !== null &&
      carpetaId === opciones.conservarCarpetaId;
    if (!conservada) {
      const carpeta = estado.carpetas.find((c) => c.id === carpetaId);
      if (!carpeta || carpeta.tenantId !== actor.tenantId || carpeta.propietarioId !== duenoCarpetaId) {
        return { ok: false, error: "La carpeta no existe o no es tuya." };
      }
    }
  }
  return {
    ok: true,
    config: {
      nombre,
      reporteId,
      rutaBase: entrada.rutaBase,
      periodo: copiarPeriodo(entrada.periodo),
      filtros,
      orden,
      columnas,
      agrupacion,
      moneda,
      comparacion,
      carpetaId,
      visibilidad,
    },
  };
}

function copiarPeriodo(p: PeriodoMemoria): PeriodoMemoria {
  return p.tipo === "fijo" ? { tipo: "fijo", desde: p.desde, hasta: p.hasta } : { tipo: "relativo", preset: p.preset };
}

function copiarFiltros(f: Record<string, string | string[]>): Record<string, string | string[]> {
  const salida: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(f)) salida[k] = Array.isArray(v) ? [...v] : v;
  return salida;
}

export function crearMemoria(
  estado: EstadoMemorias,
  entrada: EntradaMemoria,
  actor: ActorMemoria,
  opciones: OpcionesMutacion = {},
): ResultadoMemoria {
  const v = validarEntrada(entrada, estado, actor);
  if (!v.ok) return v;
  const fecha = ahoraIso(opciones.ahora);
  const autor = autorDe(actor);
  const memoria: MemoriaReporte = {
    id: nuevoId("mem", opciones.id),
    ...v.config,
    soloDestinatarios: false,
    propietarioId: actor.usuarioId,
    tenantId: actor.tenantId,
    autor,
    creadoEn: fecha,
    actualizadoEn: fecha,
    historial: [
      {
        fecha,
        autor,
        accion: "creada",
        detalle: `Reporte ${v.config.reporteId} · ${etiquetaPeriodo(v.config.periodo)}`,
      },
    ],
    eliminadaEn: null,
    eliminadaPor: null,
  };
  return { ok: true, estado: { ...estado, memorias: [...estado.memorias, memoria] }, memoria };
}

export type CambiosMemoria = Partial<EntradaMemoria>;

export function editarMemoria(
  estado: EstadoMemorias,
  id: string,
  cambios: CambiosMemoria,
  actor: ActorMemoria,
  opciones: OpcionesMutacion = {},
  accesos?: readonly AccesoMemoria[],
): ResultadoMemoria {
  const actual = estado.memorias.find((m) => m.id === id);
  if (!actual) return { ok: false, error: "El reporte memorizado no existe." };
  if (!puedeEditarMemoria(actual, actor, accesos)) return { ok: false, error: "No tienes permiso para editar este reporte memorizado." };
  const esPropietario = actor.usuarioId === actual.propietarioId;
  // SDD-0762: un beneficiario con permiso `editar` puede modificar el contenido
  // de la vista (incluida la carpeta original del dueño si no la cambia), pero
  // la carpeta y la visibilidad siguen siendo del propietario.
  if (!esPropietario) {
    if (cambios.carpetaId !== undefined && cambios.carpetaId !== actual.carpetaId) {
      return { ok: false, error: "Solo el propietario puede cambiar la carpeta de este reporte memorizado." };
    }
    if (cambios.visibilidad !== undefined && cambios.visibilidad !== actual.visibilidad) {
      return { ok: false, error: "Solo el propietario puede cambiar la visibilidad de este reporte memorizado." };
    }
  }
  const propuesta: EntradaMemoria = {
    nombre: cambios.nombre ?? actual.nombre,
    reporteId: cambios.reporteId ?? actual.reporteId,
    rutaBase: cambios.rutaBase ?? actual.rutaBase,
    periodo: cambios.periodo ?? actual.periodo,
    filtros: cambios.filtros ?? actual.filtros,
    orden: cambios.orden === undefined ? actual.orden : cambios.orden,
    columnas: cambios.columnas ?? actual.columnas,
    agrupacion: cambios.agrupacion === undefined ? actual.agrupacion : cambios.agrupacion,
    moneda: cambios.moneda ?? actual.moneda,
    comparacion: cambios.comparacion ?? actual.comparacion,
    carpetaId: esPropietario ? (cambios.carpetaId === undefined ? actual.carpetaId : cambios.carpetaId) : actual.carpetaId,
    visibilidad: esPropietario ? (cambios.visibilidad ?? actual.visibilidad) : actual.visibilidad,
  };
  const v = validarEntrada(propuesta, estado, actor, {
    duenoCarpetaId: actual.propietarioId,
    conservarCarpetaId: esPropietario ? undefined : actual.carpetaId,
  });
  if (!v.ok) return v;

  const camposCambiados: string[] = [];
  for (const campo of [
    "nombre",
    "reporteId",
    "rutaBase",
    "periodo",
    "filtros",
    "orden",
    "columnas",
    "agrupacion",
    "moneda",
    "comparacion",
    "carpetaId",
    "visibilidad",
  ] as const) {
    if (JSON.stringify(actual[campo]) !== JSON.stringify(v.config[campo])) camposCambiados.push(campo);
  }
  if (camposCambiados.length === 0) return { ok: false, error: "No hay cambios para guardar." };

  const fecha = ahoraIso(opciones.ahora);
  const autor = autorDe(actor);
  const cambioVisibilidad = camposCambiados.includes("visibilidad");
  const entradaHistorial: CambioMemoria = {
    fecha,
    autor,
    accion: cambioVisibilidad && camposCambiados.length === 1 ? "visibilidad" : "editada",
    detalle:
      cambioVisibilidad && camposCambiados.length === 1
        ? `Visibilidad: ${actual.visibilidad} → ${v.config.visibilidad}`
        : `Cambios: ${camposCambiados.join(", ")}`,
  };
  const soloDestinatarios =
    v.config.visibilidad === "compartida" ? actual.soloDestinatarios === true : false;
  const memoria: MemoriaReporte = {
    ...actual,
    ...v.config,
    soloDestinatarios,
    actualizadoEn: fecha,
    historial: [...actual.historial, entradaHistorial],
  };
  return {
    ok: true,
    memoria,
    estado: { ...estado, memorias: estado.memorias.map((m) => (m.id === id ? memoria : m)) },
  };
}

export function renombrarMemoria(
  estado: EstadoMemorias,
  id: string,
  nombre: string,
  actor: ActorMemoria,
  opciones: OpcionesMutacion = {},
  accesos?: readonly AccesoMemoria[],
): ResultadoMemoria {
  const actual = estado.memorias.find((m) => m.id === id);
  if (!actual) return { ok: false, error: "El reporte memorizado no existe." };
  if (!puedeEditarMemoria(actual, actor, accesos)) return { ok: false, error: "No tienes permiso para renombrar este reporte memorizado." };
  const limpio = typeof nombre === "string" ? nombre.trim() : "";
  if (!limpio) return { ok: false, error: "El nombre es obligatorio." };
  if (limpio.length > 120) return { ok: false, error: "El nombre no puede superar 120 caracteres." };
  if (limpio === actual.nombre) return { ok: false, error: "No hay cambios para guardar." };
  const fecha = ahoraIso(opciones.ahora);
  const autor = autorDe(actor);
  const memoria: MemoriaReporte = {
    ...actual,
    nombre: limpio,
    actualizadoEn: fecha,
    historial: [
      ...actual.historial,
      { fecha, autor, accion: "renombrada", detalle: `"${actual.nombre}" → "${limpio}"` },
    ],
  };
  return {
    ok: true,
    memoria,
    estado: { ...estado, memorias: estado.memorias.map((m) => (m.id === id ? memoria : m)) },
  };
}

export function duplicarMemoria(
  estado: EstadoMemorias,
  id: string,
  actor: ActorMemoria,
  opciones: OpcionesMutacion = {},
  accesos?: readonly AccesoMemoria[],
): ResultadoMemoria {
  const original = estado.memorias.find((m) => m.id === id);
  if (!original) return { ok: false, error: "El reporte memorizado no existe." };
  if (!puedeDuplicarMemoria(original, actor, accesos)) return { ok: false, error: "No tienes permiso para duplicar este reporte memorizado." };
  if (!actor.puedeVerReportes || !actor.puedeEditar) return { ok: false, error: "No tienes permiso para guardar reportes." };
  const fecha = ahoraIso(opciones.ahora);
  const autor = autorDe(actor);
  const copia: MemoriaReporte = {
    ...original,
    id: nuevoId("mem", opciones.id),
    nombre: `${original.nombre} (copia)`.slice(0, 120),
    carpetaId: null,
    visibilidad: "personal",
    soloDestinatarios: false,
    propietarioId: actor.usuarioId,
    tenantId: actor.tenantId,
    autor,
    creadoEn: fecha,
    actualizadoEn: fecha,
    historial: [{ fecha, autor, accion: "duplicada", detalle: `Copia de "${original.nombre}"` }],
    eliminadaEn: null,
    eliminadaPor: null,
    filtros: copiarFiltros(original.filtros),
    columnas: [...original.columnas],
    periodo: copiarPeriodo(original.periodo),
    orden: original.orden ? { ...original.orden } : null,
  };
  return { ok: true, memoria: copia, estado: { ...estado, memorias: [...estado.memorias, copia] } };
}

export function eliminarMemoria(
  estado: EstadoMemorias,
  id: string,
  actor: ActorMemoria,
  opciones: OpcionesMutacion = {},
  accesos?: readonly AccesoMemoria[],
): ResultadoEstado {
  const actual = estado.memorias.find((m) => m.id === id);
  if (!actual) return { ok: false, error: "El reporte memorizado no existe." };
  if (!puedeEliminarMemoria(actual, actor, accesos)) return { ok: false, error: "No tienes permiso para eliminar este reporte memorizado." };
  const fecha = ahoraIso(opciones.ahora);
  const autor = autorDe(actor);
  const memoria: MemoriaReporte = {
    ...actual,
    eliminadaEn: fecha,
    eliminadaPor: autor,
    actualizadoEn: fecha,
    historial: [...actual.historial, { fecha, autor, accion: "eliminada", detalle: "Reporte memorizado eliminado" }],
  };
  return {
    ok: true,
    estado: { ...estado, memorias: estado.memorias.map((m) => (m.id === id ? memoria : m)) },
  };
}

export function crearCarpeta(
  estado: EstadoMemorias,
  nombre: string,
  actor: ActorMemoria,
  opciones: OpcionesMutacion = {},
): ResultadoCarpeta {
  if (!actor.usuarioId || !actor.tenantId) return { ok: false, error: "Sesión sin usuario o tenant." };
  if (!actor.puedeVerReportes || !actor.puedeEditar) return { ok: false, error: "No tienes permiso para organizar reportes." };
  const limpio = typeof nombre === "string" ? nombre.trim().slice(0, 80) : "";
  if (!limpio) return { ok: false, error: "El nombre de la carpeta es obligatorio." };
  const repetida = estado.carpetas.some(
    (c) => c.tenantId === actor.tenantId && c.propietarioId === actor.usuarioId && c.nombre.toLowerCase() === limpio.toLowerCase(),
  );
  if (repetida) return { ok: false, error: "Ya tienes una carpeta con ese nombre." };
  const fecha = ahoraIso(opciones.ahora);
  const carpeta: CarpetaMemorias = {
    id: nuevoId("car", opciones.id),
    nombre: limpio,
    propietarioId: actor.usuarioId,
    tenantId: actor.tenantId,
    creadoEn: fecha,
    actualizadoEn: fecha,
  };
  return { ok: true, carpeta, estado: { ...estado, carpetas: [...estado.carpetas, carpeta] } };
}

export function renombrarCarpeta(
  estado: EstadoMemorias,
  id: string,
  nombre: string,
  actor: ActorMemoria,
  opciones: OpcionesMutacion = {},
): ResultadoCarpeta {
  const actual = estado.carpetas.find((c) => c.id === id);
  if (!actual) return { ok: false, error: "La carpeta no existe." };
  if (!actor.puedeVerReportes || !actor.puedeEditar || actual.propietarioId !== actor.usuarioId || actual.tenantId !== actor.tenantId) {
    return { ok: false, error: "No tienes permiso para renombrar esta carpeta." };
  }
  const limpio = typeof nombre === "string" ? nombre.trim().slice(0, 80) : "";
  if (!limpio) return { ok: false, error: "El nombre de la carpeta es obligatorio." };
  const fecha = ahoraIso(opciones.ahora);
  const carpeta: CarpetaMemorias = { ...actual, nombre: limpio, actualizadoEn: fecha };
  return {
    ok: true,
    carpeta,
    estado: { ...estado, carpetas: estado.carpetas.map((c) => (c.id === id ? carpeta : c)) },
  };
}

export function eliminarCarpeta(
  estado: EstadoMemorias,
  id: string,
  actor: ActorMemoria,
  opciones: OpcionesMutacion = {},
): ResultadoEstado {
  const actual = estado.carpetas.find((c) => c.id === id);
  if (!actual) return { ok: false, error: "La carpeta no existe." };
  if (!actor.puedeVerReportes || !actor.puedeEditar || actual.propietarioId !== actor.usuarioId || actual.tenantId !== actor.tenantId) {
    return { ok: false, error: "No tienes permiso para eliminar esta carpeta." };
  }
  const fecha = ahoraIso(opciones.ahora);
  const autor = autorDe(actor);
  const memorias = estado.memorias.map((m) => {
    if (m.carpetaId !== id) return m;
    return {
      ...m,
      carpetaId: null,
      actualizadoEn: fecha,
      historial: [
        ...m.historial,
        { fecha, autor, accion: "movida" as const, detalle: `Carpeta eliminada: ${actual.nombre}` },
      ],
    };
  });
  return { ok: true, estado: { memorias, carpetas: estado.carpetas.filter((c) => c.id !== id) } };
}

export function listarMemoriasParaActor(
  estado: EstadoMemorias,
  actor: ActorMemoria,
  accesos?: readonly AccesoMemoria[],
): MemoriaReporte[] {
  return estado.memorias
    .filter((m) => puedeVerMemoria(m, actor, accesos))
    .sort((a, b) => (a.actualizadoEn < b.actualizadoEn ? 1 : a.actualizadoEn > b.actualizadoEn ? -1 : a.nombre.localeCompare(b.nombre, "es")));
}

export function listarCarpetasParaActor(estado: EstadoMemorias, actor: ActorMemoria): CarpetaMemorias[] {
  return estado.carpetas
    .filter((c) => c.tenantId === actor.tenantId && c.propietarioId === actor.usuarioId)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

// ── Almacén local ──────────────────────────────────────────────────────────

export interface AlmacenTextoMemorias {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

export const CLAVE_ALMACEN_MEMORIAS = "dtd-reportes-memorizados-v1";

export interface AlmacenMemorias {
  cargar(tenantId: string): EstadoMemorias;
  guardar(tenantId: string, estado: EstadoMemorias): boolean;
}

export function almacenLocalMemorias(): AlmacenTextoMemorias | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function texto(v: unknown, max = 200): string | null {
  return typeof v === "string" ? v.slice(0, max) : null;
}

/** Sanea una memoria leída del almacén; devuelve null si le falta lo esencial. */
export function parsearMemoria(crudo: unknown): MemoriaReporte | null {
  if (!crudo || typeof crudo !== "object") return null;
  const m = crudo as Record<string, unknown>;
  const id = texto(m.id, 80);
  const nombre = texto(m.nombre, 120)?.trim();
  const reporteId = texto(m.reporteId, 80)?.trim();
  const rutaBase = texto(m.rutaBase, 500);
  if (!id || !nombre || !reporteId || !rutaBase || !rutaInternaSegura(rutaBase)) return null;
  if (!esPeriodoValido(m.periodo)) return null;
  const filtros = sanearFiltros(m.filtros);
  if (!filtros) return null;
  const columnas = sanearColumnas(m.columnas);
  if (columnas === null) return null;
  const orden = sanearOrden(m.orden);
  if (orden === undefined) return null;
  const moneda = esMoneda(m.moneda) ? m.moneda : "USD";
  const comparacion = m.comparacion === true;
  const visibilidad = esVisibilidad(m.visibilidad) ? m.visibilidad : "personal";
  const soloDestinatarios = visibilidad === "compartida" && m.soloDestinatarios === true;
  const propietarioId = texto(m.propietarioId, 80);
  const tenantId = texto(m.tenantId, 80);
  const autor = texto(m.autor, 120);
  const creadoEn = texto(m.creadoEn, 40);
  const actualizadoEn = texto(m.actualizadoEn, 40);
  if (!propietarioId || !tenantId || !autor || !creadoEn || !actualizadoEn) return null;
  if (!esFechaIsoValida(creadoEn.slice(0, 10)) || !esFechaIsoValida(actualizadoEn.slice(0, 10))) return null;
  const agrupacion = m.agrupacion === null || m.agrupacion === undefined ? null : texto(m.agrupacion, 80);
  const carpetaId = m.carpetaId === null || m.carpetaId === undefined ? null : texto(m.carpetaId, 80);
  const eliminadaEn = m.eliminadaEn === null || m.eliminadaEn === undefined ? null : texto(m.eliminadaEn, 40);
  const eliminadaPor = m.eliminadaPor === null || m.eliminadaPor === undefined ? null : texto(m.eliminadaPor, 120);
  const historial: CambioMemoria[] = [];
  if (Array.isArray(m.historial)) {
    for (const h of m.historial.slice(-200)) {
      if (!h || typeof h !== "object") continue;
      const x = h as Record<string, unknown>;
      const fecha = texto(x.fecha, 40);
      const autorH = texto(x.autor, 120);
      const detalle = texto(x.detalle, 300);
      const accion = texto(x.accion, 40);
      if (fecha && autorH && detalle && accion) {
        historial.push({ fecha, autor: autorH, detalle, accion: accion as CambioMemoria["accion"] });
      }
    }
  }
  return {
    id,
    nombre,
    reporteId,
    rutaBase,
    periodo: copiarPeriodo(m.periodo as PeriodoMemoria),
    filtros,
    orden,
    columnas,
    agrupacion: agrupacion ?? null,
    moneda,
    comparacion,
    carpetaId,
    visibilidad,
    soloDestinatarios,
    propietarioId,
    tenantId,
    autor,
    creadoEn,
    actualizadoEn,
    historial,
    eliminadaEn,
    eliminadaPor,
  };
}

export function parsearCarpeta(crudo: unknown): CarpetaMemorias | null {
  if (!crudo || typeof crudo !== "object") return null;
  const c = crudo as Record<string, unknown>;
  const id = texto(c.id, 80);
  const nombre = texto(c.nombre, 80)?.trim();
  const propietarioId = texto(c.propietarioId, 80);
  const tenantId = texto(c.tenantId, 80);
  const creadoEn = texto(c.creadoEn, 40);
  const actualizadoEn = texto(c.actualizadoEn, 40);
  if (!id || !nombre || !propietarioId || !tenantId || !creadoEn || !actualizadoEn) return null;
  return { id, nombre, propietarioId, tenantId, creadoEn, actualizadoEn };
}

/** Convierte JSON desconocido en un estado limpio (descarta claves ajenas, p. ej. cifras). */
export function parsearEstadoMemorias(crudo: unknown): EstadoMemorias {
  if (!crudo || typeof crudo !== "object") return { ...ESTADO_MEMORIAS_VACIO };
  const r = crudo as Record<string, unknown>;
  const memorias = Array.isArray(r.memorias)
    ? r.memorias.map(parsearMemoria).filter((m): m is MemoriaReporte => m !== null)
    : [];
  const carpetas = Array.isArray(r.carpetas)
    ? r.carpetas.map(parsearCarpeta).filter((c): c is CarpetaMemorias => c !== null)
    : [];
  return { memorias, carpetas };
}

/** Almacén local por tenant. Si el navegador bloquea el almacén, opera en memoria. */
export function crearAlmacenLocal(storage: AlmacenTextoMemorias | null = almacenLocalMemorias()): AlmacenMemorias {
  const memoriaFallback = new Map<string, string>();
  const leer = (clave: string): string | null => {
    try {
      return storage ? storage.getItem(clave) : (memoriaFallback.get(clave) ?? null);
    } catch {
      return memoriaFallback.get(clave) ?? null;
    }
  };
  const escribir = (clave: string, valor: string): boolean => {
    memoriaFallback.set(clave, valor);
    try {
      storage?.setItem(clave, valor);
      return storage !== null;
    } catch {
      return false;
    }
  };
  return {
    cargar(tenantId: string): EstadoMemorias {
      const crudo = leer(`${CLAVE_ALMACEN_MEMORIAS}:${tenantId}`);
      if (!crudo) return { ...ESTADO_MEMORIAS_VACIO };
      try {
        return parsearEstadoMemorias(JSON.parse(crudo));
      } catch {
        return { ...ESTADO_MEMORIAS_VACIO };
      }
    },
    guardar(tenantId: string, estado: EstadoMemorias): boolean {
      return escribir(`${CLAVE_ALMACEN_MEMORIAS}:${tenantId}`, JSON.stringify(estado));
    },
  };
}

/** Lista de presets con su etiqueta, para los formularios. */
export function presetsPeriodo(): readonly { id: PresetPeriodo; label: string }[] {
  return PRESETS_PERIODO;
}
