/**
 * SDD-0756 · Saldos por cliente y por proveedor (resumen y detalle).
 *
 * Motor puro derivado del Aging CxC/CxP (Fase 1): no recalcula saldos ni
 * tramos, reutiliza los grupos y documentos que devuelve `calcularAging` y
 * agrega la comparación contra el corte anterior, los clientes fusionados
 * resueltos y la separación de documentos sin tasa.
 *
 * Sin Supabase, sin React y sin `"use client"`: lo importan el servidor y los
 * componentes de cliente. Las fechas y los importes llegan por argumento para
 * que las pruebas sean determinísticas.
 */

import { isCalendarDate } from "@/lib/shared/fechas-caracas";
import { tasaValida } from "@/lib/shared/fx";
import { finMesAnterior } from "./estados";
import { construirMapaClientes } from "./ventas";
import {
  etiquetaTramo,
  round2,
  variacion,
  type AgingGrupo,
  type AgingResultado,
  type ClienteRow,
  type DocumentoAging,
  type FiltrosReporte,
  type MonedaReporte,
  type OpcionFiltro,
  type TramoAging,
  type Variacion,
} from "./types";

const MARCA_SIN_CLIENTE = "SIN-CLIENTE";
const PREFIJO_SIN_PROVEEDOR = "SIN-PROVEEDOR";

// ── Filtros y URLs ─────────────────────────────────────────────

export type FiltrosSaldos = {
  /** Fecha de corte (YYYY-MM-DD). */
  corte: string;
  /** Corte anterior para comparar (YYYY-MM-DD, estrictamente anterior al corte). */
  corteAnterior: string;
  /** Shipping Mark del cliente (texto normalizado en mayúsculas). Solo CxC. */
  cliente: string | null;
  /** id o clave del proveedor en el Aging CxP. Solo CxP. */
  proveedor: string | null;
  /** id de la consolidación (contenedor) para prorratear como en Aging. */
  contenedor: string | null;
  moneda: MonedaReporte;
  /** Unidades de la moneda elegida por 1 USD. Obligatoria si moneda != USD. */
  tasa: number | null;
};

function leerTexto(raw: string | string[] | undefined): string | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return typeof v === "string" ? v.trim() : undefined;
}

function normalizarCliente(v: string | null | undefined): string | null {
  const s = (v ?? "").trim().toUpperCase();
  return s || null;
}

function hoyValido(hoy: string): string {
  return isCalendarDate(hoy) ? hoy : "2026-01-01";
}

/**
 * Normaliza los parámetros de la URL. Fechas inválidas, corte comparativo no
 * anterior al corte o moneda sin tasa explícita devuelven error para que la
 * pantalla y la ruta PDF no calculen nada.
 */
export function parseFiltrosSaldos(
  raw: Record<string, string | string[] | undefined>,
  hoy: string,
): { filtros: FiltrosSaldos; errores: string[] } {
  const errores: string[] = [];
  const baseDia = hoyValido(hoy);
  let corte = baseDia;
  const corteRaw = leerTexto(raw.corte) ?? leerTexto(raw.hasta);
  if (corteRaw !== undefined) {
    if (!isCalendarDate(corteRaw)) {
      errores.push("La fecha de corte no es una fecha válida (AAAA-MM-DD).");
    } else {
      corte = corteRaw;
    }
  }

  const compararRaw = leerTexto(raw.comparar);
  let corteAnterior = finMesAnterior(corte);
  if (compararRaw !== undefined && compararRaw !== "") {
    if (!isCalendarDate(compararRaw)) {
      errores.push("La fecha de comparación no es una fecha válida (AAAA-MM-DD).");
    } else if (compararRaw >= corte) {
      errores.push("El corte comparativo debe ser anterior a la fecha de corte.");
    } else {
      corteAnterior = compararRaw;
    }
  }

  const monedaRaw = (leerTexto(raw.moneda) ?? "USD").toUpperCase();
  const moneda: MonedaReporte =
    monedaRaw === "USD" || monedaRaw === "VES" || monedaRaw === "CNY"
      ? monedaRaw
      : "USD";
  if (monedaRaw !== "USD" && monedaRaw !== "VES" && monedaRaw !== "CNY") {
    errores.push("La moneda debe ser USD, VES o CNY.");
  }

  let tasa: number | null = null;
  if (moneda !== "USD") {
    const tasaRaw = leerTexto(raw.tasa);
    const parsed =
      tasaRaw == null || tasaRaw === "" ? null : Number(tasaRaw.replace(",", "."));
    const valida = tasaValida(parsed);
    if (valida === null) {
      errores.push(`Indica una tasa explícita mayor que 0 para mostrar el reporte en ${moneda}.`);
    } else {
      tasa = valida;
    }
  }

  return {
    filtros: {
      corte,
      corteAnterior,
      cliente: normalizarCliente(leerTexto(raw.cliente)) ?? null,
      proveedor: leerTexto(raw.proveedor) || null,
      contenedor: leerTexto(raw.contenedor) || null,
      moneda,
      tasa,
    },
    errores,
  };
}

