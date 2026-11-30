/**
 * Cifras de DTD Cargo (SDD-0687): un solo lugar para interpretar lo que se
 * teclea y uno solo para formatear lo que se muestra.
 *
 * Entrada humana, opción A (2026-11-24): un solo punto o una sola coma es
 * decimal; no se admite agrupación de miles. Cada campo conserva su modo,
 * precisión, signo y rango. `parseMaquina` conserva su contrato separado
 * para valores serializados.
 *
 * Salida (fase 3, al final de este archivo): punto de miles y coma decimal,
 * `1.234,50`, igual en servidor y navegador. Este módulo no importa nada: lo
 * usan la web pública, el Portal, el Studio y el móvil, y la prueba de
 * navegador lo carga tal cual.
 */
export type ModoNumero = "dinero" | "tasa" | "porcentaje" | "medida";

export const MODOS_NUMERO: readonly ModoNumero[] = [
  "dinero",
  "tasa",
  "porcentaje",
  "medida",
] as const;

/** Decimales máximos que acepta cada modo al teclear (§4.2). */
export const DECIMALES_POR_MODO: Readonly<Record<ModoNumero, number>> = {
  dinero: 2,
  tasa: 8,
  porcentaje: 2,
  medida: 4,
};

export interface OpcionesNumero {
  /**
   * Decimales máximos de este campo, si difieren de los del modo (por
   * ejemplo, un peso con 3). No cambia la lectura decimal de un separador único.
   */
  decimales?: number;
}

export type MotivoRechazo =
  /** No hay nada escrito. */
  | "vacio"
  /** Falta algo: «12,» o «12.». */
  | "incompleto"
  /** Caracteres inválidos o agrupación de miles en la entrada humana. */
  | "formato"
  /** Un separador único con tres cifras: puede ser miles o decimal. */
  | "ambiguo"
  /** Más decimales de los que admite el campo. */
  | "decimales"
  /** Fuera del rango propio del modo (porcentaje de 0 a 100). */
  | "rango";

export type ResultadoNumero =
  | { ok: true; valor: number; /** Decimal de máquina: `1234.5`. */ canonico: string }
  | {
      ok: false;
      motivo: MotivoRechazo;
      /** Qué escribir; conserva el texto de la persona (NUM-01 «Error de campo»). */
      mensaje: string;
      /** `true` cuando el texto puede leerse de dos maneras y hay que aclararlo. */
      pedirAclarar: boolean;
    };

export type ResultadoLiteral =
  | { ok: true; canonico: string; decimales: number }
  | Extract<ResultadoNumero, { ok: false }>;

export const MENSAJE_FORMATO =
  "Escribe el número sin puntos de miles";

const LITERAL_RE = /^[0-9.,]+$/;
const NUMERO_RE = /^([+-]?)\s*([0-9.,]+)$/;

/**
 * Interpreta lo que una persona tecleó en un campo de un modo dado.
 * Acepta un signo delante; quien no admita negativos lo valida aparte.
 */
export function parseNumero(
  texto: string,
  modo: ModoNumero,
  opciones: OpcionesNumero = {},
): ResultadoNumero {
  const decimales = decimalesDelCampo(modo, opciones);
  if (typeof texto !== "string") {
    return rechazo("formato", "Escribe un número.");
  }
  const limpio = texto.trim();
  if (limpio === "") return rechazo("vacio", "Escribe un número.");

  const partes = NUMERO_RE.exec(limpio);
  if (!partes) return rechazo("formato", mensajeFormato(modo));
  const [, signo, literal] = partes;

  const r = interpretarLiteral(literal, modo, { decimales });
  if (!r.ok) return r;

  const canonico = signo === "-" && !esCero(r.canonico) ? `-${r.canonico}` : r.canonico;
  const valor = Number(canonico);
  if (!Number.isFinite(valor)) return rechazo("formato", "Número fuera de rango.");

  const fueraDeRango = rangoDelModo(modo, valor);
  if (fueraDeRango) return rechazo("rango", fueraDeRango);

  return { ok: true, valor, canonico };
}

export const parseDinero = (texto: string, opciones?: OpcionesNumero) =>
  parseNumero(texto, "dinero", opciones);
export const parseTasa = (texto: string, opciones?: OpcionesNumero) =>
  parseNumero(texto, "tasa", opciones);
export const parsePorcentaje = (texto: string, opciones?: OpcionesNumero) =>
  parseNumero(texto, "porcentaje", opciones);
export const parseMedida = (texto: string, opciones?: OpcionesNumero) =>
  parseNumero(texto, "medida", opciones);

