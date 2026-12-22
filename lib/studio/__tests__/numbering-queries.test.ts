/**
 * SDD-0733 · lectura de Ajustes con la 0603 aplicada y su fallback defensivo.
 *
 * Si `tenant_document_numbering` no está disponible (tabla ausente o lectura
 * caída), la configuración de la nota de entrega guardada por la 0601 en
 * `tenants.invoice_code_prefix/padding` se conserva; el resto cae al mapa.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import {
  getDocumentNumberingForTenant,
  getNumberingOverview,
} from "../numbering-queries";

const TENANT = "10000000-0000-4000-8000-000000000001";
const RPC_NEXT: Record<string, string> = {
  next_estimate_code: "ND-0003",
  next_sales_order_code: "OR-0004",
  next_dispatch_order_code: "OD-0005",
  next_invoice_code: "ND-05",
  next_purchase_order_code: "OC-0006",
  next_receipt_code: "RC-0007",
  next_payment_order_code: "OP-0008",
};

type TableReply = { data: unknown; error: unknown };

function fakeSupabase(opts: {
  docs: TableReply;
  tenantRow: Record<string, unknown> | null;
}): SupabaseClient {
  return {
    rpc: async (name: string) => ({ data: RPC_NEXT[name] ?? null, error: null }),
    from(table: string) {
      if (table === "user_tenants") {
        return {
          select: () => ({
            limit: () => ({
              maybeSingle: async () => ({ data: { tenant_id: TENANT }, error: null }),
            }),
          }),
        };
      }
      if (table === "tenants") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: opts.tenantRow, error: null }),
            }),
          }),
        };
      }
      if (table === "tenant_document_numbering") {
        return {
          select: () => ({
            eq: async () => opts.docs,
          }),
        };
      }
      throw new Error(`tabla inesperada: ${table}`);
    },
  } as unknown as SupabaseClient;
}

describe("SDD-0733 · fallback de lectura de Ajustes con 0601 y 0603", () => {
  it("sin 0603 (tabla ausente) conserva el prefijo/relleno de la nota de entrega de la 0601", async () => {
    const supabase = fakeSupabase({
      docs: { data: null, error: { code: "42P01", message: "relation does not exist" } },
      tenantRow: {
        invoice_footer_text: "Pie",
        invoice_terms_text: "Términos",
        invoice_code_prefix: "ND",
        invoice_code_padding: 2,
      },
    });

    const configs = await getDocumentNumberingForTenant(supabase, TENANT);
    expect(configs.invoice).toEqual({ prefix: "ND", padding: 2 });
    expect(configs.quote).toEqual({ prefix: "PR", padding: 4 });
    expect(configs.payment_receipt).toEqual({ prefix: "RC", padding: 4 });

    const overview = await getNumberingOverview(supabase);
    const invoice = overview.documentos.find((d) => d.type === "invoice");
    const quote = overview.documentos.find((d) => d.type === "quote");
    expect(invoice?.config).toEqual({ prefix: "ND", padding: 2 });
    expect(invoice?.next).toBe("ND-05");
    expect(quote?.config).toEqual({ prefix: "PR", padding: 4 });
    expect(overview.notasEntrega).toEqual({ prefix: "ND", padding: 2 });
    expect(overview.proximoNotaEntrega).toBe("ND-05");
    expect(overview.legends).toEqual({ footer: "Pie", terms: "Términos" });
  }, 30_000);

  it("con 0603 aplicada, las filas de la tabla general mandan sobre el fallback de tenants", async () => {
    const supabase = fakeSupabase({
      docs: {
        data: [
          { doc_type: "quote", prefix: "COT", padding: 3 },
          { doc_type: "invoice", prefix: "NE", padding: 3 },
          { doc_type: "unknown", prefix: "ZZ", padding: 1 },
        ],
        error: null,
      },
      tenantRow: {
        invoice_footer_text: "",
        invoice_terms_text: "",
        invoice_code_prefix: "NT",
        invoice_code_padding: 4,
      },
    });

    const configs = await getDocumentNumberingForTenant(supabase, TENANT);
    expect(configs.quote).toEqual({ prefix: "COT", padding: 3 });
    expect(configs.invoice).toEqual({ prefix: "NE", padding: 3 });
    expect(configs.sales_order).toEqual({ prefix: "OR", padding: 4 });
  }, 30_000);
});