export function queryFiltrosSaldos(f: FiltrosSaldos): string {
  const sp = new URLSearchParams();
  sp.set("corte", f.corte);
  sp.set("comparar", f.corteAnterior);
  if (f.cliente) sp.set("cliente", f.cliente);
  if (f.proveedor) sp.set("proveedor", f.proveedor);
  if (f.contenedor) sp.set("contenedor", f.contenedor);
  if (f.moneda !== "USD") {
    sp.set("moneda", f.moneda);
    if (f.tasa != null) sp.set("tasa", String(f.tasa));
  }
  return sp.toString();
}

export function hrefPdfSaldosCliente(f: FiltrosSaldos): string {
  return `/studio/reportes/saldos-cliente/pdf?${queryFiltrosSaldos(f)}`;
}

export function hrefPdfSaldosProveedor(f: FiltrosSaldos): string {
  return `/studio/reportes/saldos-proveedor/pdf?${queryFiltrosSaldos(f)}`;
}

export function hrefDetalleSaldosCliente(key: string, f: FiltrosSaldos): string {
  const qs = queryFiltrosSaldos({ ...f, cliente: null });
  return `/studio/reportes/saldos-cliente/${encodeURIComponent(key)}?${qs}`;
}

export function hrefDetalleSaldosProveedor(key: string, f: FiltrosSaldos): string {
  const qs = queryFiltrosSaldos({ ...f, proveedor: null });
  return `/studio/reportes/saldos-proveedor/${encodeURIComponent(key)}?${qs}`;
}

/**
 * Traduce los filtros de Saldos al contrato del Aging Fase 1. El filtro de
 * cliente o proveedor NO se pasa al Aging: se aplica después de resolver la
 * fusión de clientes para que un Shipping Mark viejo encuentre al vigente.
 */
export function filtrosAgingParaSaldos(f: FiltrosSaldos): {
  filtros: FiltrosReporte;
  corte: string;
  corteAnterior: string;
} {
  return {
    filtros: {
      desde: sumarDiasSeguro(f.corteAnterior, 1),
      hasta: f.corte,
      cliente: null,
      contenedor: f.contenedor,
      moneda: f.moneda,
      tasa: f.tasa,
    },
    corte: f.corte,
    corteAnterior: f.corteAnterior,
  };
}

