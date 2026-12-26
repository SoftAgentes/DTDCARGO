/**
 * Persistencia en servidor de Reportes Memorizados (SDD-0762).
 *
 * Reemplaza la fuente de verdad local por tablas por tenant con RLS
 * (`reportes_memorizados`, `reportes_memorizados_carpetas`,
 * `reportes_memorizados_accesos`, `reportes_memorizados_historial`; migración
 * 0606, NO aplicada a producción en esta tarea).
 *
 * Reglas que este módulo hace cumplir en el servidor antes de tocar la base:
 * - El tenant y el propietario salen del `ActorMemoria` de la sesión; nunca de
 *   la entrada del cliente.
 * - Se conserva el contrato `ActorMemoria` y la validación `puedeEditar` de
 *   `permisos.ts`: sin `puedeVerReportes` (módulo `reports` + lectura de dinero
 *   fail-closed) no se lee ni se escribe nada.
 * - SOLO se persiste configuración (nombre, reporte base, período fijo o
 *   relativo, filtros, orden, columnas, agrupación, moneda, comparación,
 *   carpeta, visibilidad, autor, fechas e historial). Ninguna cifra, fila o
 *   resultado calculado se guarda: las columnas de la tabla son tipadas y los
 *   filtros se sanean descartando claves de cifras/resultados.
 * - Compartir es por rol, equipo o usuario con permiso `ver` o `editar`; la
 *   revocación es lógica y queda en el historial.
 *
 * El puente (`PuenteMemoriasServidor`) se inyecta: en producción lo implementa
 * un adaptador Supabase y en pruebas un doble en memoria con datos ficticios.
 */

import {
  CLAVES_FILTRO_PROHIBIDAS,
  crearCarpeta,
  crearMemoria,
  duplicarMemoria,
  editarMemoria,
  eliminarCarpeta,
  eliminarMemoria,
  parsearCarpeta,
  parsearMemoria,
  renombrarCarpeta,
  renombrarMemoria,
  sanearFiltros,
  type CambiosMemoria,
  type OpcionesMutacion,
} from "./almacen";
import {
  puedeCompartirMemoria,
  puedeEditarMemoria,
  puedeVerMemoria,
} from "./permisos";
import {
  ESTADO_MEMORIAS_VACIO,
  type AccesoMemoria,
  type ActorMemoria,
  type CambioMemoria,
  type CarpetaMemorias,
  type EstadoMemorias,
  type MemoriaReporte,
  type PermisoAcceso,
  type SujetoTipoAcceso,
} from "./tipos";

export interface FilaMemoriaServidor {
  id: string;
  tenant_id: string;
  propietario_id: string;
  nombre: string;
  reporte_id: string;
  ruta_base: string;
  periodo: unknown;
  filtros: unknown;
  orden: unknown;
  columnas: unknown;
  agrupacion: string | null;
  moneda: string;
  comparacion: boolean;
  carpeta_id: string | null;
  visibilidad: string;
  solo_destinatarios: boolean;
  autor: string;
  creado_en: string;
  actualizado_en: string;
  eliminada_en: string | null;
  eliminada_por: string | null;
}

export interface FilaCarpetaServidor {
  id: string;
  tenant_id: string;
  propietario_id: string;
  nombre: string;
  creado_en: string;
  actualizado_en: string;
}

export interface FilaHistorialServidor {
  memoria_id: string;
  tenant_id: string;
  fecha: string;
  autor: string;
  accion: string;
  detalle: string;
}

export interface FilaAccesoServidor {
  id: string;
  tenant_id: string;
  memoria_id: string;
  sujeto_tipo: string;
  sujeto_id: string;
  permiso: string;
  otorgado_por: string;
  otorgado_en: string;
  revocado_en: string | null;
  revocado_por: string | null;
  motivo_revocacion: string | null;
}

/**
 * Puerto de acceso a las tablas. Recibe siempre el `tenantId` del actor y
 * devuelve solo filas de ese tenant (la RLS de la base es la última frontera).
 */
