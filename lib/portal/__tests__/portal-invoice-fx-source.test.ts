// @vitest-environment node
/**
 * SDD-0687 §19 · el Portal lee la fuente de la tasa de la factura
 * (`fx_rate_source` → `fxRateSource`) para no rotular BCV una tasa manual.
 */
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getMyInvoiceForPrincipal } from "../portal-queries";

const PRINCIPAL = {
  tenantId: "t1",
  client: { id: "c1", markbox: "DTD-8001" },
} as unknown as Parameters<typeof getMyInvoiceForPrincipal>[1];

/** Doble encadenable: registra el `select` y devuelve la fila al final. */
function doble(row: Record<string, unknown>) {
  const visto = { select: "" };
  const cadena: Record<string, unknown> = {};
  for (const m of ["eq", "neq", "is"]) cadena[m] = () => cadena;
  cadena.select = (columnas: string) => {
    visto.select = columnas;
    return cadena;
  };
  cadena.maybeSingle = async () => ({ data: row, error: null });
  const supabase = { from: () => cadena } as unknown as SupabaseClient;
  return { supabase, visto };
}

const FILA = {
  id: "inv-1",
  tenant_id: "t1",
  invoice_code: "F-2026-0010",
  client_name: "Cliente",
  status: "emitida",
  currency: "VES",
  fx_rate: 36.5,
  iva_rate: 0,
  base_amount: 100,
  iva_amount: 0,
  total_amount: 100,
  issued_at: "2026-09-01",
  lines: [],
};

describe("SDD-0687 §19 · fuente de la tasa en el detalle del Portal", () => {
  it("pide fx_rate_source y lo entrega como fxRateSource", async () => {
    const { supabase, visto } = doble({ ...FILA, fx_rate_source: "manual" });
    const inv = await getMyInvoiceForPrincipal(supabase, PRINCIPAL, "F-2026-0010");
    expect(visto.select).toContain("fx_rate_source");
    expect(inv?.fxRateSource).toBe("manual");
  });

  it("sin fuente guardada queda en null", async () => {
    const { supabase } = doble({ ...FILA });
    const inv = await getMyInvoiceForPrincipal(supabase, PRINCIPAL, "F-2026-0010");
    expect(inv?.fxRateSource).toBeNull();
  });
});
