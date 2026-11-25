/** SDD-0687: frontera humana de formularios; no se usa para DB, importaciones o calculos. */
import { parseNumero } from "@/lib/shared/cifras";

type Resultado<T> = { input: T | null; fieldErrors?: Record<string, string> };
export function validarEntradaNomina<T>(
  raw: Record<string, unknown>, campos: readonly string[],
  validar: (raw: Record<string, unknown>) => Resultado<T>,
  pasos: Readonly<Record<string, number>> = {},
): Resultado<T> {
  const canonico = { ...raw };
  const errores: Record<string, string> = {};
  const erroresPaso: Record<string, string> = {};
  for (const campo of campos) {
    const literal = raw[campo];
    // Ausencias ya resueltas por el adaptador conservan defaults y null historicos.
    if (literal == null || literal === "" || typeof literal === "number") continue;
    const r = parseNumero(typeof literal === "string" ? literal : "", "medida", { decimales: 2 });
    if (!r.ok) {
      errores[campo] = r.mensaje;
      canonico[campo] = NaN;
    } else {
      canonico[campo] = r.valor;
      if (pasos[campo] && !Number.isInteger(r.valor / pasos[campo])) erroresPaso[campo] = "Usa incrementos de 0,5 horas.";
    }
  }
  const validado = validar(canonico);
  const fieldErrors = { ...erroresPaso, ...validado.fieldErrors, ...errores };
  return Object.keys(fieldErrors).length ? { input: null, fieldErrors } : validado;
}

/** Decimales de reglas; dias/escalas y JSON de bonos conservan contrato separado. */
export const DECIMALES_REGLAS = [
  "min_salary", "cestaticket", "bono_guerra", "ingreso_minimo_integral_usd",
  "sso_pct", "rpe_pct", "faov_pct", "overtime_pct", "night_pct", "holiday_pct",
  "sso_cap_sm", "rpe_cap_sm", "sso_patronal_pct", "rpe_patronal_pct", "faov_patronal_pct",
  "inces_patronal_pct", "inces_utilidades_pct", "pension_contrib_pct", "prestaciones_interest_pct",
] as const;