function sumarDiasSeguro(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00.000Z`);
  if (!Number.isFinite(d.getTime())) return fecha;
  d.setUTCDate(d.getUTCDate() + Math.trunc(dias));
  return d.toISOString().slice(0, 10);
}

// ── Modelo del reporte ─────────────────────────────────────────

export type LadoSaldos = "cliente" | "proveedor";

export type GrupoSaldos = {
  key: string;
  nombre: string;
  markbox: string | null;
  /** Saldo al corte en USD canónico (solo documentos con tasa). */
  saldoUsd: number;
  /** Saldo en el corte anterior en USD canónico. */
  anteriorUsd: number;
  variacion: Variacion;
  /** Documentos con saldo al corte (incluye los que no tienen tasa). */
  count: number;
  sinTasaCount: number;
  /** Todos los documentos con saldo al corte, ordenados por vencimiento. */
  documentos: DocumentoAging[];
  /** Documentos con tasa que suman a los totales en USD. */
  documentosConTasa: DocumentoAging[];
  /** Documentos sin tasa, fuera de totales y mostrados aparte. */
  documentosSinTasa: DocumentoAging[];
};

export type TotalesSaldos = {
  saldoUsd: number;
  anteriorUsd: number;
  variacion: Variacion;
  count: number;
  sinTasaCount: number;
};

export type SaldosReporte = {
  lado: LadoSaldos;
  etiqueta: string;
  filtros: FiltrosSaldos;
  corte: string;
  corteAnterior: string;
  grupos: GrupoSaldos[];
  totales: TotalesSaldos;
  advertencias: string[];
  notaBase: string;
};

export type OpcionesSaldos = {
  clientes: OpcionFiltro[];
  proveedores: OpcionFiltro[];
  contenedores: OpcionFiltro[];
};

export type ProveedorSaldoRow = {
  id: string;
  name?: string | null;
  deleted_at?: string | null;
};

export type SaldosInput = {
  filtros: FiltrosSaldos;
  /** Resultado del Aging calculado a `filtros.corte`. */
  aging: AgingResultado;
  /**
   * Resultado del Aging calculado a `filtros.corteAnterior`. Si se entrega, el
   * comparativo incluye también grupos que tenían saldo en el corte anterior y
   * hoy quedaron en cero. Si falta, se usa `anteriorTotalUsd` del Aging actual.
   */
  agingAnterior?: AgingResultado;
  /** Catálogo de clientes para resolver la cadena de fusión. Solo cliente. */
  clientes?: readonly ClienteRow[];
  /** Catálogo de proveedores para etiquetas. Solo proveedor. */
  proveedores?: readonly ProveedorSaldoRow[];
};

export const NOTA_BASE_SALDOS_CLIENTE =
  "Saldo por cobrar a la fecha de corte derivado del Aging CxC: facturas emitidas, parciales, pagadas o vencidas (sin borradores, anuladas ni borradas) menos pagos, créditos de referido y reportes de pago legados registrados hasta el corte. Clientes fusionados resueltos al cliente vigente. El saldo en USD usa la moneda y tasa guardada en cada documento; los documentos sin tasa se muestran aparte y no suman.";

export const NOTA_BASE_SALDOS_PROVEEDOR =
  "Saldo por pagar a la fecha de corte derivado del Aging CxP: CxP vivas no anuladas por fecha de emisión menos pagos a proveedor registrados hasta el corte. El saldo en USD usa la moneda y tasa guardada en cada documento; los documentos sin tasa se muestran aparte y no suman.";

// ── Resolución de contrapartes ─────────────────────────────────

type ContraparteResuelta = { key: string; nombre: string; markbox: string | null };

type ContextoSaldos = {
  resolver: (grupo: AgingGrupo) => ContraparteResuelta;
  pasaFiltro: (resuelta: ContraparteResuelta) => boolean;
};

function contextoCliente(input: SaldosInput): ContextoSaldos {
  const mapa = construirMapaClientes(input.clientes ?? []);
  const filtro = input.filtros.cliente
    ? mapa.normalizarFiltro(input.filtros.cliente)
    : null;
  const resolver = (grupo: AgingGrupo): ContraparteResuelta => {
    const markbox = grupo.key === MARCA_SIN_CLIENTE ? null : grupo.key;
    const resuelto = mapa.resolver(markbox, grupo.label);
    return {
      key: resuelto.key,
      nombre: resuelto.nombre,
      markbox: resuelto.markbox,
    };
  };
  return {
    resolver,
    pasaFiltro: (r) => !filtro || r.key === filtro,
  };
}

function contextoProveedor(input: SaldosInput): ContextoSaldos {
  const catalogo = new Map((input.proveedores ?? []).map((p) => [p.id, p]));
  const filtro = input.filtros.proveedor?.trim() || null;
  const resolver = (grupo: AgingGrupo): ContraparteResuelta => {
    if (grupo.key.startsWith(PREFIJO_SIN_PROVEEDOR)) {
      return {
        key: grupo.key,
        nombre: (grupo.label ?? "").trim() || "Sin proveedor",
        markbox: null,
      };
    }
    const proveedor = catalogo.get(grupo.key);
    const nombre = (proveedor?.name ?? "").trim() || grupo.label || grupo.key;
    return { key: grupo.key, nombre, markbox: null };
  };
  return {
    resolver,
    pasaFiltro: (r) => !filtro || r.key === filtro,
  };
}

// ── Cálculo puro ───────────────────────────────────────────────

type Acumulado = {
  key: string;
  nombre: string;
  markbox: string | null;
  saldoUsd: number;
  anteriorUsd: number;
  count: number;
  sinTasaCount: number;
  documentos: DocumentoAging[];
};

function obtenerAcumulado(
  mapa: Map<string, Acumulado>,
  resuelta: ContraparteResuelta,
): Acumulado {
  const prev = mapa.get(resuelta.key);
  if (prev) {
    if ((!prev.nombre || prev.nombre === prev.key) && resuelta.nombre) {
      prev.nombre = resuelta.nombre;
    }
    if (!prev.markbox && resuelta.markbox) prev.markbox = resuelta.markbox;
    return prev;
  }
  const nuevo: Acumulado = {
    key: resuelta.key,
    nombre: resuelta.nombre || resuelta.key,
    markbox: resuelta.markbox,
    saldoUsd: 0,
    anteriorUsd: 0,
    count: 0,
    sinTasaCount: 0,
    documentos: [],
  };
  mapa.set(resuelta.key, nuevo);
  return nuevo;
}

function documentoNormalizado(
  doc: DocumentoAging,
  resuelta: ContraparteResuelta,
): DocumentoAging {
  return {
    ...doc,
    contraparteId: resuelta.key,
    contraparteNombre: resuelta.nombre || doc.contraparteNombre,
    clienteMarkbox:
      doc.lado === "cxc" ? resuelta.markbox ?? doc.clienteMarkbox : doc.clienteMarkbox,
  };
}

function ordenarDocumentosSaldos(docs: DocumentoAging[]): DocumentoAging[] {
  return [...docs].sort((a, b) => {
    const da = a.fechaVence ?? "";
    const db = b.fechaVence ?? "";
    if (da !== db) return da < db ? -1 : 1;
    return a.codigo.localeCompare(b.codigo);
  });
}

function calcularSaldos(lado: LadoSaldos, input: SaldosInput): SaldosReporte {
  const filtros = input.filtros;
  const ctx = lado === "cliente" ? contextoCliente(input) : contextoProveedor(input);
  const actual = lado === "cliente" ? input.aging.cxc : input.aging.cxp;
  const previo = input.agingAnterior
    ? lado === "cliente"
      ? input.agingAnterior.cxc
      : input.agingAnterior.cxp
    : null;

  const mapa = new Map<string, Acumulado>();

  for (const grupo of actual.grupos) {
    const resuelta = ctx.resolver(grupo);
    if (!ctx.pasaFiltro(resuelta)) continue;
    const acumulado = obtenerAcumulado(mapa, resuelta);
    acumulado.saldoUsd = round2(acumulado.saldoUsd + grupo.saldoTotalUsd);
    acumulado.count += grupo.count;
    acumulado.sinTasaCount += grupo.sinTasaCount;
    for (const doc of grupo.documentos) {
      acumulado.documentos.push(documentoNormalizado(doc, resuelta));
    }
    if (!input.agingAnterior) {
      acumulado.anteriorUsd = round2(
        acumulado.anteriorUsd + (grupo.anteriorTotalUsd ?? 0),
      );
    }
  }

  if (previo) {
    for (const grupo of previo.grupos) {
      const resuelta = ctx.resolver(grupo);
      if (!ctx.pasaFiltro(resuelta)) continue;
      const acumulado = obtenerAcumulado(mapa, resuelta);
      acumulado.anteriorUsd = round2(acumulado.anteriorUsd + grupo.saldoTotalUsd);
    }
  }

  const grupos: GrupoSaldos[] = [...mapa.values()]
    .map((a) => {
      const documentos = ordenarDocumentosSaldos(a.documentos);
      return {
        key: a.key,
        nombre: a.nombre,
        markbox: a.markbox,
        saldoUsd: a.saldoUsd,
        anteriorUsd: a.anteriorUsd,
        variacion: variacion(a.saldoUsd, a.anteriorUsd),
        count: a.count,
        sinTasaCount: a.sinTasaCount,
        documentos,
        documentosConTasa: documentos.filter((d) => d.saldoUsd !== null),
        documentosSinTasa: documentos.filter((d) => d.saldoUsd === null),
      };
    })
    .sort((a, b) => {
      if (b.saldoUsd !== a.saldoUsd) return b.saldoUsd - a.saldoUsd;
      return a.nombre.localeCompare(b.nombre);
    });

  let saldo = 0;
  let anterior = 0;
  let count = 0;
  let sinTasaCount = 0;
  for (const g of grupos) {
    saldo += g.saldoUsd;
    anterior += g.anteriorUsd;
    count += g.count;
    sinTasaCount += g.sinTasaCount;
  }
  const totales: TotalesSaldos = {
    saldoUsd: round2(saldo),
    anteriorUsd: round2(anterior),
    variacion: variacion(round2(saldo), round2(anterior)),
    count,
    sinTasaCount,
  };

  const advertencias: string[] = [];
  if (totales.sinTasaCount > 0) {
    const n = totales.sinTasaCount;
    advertencias.push(
      `${n} documento${n === 1 ? "" : "s"} con saldo sin tasa ${n === 1 ? "quedó" : "quedaron"} fuera de los totales en USD y se ${n === 1 ? "muestra" : "muestran"} aparte.`,
    );
  }
  if (filtros.contenedor) {
    advertencias.push(
      "El filtro por contenedor prorratea el saldo de cada documento por la fracción del contenedor en los embarques, igual que el Aging Fase 1.",
    );
  }
  if (filtros.moneda !== "USD") {
    advertencias.push(
      `Los importes en USD se convierten a ${filtros.moneda} con la tasa explícita del reporte; la base de cada documento usa su propia moneda y tasa guardada.`,
    );
  }
  if (lado === "cliente" && filtros.proveedor) {
    advertencias.push(
      "El filtro de proveedor no aplica a Saldos por cliente: el reporte muestra cuentas por cobrar (CxC).",
    );
  }
  if (lado === "proveedor" && filtros.cliente) {
    advertencias.push(
      "El filtro de cliente no aplica a Saldos por proveedor: el reporte muestra cuentas por pagar (CxP).",
    );
  }

  return {
    lado,
    etiqueta: lado === "cliente" ? "Saldos por cliente" : "Saldos por proveedor",
    filtros,
    corte: filtros.corte,
    corteAnterior: filtros.corteAnterior,
    grupos,
    totales,
    advertencias,
    notaBase:
      lado === "cliente" ? NOTA_BASE_SALDOS_CLIENTE : NOTA_BASE_SALDOS_PROVEEDOR,
  };
}

/** Saldos por cliente a una fecha de corte, derivados del Aging CxC. PURA. */
export function calcularSaldosPorCliente(input: SaldosInput): SaldosReporte {
  return calcularSaldos("cliente", input);
}

/** Saldos por proveedor a una fecha de corte, derivados del Aging CxP. PURA. */
export function calcularSaldosPorProveedor(input: SaldosInput): SaldosReporte {
  return calcularSaldos("proveedor", input);
}

// ── Opciones de filtros ────────────────────────────────────────

function etiquetaClienteOpcion(nombre: string, key: string): string {
  return nombre && nombre.toUpperCase() !== key ? `${nombre} · ${key}` : key;
}

export function opcionesDeClientesSaldos(
  aging: AgingResultado | null | undefined,
  clientes: readonly ClienteRow[],
  agingAnterior?: AgingResultado | null,
): OpcionFiltro[] {
  const mapa = construirMapaClientes(clientes);
  const porKey = new Map<string, string>();
  for (const c of clientes) {
    if (c.deleted_at != null) continue;
    const r = mapa.resolver(c.markbox, c.name);
    porKey.set(r.key, r.nombre);
  }
  const grupos = [
    ...(aging?.cxc.grupos ?? []),
    ...(agingAnterior?.cxc.grupos ?? []),
  ];
  for (const g of grupos) {
    const markbox = g.key === MARCA_SIN_CLIENTE ? null : g.key;
    const r = mapa.resolver(markbox, g.label);
    if (!porKey.has(r.key) || porKey.get(r.key) === r.key) {
      porKey.set(r.key, r.nombre);
    }
  }
  return [...porKey.entries()]
    .map(([value, nombre]) => ({
      value,
      label: etiquetaClienteOpcion(nombre, value),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function opcionesDeProveedoresSaldos(
  aging: AgingResultado | null | undefined,
  proveedores: readonly ProveedorSaldoRow[],
  agingAnterior?: AgingResultado | null,
): OpcionFiltro[] {
  const catalogo = new Map(
    proveedores.filter((p) => p.deleted_at == null).map((p) => [p.id, p]),
  );
  const porKey = new Map<string, string>();
  for (const p of catalogo.values()) {
    porKey.set(p.id, (p.name ?? "").trim() || p.id);
  }
  const grupos = [
    ...(aging?.cxp.grupos ?? []),
    ...(agingAnterior?.cxp.grupos ?? []),
  ];
  for (const g of grupos) {
    if (g.key.startsWith(PREFIJO_SIN_PROVEEDOR)) {
      porKey.set(g.key, (g.label ?? "").trim() || "Sin proveedor");
      continue;
    }
    const p = catalogo.get(g.key);
    const nombre = (p?.name ?? "").trim() || g.label || g.key;
    if (!porKey.has(g.key) || porKey.get(g.key) === g.key) {
      porKey.set(g.key, nombre);
    }
  }
  return [...porKey.entries()]
    .map(([value, label]) => ({
      value,
      label: label && label !== value ? label : value,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Etiqueta legible del tramo de un documento de detalle. */
export { etiquetaTramo };
export type { TramoAging };
