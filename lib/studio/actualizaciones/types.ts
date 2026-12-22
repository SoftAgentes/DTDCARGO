/**
 * Tipos del versionado diario del Studio (SDD-0738).
 *
 * Cada día de trabajo tiene un archivo `docs/actualizaciones/AAAA-MM-DD.json`
 * con una o más versiones `AAAA.MM.DD.N`. Cada versión agrupa cambios visibles
 * para el equipo y se muestra en Mi perfil › Últimas actualizaciones.
 */

export const TIPOS_CAMBIO = ["nueva-funcionalidad", "mejora", "correccion"] as const;

export type TipoCambio = (typeof TIPOS_CAMBIO)[number];

export const ETIQUETA_TIPO_CAMBIO: Record<TipoCambio, string> = {
  "nueva-funcionalidad": "Nueva funcionalidad",
  mejora: "Mejora",
  correccion: "Corrección",
};

export interface CambioActualizacion {
  /** Título corto del cambio, en español venezolano neutro. */
  titulo: string;
  /** Una o dos frases que explican qué cambió para quien usa el Studio. */
  descripcion: string;
  tipo: TipoCambio;
  /** Módulo o pantalla donde se ve el cambio. */
  modulo: string;
  /** Ruta interna del Studio (empieza con `/`) o `null` si no aplica. */
  enlace: string | null;
  /** URL de la PR en GitHub o `null` si aún no existe. */
  pr: string | null;
}

export interface VersionActualizacion {
  /** Formato `AAAA.MM.DD.N`; N empieza en 1 y sube si hay varias versiones el mismo día. */
  version: string;
  /** Fecha ISO `AAAA-MM-DD`; coincide con el día de la versión. */
  fecha: string;
  cambios: CambioActualizacion[];
}

export interface DiaActualizaciones {
  /** Fecha ISO `AAAA-MM-DD` del archivo. */
  fecha: string;
  versiones: VersionActualizacion[];
}

export interface CambioAgrupado extends CambioActualizacion {
  /** Versión diaria a la que pertenece el cambio. */
  version: string;
}

export interface GrupoTipoActualizacion {
  tipo: TipoCambio;
  etiqueta: string;
  cambios: CambioAgrupado[];
}

export interface DiaActualizacionesAgrupado {
  fecha: string;
  /** Versiones del día, de la más reciente a la más antigua. */
  versiones: string[];
  /** Grupos por tipo, solo con los tipos que tienen cambios. */
  grupos: GrupoTipoActualizacion[];
}

/** Archivo por día tal como se registra para el cargador. */
export interface FuenteActualizaciones {
  archivo: string;
  datos: unknown;
}