/**
 * Interpreta un literal sin signo (solo cifras, puntos y comas). Es la pieza
 * que reutiliza el analizador de expresiones del Studio: cada operando se
 * interpreta por separado (NUM-01 «por literal»).
 */
export function interpretarLiteral(
  literal: string,
  modo: ModoNumero,
  opciones: OpcionesNumero = {},
): ResultadoLiteral {
  const decimales = decimalesDelCampo(modo, opciones);
  if (!/[0-9]/.test(literal)) return rechazo("incompleto", "Completa el número.");
  if (!LITERAL_RE.test(literal)) return rechazo("formato", mensajeFormato(modo));

  const comas = contar(literal, ",");
  const puntos = contar(literal, ".");

  if (comas + puntos > 1) {
    // Opción A: la agrupación pertenece a la salida, nunca a la edición humana.
    return rechazo("formato", MENSAJE_FORMATO);
  }

  const separador = comas === 1 ? "," : puntos === 1 ? "." : null;
  if (!separador) return cerrar(literal, "", modo, decimales);

  const [entero, fraccion] = literal.split(separador);
  if (!fraccion) return rechazo("incompleto", "Completa los decimales.");

  return cerrar(entero, fraccion, modo, decimales);
}

/**
 * Lee un decimal de MÁQUINA (`3.498`, `1250`, `-0.5`): el valor que un campo
 * manda oculto al servidor. No es lo que teclea una persona: el punto aquí es
 * siempre el decimal, nunca miles, y no se admite coma ni agrupación. Respeta
 * los decimales y el rango del campo. Úsese solo para valores que salen de
 * `NumericInput`, nunca para texto escrito a mano.
 */
export function parseMaquina(
  texto: string,
  modo: ModoNumero,
  opciones: OpcionesNumero = {},
): ResultadoNumero {
  const decimales = decimalesDelCampo(modo, opciones);
  const limpio = typeof texto === "string" ? texto.trim() : "";
  if (limpio === "") return rechazo("vacio", "Escribe un número.");
  if (!/^-?(0|[1-9][0-9]*)(\.[0-9]+)?$/.test(limpio)) {
    return rechazo("formato", "No es un monto válido.");
  }
  if (decimalesDe(limpio) > decimales) {
    return rechazo("decimales", mensajeDecimales(modo, decimales));
  }
  const valor = Number(limpio);
  if (!Number.isFinite(valor)) return rechazo("formato", "Número fuera de rango.");
  const fueraDeRango = rangoDelModo(modo, valor);
  if (fueraDeRango) return rechazo("rango", fueraDeRango);
  return { ok: true, valor: valor === 0 ? 0 : valor, canonico: limpio };
}

/** Decimales que tiene un decimal de máquina («12.500» → 3). */
export function decimalesDe(canonico: string): number {
  const punto = canonico.indexOf(".");
  return punto === -1 ? 0 : canonico.length - punto - 1;
}

/** Decimales máximos del campo: los del modo o los que el campo declare. */
export function decimalesDelCampo(modo: ModoNumero, opciones: OpcionesNumero = {}): number {
  if (!MODOS_NUMERO.includes(modo)) {
    // Error de programación: el modo es obligatorio y no tiene valor por defecto.
    throw new Error(`Modo de cifra desconocido: ${String(modo)}`);
  }
  const propio = opciones.decimales;
  if (propio === undefined) return DECIMALES_POR_MODO[modo];
  if (!Number.isInteger(propio) || propio < 0) {
    throw new Error(`Decimales no válidos: ${String(propio)}`);
  }
  return propio;
}

/** Mensaje del rango propio del modo, o `null` si el valor cabe. */
export function rangoDelModo(modo: ModoNumero, valor: number): string | null {
  if (modo === "porcentaje" && (valor < 0 || valor > 100)) {
    return "El porcentaje va de 0 a 100.";
  }
  return null;
}

/** Mensaje cuando el valor (o el resultado de una operación) trae más decimales. */
export function mensajeDecimales(modo: ModoNumero, decimales: number): string {
  if (decimales === 0) return "Este campo no lleva decimales.";
  const cifras = decimales === 1 ? "1 decimal" : `${decimales} decimales`;
  if (modo === "dinero") return `Los montos llevan máximo ${cifras}, después de la coma.`;
  if (modo === "tasa") return `La tasa lleva máximo ${cifras}, después de la coma.`;
  return `Máximo ${cifras}, después de la coma.`;
}

function mensajeFormato(modo: ModoNumero): string {
  if (modo === "porcentaje") {
    return "Escribe el porcentaje con un punto o una coma decimal: 12,5.";
  }
  return "Escribe un número con un solo punto o una sola coma decimal.";
}