export interface PuenteMemoriasServidor {
  listarMemorias(tenantId: string): Promise<FilaMemoriaServidor[]>;
  listarCarpetas(tenantId: string): Promise<FilaCarpetaServidor[]>;
  listarHistorial(tenantId: string): Promise<FilaHistorialServidor[]>;
  listarAccesos(tenantId: string): Promise<FilaAccesoServidor[]>;
  insertarMemoria(fila: FilaMemoriaServidor): Promise<void>;
  actualizarMemoria(fila: FilaMemoriaServidor): Promise<void>;
  insertarCarpeta(fila: FilaCarpetaServidor): Promise<void>;
  actualizarCarpeta(fila: FilaCarpetaServidor): Promise<void>;
  eliminarCarpeta(id: string, tenantId: string): Promise<void>;
  insertarHistorial(filas: readonly FilaHistorialServidor[]): Promise<void>;
  insertarAcceso(fila: FilaAccesoServidor): Promise<void>;
  actualizarAcceso(fila: FilaAccesoServidor): Promise<void>;
}

export interface EstadoMemoriasServidor extends EstadoMemorias {
  accesos: AccesoMemoria[];
}

export type ResultadoMemoriaServidor =
  | { ok: true; estado: EstadoMemoriasServidor; memoria: MemoriaReporte }
  | { ok: false; error: string };

export type ResultadoCarpetaServidor =
  | { ok: true; estado: EstadoMemoriasServidor; carpeta: CarpetaMemorias }
  | { ok: false; error: string };

export type ResultadoEstadoServidor =
  | { ok: true; estado: EstadoMemoriasServidor }
  | { ok: false; error: string };

export interface EntradaAcceso {
  sujetoTipo: SujetoTipoAcceso;
  sujetoId: string;
  permiso: PermisoAcceso;
}

const TIPOS_SUJETO: ReadonlySet<string> = new Set(["rol", "equipo", "usuario"]);
const PERMISOS_ACCESO: ReadonlySet<string> = new Set(["ver", "editar"]);

const autorDe = (actor: ActorMemoria) => actor.autor?.trim() || actor.usuarioId;
const ahoraIso = (op?: string) => (op && op.length > 0 ? op : new Date().toISOString());

