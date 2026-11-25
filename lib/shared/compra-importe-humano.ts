import { parseDinero } from "./cifras";

/** numeric(12,2), migracion 0105; USD opcional y cero admitido por validatePrealertaInput. */
export const COMPRA_IMPORTE_MAXIMO = 9999999999.99;
export function parseCompraImporteHumano(raw: unknown):
  { ok: true; value: number | null } | { ok: false; error: string } {
  if (raw == null || typeof raw === "string" && raw.trim() === "") return { ok: true, value: null };
  if (typeof raw !== "string") return { ok: false, error: "Escribe el valor estimado en USD." };
  const parsed = parseDinero(raw);
  if (!parsed.ok) return { ok: false, error: parsed.mensaje };
  if (parsed.valor < 0) return { ok: false, error: "El valor estimado no puede ser negativo." };
  if (parsed.valor > COMPRA_IMPORTE_MAXIMO) return { ok: false, error: "El valor estimado supera el límite de 9.999.999.999,99 USD." };
  return { ok: true, value: parsed.valor };
}