function cerrar(
  entero: string,
  fraccion: string,
  modo: ModoNumero,
  decimales: number,
): ResultadoLiteral {
  if (fraccion.length > decimales) {
    return rechazo("decimales", mensajeDecimales(modo, decimales));
  }
  const parteEntera = entero.replace(/^0+(?=[0-9])/, "") || "0";
  const canonico = fraccion ? `${parteEntera}.${fraccion}` : parteEntera;
  return { ok: true, canonico, decimales: fraccion.length };
}

function rechazo(
  motivo: MotivoRechazo,
  mensaje: string,
  pedirAclarar = false,
): Extract<ResultadoNumero, { ok: false }> {
  return { ok: false, motivo, mensaje, pedirAclarar };
}

function esCero(canonico: string): boolean {
  return /^0(\.0+)?$/.test(canonico);
}

function contar(valor: string, aguja: string): number {
  return valor.split(aguja).length - 1;
}

// ─── Salida: lo que lee una persona (fase 3) ─────────────────────────────────
//
// Decisión de Sam (2026-11-20): punto de miles y coma decimal, `1.234,50`, en
// todo el sistema. Opción A de §5.4: ICU (`Intl.NumberFormat` con `es-VE`
// fijo) pone SOLO los dígitos y los separadores; el símbolo, el signo y el
// sufijo compacto los pone este módulo, para que no cambien con la versión de
// ICU ni con el navegador. `useGrouping: "always"` evita que un ICU que agrupe
// desde cinco cifras (como `es-ES`) escriba `1234,50`.
//
// Reglas:
//  - El negativo lleva el guion ASCII delante del símbolo: `-$1.234,50`.
//  - Un valor que al redondear da cero no lleva signo: `-0,001` → `$0,00`.
//  - `NaN`, infinito, `null`, `undefined` y el texto vacío salen como «—»,
//    nunca como `$0,00` (decisión 8 A: un cero esconde el error).
//  - Un texto decimal de máquina (`"1234.50"`, como lo entrega PostgREST para
//    `numeric`) se formatea tal cual, sin pasar por `number`: no pierde
//    centavos en montos grandes.

/** Lo que se muestra cuando no hay cifra válida. */
export const SIN_DATO = "—";

/** Una cifra que llega a un formateador: número o decimal de máquina. */
export type CifraEntrada = number | string | null | undefined;

export interface OpcionesFormato {
  /** Decimales mínimos (relleno con ceros). */
  min?: number;
  /** Decimales máximos (se redondea mitad lejos de cero). */
  max?: number;
}

const LOCALE_SALIDA = "es-VE";
const DECIMAL_MAQUINA_RE = /^-?\d+(\.\d+)?$/;
const FORMATOS = new Map<string, Intl.NumberFormat>();

function formatoIcu(min: number, max: number): Intl.NumberFormat {
  const clave = `${min}:${max}`;
  let formato = FORMATOS.get(clave);
  if (!formato) {
    formato = new Intl.NumberFormat(LOCALE_SALIDA, {
      minimumFractionDigits: min,
      maximumFractionDigits: max,
      useGrouping: "always",
      numberingSystem: "latn",
    });
    FORMATOS.set(clave, formato);
  }
  return formato;
}

type Absoluto = { negativo: boolean; abs: number | `${number}` };

/**
 * Separa el signo y el valor absoluto. Devuelve `null` si no hay cifra
 * válida. El absoluto queda como texto exacto si llegó como decimal de máquina.
 */
function absoluto(n: CifraEntrada): Absoluto | null {
  if (typeof n === "string") {
    const texto = n.trim();
    if (DECIMAL_MAQUINA_RE.test(texto)) {
      const negativo = texto.startsWith("-");
      return { negativo, abs: (negativo ? texto.slice(1) : texto) as `${number}` };
    }
    if (texto === "") return null;
    return absoluto(Number(texto));
  }
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  return { negativo: n < 0, abs: Math.abs(n) };
}

/** Dígitos y separadores de un absoluto, y si el resultado no es cero. */
function digitos(
  abs: number | `${number}`,
  opciones: OpcionesFormato,
  porDefecto: Required<OpcionesFormato>,
): { cuerpo: string; noCero: boolean } {
  const min = opciones.min ?? Math.min(porDefecto.min, opciones.max ?? porDefecto.min);
  const max = Math.max(opciones.max ?? porDefecto.max, min);
  // `format` acepta el decimal de máquina como texto exacto (Intl.NumberFormat v3).
  const cuerpo = formatoIcu(min, max).format(abs as unknown as number);
  return { cuerpo, noCero: /[1-9]/.test(cuerpo) };
}

