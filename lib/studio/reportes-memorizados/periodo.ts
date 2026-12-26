/**
 * Resolución de períodos de un reporte memorizado (SDD-0761).
 *
 * Un período relativo («mes anterior») se guarda solo como preset y se
 * recalcula cada vez que se abre el reporte. Nunca se congela la fecha que
 * tenía el día en que se guardó.
 *
 * Fechas ISO `AAAA-MM-DD` tratadas en UTC para que no cambien por la zona
 * horaria del navegador. Lógica pura, sin React ni almacenamiento.
 */

import type { PeriodoMemoria, PresetPeriodo } from "./tipos";

const RE_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Fecha de hoy `AAAA-MM-DD` en el calendario local del dispositivo. */
export function hoyIsoLocal(fecha = new Date()): string {
  const y = String(fecha.getFullYear()).padStart(4, "0");
  const m = String(fecha.getMonth() + 1).padStart(2, "0");
  const d = String(fecha.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function esFechaIsoValida(fecha: string): boolean {
  const m = RE_FECHA.exec(typeof fecha === "string" ? fecha : "");
  if (!m) return false;
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  const d = new Date(Date.UTC(anio, mes - 1, dia));
  return d.getUTCFullYear() === anio && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

function aFecha(iso: string): Date {
  const m = RE_FECHA.exec(iso);
  if (!m) throw new Error(`Fecha ISO inválida: ${iso}`);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

function aIso(d: Date): string {
  const y = String(d.getUTCFullYear()).padStart(4, "0");
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const d2 = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d2}`;
}

export function sumarDias(iso: string, dias: number): string {
  const d = aFecha(iso);
  d.setUTCDate(d.getUTCDate() + dias);
  return aIso(d);
}

function ultimoDiaDelMes(anio: number, mes0: number): string {
  return aIso(new Date(Date.UTC(anio, mes0 + 1, 0)));
}

function primerDiaDelMes(anio: number, mes0: number): string {
  return aIso(new Date(Date.UTC(anio, mes0, 1)));
}

export interface RangoFechas {
  desde: string;
  hasta: string;
}

/**
 * Convierte un período guardado en fechas concretas para el día `hoy`.
 * Los relativos se recalculan siempre; los fijos respetan lo elegido.
 */
export function resolverPeriodo(periodo: PeriodoMemoria, hoy: string): RangoFechas {
  if (!esFechaIsoValida(hoy)) throw new Error(`Hoy inválido: ${hoy}`);
  if (periodo.tipo === "fijo") {
    if (!esFechaIsoValida(periodo.desde) || !esFechaIsoValida(periodo.hasta) || periodo.desde > periodo.hasta) {
      throw new Error("Período fijo inválido");
    }
    return { desde: periodo.desde, hasta: periodo.hasta };
  }
  const base = aFecha(hoy);
  const anio = base.getUTCFullYear();
  const mes0 = base.getUTCMonth();
  const preset: PresetPeriodo = periodo.preset;
  switch (preset) {
    case "mes-actual":
      return { desde: primerDiaDelMes(anio, mes0), hasta: ultimoDiaDelMes(anio, mes0) };
    case "mes-anterior": {
      const y = mes0 === 0 ? anio - 1 : anio;
      const m = mes0 === 0 ? 11 : mes0 - 1;
      return { desde: primerDiaDelMes(y, m), hasta: ultimoDiaDelMes(y, m) };
    }
    case "trimestre-actual": {
      const t0 = Math.floor(mes0 / 3) * 3;
      return { desde: primerDiaDelMes(anio, t0), hasta: ultimoDiaDelMes(anio, t0 + 2) };
    }
    case "trimestre-anterior": {
      const tActual = Math.floor(mes0 / 3);
      const tPrev = tActual === 0 ? 3 : tActual - 1;
      const y = tActual === 0 ? anio - 1 : anio;
      const m0 = tPrev * 3;
      return { desde: primerDiaDelMes(y, m0), hasta: ultimoDiaDelMes(y, m0 + 2) };
    }
    case "ano-actual":
      return { desde: `${anio}-01-01`, hasta: `${anio}-12-31` };
    case "ano-anterior":
      return { desde: `${anio - 1}-01-01`, hasta: `${anio - 1}-12-31` };
    case "ultimos-7-dias":
      return { desde: sumarDias(hoy, -6), hasta: hoy };
    case "ultimos-30-dias":
      return { desde: sumarDias(hoy, -29), hasta: hoy };
    case "ytd":
      return { desde: `${anio}-01-01`, hasta: hoy };
    default: {
      // Compatibilidad defensiva ante datos guardados con un preset retirado.
      throw new Error(`Preset de período desconocido: ${String(preset)}`);
    }
  }
}

/** ¿El valor tiene forma de período válido? Se usa al validar y al leer el almacén. */
export function esPeriodoValido(valor: unknown): valor is PeriodoMemoria {
  if (!valor || typeof valor !== "object") return false;
  const p = valor as Record<string, unknown>;
  if (p.tipo === "fijo") {
    return (
      typeof p.desde === "string" &&
      typeof p.hasta === "string" &&
      esFechaIsoValida(p.desde) &&
      esFechaIsoValida(p.hasta) &&
      p.desde <= p.hasta
    );
  }
  if (p.tipo === "relativo") {
    return typeof p.preset === "string" && PRESET_IDS.has(p.preset);
  }
  return false;
}

const PRESET_IDS: ReadonlySet<string> = new Set([
  "mes-actual",
  "mes-anterior",
  "trimestre-actual",
  "trimestre-anterior",
  "ano-actual",
  "ano-anterior",
  "ultimos-7-dias",
  "ultimos-30-dias",
  "ytd",
]);

/** Período inmediatamente anterior, de igual duración, para comparaciones. */
export function periodoAnterior(desde: string, hasta: string): RangoFechas {
  if (!esFechaIsoValida(desde) || !esFechaIsoValida(hasta) || desde > hasta) {
    throw new Error("Rango inválido");
  }
  const inicio = aFecha(desde);
  const fin = aFecha(hasta);
  const dias = Math.round((fin.getTime() - inicio.getTime()) / 86_400_000) + 1;
  const nuevoHasta = sumarDias(desde, -1);
  const nuevoDesde = sumarDias(nuevoHasta, -(dias - 1));
  return { desde: nuevoDesde, hasta: nuevoHasta };
}