function nuevoId(prefijo: string, opcional?: string): string {
  if (opcional && opcional.trim().length > 0) return opcional.trim().slice(0, 80);
  const aleatorio =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefijo}-${aleatorio}`;
}

const ESTADO_SERVIDOR_VACIO: EstadoMemoriasServidor = {
  ...ESTADO_MEMORIAS_VACIO,
  accesos: [],
};

function memoriaAFila(memoria: MemoriaReporte): FilaMemoriaServidor {
  // Solo configuración: nunca se escriben cifras, filas ni resultados.
  return {
    id: memoria.id,
    tenant_id: memoria.tenantId,
    propietario_id: memoria.propietarioId,
    nombre: memoria.nombre,
    reporte_id: memoria.reporteId,
    ruta_base: memoria.rutaBase,
    periodo: memoria.periodo.tipo === "fijo"
      ? { tipo: "fijo", desde: memoria.periodo.desde, hasta: memoria.periodo.hasta }
      : { tipo: "relativo", preset: memoria.periodo.preset },
    filtros: sanearFiltros(memoria.filtros) ?? {},
    orden: memoria.orden ? { ...memoria.orden } : null,
    columnas: [...memoria.columnas],
    agrupacion: memoria.agrupacion,
    moneda: memoria.moneda,
    comparacion: memoria.comparacion,
    carpeta_id: memoria.carpetaId,
    visibilidad: memoria.visibilidad,
    solo_destinatarios: memoria.visibilidad === "compartida" && memoria.soloDestinatarios === true,
    autor: memoria.autor,
    creado_en: memoria.creadoEn,
    actualizado_en: memoria.actualizadoEn,
    eliminada_en: memoria.eliminadaEn,
    eliminada_por: memoria.eliminadaPor,
  };
}

function filaAMemoria(
  fila: FilaMemoriaServidor,
  historial: readonly FilaHistorialServidor[],
): MemoriaReporte | null {
  const entradas = historial
    .filter((h) => h.memoria_id === fila.id && h.tenant_id === fila.tenant_id)
    .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0))
    .map((h) => ({
      fecha: h.fecha,
      autor: h.autor,
      accion: h.accion as CambioMemoria["accion"],
      detalle: h.detalle,
    }));
  return parsearMemoria({
    id: fila.id,
    nombre: fila.nombre,
    reporteId: fila.reporte_id,
    rutaBase: fila.ruta_base,
    periodo: fila.periodo,
    filtros: fila.filtros,
    orden: fila.orden,
    columnas: fila.columnas,
    agrupacion: fila.agrupacion,
    moneda: fila.moneda,
    comparacion: fila.comparacion,
    carpetaId: fila.carpeta_id,
    visibilidad: fila.visibilidad,
    soloDestinatarios: fila.solo_destinatarios === true,
    propietarioId: fila.propietario_id,
    tenantId: fila.tenant_id,
    autor: fila.autor,
    creadoEn: fila.creado_en,
    actualizadoEn: fila.actualizado_en,
    eliminadaEn: fila.eliminada_en,
    eliminadaPor: fila.eliminada_por,
    historial: entradas,
  });
}

function carpetaAFila(carpeta: CarpetaMemorias): FilaCarpetaServidor {
  return {
    id: carpeta.id,
    tenant_id: carpeta.tenantId,
    propietario_id: carpeta.propietarioId,
    nombre: carpeta.nombre,
    creado_en: carpeta.creadoEn,
    actualizado_en: carpeta.actualizadoEn,
  };
}

function filaACarpeta(fila: FilaCarpetaServidor): CarpetaMemorias | null {
  return parsearCarpeta({
    id: fila.id,
    nombre: fila.nombre,
    propietarioId: fila.propietario_id,
    tenantId: fila.tenant_id,
    creadoEn: fila.creado_en,
    actualizadoEn: fila.actualizado_en,
  });
}

function filaAAcceso(fila: FilaAccesoServidor): AccesoMemoria | null {
  if (!fila || typeof fila.id !== "string" || !fila.id) return null;
  if (!TIPOS_SUJETO.has(fila.sujeto_tipo) || !PERMISOS_ACCESO.has(fila.permiso)) return null;
  if (typeof fila.sujeto_id !== "string" || !fila.sujeto_id.trim()) return null;
  return {
    id: fila.id,
    tenantId: fila.tenant_id,
    memoriaId: fila.memoria_id,
    sujetoTipo: fila.sujeto_tipo as SujetoTipoAcceso,
    sujetoId: fila.sujeto_id,
    permiso: fila.permiso as PermisoAcceso,
    otorgadoPor: fila.otorgado_por,
    otorgadoEn: fila.otorgado_en,
    revocadoEn: fila.revocado_en,
    revocadoPor: fila.revocado_por,
    motivoRevocacion: fila.motivo_revocacion,
  };
}

function accesoAFila(acceso: AccesoMemoria): FilaAccesoServidor {
  return {
    id: acceso.id,
    tenant_id: acceso.tenantId,
    memoria_id: acceso.memoriaId,
    sujeto_tipo: acceso.sujetoTipo,
    sujeto_id: acceso.sujetoId,
    permiso: acceso.permiso,
    otorgado_por: acceso.otorgadoPor,
    otorgado_en: acceso.otorgadoEn,
    revocado_en: acceso.revocadoEn,
    revocado_por: acceso.revocadoPor,
    motivo_revocacion: acceso.motivoRevocacion,
  };
}

function filasHistorialNuevas(
  memoria: MemoriaReporte,
  entrada: CambioMemoria,
): FilaHistorialServidor[] {
  return [
    {
      memoria_id: memoria.id,
      tenant_id: memoria.tenantId,
      fecha: entrada.fecha,
      autor: entrada.autor,
      accion: entrada.accion,
      detalle: entrada.detalle,
    },
  ];
}

export interface AlmacenMemoriasServidor {
  cargar(actor: ActorMemoria): Promise<EstadoMemoriasServidor>;
  crear(
    entrada: Parameters<typeof crearMemoria>[1],
    actor: ActorMemoria,
    opciones?: OpcionesMutacion,
  ): Promise<ResultadoMemoriaServidor>;
  editar(
    id: string,
    cambios: CambiosMemoria,
    actor: ActorMemoria,
    opciones?: OpcionesMutacion,
  ): Promise<ResultadoMemoriaServidor>;
  renombrar(
    id: string,
    nombre: string,
    actor: ActorMemoria,
    opciones?: OpcionesMutacion,
  ): Promise<ResultadoMemoriaServidor>;
  duplicar(
    id: string,
    actor: ActorMemoria,
    opciones?: OpcionesMutacion,
  ): Promise<ResultadoMemoriaServidor>;
  eliminar(
    id: string,
    actor: ActorMemoria,
    opciones?: OpcionesMutacion,
  ): Promise<ResultadoEstadoServidor>;
  crearCarpeta(
    nombre: string,
    actor: ActorMemoria,
    opciones?: OpcionesMutacion,
  ): Promise<ResultadoCarpetaServidor>;
  renombrarCarpeta(
    id: string,
    nombre: string,
    actor: ActorMemoria,
    opciones?: OpcionesMutacion,
  ): Promise<ResultadoCarpetaServidor>;
  eliminarCarpeta(
    id: string,
    actor: ActorMemoria,
    opciones?: OpcionesMutacion,
  ): Promise<ResultadoEstadoServidor>;
  compartir(
    id: string,
    entradas: readonly EntradaAcceso[],
    actor: ActorMemoria,
    opciones?: OpcionesMutacion,
  ): Promise<ResultadoEstadoServidor>;
  revocarAcceso(
    accesoId: string,
    actor: ActorMemoria,
    motivo?: string,
    opciones?: OpcionesMutacion,
  ): Promise<ResultadoEstadoServidor>;
}

export function crearAlmacenServidor(puente: PuenteMemoriasServidor): AlmacenMemoriasServidor {
  async function cargarVisible(actor: ActorMemoria): Promise<EstadoMemoriasServidor> {
    if (!actor.usuarioId || !actor.tenantId || !actor.puedeVerReportes) {
      return { ...ESTADO_SERVIDOR_VACIO, memorias: [], carpetas: [], accesos: [] };
    }
    const tenantId = actor.tenantId;
    const [filasMemorias, filasCarpetas, filasHistorial, filasAccesos] = await Promise.all([
      puente.listarMemorias(tenantId),
      puente.listarCarpetas(tenantId),
      puente.listarHistorial(tenantId),
      puente.listarAccesos(tenantId),
    ]);
    const accesos = filasAccesos
      .filter((f) => f.tenant_id === tenantId)
      .map(filaAAcceso)
      .filter((a): a is AccesoMemoria => a !== null);
    const memorias = filasMemorias
      .filter((f) => f.tenant_id === tenantId)
      .map((f) => filaAMemoria(f, filasHistorial))
      .filter((m): m is MemoriaReporte => m !== null)
      .filter((m) => puedeVerMemoria(m, actor, accesos));
    const carpetas = filasCarpetas
      .filter((f) => f.tenant_id === tenantId)
      .map(filaACarpeta)
      .filter((c): c is CarpetaMemorias => c !== null && c.propietarioId === actor.usuarioId);
    const idsVisibles = new Set(memorias.map((m) => m.id));
    return {
      memorias,
      carpetas,
      accesos: accesos.filter((a) => idsVisibles.has(a.memoriaId)),
    };
  }

  function estadoCon(base: EstadoMemoriasServidor, memorias: readonly MemoriaReporte[]): EstadoMemoriasServidor {
    return { ...base, memorias: [...memorias] };
  }

  return {
    cargar: cargarVisible,

    async crear(entrada, actor, opciones = {}) {
      const estado = await cargarVisible(actor);
      const r = crearMemoria(estado, entrada, actor, opciones);
      if (!r.ok) return r;
      const nueva = r.memoria;
      await puente.insertarMemoria(memoriaAFila(nueva));
      const ultima = nueva.historial.at(-1);
      if (ultima) await puente.insertarHistorial(filasHistorialNuevas(nueva, ultima));
      return {
        ok: true,
        memoria: nueva,
        estado: estadoCon(estado, [...estado.memorias, nueva]),
      };
    },

    async editar(id, cambios, actor, opciones = {}) {
      const estado = await cargarVisible(actor);
      const actual = estado.memorias.find((m) => m.id === id);
      if (!actual) return { ok: false, error: "El reporte memorizado no existe." };
      if (!puedeEditarMemoria(actual, actor, estado.accesos)) {
        return { ok: false, error: "No tienes permiso para editar este reporte memorizado." };
      }
      const r = editarMemoria(estado, id, cambios, actor, opciones, estado.accesos);
      if (!r.ok) return r;
      const memoria = r.memoria;
      await puente.actualizarMemoria(memoriaAFila(memoria));
      const ultima = memoria.historial.at(-1);
      if (ultima) await puente.insertarHistorial(filasHistorialNuevas(memoria, ultima));
      return {
        ok: true,
        memoria,
        estado: estadoCon(estado, estado.memorias.map((m) => (m.id === id ? memoria : m))),
      };
    },

    async renombrar(id, nombre, actor, opciones = {}) {
      const estado = await cargarVisible(actor);
      const r = renombrarMemoria(estado, id, nombre, actor, opciones, estado.accesos);
      if (!r.ok) return r;
      const memoria = r.memoria;
      await puente.actualizarMemoria(memoriaAFila(memoria));
      const ultima = memoria.historial.at(-1);
      if (ultima) await puente.insertarHistorial(filasHistorialNuevas(memoria, ultima));
      return {
        ok: true,
        memoria,
        estado: estadoCon(estado, estado.memorias.map((m) => (m.id === id ? memoria : m))),
      };
    },

    async duplicar(id, actor, opciones = {}) {
      const estado = await cargarVisible(actor);
      const r = duplicarMemoria(estado, id, actor, opciones, estado.accesos);
      if (!r.ok) return r;
      const copia = r.memoria;
      await puente.insertarMemoria(memoriaAFila(copia));
      const ultima = copia.historial.at(-1);
      if (ultima) await puente.insertarHistorial(filasHistorialNuevas(copia, ultima));
      return {
        ok: true,
        memoria: copia,
        estado: estadoCon(estado, [...estado.memorias, copia]),
      };
    },

    async eliminar(id, actor, opciones = {}) {
      const estado = await cargarVisible(actor);
      const r = eliminarMemoria(estado, id, actor, opciones, estado.accesos);
      if (!r.ok) return r;
      const actualizada = r.estado.memorias.find((m) => m.id === id);
      if (!actualizada) return { ok: false, error: "El reporte memorizado no existe." };
      await puente.actualizarMemoria(memoriaAFila(actualizada));
      const ultima = actualizada.historial.at(-1);
      if (ultima) await puente.insertarHistorial(filasHistorialNuevas(actualizada, ultima));
      return {
        ok: true,
        estado: estadoCon(estado, estado.memorias.map((m) => (m.id === id ? actualizada : m))),
      };
    },

    async crearCarpeta(nombre, actor, opciones = {}) {
      const estado = await cargarVisible(actor);
      const r = crearCarpeta(estado, nombre, actor, opciones);
      if (!r.ok) return r;
      await puente.insertarCarpeta(carpetaAFila(r.carpeta));
      return {
        ok: true,
        carpeta: r.carpeta,
        estado: { ...estado, carpetas: [...estado.carpetas, r.carpeta] },
      };
    },

    async renombrarCarpeta(id, nombre, actor, opciones = {}) {
      const estado = await cargarVisible(actor);
      const r = renombrarCarpeta(estado, id, nombre, actor, opciones);
      if (!r.ok) return r;
      await puente.actualizarCarpeta(carpetaAFila(r.carpeta));
      return {
        ok: true,
        carpeta: r.carpeta,
        estado: { ...estado, carpetas: estado.carpetas.map((c) => (c.id === id ? r.carpeta : c)) },
      };
    },

    async eliminarCarpeta(id, actor, opciones = {}) {
      const estado = await cargarVisible(actor);
      const r = eliminarCarpeta(estado, id, actor, opciones);
      if (!r.ok) return r;
      const antes = new Map(estado.memorias.map((m) => [m.id, m]));
      const cambiadas = r.estado.memorias.filter((m) => {
        const previa = antes.get(m.id);
        return previa && JSON.stringify(previa) !== JSON.stringify(m);
      });
      for (const memoria of cambiadas) {
        await puente.actualizarMemoria(memoriaAFila(memoria));
        const ultima = memoria.historial.at(-1);
        if (ultima) await puente.insertarHistorial(filasHistorialNuevas(memoria, ultima));
      }
      await puente.eliminarCarpeta(id, actor.tenantId);
      return {
        ok: true,
        estado: {
          ...estado,
          carpetas: estado.carpetas.filter((c) => c.id !== id),
          memorias: estado.memorias.map((m) => r.estado.memorias.find((x) => x.id === m.id) ?? m),
        },
      };
    },

    async compartir(id, entradas, actor, opciones = {}) {
      const estado = await cargarVisible(actor);
      const actual = estado.memorias.find((m) => m.id === id);
      if (!actual) return { ok: false, error: "El reporte memorizado no existe." };
      if (!puedeCompartirMemoria(actual, actor, estado.accesos)) {
        return { ok: false, error: "No tienes permiso para compartir este reporte memorizado." };
      }
      if (actual.visibilidad !== "compartida") {
        return { ok: false, error: "La vista debe ser compartida antes de otorgar accesos." };
      }
      if (!Array.isArray(entradas) || entradas.length === 0) {
        return { ok: false, error: "Indica al menos un destinatario para compartir." };
      }
      const limpios: EntradaAcceso[] = [];
      for (const entrada of entradas) {
        const tipo = entrada?.sujetoTipo;
        const sujetoId = typeof entrada?.sujetoId === "string" ? entrada.sujetoId.trim().slice(0, 120) : "";
        const permiso = entrada?.permiso;
        if (!TIPOS_SUJETO.has(tipo) || !sujetoId || !PERMISOS_ACCESO.has(permiso)) {
          return { ok: false, error: "La compartición no es válida." };
        }
        limpios.push({ sujetoTipo: tipo, sujetoId, permiso });
      }
      const fecha = ahoraIso(opciones.ahora);
      const autor = autorDe(actor);
      const accesos = [...estado.accesos];
      const detalles: string[] = [];
      for (const entrada of limpios) {
        const existente = accesos.find(
          (a) =>
            a.memoriaId === id &&
            a.tenantId === actor.tenantId &&
            a.revocadoEn === null &&
            a.sujetoTipo === entrada.sujetoTipo &&
            a.sujetoId === entrada.sujetoId,
        );
        if (existente) {
          if (existente.permiso === entrada.permiso) continue;
          const actualizado: AccesoMemoria = { ...existente, permiso: entrada.permiso };
          await puente.actualizarAcceso(accesoAFila(actualizado));
          const i = accesos.findIndex((a) => a.id === existente.id);
          accesos[i] = actualizado;
          detalles.push(`${entrada.sujetoTipo} ${entrada.sujetoId}: ${existente.permiso} → ${entrada.permiso}`);
        } else {
          const nuevo: AccesoMemoria = {
            id: nuevoId("acc", opciones.id ? `${opciones.id}-${accesos.length + 1}` : undefined),
            tenantId: actor.tenantId,
            memoriaId: id,
            sujetoTipo: entrada.sujetoTipo,
            sujetoId: entrada.sujetoId,
            permiso: entrada.permiso,
            otorgadoPor: autor,
            otorgadoEn: fecha,
            revocadoEn: null,
            revocadoPor: null,
            motivoRevocacion: null,
          };
          await puente.insertarAcceso(accesoAFila(nuevo));
          accesos.push(nuevo);
          detalles.push(`${entrada.sujetoTipo} ${entrada.sujetoId} (${entrada.permiso})`);
        }
      }
      if (detalles.length === 0) return { ok: false, error: "No hay cambios para guardar." };
      // Al usar destinos explícitos la vista queda restringida para siempre
      // hasta que el dueño la vuelva a compartir abiertamente; revocar todos
      // los accesos NO la vuelve visible a todo el tenant (fail-closed).
      const memoria: MemoriaReporte = {
        ...actual,
        soloDestinatarios: true,
        actualizadoEn: fecha,
        historial: [
          ...actual.historial,
          { fecha, autor, accion: "acceso-otorgado", detalle: `Compartida con ${detalles.join("; ")}` },
        ],
      };
      await puente.actualizarMemoria(memoriaAFila(memoria));
      const ultima = memoria.historial.at(-1);
      if (ultima) await puente.insertarHistorial(filasHistorialNuevas(memoria, ultima));
      return {
        ok: true,
        estado: {
          ...estado,
          accesos,
          memorias: estado.memorias.map((m) => (m.id === id ? memoria : m)),
        },
      };
    },

    async revocarAcceso(accesoId, actor, motivo = "", opciones = {}) {
      const estado = await cargarVisible(actor);
      const acceso = estado.accesos.find((a) => a.id === accesoId && a.tenantId === actor.tenantId);
      if (!acceso) return { ok: false, error: "La compartición no existe." };
      if (acceso.revocadoEn) return { ok: false, error: "La compartición ya está revocada." };
      const actual = estado.memorias.find((m) => m.id === acceso.memoriaId);
      if (!actual) return { ok: false, error: "El reporte memorizado no existe." };
      if (!puedeCompartirMemoria(actual, actor, estado.accesos)) {
        return { ok: false, error: "No tienes permiso para revocar esta compartición." };
      }
      const fecha = ahoraIso(opciones.ahora);
      const autor = autorDe(actor);
      const limpioMotivo = typeof motivo === "string" ? motivo.trim().slice(0, 300) : "";
      const revocado: AccesoMemoria = {
        ...acceso,
        revocadoEn: fecha,
        revocadoPor: autor,
        motivoRevocacion: limpioMotivo || null,
      };
      await puente.actualizarAcceso(accesoAFila(revocado));
      const memoria: MemoriaReporte = {
        ...actual,
        actualizadoEn: fecha,
        historial: [
          ...actual.historial,
          {
            fecha,
            autor,
            accion: "acceso-revocado",
            detalle: `Revocado acceso a ${revocado.sujetoTipo} ${revocado.sujetoId}${limpioMotivo ? ` · ${limpioMotivo}` : ""}`,
          },
        ],
      };
      await puente.actualizarMemoria(memoriaAFila(memoria));
      const ultima = memoria.historial.at(-1);
      if (ultima) await puente.insertarHistorial(filasHistorialNuevas(memoria, ultima));
      return {
        ok: true,
        estado: {
          ...estado,
          accesos: estado.accesos.map((a) => (a.id === accesoId ? revocado : a)),
          memorias: estado.memorias.map((m) => (m.id === actual.id ? memoria : m)),
        },
      };
    },
  };
}

/** Solo para pruebas: ¿la clave parece cifra o resultado calculado? */
export function esClaveProhibidaEnFiltros(clave: string): boolean {
  return CLAVES_FILTRO_PROHIBIDAS.has(clave.trim().toLowerCase());
}