function conSigno(negativo: boolean, cuerpo: string, noCero: boolean, simbolo = ""): string {
  return `${negativo && noCero ? "-" : ""}${simbolo}${cuerpo}`;
}

/**
 * Cantidades, bultos, porcentajes y cualquier número sin moneda.
 * Por defecto, de 0 a 2 decimales: `1.234` · `12,5` · `-0,75`.
 */
export function fmtNumero(n: CifraEntrada, opciones: OpcionesFormato = {}): string {
  const a = absoluto(n);
  if (!a) return SIN_DATO;
  const { cuerpo, noCero } = digitos(a.abs, opciones, { min: 0, max: 2 });
  return conSigno(a.negativo, cuerpo, noCero);
}

export interface OpcionesMonto extends OpcionesFormato {
  /** Lo que va delante de la cifra, después del signo. Por defecto `$`. */
  simbolo?: string;
}

/**
 * Un monto con símbolo delante: `$1.234,50` · `-$80,25` · `Bs.1.235`.
 * Por defecto dos decimales fijos y `$`.
 */
export function fmtMonto(n: CifraEntrada, opciones: OpcionesMonto = {}): string {
  const a = absoluto(n);
  if (!a) return SIN_DATO;
  const { cuerpo, noCero } = digitos(a.abs, opciones, { min: 2, max: 2 });
  return conSigno(a.negativo, cuerpo, noCero, opciones.simbolo ?? "$");
}

/** `$1.234,50` · `-$80,25` · `$0,00` · `—`. El formato por defecto del dinero. */
export function fmtUsd(n: CifraEntrada): string {
  return fmtMonto(n);
}

/**
 * `1.234,50`, sin símbolo. Para los sitios que ya escriben `USD`, `Bs` o `$`
 * al lado (rendiciones, cobranzas, el equivalente en bolívares).
 */
export function fmtAmount(n: CifraEntrada): string {
  return fmtMonto(n, { simbolo: "" });
}

/**
 * KPI compactos (decisión 7 A): `$850` · `$1,2K` · `$1,25M`. Para tarjetas
 * donde el ancho manda y el centavo es ruido; no lo uses en una tabla.
 */
export function fmtUsdCompact(n: CifraEntrada): string {
  return compacto(n, "$");
}

/**
 * Cantidades compactas sin moneda (tokens, conteos grandes):
 * `850` · `1,2K` · `1,25M`. Mismos umbrales que `fmtUsdCompact`.
 */
export function fmtNumeroCompacto(n: CifraEntrada): string {
  return compacto(n, "");
}

function compacto(n: CifraEntrada, simbolo: string): string {
  const a = absoluto(n);
  if (!a) return SIN_DATO;
  const abs = Number(a.abs);
  // Los umbrales se miden sobre lo que se va a ver, no sobre el valor crudo:
  // 999,6 se ve `$1K` y 999.960 se ve `$1M`, nunca `$1.000` ni `$1.000K`.
  let valor = abs;
  let max = 0;
  let sufijo = "";
  if (Math.round(abs) >= 1000) {
    valor = abs / 1000;
    max = 1;
    sufijo = "K";
    if (Math.round(valor * 10) / 10 >= 1000) {
      valor = abs / 1_000_000;
      max = 2;
      sufijo = "M";
    }
  }
  const { cuerpo, noCero } = digitos(valor, { min: 0, max }, { min: 0, max });
  return `${conSigno(a.negativo, cuerpo, noCero, simbolo)}${sufijo}`;
}

/** Decimales con que se muestra una tasa de cambio (decisión 5 A). */
export const DECIMALES_TASA_VISTA = 4;

/** La tasa de cambio, siempre con 4 decimales: `36,5000`. */
export function fmtTasa(n: CifraEntrada): string {
  return fmtNumero(n, { min: DECIMALES_TASA_VISTA, max: DECIMALES_TASA_VISTA });
}

/** Decimales máximos de una medida en pantalla (la regla del CBM, SDD-0667). */
export const DECIMALES_MEDIDA_VISTA = 4;

/**
 * CBM, peso y otras medidas: hasta 4 decimales, sin ceros de relleno, con la
 * unidad detrás si se pide: `0,0012 m³` · `1,5 kg` · `2`.
 */
export function fmtMedida(n: CifraEntrada, unidad?: string): string {
  const texto = fmtNumero(n, { min: 0, max: DECIMALES_MEDIDA_VISTA });
  if (texto === SIN_DATO || !unidad) return texto;
  return `${texto} ${unidad}`;
}
