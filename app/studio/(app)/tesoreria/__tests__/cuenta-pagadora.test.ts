import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const supabase = { from: vi.fn(), rpc: vi.fn() };
  return {
    supabase,
    createClient: vi.fn(async () => supabase),
    moduleEditDenial: vi.fn(),
    registerPaymentFor: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/db/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  moduleEditDenial: mocks.moduleEditDenial,
  moduleViewDenial: vi.fn(),
}));
vi.mock("@/lib/studio/treasury/treasury-actions", () => ({
  createBillFor: vi.fn(),
  linkBillCostFor: vi.fn(),
  registerPaymentFor: mocks.registerPaymentFor,
  voidBillFor: vi.fn(),
  voidPaymentFor: vi.fn(),
}));

import { registerPayment } from "../actions";

const tenant = "tenant-a";
const validAccount = { id: "caja-a", tenant_id: tenant, code: "1.1.1.1", qbo_type: null, is_postable: true };
const input = { cashAccountId: validAccount.id, amount: 10, paidAt: "2026-12-01" };

function accountRead(account: typeof validAccount | null, error: unknown = null) {
  const filters = new Map<string, string>();
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn((key: string, value: string) => {
      filters.set(key, value);
      return query;
    }),
    maybeSingle: vi.fn(async () => ({
      error,
      data: account && account.id === filters.get("id") && account.tenant_id === filters.get("tenant_id")
        ? account
        : null,
    })),
  };
  mocks.supabase.from.mockReturnValue(query);
  return query;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.createClient.mockResolvedValue(mocks.supabase);
  mocks.moduleEditDenial.mockResolvedValue(null);
  mocks.supabase.rpc.mockResolvedValue({ data: tenant, error: null });
  mocks.registerPaymentFor.mockResolvedValue({ ok: true, paymentCode: "OP-SINTETICA", fullyPaid: false });
});

describe("cuenta pagadora antes de registrar el pago de proveedor", () => {
  it("conserva el flujo de pago con la cuenta de caja del tenant activo", async () => {
    const query = accountRead(validAccount);

    await expect(registerPayment("cxp-a", input)).resolves.toMatchObject({ ok: true });
    expect(mocks.moduleEditDenial).toHaveBeenCalledExactlyOnceWith(mocks.supabase, "treasury");
    expect(mocks.supabase.rpc).toHaveBeenCalledExactlyOnceWith("get_user_tenant_id");
    expect(query.eq.mock.calls).toEqual([["id", input.cashAccountId], ["tenant_id", tenant]]);
    expect(mocks.registerPaymentFor).toHaveBeenCalledExactlyOnceWith(mocks.supabase, "cxp-a", input);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/studio/contabilidad");
  });

  it.each([
    ["de otro tenant", { ...validAccount, tenant_id: "tenant-b" }],
    ["no postable", { ...validAccount, is_postable: false }],
    ["de gasto", { ...validAccount, code: "6.1.1" }],
    ["inexistente", null],
  ])("rechaza una cuenta %s antes de registrar el pago", async (_case, account) => {
    accountRead(account);

    await expect(registerPayment("cxp-a", input)).resolves.toMatchObject({
      fieldErrors: { cashAccountId: expect.stringMatching(/cuenta de caja o banco/u) },
    });
    expect(mocks.registerPaymentFor).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("no registra el pago si falla la lectura de cuenta o del tenant activo", async () => {
    accountRead(validAccount, { message: "lectura sintética fallida" });
    await expect(registerPayment("cxp-a", input)).resolves.toMatchObject({ fieldErrors: { cashAccountId: expect.any(String) } });

    mocks.supabase.rpc.mockRejectedValueOnce(new Error("tenant indisponible"));
    mocks.supabase.from.mockClear();
    await expect(registerPayment("cxp-a", input)).resolves.toMatchObject({ fieldErrors: { cashAccountId: expect.any(String) } });
    expect(mocks.supabase.from).not.toHaveBeenCalled();
    expect(mocks.registerPaymentFor).not.toHaveBeenCalled();
  });

  it("deniega un rol sin edición de Tesorería antes de consultar la cuenta", async () => {
    mocks.moduleEditDenial.mockResolvedValue("Permiso insuficiente");

    await expect(registerPayment("cxp-a", input)).resolves.toEqual({ error: "Permiso insuficiente" });
    expect(mocks.supabase.rpc).not.toHaveBeenCalled();
    expect(mocks.registerPaymentFor).not.toHaveBeenCalled();
  });
});
