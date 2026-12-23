import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ledgerForAccount } from "../journal-queries";

type Row = Record<string, unknown>;
type Consulta = { table: string; method: string; col: string; value: unknown };

function stub(
  tables: Record<string, Row[]>,
  opts: { onQuery?: (c: Consulta) => void; serverCap?: number } = {},
): SupabaseClient {
  const entries = tables.journal_entries ?? [];
  const entryById = new Map(entries.map((e) => [String(e.id), e]));
  const valor = (row: Row, col: string): unknown => {
    if (col.startsWith("journal_entries.")) {
      const k = col.slice("journal_entries.".length);
      return entryById.get(String(row.entry_id))?.[k];
    }
    return row[col];
  };
  return {
    from(table: string) {
      let rows = [...(tables[table] ?? [])];
      let embedded: string[] | null = null;
      let top: string[] = [];
      const chain: Record<string, unknown> = {
        select(sel: string) {
          const m = sel.match(/journal_entries!inner\s*\(([^)]*)\)/);
          embedded = m ? m[1].split(",").map((s) => s.trim()).filter(Boolean) : null;
          top = sel
            .replace(/,\s*journal_entries!inner\s*\([^)]*\)/, "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          return chain;
        },
        eq(col: string, val: unknown) {
          opts.onQuery?.({ table, method: "eq", col, value: val });
          rows = rows.filter((r) => valor(r, col) === val);
          return chain;
        },
        in(col: string, vals: unknown[]) {
          opts.onQuery?.({ table, method: "in", col, value: vals });
          const set = new Set(vals);
          rows = rows.filter((r) => set.has(valor(r, col)));
          return chain;
        },
        is(col: string, val: unknown) {
          opts.onQuery?.({ table, method: "is", col, value: val });
          rows = rows.filter((r) =>
            val === null ? (valor(r, col) ?? null) === null : valor(r, col) === val,
          );
          return chain;
        },
        lte(col: string, val: string) {
          opts.onQuery?.({ table, method: "lte", col, value: val });
          rows = rows.filter((r) => String(valor(r, col) ?? "") <= val);
          return chain;
        },
        order() {
          return chain;
        },
        limit() {
          return chain;
        },
        range(desde: number, hasta: number) {
          const pedidas = hasta - desde + 1;
          const size = Math.min(pedidas, opts.serverCap ?? pedidas);
          const page = rows.slice(desde, desde + Math.max(0, size)).map((r) => {
            if (embedded && table === "journal_lines") {
              const out: Row = {};
              for (const c of top) out[c] = r[c] ?? null;
              const entry = entryById.get(String(r.entry_id));
              if (!entry) {
                out.journal_entries = null;
              } else {
                const emb: Row = {};
                for (const c of embedded) emb[c] = entry[c] ?? null;
                out.journal_entries = emb;
              }
              return out;
            }
            const out: Row = {};
            const cols = top.length > 0 ? top : Object.keys(r);
            for (const c of cols) out[c] = r[c] ?? null;
            return out;
          });
          return Promise.resolve({ data: page, error: null });
        },
        maybeSingle() {
          const first = rows[0] ?? null;
          if (!first) return Promise.resolve({ data: null, error: null });
          const out: Row = {};
          for (const c of top) out[c] = first[c] ?? null;
          return Promise.resolve({ data: out, error: null });
        },
      };
      return chain;
    },
  } as unknown as SupabaseClient;
}

