/**
 * SDD-0687 fase 3 · La tabla fija del formateador único.
 *
 * La comparten la prueba de servidor (`cifras-salida.test.ts`, Node) y la de
 * navegador (`e2e/cifras-servidor-navegador.spec.ts`): las dos deben dar el
 * mismo texto, carácter por carácter, para cada fila. Sin importaciones con
 * alias para que Playwright la cargue sin configuración.
 */

export type FuncionSalida =
  | "fmtUsd"
  | "fmtAmount"
  | "fmtUsdCompact"
  | "fmtNumero"
  | "fmtNumeroCompacto"
  | "fmtTasa"
  | "fmtMedida"
  | "fmtMonto";

export type CasoSalida = {
  /** Qué se prueba, en palabras. */
  que: string;
  fn: FuncionSalida;
  /** Argumentos tal cual; `null` en JSON para NaN se reconstruye con `nan`. */
  args: unknown[];
  esperado: string;
};

/** Valor especial: JSON no transporta NaN ni infinito al navegador. */
export const NAN = "__NaN__";
export const INFINITO = "__Infinity__";

export const CASOS_SALIDA: readonly CasoSalida[] = [
  // Cero
  { que: "cero en dinero", fn: "fmtUsd", args: [0], esperado: "$0,00" },
  { que: "cero negativo en dinero", fn: "fmtUsd", args: [-0], esperado: "$0,00" },
  { que: "negativo que redondea a cero", fn: "fmtUsd", args: [-0.001], esperado: "$0,00" },
  { que: "cero sin símbolo", fn: "fmtAmount", args: [0], esperado: "0,00" },
  { que: "cero compacto", fn: "fmtUsdCompact", args: [0], esperado: "$0" },
  { que: "cero en número", fn: "fmtNumero", args: [0], esperado: "0" },
  // Negativo
  { que: "negativo en dinero", fn: "fmtUsd", args: [-1234.5], esperado: "-$1.234,50" },
  { que: "negativo sin símbolo", fn: "fmtAmount", args: [-80.25], esperado: "-80,25" },
  { que: "negativo compacto", fn: "fmtUsdCompact", args: [-5000], esperado: "-$5K" },
  { que: "negativo en número", fn: "fmtNumero", args: [-0.75], esperado: "-0,75" },
  // Miles
  { que: "miles en dinero", fn: "fmtUsd", args: [1234.5], esperado: "$1.234,50" },
  { que: "miles con cuatro cifras agrupa", fn: "fmtNumero", args: [1234], esperado: "1.234" },
  { que: "miles sin símbolo", fn: "fmtAmount", args: [3650], esperado: "3.650,00" },
  { que: "redondeo de centavos", fn: "fmtUsd", args: [1234.567], esperado: "$1.234,57" },
  // Millones
  { que: "millones en dinero", fn: "fmtUsd", args: [1234567.891], esperado: "$1.234.567,89" },
  { que: "millones como texto exacto", fn: "fmtUsd", args: ["12345678901234567.89"], esperado: "$12.345.678.901.234.567,89" },
  { que: "texto negativo exacto", fn: "fmtAmount", args: ["-2720.5"], esperado: "-2.720,50" },
  // Compacto
  { que: "compacto bajo mil", fn: "fmtUsdCompact", args: [850], esperado: "$850" },
  { que: "compacto en miles", fn: "fmtUsdCompact", args: [1234.5], esperado: "$1,2K" },
  { que: "compacto en millones", fn: "fmtUsdCompact", args: [1250000], esperado: "$1,25M" },
  { que: "compacto en el borde de mil", fn: "fmtUsdCompact", args: [999.6], esperado: "$1K" },
  { que: "compacto en el borde del millón", fn: "fmtUsdCompact", args: [999960], esperado: "$1M" },
  { que: "compacto sin moneda", fn: "fmtNumeroCompacto", args: [1500], esperado: "1,5K" },
  // NaN, infinito y sin dato
  { que: "NaN en dinero", fn: "fmtUsd", args: [NAN], esperado: "—" },
  { que: "infinito en dinero", fn: "fmtUsd", args: [INFINITO], esperado: "—" },
  { que: "NaN compacto", fn: "fmtUsdCompact", args: [NAN], esperado: "—" },
  { que: "NaN en número", fn: "fmtNumero", args: [NAN], esperado: "—" },
  { que: "null en dinero", fn: "fmtUsd", args: [null], esperado: "—" },
  { que: "texto vacío en dinero", fn: "fmtUsd", args: [""], esperado: "—" },
  { que: "texto no numérico", fn: "fmtAmount", args: ["abc"], esperado: "—" },
  // Tasa y medida
  { que: "tasa con cuatro decimales", fn: "fmtTasa", args: [36.5], esperado: "36,5000" },
  { que: "tasa grande", fn: "fmtTasa", args: [1234.56789], esperado: "1.234,5679" },
  { que: "medida sin relleno", fn: "fmtMedida", args: [0.0012, "m³"], esperado: "0,0012 m³" },
  { que: "medida entera", fn: "fmtMedida", args: [2], esperado: "2" },
  { que: "medida con miles", fn: "fmtMedida", args: [1250, "kg"], esperado: "1.250 kg" },
  // Montos con símbolo propio
  { que: "bolívares sin decimales", fn: "fmtMonto", args: [1234.6, { simbolo: "Bs.", min: 0, max: 0 }], esperado: "Bs.1.235" },
  { que: "costo con hasta cuatro decimales", fn: "fmtMonto", args: [0.01234, { min: 2, max: 4 }], esperado: "$0,0123" },
];

/** Reconstruye NaN e infinito antes de llamar al formateador. */
export function revivirArgs(args: readonly unknown[]): unknown[] {
  return args.map((a) => (a === NAN ? Number.NaN : a === INFINITO ? Number.POSITIVE_INFINITY : a));
}
