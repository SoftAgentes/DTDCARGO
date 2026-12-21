// @vitest-environment node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { pgliteLimpio } from "@/vitest/pglite-limpio";
import { describe, expect, it } from "vitest";

const sqlRoot = new URL("../../../../supabase/", import.meta.url);
const read = (name: string) => readFileSync(new URL(name, sqlRoot), "utf8");
const id = (label: string) => createHash("md5").update("0468-synthetic-" + label).digest("hex");

function section(sql: string, start: string, end: string): string {
  const first = sql.indexOf(start);
  const last = sql.indexOf(end, first + start.length);
  if (first < 0 || last < 0) throw new Error("No se encontró el fragmento SQL de " + start);
  return sql.slice(first, last);
}

function paymentFunction(sql: string, name: string): string {
  const start = new RegExp("^create(?: or replace)? function public\\." + name + "\\(", "m").exec(sql);
  if (!start) throw new Error("No se encontró la función " + name);
  return section(sql.slice(start.index), start[0], "\n$function$;") + "\n$function$;";
}

async function fixture() {
  const db = await pgliteLimpio({ pgcrypto });
  try {
    const baseline = read("tests/0468_pago_proveedor_atomico.test.sql");
    const seed = section(baseline, "begin;", "create temporary table baseline_policies").replace(
      /^\\ir \.\.\/(migrations\/[^ \r\n]+)$/gm,
      (_line, migration: string) => read(migration),
    );
    await db.exec(seed + "\ncommit;");
    await db.exec("begin;\n" + read("migrations/0468_pago_proveedor_atomico.sql") + "\ncommit;");

    // Se reutiliza el cuerpo vigente sin ejecutar las secciones ajenas de 0533.
    await db.exec(paymentFunction(read("migrations/0533_fechas_caracas_operaciones.sql"), "register_supplier_payment_order"));
    await db.exec(section(read("migrations/0510_rls_escritura_accounts.sql"), 'drop policy "accounts by tenant" on public.accounts;', "do $postflight$"));
    const permissions = read("migrations/0470_rls_escritura_cobros_proveedores.sql");
    await db.exec(section(permissions, 'drop policy "supplier_bills by tenant"', "-- ── Envolturas"));
    const money = read("migrations/0528_rls_lectura_dinero_y_gastos.sql");
    await db.exec(section(money, "create or replace function public.studio_can_read_money()", "-- ── journal_entries"));
    await db.exec(section(money, "drop policy supplier_payments_team_select", "-- ── Reclamos"));
    await db.exec(section(read("migrations/0351_operario_rpc_exige_rol.sql"),
      "create or replace function public.assert_studio_role(", "-- ── 1/4"));
    await db.exec(paymentFunction(permissions, "void_supplier_payment_with_audit_reason"));

    await db.query("update public.accounts set is_postable = false where id = $1", [id("cash-A")]);
    await db.query(
      "insert into public.accounts (tenant_id, code, name, type, is_postable, qbo_type) values ($1, '1.9.9', 'Banco ficticio', 'A', true, 'Bank')",
      [id("tenant-A")],
    );
    await db.query(
      "insert into public.accounts (tenant_id, code, name, type, is_postable) values ($1, '1.1.1.75', 'Caja ficticia', 'A', true)",
      [id("tenant-A")],
    );
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}
type Database = Awaited<ReturnType<typeof fixture>>;

async function become(db: Database, label: string) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id(label)]);
  await db.exec("set role authenticated");
}

function applyGuard(db: Database) {
  return db.exec("begin;\n" + read("migrations/0582_cuenta_pagadora_orden_proveedor.sql") + "\ncommit;");
}

function register(db: Database, accountId: string) {
  return db.query<{ result: { payment_code: string } }>(
    "select public.register_supplier_payment_order($1, 10, $2, 'transferencia', date '2026-12-01', null, null) as result",
    [id("bill-open"), accountId],
  );
}

async function openBill(db: Database) {
  const result = await db.query(
    "select status, paid_amount::text, (select count(*)::int from public.supplier_payments where bill_id = b.id) as payments"
      + " from public.supplier_bills b where id = $1",
    [id("bill-open")],
  );
  return result.rows[0];
}

async function findCash(db: Database, code: string): Promise<string> {
  const result = await db.query<{ id: string }>(
    "select id from public.accounts where tenant_id = $1 and code = $2",
    [id("tenant-A"), code],
  );
  return result.rows[0].id;
}

describe("SDD-0489 · cuenta de caja o banco en el pago a proveedores", () => {
  it("0533 acepta una cuenta de gasto sin la guarda, y 0582 protege los pagos sin alterar el histórico", async () => {
    const db = await fixture();
    try {
      await db.exec("begin;");
      await become(db, "accounting-A");
      await register(db, id("expense-A"));
      expect(await openBill(db)).toEqual({ status: "parcial", paid_amount: "10.00", payments: 1 });
      await db.exec("rollback; reset role;");
      await applyGuard(db);
      const bankAccount = await findCash(db, "1.9.9");
      const cashAccount = await findCash(db, "1.1.1.75");
      const invalidAccounts = [id("cash-B"), id("cash-A"), id("expense-A"), id("inexistente")];

      await become(db, "accounting-A");
      for (const invalidAccount of invalidAccounts) {
        await expect(register(db, invalidAccount)).rejects.toMatchObject({
          code: "22023", message: "PAYMENT_CASH_ACCOUNT",
        });
      }
      await expect(db.query(
        "insert into public.supplier_payments (tenant_id, payment_code, bill_id, supplier_id, supplier_name, amount, cash_account_id)"
        + " select tenant_id, 'OP-DIRECTA', id, supplier_id, supplier_name, 10, $2 from public.supplier_bills where id = $1",
        [id("bill-open"), id("expense-A")],
      )).rejects.toMatchObject({ code: "22023", message: "PAYMENT_CASH_ACCOUNT" });
      await expect(db.query("update public.supplier_payments set cash_account_id = $2 where id = $1", [
        id("pay-reapply"), id("cash-B"),
      ])).rejects.toMatchObject({ code: "22023", message: "PAYMENT_CASH_ACCOUNT" });
      expect(await openBill(db)).toEqual({ status: "pendiente", paid_amount: "0.00", payments: 0 });

      await expect(register(db, bankAccount)).resolves.toMatchObject({ rows: [{ result: { payment_code: expect.any(String) } }] });
      await become(db, "admin-A");
      await register(db, cashAccount);
      expect(await openBill(db)).toEqual({ status: "parcial", paid_amount: "20.00", payments: 2 });

      const history = await db.query(
        "select cash_account_id::text = $2::uuid::text as historical, deleted_at is null as active"
        + " from public.supplier_payments where id = $1",
        [id("pay-reapply"), id("cash-A")],
      );
      expect(history.rows).toEqual([{ historical: true, active: true }]);
      const reversal = await db.query(
        "select public.void_supplier_payment_order($1, 'Corrección ficticia de prueba') as result",
        [id("pay-reapply")],
      );
      expect(reversal.rows).toMatchObject([{ result: { paid_amount: 0, status: "pendiente" } }]);
      const voided = await db.query("select deleted_at is not null as voided from public.supplier_payments where id = $1",
        [id("pay-reapply")]);
      expect(voided.rows).toEqual([{ voided: true }]);

      await become(db, "commercial-A");
      await expect(register(db, bankAccount)).rejects.toMatchObject({
        code: "42501", message: "PAYMENT_FORBIDDEN",
      });
    } finally {
      await db.close();
    }
  }, 240_000);
});
