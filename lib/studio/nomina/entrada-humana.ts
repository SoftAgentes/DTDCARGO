/** SDD-0687: frontera humana de formularios; no se usa para DB, importaciones o calculos. */
import { parseNumero } from "@/lib/shared/cifras";

type Resultado<T> = { input: T | null; fieldErrors?: Record<string, string> };
export function validarEntradaNomina<T>(
  raw: Record<string, unknown>, campos: readonly string[],
  validar: (raw: Record<string, unknown>) => Resultado<T>,
): Resultado<T> {
  const canonico = { ...raw };
  const errores: Record<string, string> = {};
  for (const campo of campos) {
    const literal = raw[campo];
    // Ausencias ya resueltas por el adaptador conservan defaults y null historicos.
    if (literal == null || literal === "" || typeof literal === "number") continue;
    const r = parseNumero(typeof literal === "string" ? literal : "", "medida", { decimales: 2 });
    if (!r.ok) errores[campo] = r.mensaje;
    else canonico[campo] = r.valor;
  }
  return Object.keys(errores).length ? { input: null, fieldErrors: errores } : validar(canonico);
}
