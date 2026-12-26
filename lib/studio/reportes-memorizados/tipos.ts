/**
 * Tipos del Centro de Reportes Memorizados (SDD-0761).
 *
 * Un reporte memorizado guarda SOLO configuración: nombre, reporte base,
 * período (fijo o relativo), filtros, orden, columnas, agrupación, moneda y
 * comparación. NUNCA guarda cifras, filas ni resultados: al abrir se recalcula
 * el período y se pide el reporte con datos actualizados.
 *
 * Favoritos y recientes son distintos de los memorizados: no viven en este
 * modelo ni en este almacén.
 */

export type VisibilidadMemoria = "personal" | "compartida";

export type MonedaReporte = "USD" | "VES" | "CNY";

export const MONEDAS_REPORTE: readonly MonedaReporte[] = ["USD", "VES", "CNY"];

export type PresetPeriodo =
  | "mes-actual"
  | "mes-anterior"
  | "trimestre-actual"
  | "trimestre-anterior"
  | "ano-actual"
  | "ano-anterior"
  | "ultimos-7-dias"
  | "ultimos-30-dias"
  | "ytd";

export const PRESETS_PERIODO: readonly { id: PresetPeriodo; label: string }[] = [
  { id: "mes-actual", label: "Mes actual" },
  { id: "mes-anterior", label: "Mes anterior" },
  { id: "trimestre-actual", label: "Trimestre actual" },
  { id: "trimestre-anterior", label: "Trimestre anterior" },
  { id: "ano-actual", label: "Año actual" },
  { id: "ano-anterior", label: "Año anterior" },
  { id: "ultimos-7-dias", label: "Últimos 7 días" },
  { id: "ultimos-30-dias", label: "Últimos 30 días" },
  { id: "ytd", label: "Acumulado del año" },
];

export type PeriodoMemoria =
  | { tipo: "fijo"; desde: string; hasta: string }
  | { tipo: "relativo"; preset: PresetPeriodo };

export interface OrdenMemoria {
  campo: string;
  direccion: "asc" | "desc";
}

export interface CambioMemoria {
  fecha: string;
  autor: string;
  accion:
    | "creada"
    | "editada"
    | "renombrada"
    | "duplicada"
    | "movida"
    | "visibilidad"
    | "eliminada"
    | "carpeta-creada"
    | "carpeta-renombrada"
    | "carpeta-eliminada"
    | "acceso-otorgado"
    | "acceso-revocado";
  detalle: string;
}

/** Tipos de sujeto a los que se puede compartir una vista memorizada (SDD-0762). */
export type SujetoTipoAcceso = "rol" | "equipo" | "usuario";

/** Permiso que otorga una compartición explícita. */
export type PermisoAcceso = "ver" | "editar";

/**
 * Compartición explícita de una vista compartida con un rol, equipo o persona.
 * La revocación es lógica (`revocadoEn`): la fila se conserva como rastro.
 */
export interface AccesoMemoria {
  id: string;
  tenantId: string;
  memoriaId: string;
  sujetoTipo: SujetoTipoAcceso;
  sujetoId: string;
  permiso: PermisoAcceso;
  otorgadoPor: string;
  otorgadoEn: string;
  revocadoEn: string | null;
  revocadoPor: string | null;
  motivoRevocacion: string | null;
}

export interface MemoriaReporte {
  id: string;
  nombre: string;
  reporteId: string;
  /** Ruta base del reporte (interna del Studio) sin la configuración memorizada. */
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
  /**
   * SDD-0762: si la vista `compartida` quedó restringida a destinatarios
   * explícitos (rol/equipo/usuario). Una vez restringida NO vuelve a ser
   * visible para todo el tenant al revocar el último acceso: queda privada al
   * propietario hasta que el dueño la comparta de nuevo.
   */
  soloDestinatarios?: boolean;
  propietarioId: string;
  tenantId: string;
  autor: string;
  creadoEn: string;
  actualizadoEn: string;
  historial: CambioMemoria[];
  eliminadaEn: string | null;
  eliminadaPor: string | null;
}

export interface CarpetaMemorias {
  id: string;
  nombre: string;
  propietarioId: string;
  tenantId: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface EstadoMemorias {
  memorias: MemoriaReporte[];
  carpetas: CarpetaMemorias[];
}

export interface ActorMemoria {
  usuarioId: string;
  tenantId: string;
  /** Nombre visible para el historial; si falta se usa `usuarioId`. */
  autor?: string;
  /** Puede ver reportes (módulo `reports` Y lectura de dinero vigente). */
  puedeVerReportes: boolean;
  /** Puede crear/editar/eliminar/compartir memorizados (edición del módulo). */
  puedeEditar: boolean;
  /** Si el catálogo está conectado, ids de reportes que este actor puede ver. */
  reportesPermitidos?: readonly string[];
  /** Rol activo del Studio (para compartición por rol). */
  rol?: string;
  /** Claves de equipo/área del actor (para compartición por equipo). */
  equipos?: readonly string[];
}

export interface EntradaMemoria {
  nombre: string;
  reporteId: string;
  rutaBase: string;
  periodo: PeriodoMemoria;
  filtros?: Record<string, string | string[]>;
  orden?: OrdenMemoria | null;
  columnas?: string[];
  agrupacion?: string | null;
  moneda?: MonedaReporte;
  comparacion?: boolean;
  carpetaId?: string | null;
  visibilidad?: VisibilidadMemoria;
}

export const ESTADO_MEMORIAS_VACIO: EstadoMemorias = { memorias: [], carpetas: [] };
