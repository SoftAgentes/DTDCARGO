// @vitest-environment node
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pgliteLimpio } from "@/vitest/pglite-limpio";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const currencyMigration = read("../../../../supabase/migrations/0495_fx_rates_conversor_usd.sql");
const converter = currencyMigration.match(/create function public\.fx_normalizar_moneda\([\s\S]*?\$function\$;[\s\S]*?create function public\.to_usd\([\s\S]*?\$function\$;/)?.[0];
if (!converter) throw new Error("El fixture requiere los conversores canónicos de 0495.");
const auditedBillVoid = read("../../../../supabase/migrations/0470_rls_escritura_cobros_proveedores.sql")
  .match(/create or replace function public\.void_supplier_bill_with_audit_reason\([\s\S]*?\$function\$;/)?.[0];
const auditedJournalVoid = read("../../../../supabase/migrations/0294_audit_d2_human_reasons.sql")
  .match(/create function public\.void_journal_entry_with_audit_reason\([\s\S]*?\$function\$;/)?.[0];
if (!auditedBillVoid || !auditedJournalVoid) throw new Error("Faltan las RPC vigentes de anulación auditada.");
const fixtures = [
  read("./fixtures/recepcion-base.sql"),
  read("./fixtures/causacion-compra-base.sql"),
  read("../../../../supabase/migrations/0577_recepcion_compra_cxp_atomica.sql"),
  read("./fixtures/recepcion-semilla.sql"),
  converter,
  auditedBillVoid,
  auditedJournalVoid,
  read("../../../../supabase/migrations/0579_causacion_anulacion_compra_cxp.sql"),
];

type Result = { outcome: string; entry_id?: string; reason?: string; bill_id: string; purchase_order_id: string };
let db: PGlite;
let billId: string;

async function actor(user = "contabilidad", tenant = "tenant-a", edit = true) {
  await db.exec("set role authenticated");
  await db.query(`select set_config('fixture.user', fixture_id($1)::text, false),
    set_config('fixture.tenant', fixture_id($2)::text, false),
    set_config('fixture.edit_orders', $3, false)`, [user, tenant, edit ? "on" : "off"]);
}

async function post(order = "orden", bill = billId) {
  const { rows } = await db.query<{ result: Result }>(
    "select post_purchase_order_bill(fixture_id($1), $2::uuid) as result", [order, bill],
  );
  return rows[0].result;
}

async function snapshot() {
  const { rows } = await db.query(`select
      (select count(*)::int from journal_entries where bill_id = $1::uuid) as headers,
      (select count(*)::int from journal_lines l join journal_entries j on j.id = l.entry_id where j.bill_id = $1::uuid) as lines,
      (select journal_entry_id from supplier_bills where id = $1::uuid) as pointer`, [billId]);
  return rows[0];
}

async function postingState() {
  const { rows } = await db.query<{ result: string }>(
    "select purchase_bill_posting_state(b) result from supplier_bills b where b.id = $1::uuid", [billId],
  );
  return rows[0].result;
}

async function voidBill() {
  const { rows } = await db.query<{ result: boolean }>(
    "select void_purchase_order_bill_with_audit_reason($1::uuid, 'Motivo ficticio de anulación') result", [billId],
  );
  return rows[0].result;
}

async function withOwner(sql: string) {
  await db.exec("reset role");
  await db.exec(sql);
  await actor();
}

async function alterPersistedBill(set: string) {
  // Simula datos inconsistentes de una carga antigua, fuera de las guardas 0577.
  await withOwner(`begin;
    alter table supplier_bills disable trigger protect_purchase_bill_origin;
    alter table supplier_bills disable trigger void_purchase_bill_journal;
    alter table supplier_bills disable trigger check_purchase_bill_pointer;
    update supplier_bills set ${set} where purchase_order_id = fixture_id('orden');
    alter table supplier_bills enable trigger void_purchase_bill_journal;
    alter table supplier_bills enable trigger check_purchase_bill_pointer;
    alter table supplier_bills enable trigger protect_purchase_bill_origin;
    commit;`);
}

beforeEach(async () => {
  db = await pgliteLimpio();
  for (const fixture of fixtures) await db.exec(`begin;\n${fixture}\ncommit;`);
  await db.exec(`insert into accounts values (fixture_id('control'), fixture_id('tenant-a'), '2.1.1', null, true)`);
  await actor();
  const { rows } = await db.query<{ bill_id: string }>(`select
    receive_purchase_order_and_create_bill(fixture_id('orden'), fixture_id('prv'), fixture_id('costo'))->>'bill_id' as bill_id`);
  billId = rows[0].bill_id;
}, 30_000);

afterEach(async () => { await db?.close(); });

describe("causación recuperable de la CxP de Compras", () => {
  it("recupera el mismo asiento después de una respuesta descartada", async () => {
    expect(await postingState()).toBe("pending");
    const first = await post();
    expect(first.outcome).toBe("posted");
    expect(await post()).toEqual({ ...first, outcome: "already_posted" });
    expect(await snapshot()).toEqual({ headers: 1, lines: 2, pointer: first.entry_id });
    expect(await postingState()).toBe("linked");
    const { rows } = await db.query(`select a.code, l.debit::text, l.credit::text,
      j.entry_date = b.issue_date as fecha_persistida
      from journal_entries j join journal_lines l on l.entry_id = j.id
      join supplier_bills b on b.id = j.bill_id join accounts a on a.id = l.account_id
      where j.id = $1::uuid order by a.code`, [first.entry_id]);
    expect(rows).toEqual([
      { code: "2.1.1", debit: "0.00", credit: "42.00", fecha_persistida: true },
      { code: "5.1", debit: "42.00", credit: "0.00", fecha_persistida: true },
    ]);
  });

  it("revierte cabecera y puntero si falla una línea, y permite recuperar la obligación", async () => {
    await db.exec("select set_config('fixture.fail_credit_line', 'on', false)");
    await expect(post()).rejects.toMatchObject({ message: "FALLO_DE_LINEA_FICTICIO" });
    expect(await snapshot()).toEqual({ headers: 0, lines: 0, pointer: null });
    await db.exec("select set_config('fixture.fail_credit_line', 'off', false)");
    expect((await post()).outcome).toBe("posted");
  });

  it("restaura un puntero vacío solo si el asiento previo coincide y admite relectura en período cerrado", async () => {
    const first = await post();
    await withOwner(`alter table supplier_bills disable trigger check_purchase_bill_pointer;
      update supplier_bills set journal_entry_id = null where purchase_order_id = fixture_id('orden');
      alter table supplier_bills enable trigger check_purchase_bill_pointer;
      insert into accounting_settings values (fixture_id('tenant-a'), date '9999-12-30');`);
    expect(await postingState()).toBe("review");
    expect(await post()).toEqual({ ...first, outcome: "already_posted" });
    expect(await snapshot()).toEqual({ headers: 1, lines: 2, pointer: first.entry_id });
  });

  it("bloquea una cabecera directa sin líneas y distingue una cabecera previa para revisión", async () => {
    const direct = `insert into journal_entries (tenant_id, entry_code, entry_date, status, source, bill_id, posted_at)
      select tenant_id, next_entry_code(tenant_id), issue_date, 'asentado', 'supplier_bill', id, now()
      from supplier_bills where purchase_order_id = fixture_id('orden')`;
    await expect(db.exec(direct)).rejects.toMatchObject({ message: "PO_BILL_JOURNAL_INCOMPLETE" });
    expect(await snapshot()).toEqual({ headers: 0, lines: 0, pointer: null });
    await withOwner(`alter table journal_entries disable trigger check_purchase_bill_journal;
      ${direct};
      alter table journal_entries enable trigger check_purchase_bill_journal;`);
    expect(await postingState()).toBe("review");
    expect(await post()).toMatchObject({ outcome: "pending", reason: "existing_requires_review" });
    expect(await snapshot()).toEqual({ headers: 1, lines: 0, pointer: null });
    await expect(voidBill()).rejects.toMatchObject({ message: "PO_BILL_VOID_REVIEW" });
    await expect(db.exec(`insert into journal_lines (entry_id, account_id, debit, credit)
      select id, fixture_id('costo'), 1, 0 from journal_entries where bill_id is not null`))
      .rejects.toMatchObject({ message: "PO_BILL_JOURNAL_INCOMPLETE" });
    await expect(db.exec(direct)).rejects.toMatchObject({ message: "PO_BILL_JOURNAL_ORIGIN_CONFLICT" });
  });

  it("conserva un puntero contradictorio para revisión y no crea otro asiento", async () => {
    await withOwner(`insert into journal_entries (id, tenant_id, entry_code, entry_date, status, source)
      values (fixture_id('causacion-ajena'), fixture_id('tenant-b'), 'A-2026-0100', current_date, 'asentado', 'supplier_bill');
      alter table supplier_bills disable trigger check_purchase_bill_pointer;
      update supplier_bills set journal_entry_id = fixture_id('causacion-ajena') where purchase_order_id = fixture_id('orden');
      alter table supplier_bills enable trigger check_purchase_bill_pointer;`);
    expect(await postingState()).toBe("review");
    expect(await post()).toMatchObject({ outcome: "pending", reason: "existing_requires_review" });
    const { rows } = await db.query<{ id: string }>("select fixture_id('causacion-ajena') as id");
    expect(await snapshot()).toEqual({ headers: 0, lines: 0, pointer: rows[0].id });
  });

  it("protege cabecera, líneas y puntero confirmados contra escrituras directas", async () => {
    const first = await post();
    await expect(db.exec("update journal_entries set memo = 'Cambio directo' where bill_id is not null"))
      .rejects.toMatchObject({ message: "PO_BILL_JOURNAL_ORIGIN_IMMUTABLE" });
    await expect(db.exec("update journal_entries set status = 'anulado' where bill_id is not null"))
      .rejects.toMatchObject({ message: "PO_BILL_JOURNAL_INCOMPLETE" });
    await expect(db.exec(`insert into journal_lines (entry_id, account_id, debit, credit)
      select id, fixture_id('costo'), 1, 0 from journal_entries where bill_id is not null`))
      .rejects.toMatchObject({ message: "PO_BILL_JOURNAL_LINES_IMMUTABLE" });
    await expect(db.exec("update supplier_bills set journal_entry_id = null where purchase_order_id is not null"))
      .rejects.toMatchObject({ message: "PO_BILL_JOURNAL_INCOMPLETE" });
    expect(await postingState()).toBe("linked");
    expect(await snapshot()).toEqual({ headers: 1, lines: 2, pointer: first.entry_id });
  });

  it("anula la CxP y su asiento en la misma operación y conserva el puntero", async () => {
    const first = await post();
    expect(await voidBill()).toBe(true);
    expect(await voidBill()).toBe(false);
    expect(await post()).toMatchObject({ outcome: "pending", reason: "bill_not_postable" });
    expect(await snapshot()).toEqual({ headers: 1, lines: 2, pointer: first.entry_id });
    const { rows } = await db.query(`select j.status as asiento, b.status as cxp
      from supplier_bills b join journal_entries j on j.id = b.journal_entry_id where b.id = $1::uuid`, [billId]);
    expect(rows).toEqual([{ asiento: "anulado", cxp: "anulada" }]);
  });

  it("revierte la anulación de Compras si falla el cambio del asiento", async () => {
    const first = await post();
    await withOwner(`create function fixture_reject_entry_void() returns trigger language plpgsql as $$
      begin
        if new.status = 'anulado' then raise exception 'FALLO_DE_ANULACION_FICTICIO' using errcode = '23514'; end if;
        return new;
      end $$;
      create trigger fixture_reject_entry_void before update on journal_entries
      for each row execute function fixture_reject_entry_void();`);
    await expect(voidBill()).rejects.toMatchObject({ message: "FALLO_DE_ANULACION_FICTICIO" });
    expect(await post()).toEqual({ ...first, outcome: "already_posted" });
    expect(await postingState()).toBe("linked");
    expect(await snapshot()).toEqual({ headers: 1, lines: 2, pointer: first.entry_id });
  });

  it("conserva una CxP anulada antes de causar y rechaza anular desde otro tenant o rol", async () => {
    await actor("comercial");
    await expect(voidBill()).rejects.toMatchObject({ code: "42501" });
    await withOwner("insert into user_tenants values (fixture_id('otro-contador'), fixture_id('tenant-b'), 'accounting', null)");
    await actor("otro-contador", "tenant-b");
    expect(await voidBill()).toBe(false);
    await actor();
    expect(await voidBill()).toBe(true);
    expect(await post()).toMatchObject({ outcome: "pending", reason: "bill_not_postable" });
    expect(await snapshot()).toEqual({ headers: 0, lines: 0, pointer: null });
  });

  it.each([
    ["total_amount = 0", "invalid_amount"],
    ["total_amount = 43", "invalid_amount"],
    ["total_amount = 'NaN'", "invalid_amount"],
    ["currency = 'CNY', fx_rate = null", "invalid_rate"],
    ["currency = 'CNY', fx_rate = 'NaN'", "invalid_rate"],
    ["currency = 'EUR'", "invalid_amount"],
    ["issue_date = 'infinity'", "invalid_issue_date"],
    ["expense_account_id = fixture_id('costo-ajeno')", "missing_accounts"],
    ["expense_account_id = fixture_id('costo-inactivo')", "missing_accounts"],
    ["status = 'anulada'", "bill_not_postable"],
    ["deleted_at = now()", "bill_not_postable"],
  ])("deja pendiente cuando %s", async (set, reason) => {
    await alterPersistedBill(set);
    expect(await post()).toMatchObject({ outcome: "pending", reason });
    expect(await snapshot()).toEqual({ headers: 0, lines: 0, pointer: null });
  });

  it("calcula un equivalente consistente con la tasa persistida de 0495", async () => {
    await alterPersistedBill("total_amount = 294, currency = 'CNY', fx_rate = 7");
    expect(await post()).toMatchObject({ outcome: "posted" });
    const { rows } = await db.query("select sum(debit)::text as total from journal_lines");
    expect(rows).toEqual([{ total: "42.00" }]);
  });

  it("espera si falta la cuenta de control postable o la fecha cae en el cierre", async () => {
    await withOwner("update accounts set is_postable = false where id = fixture_id('control')");
    expect(await post()).toMatchObject({ outcome: "pending", reason: "missing_accounts" });
    await withOwner(`update accounts set is_postable = true where id = fixture_id('control');
      insert into accounting_settings select tenant_id, issue_date from supplier_bills where id = '${billId}';`);
    expect(await post()).toMatchObject({ outcome: "pending", reason: "period_closed" });
    expect(await snapshot()).toEqual({ headers: 0, lines: 0, pointer: null });
  });

  it.each([["parcial", 1], ["pagada", 42]])("conserva el pago persistido en estado %s al causar", async (status, paid) => {
    await withOwner(`update supplier_bills set status = '${status}', paid_amount = ${paid} where id = '${billId}'::uuid`);
    expect(await voidBill()).toBe(false);
    expect(await post()).toMatchObject({ outcome: "posted" });
    const { rows } = await db.query(
      "select status, paid_amount::int as paid from supplier_bills where id = $1::uuid", [billId],
    );
    expect(rows).toEqual([{ status, paid }]);
  });

  it("rechaza solo-lectura, otro rol, sesión suspendida, tenant ajeno y CxP manual", async () => {
    for (const [user, edit] of [["contabilidad", false], ["comercial", true], ["suspendido", true]] as const) {
      await actor(user, "tenant-a", edit);
      await expect(post()).rejects.toMatchObject({ code: "42501" });
    }
    await withOwner("insert into user_tenants values (fixture_id('otro-contador'), fixture_id('tenant-b'), 'accounting', null)");
    await actor("otro-contador", "tenant-b");
    await expect(post()).rejects.toMatchObject({ code: "PT404" });
    await actor();
    const { rows } = await db.query<{ id: string }>("select fixture_id('cxp-manual') as id");
    await expect(post("orden-legada-vinculada", rows[0].id)).rejects.toMatchObject({ code: "PT404" });
    expect(await snapshot()).toEqual({ headers: 0, lines: 0, pointer: null });
  });

  it("la pausa de recepción bloquea el posteo y deja intacta la causación manual nominal", async () => {
    await withOwner(read("./fixtures/recepcion-corte-pausar.sql"));
    await expect(post()).rejects.toMatchObject({ code: "42501" });
    await db.exec(`
      insert into journal_entries (tenant_id, entry_code, entry_date, status, source, bill_id, posted_at)
      select tenant_id, next_entry_code(tenant_id), issue_date, 'asentado', 'supplier_bill', id, now()
      from supplier_bills where id = fixture_id('cxp-manual');
      insert into journal_lines (entry_id, account_id, debit, credit)
      select j.id, fixture_id('costo'), 42, 0 from journal_entries j where j.bill_id = fixture_id('cxp-manual')
      union all select j.id, fixture_id('control'), 0, 42 from journal_entries j where j.bill_id = fixture_id('cxp-manual');
      update supplier_bills b set journal_entry_id = j.id from journal_entries j where b.id = fixture_id('cxp-manual') and j.bill_id = b.id;
    `);
    const manual = await db.query("select void_supplier_bill_with_audit_reason(fixture_id('cxp-manual'), 'Motivo manual ficticio') as changed");
    expect(manual.rows).toEqual([{ changed: true }]);
    const manualEntry = await db.query("select status from journal_entries where bill_id = fixture_id('cxp-manual')");
    expect(manualEntry.rows).toEqual([{ status: "asentado" }]);
    expect(await snapshot()).toEqual({ headers: 0, lines: 0, pointer: null });
    await withOwner(read("./fixtures/recepcion-corte-activar.sql"));
    expect((await post()).outcome).toBe("posted");
  });
});
