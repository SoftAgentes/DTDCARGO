/**
 * SDD-0733 · guardado de numeración por tipo de documento en Ajustes.
 *
 * Verifica que la server action usa el tenant de la sesión, llama a la RPC
 * admin-only `update_document_numbering_settings` con el tipo elegido y no
 * escribe nada si falta permiso o los datos son inválidos.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

let denial: string | null = null;
let access: { role?: string | null; tenantId?: string | null } = {
  role: "admin",
  tenantId: "10000000-0000-4000-8000-000000000001",
};
vi.mock("@/lib/studio/rbac-guard", () => ({
  moduleEditDenial: vi.fn(async () => denial),
  getStudioAccess: vi.fn(async () => access),
}));
vi.mock("@/lib/studio/audit/d1-access-config-adapters", () => ({
  executeD1Operation: vi.fn(),
}));

let llamadas: { rpc: string; args: Record<string, unknown> }[] = [];
let respuesta: { data: unknown; error: unknown } = { data: null, error: null };
vi.mock("@/lib/db/server", () => ({
  createClient: async () => ({
    rpc: async (rpc: string, args: Record<string, unknown>) => {
      llamadas.push({ rpc, args });
      return respuesta;
    },
    from: (table: string) => {
      throw new Error(`escritura directa inesperada en ${table}`);
    },
  }),
}));

const { updateInvoiceNumberingAction } = await import("../numbering-actions");

function form(campos: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}

beforeEach(() => {
  llamadas = [];
  respuesta = { data: null, error: null };
  denial = null;
  access = { role: "admin", tenantId: "10000000-0000-4000-8000-000000000001" };
});

describe("updateInvoiceNumberingAction · SDD-0733", () => {
  it("guarda sigla y relleno del tipo indicado en el tenant de la sesión", async () => {
    expect(
      await updateInvoiceNumberingAction(
        {},
        form({ docType: "sales_order", prefix: "or", padding: "2" }),
      ),
    ).toEqual({ ok: true });
    expect(llamadas).toEqual([
      {
        rpc: "update_document_numbering_settings",
        args: {
          p_tenant_id: "10000000-0000-4000-8000-000000000001",
          p_doc_type: "sales_order",
          p_prefix: "OR",
          p_padding: 2,
        },
      },
    ]);
  });

  it("sin docType se comporta como nota de entrega (compatibilidad SDD-0728)", async () => {
    expect(
      await updateInvoiceNumberingAction({}, form({ prefix: "ne", padding: "3" })),
    ).toEqual({ ok: true });
    expect(llamadas[0].args).toMatchObject({
      p_doc_type: "invoice",
      p_prefix: "NE",
      p_padding: 3,
    });
  });

  it("sin permiso de edición no llama a la base", async () => {
    denial = "No tienes permiso para editar Admin.";
    expect(
      await updateInvoiceNumberingAction({}, form({ docType: "quote", prefix: "PR", padding: "4" })),
    ).toEqual({ error: denial });
    expect(llamadas).toHaveLength(0);
  });

  it("si la sesión no es admin activa del tenant no llama a la base", async () => {
    access = { role: "support", tenantId: "10000000-0000-4000-8000-000000000001" };
    expect(
      await updateInvoiceNumberingAction({}, form({ docType: "quote", prefix: "PR", padding: "4" })),
    ).toEqual({ error: "No se pudo resolver el tenant del usuario." });
    expect(llamadas).toHaveLength(0);
  });

  it("rechaza tipo, prefijo o relleno inválidos sin llamar a la base", async () => {
    expect(
      await updateInvoiceNumberingAction({}, form({ docType: "factura", prefix: "FA", padding: "4" })),
    ).toEqual({ error: "Tipo de documento no válido." });
    expect(
      await updateInvoiceNumberingAction({}, form({ docType: "quote", prefix: "2PR", padding: "4" })),
    ).toMatchObject({ error: expect.stringContaining("prefijo") });
    expect(
      await updateInvoiceNumberingAction({}, form({ docType: "quote", prefix: "PR", padding: "9" })),
    ).toMatchObject({ error: expect.stringContaining("relleno") });
    expect(llamadas).toHaveLength(0);
  });

  it("si la RPC falla (p. ej. migración pendiente) devuelve error explícito", async () => {
    respuesta = { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
    const res = await updateInvoiceNumberingAction(
      {},
      form({ docType: "payment_receipt", prefix: "RC", padding: "4" }),
    );
    expect(res.error).toContain("No se pudo guardar la numeración del documento");
  });
});