const CUENTA: Row = {
  id: "a111",
  tenant_id: "t",
  code: "1.1.1",
  name: "Caja",
  type: "A",
  parent_id: null,
  qbo_type: null,
  subtype: null,
  is_postable: true,
  notes: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

function base() {
  const entries: Row[] = [
    {
      id: "e0",
      entry_code: "A-2026-0000",
      entry_date: "2026-02-20",
      memo: "Saldo inicial",
      status: "asentado",
      deleted_at: null,
      source: "manual",
    },
    {
      id: "e2",
      entry_code: "A-2026-0002",
      entry_date: "2026-03-10",
      memo: "Cobro",
      status: "asentado",
      deleted_at: null,
      source: "receipt",
    },
    {
      id: "e-sub",
      entry_code: "A-2026-0003",
      entry_date: "2026-03-20",
      memo: "Subcuenta",
      status: "asentado",
      deleted_at: null,
      source: "manual",
    },
    {
      id: "e4",
      entry_code: "A-2026-0004",
      entry_date: "2026-04-01",
      memo: "Abril",
      status: "asentado",
      deleted_at: null,
      source: "manual",
    },
  ];
  const lines: Row[] = [
    { id: "l0", entry_id: "e0", account_id: "a111", debit: 500, credit: 0, line_memo: "Inicial" },
    { id: "l1", entry_id: "e2", account_id: "a111", debit: 600, credit: 0, line_memo: "Cobro" },
    { id: "l2", entry_id: "e-sub", account_id: "a1111", debit: 50, credit: 0, line_memo: "Sub" },
    { id: "l3", entry_id: "e4", account_id: "a111", debit: 25, credit: 0, line_memo: "Abril" },
    { id: "l4", entry_id: "e2", account_id: "a112", debit: 0, credit: 600, line_memo: "Clientes" },
  ];
  return { accounts: [CUENTA], journal_entries: entries, journal_lines: lines };
}

describe("SDD-0750 · ledgerForAccount con rango y subcuentas", () => {
  it("sin opciones conserva el comportamiento de Contabilidad (solo la cuenta, todos los asientos)", async () => {
    const consultas: Consulta[] = [];
    const supabase = stub(base(), { onQuery: (c) => consultas.push(c) });
    const ledger = await ledgerForAccount(supabase, "a111");
    expect(ledger).not.toBeNull();
    expect(ledger!.account.code).toBe("1.1.1");
    expect(ledger!.movements.map((m) => [m.entry_id, m.debit, m.running])).toEqual([
      ["e0", 500, 500],
      ["e2", 600, 1100],
      ["e4", 25, 1125],
    ]);
    expect(consultas).toContainEqual({
      table: "journal_lines",
      method: "eq",
      col: "account_id",
      value: "a111",
    });
    expect(consultas.some((c) => c.method === "lte")).toBe(false);
  });

  it("con hasta y cuentaIds lee solo hasta la fecha, incluye subcuentas y expone line_id/source", async () => {
    const consultas: Consulta[] = [];
    const supabase = stub(base(), { onQuery: (c) => consultas.push(c) });
    const ledger = await ledgerForAccount(supabase, "a111", {
      hasta: "2026-03-31",
      cuentaIds: ["a111", "a1111"],
    });
    expect(ledger!.movements.map((m) => [m.entry_id, m.account_id, m.debit])).toEqual([
      ["e0", "a111", 500],
      ["e2", "a111", 600],
      ["e-sub", "a1111", 50],
    ]);
    expect(ledger!.movements[2]).toMatchObject({
      line_id: "l2",
      source: "manual",
      deleted_at: null,
    });
    expect(consultas).toContainEqual({
      table: "journal_lines",
      method: "in",
      col: "account_id",
      value: ["a111", "a1111"],
    });
    expect(consultas).toContainEqual({
      table: "journal_lines",
      method: "lte",
      col: "journal_entries.entry_date",
      value: "2026-03-31",
    });
  });

  it("falla en voz alta si el mayor supera el tope de lectura", async () => {
    const tables = base();
    for (let n = 0; n < 61; n += 1) {
      const id = `cap-${String(n).padStart(3, "0")}`;
      tables.journal_entries.push({
        id,
        entry_code: `A-2026-${id}`,
        entry_date: "2026-03-02",
        memo: null,
        status: "asentado",
        deleted_at: null,
        source: "manual",
      });
      tables.journal_lines.push({
        id: `${id}-l`,
        entry_id: id,
        account_id: "a111",
        debit: 1,
        credit: 0,
        line_memo: null,
      });
    }
    const supabase = stub(tables, { serverCap: 1 });
    await expect(ledgerForAccount(supabase, "a111")).rejects.toThrow(
      /El libro mayor de esta cuenta supera el tope de lectura; el saldo no se puede calcular completo\./,
    );
  });

  it("devuelve null si la cuenta no existe", async () => {
    const supabase = stub({ ...base(), accounts: [] });
    expect(await ledgerForAccount(supabase, "no-existe")).toBeNull();
  });
});
