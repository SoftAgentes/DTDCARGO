// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupplierInput } from "@/lib/studio/treasury/types";
import { createSupplier, updateSupplier } from "../actions";

const io = vi.hoisted(() => ({ client: vi.fn(), guard: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/db/server", () => ({ createClient: io.client }));
vi.mock("@/lib/studio/rbac-guard", () => ({ moduleEditDenial: io.guard, moduleViewDenial: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: io.revalidate }));

const tenant = "tenant-a";
type Row = Record<string, unknown>;
const taxId = "j 100.20-3";
const input: Partial<SupplierInput> = { name: "Proveedor ficticio", country: "VE", taxId };
const supplier = (id: string, code: string, extras: Row = {}) => ({
  id, tenant_id: tenant, supplier_code: code, country: "VE", type: "otro",
  tax_id: "J-100203", deleted_at: null, notes: "nota anterior", ...extras,
});

function fixture(rows: Row[] = [], opts: { failedClientPage?: number; tenant?: string | null; noUpdate?: boolean } = {}) {
  const writes: { table: string; value: Row; filters: [string, unknown][]; method: string }[] = [];
  const reads: { table: string; offset: number; filters: [string, unknown][]; excludes: [string, unknown][] }[] = [];
  const rpc = vi.fn(async (name: string) => ({
    data: name === "get_user_tenant_id" ? (opts.tenant === undefined ? tenant : opts.tenant) : "PRV-0090", error: null,
  }));
  const tables: Record<string, Row[]> = {
    suppliers: rows,
    accounts: [
      { id: "acct-a", tenant_id: tenant, code: "5.1", qbo_type: "COGS", is_postable: true },
      { id: "acct-b", tenant_id: "tenant-b", code: "5.1", qbo_type: "COGS", is_postable: true },
    ],
  };
  io.client.mockResolvedValue({
    rpc,
    from(table: string) {
      const filters: [string, unknown][] = [], excludes: [string, unknown][] = [];
      let from = 0, to = Infinity, patch: Row | null = null, method = "";
      const get = () => {
        const filtered = tables[table].filter(
          (row) => filters.every(([key, value]) => row[key] === value)
            && excludes.every(([key, value]) => row[key] !== value),
        );
        if (patch) {
          writes.push({ table, value: patch, filters: [...filters], method });
          return { data: method === "insert" ? [{ id: "id-nuevo" }] : opts.noUpdate ? [] : filtered, error: null };
        }
        reads.push({ table, offset: from, filters: [...filters], excludes: [...excludes] });
        if (table === "suppliers" && from === opts.failedClientPage) {
          return { data: null, error: { message: "fallo sintético de catálogo" } };
        }
        return { data: filtered.slice(from, to), error: null };
      };
      const one = () => { const result = get(); return { ...result, data: result.data?.[0] ?? null }; };
      const q = {
        select: () => q,
        order: () => q,
        eq: (key: string, value: unknown) => { filters.push([key, value]); return q; },
        is: (key: string, value: unknown) => { filters.push([key, value]); return q; },
        neq: (key: string, value: unknown) => { excludes.push([key, value]); return q; },
        not: (key: string, _operator: string, value: unknown) => { excludes.push([key, value]); return q; },
        range: (first: number, last: number) => { from = first; to = Math.min(last + 1, from + 2); return q; },
        insert: (value: Row) => { patch = value; method = "insert"; return q; },
        update: (value: Row) => { patch = value; method = "update"; return q; },
        maybeSingle: one,
        single: one,
        then: (resolve: (result: ReturnType<typeof get>) => unknown) => Promise.resolve(get()).then(resolve),
      };
      return q;
    },
  });
  return { writes, reads, rpc };
}

beforeEach(() => {
  vi.clearAllMocks();
  io.guard.mockResolvedValue(null);
});

describe("alta y edición de proveedores nacionales", () => {
  it("guarda VE como proveedor nacional y conserva moneda, canal y cuenta seleccionados", async () => {
    const data = fixture([
      supplier("ajeno", "PRV-0010", { tenant_id: "tenant-b" }),
      supplier("cn", "PRV-0012", { country: "CN" }),
    ]);
    await expect(createSupplier({
      ...input, country: " ve ", defaultCurrency: "VES", paymentChannel: "Transferencia", defaultExpenseAccountId: "acct-a",
    })).resolves.toEqual({ ok: true, supplierCode: "PRV-0090" });
    expect(data.writes).toHaveLength(1);
    expect(data.writes[0].value).toMatchObject({
      supplier_code: "PRV-0090", tenant_id: tenant, country: "VE", type: "otro",
      tax_id: taxId, default_currency: "VES", payment_channel: "Transferencia", default_expense_account_id: "acct-a",
    });
    expect(data.reads.every((read) => read.filters.some(([key, value]) => key === "tenant_id" && value === tenant))).toBe(true);
  });

  it("mantiene el contrato de proveedores chinos y permite omitir el RIF en VE", async () => {
    const china = fixture();
    await expect(createSupplier({ name: "Proveedor chino ficticio", country: "CN", taxId: "CN-555" })).resolves.toMatchObject({ ok: true });
    expect(china.writes[0].value).toMatchObject({ type: "proveedor_cn", country: "CN", tax_id: "CN-555" });
    expect(china.reads).toEqual([]);
    const national = fixture();
    await expect(createSupplier({ name: "Proveedor nacional ficticio", country: "VE" })).resolves.toMatchObject({ ok: true });
    expect(national.writes[0].value).toMatchObject({ type: "otro", tax_id: null });
    expect(national.reads).toEqual([]);
  });

  it("señala el PRV de una coincidencia fuera de la primera página, antes de pedir correlativo", async () => {
    const data = fixture([
      supplier("a", "PRV-0001", { tax_id: "A-3" }),
      supplier("b", "PRV-0002", { tax_id: "A-4" }),
      supplier("c", "PRV-0003", { country: " ve ", tax_id: "j-100203" }),
    ]);
    await expect(createSupplier(input)).resolves.toEqual({
      fieldErrors: { taxId: "Este RIF ya corresponde a PRV-0003. Usa el proveedor existente." },
    });
    expect(data.reads.map(({ offset }) => offset)).toEqual([0, 2, 3]);
    expect(data.rpc.mock.calls).toEqual([["get_user_tenant_id"]]);
    expect(data.writes).toEqual([]);
  });

  it("distingue una ficha archivada y preserva los duplicados históricos sin crear otra ficha", async () => {
    const archived = supplier("archivo", "PRV-0020", { deleted_at: "2026-12-01" });
    const data = fixture([archived]);
    await expect(createSupplier(input)).resolves.toMatchObject({ fieldErrors: { taxId: expect.stringMatching(/archivado PRV-0020/) } });
    await expect(updateSupplier("archivo", input)).resolves.toMatchObject({ error: expect.stringMatching(/activo/) });
    expect(data.writes).toEqual([]);

    const duplicated = fixture([archived, supplier("actual", "PRV-0021")]);
    await expect(createSupplier(input)).resolves.toMatchObject({ fieldErrors: { taxId: expect.stringMatching(/varias fichas/) } });
    expect(duplicated.writes).toEqual([]);
    expect(duplicated.rpc.mock.calls).toEqual([["get_user_tenant_id"]]);
  });

  it("detiene antes del correlativo si falta una página o si no hay tenant confirmado", async () => {
    const rows = [supplier("a", "PRV-0001"), supplier("b", "PRV-0002")];
    const partial = fixture(rows, { failedClientPage: 2 });
    await expect(createSupplier(input)).resolves.toMatchObject({ error: expect.stringMatching(/comprobar el RIF/) });
    expect(partial.rpc.mock.calls).toEqual([["get_user_tenant_id"]]);
    expect(partial.writes).toEqual([]);
    const noTenant = fixture(rows, { tenant: null });
    await expect(createSupplier(input)).resolves.toMatchObject({ error: expect.stringMatching(/organización/) });
    expect(noTenant.reads).toEqual([]);
    expect(noTenant.writes).toEqual([]);
  });

  it("permite editar una ficha ambigua conservando su tipo, RIF y notas históricos", async () => {
    const data = fixture([supplier("a", "PRV-0001", { type: "proveedor_cn" }), supplier("b", "PRV-0002")]);
    const payload = { ...input, name: "Cambio descriptivo", type: "proveedor_cn" as const };
    await expect(updateSupplier("a", payload)).resolves.toEqual({ ok: true });
    expect(data.reads).toHaveLength(1);
    expect(data.writes[0].filters).toEqual([["id", "a"], ["tenant_id", tenant], ["deleted_at", null]]);
    expect(data.writes[0].value).toMatchObject({ name: "Cambio descriptivo", type: "proveedor_cn" });
    expect(data.writes[0].value).not.toHaveProperty("tax_id");
    expect(data.writes[0].value).not.toHaveProperty("notes");
  });

  it("excluye la propia ficha cuando cambia el RIF y confirma que el UPDATE afectó una fila", async () => {
    const rows = [supplier("a", "PRV-0001", { tax_id: "A-3" }), supplier("b", "PRV-0002")];
    const changed = fixture(rows);
    await expect(updateSupplier("a", input)).resolves.toMatchObject({ fieldErrors: { taxId: expect.stringMatching(/PRV-0002/) } });
    expect(changed.reads[1].excludes).toContainEqual(["id", "a"]);
    expect(changed.writes).toEqual([]);

    const gone = fixture(rows, { noUpdate: true });
    await expect(updateSupplier("a", { ...input, taxId: "otro identificador" })).resolves.toMatchObject({ error: expect.any(String) });
    expect(gone.writes).toHaveLength(1);
    expect(gone.writes[0].value).toMatchObject({ tax_id: "otro identificador" });
    expect(io.revalidate).not.toHaveBeenCalled();
  });

  it("conserva el permiso de Tesorería y deniega tipo CN en altas nacionales, cuenta ajena y edición ajena", async () => {
    const forbidden = fixture();
    io.guard.mockResolvedValueOnce("No autorizado.");
    await expect(createSupplier(input)).resolves.toEqual({ error: "No autorizado." });
    expect(forbidden.rpc).not.toHaveBeenCalled();

    await expect(createSupplier({ ...input, type: "proveedor_cn" })).resolves.toMatchObject({ error: expect.stringMatching(/tipo/) });
    await expect(createSupplier({ ...input, defaultExpenseAccountId: "acct-b" })).resolves.toMatchObject({ error: expect.stringMatching(/cuenta de gasto/) });
    expect(forbidden.writes).toEqual([]);

    const foreign = fixture([supplier("ajeno", "PRV-0010", { tenant_id: "tenant-b" })]);
    await expect(updateSupplier("ajeno", input)).resolves.toMatchObject({ error: expect.stringMatching(/organización/) });
    expect(foreign.writes).toEqual([]);
  });
});
