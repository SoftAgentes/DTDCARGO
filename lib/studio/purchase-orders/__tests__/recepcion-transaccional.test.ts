// @vitest-environment node
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { pgliteLimpio } from "@/vitest/pglite-limpio";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const sql = [
  "./fixtures/recepcion-base.sql",
  "../../../../supabase/migrations/0577_recepcion_compra_cxp_atomica.sql",
  "./fixtures/recepcion-semilla.sql",
].map((file) => readFileSync(new URL(file, import.meta.url), "utf8"));
const pause = readFileSync(new URL("./fixtures/recepcion-corte-pausar.sql", import.meta.url), "utf8");
const activate = readFileSync(new URL("./fixtures/recepcion-corte-activar.sql", import.meta.url), "utf8");

type Receipt = {
  result: "created" | "already_linked";
  purchase_order_id: string;
  bill_id: string;
  bill_code: string;
};

let db: PGlite;

beforeEach(async () => {
  db = await pgliteLimpio();
  for (const fixture of sql) await db.exec(`begin;\n${fixture}\ncommit;`);
  await db.exec(`
    set role authenticated;
    select set_config('fixture.user', fixture_id('contabilidad')::text, false);
    select set_config('fixture.tenant', fixture_id('tenant-a')::text, false);
    select set_config('fixture.edit_orders', 'on', false);
  `);
}, 30_000);

afterEach(async () => {
  await db?.close();
});

async function receive(order = "orden", supplier = "prv", account = "costo", dueDate: string | null = null) {
  const { rows } = await db.query<{ receipt: Receipt }>(`
    select receive_purchase_order_and_create_bill(
      fixture_id($1), fixture_id($2), fixture_id($3), $4::date
    ) as receipt
  `, [order, supplier, account, dueDate]);
  return rows[0].receipt;
}

async function orderState(order = "orden") {
  const { rows } = await db.query<{ status: string; bill_id: string | null }>(`
    select status, bill_id from purchase_orders where id = fixture_id($1)
  `, [order]);
  return rows[0];
}

async function bills() {
  const { rows } = await db.query<{
    id: string;
    purchase_order_id: string | null;
    chose_by_id: boolean;
    currency: string;
    reference: string | null;
    concept: string | null;
    notes: string | null;
    due_on_issue: boolean;
  }>(`
    select id, purchase_order_id, supplier_id = fixture_id('homonimo') as chose_by_id,
      currency, reference, concept, notes, issue_date = due_date as due_on_issue
    from supplier_bills order by purchase_order_id nulls first
  `);
  return rows;
}

describe("recepción OC→CxP en PostgreSQL embebido", () => {
  it("conserva el backlog y pausa o reanuda el escritor de órdenes nuevas sin duplicar la CxP", async () => {
    await db.exec("reset role");
    await expect(db.exec(activate)).rejects.toMatchObject({ message: "PO_BILL_ACTIVATION_REQUIRES_PAUSE" });
    await db.exec("rollback");
    await db.exec(`
      insert into purchase_orders (id, tenant_id, purchase_order_code, status, total_cost_usd)
      values (fixture_id('antes-corte'), fixture_id('tenant-a'), 'CA0011', 'confirmada', 42);
    `);
    await db.exec(pause);
    await db.exec(activate);
    await db.exec(`
      insert into purchase_orders (id, tenant_id, purchase_order_code, status, total_cost_usd)
      values (fixture_id('despues-corte'), fixture_id('tenant-a'), 'CA0012', 'confirmada', 42);
      set role authenticated;
    `);
    await expect(receive("antes-corte")).rejects.toMatchObject({ message: "PO_BILL_LEGACY_REVIEW" });
    const created = await receive("despues-corte");
    expect(created.result).toBe("created");

    await db.exec("reset role");
    await db.exec(pause);
    await db.exec("set role authenticated");
    await expect(receive("despues-corte")).rejects.toMatchObject({ code: "42501" });

    await db.exec("reset role");
    await db.exec(activate);
    await db.exec("set role authenticated");
    expect(await receive("despues-corte")).toEqual({ ...created, result: "already_linked" });
    expect(await orderState("despues-corte")).toEqual({ status: "facturada", bill_id: created.bill_id });
    expect(await bills()).toHaveLength(2);
  });

  it("confirma la orden y devuelve el mismo ID al reintentar en otra transacción", async () => {
    const first = await receive("orden", "homonimo");
    expect(first).toMatchObject({ result: "created", bill_id: expect.any(String), bill_code: expect.any(String) });
    expect(await receive("orden", "homonimo")).toEqual({ ...first, result: "already_linked" });
    expect(await orderState()).toEqual({ status: "facturada", bill_id: first.bill_id });
    expect(await bills()).toEqual([
      expect.objectContaining({ purchase_order_id: null, reference: "CA0001", chose_by_id: false }),
      {
        id: first.bill_id,
        purchase_order_id: first.purchase_order_id,
        chose_by_id: true,
        currency: "USD",
        reference: "CA0001",
        concept: "Compra asistida · CA0001",
        notes: "Cuenta por pagar generada al recibir la orden CA0001 (SDD-0071).",
        due_on_issue: true,
      },
    ]);
    await expect(receive()).rejects.toMatchObject({ message: "PO_BILL_CONFLICT" });
    await expect(receive("orden", "homonimo", "costo", "2030-01-01"))
      .rejects.toMatchObject({ message: "PO_BILL_CONFLICT" });
    expect(await bills()).toHaveLength(2);
  });

  it("revierte el INSERT si el UPDATE del vínculo afecta cero filas", async () => {
    await db.exec("select set_config('fixture.reject_link', 'on', false)");
    await expect(receive("orden-confirmada")).rejects.toMatchObject({ message: "PO_BILL_LINK_FAILED" });
    expect(await orderState("orden-confirmada")).toEqual({ status: "confirmada", bill_id: null });
    expect(await bills()).toHaveLength(1);

    await db.exec("select set_config('fixture.reject_link', 'off', false)");
    const receipt = await receive("orden-confirmada", "prv", "costo", "2026-12-15");
    expect(receipt.result).toBe("created");
    expect(await orderState("orden-confirmada")).toEqual({ status: "facturada", bill_id: receipt.bill_id });
    expect(await bills()).toHaveLength(2);
  });

  it.each([
    ["prv-ajeno", "costo", "PO_BILL_SUPPLIER_INVALID"],
    ["prv-archivado", "costo", "PO_BILL_SUPPLIER_INVALID"],
    ["prv", "costo-ajeno", "PO_BILL_ACCOUNT_INVALID"],
    ["prv", "costo-inactivo", "PO_BILL_ACCOUNT_INVALID"],
    ["prv", "banco", "PO_BILL_ACCOUNT_INVALID"],
  ])("rechaza proveedor %s y cuenta %s sin crear una obligación", async (supplier, account, error) => {
    await expect(receive("orden", supplier, account)).rejects.toMatchObject({ message: error });
    expect(await orderState()).toEqual({ status: "recibida", bill_id: null });
    expect(await bills()).toHaveLength(1);
  });

  it("conserva los casos legados para revisión y mantiene el alta manual", async () => {
    for (const order of ["orden-legada", "orden-legada-sin-id", "orden-legada-vinculada"]) {
      await expect(receive(order)).rejects.toMatchObject({ message: "PO_BILL_LEGACY_REVIEW" });
    }
    expect(await orderState("orden-legada-vinculada"))
      .toEqual({ status: "facturada", bill_id: (await bills())[0].id });
    expect(await orderState("orden-legada-sin-id")).toEqual({ status: "facturada", bill_id: null });
    expect(await bills()).toHaveLength(1);

    await db.exec(`
      insert into supplier_bills (tenant_id, bill_code, supplier_id, supplier_name,
        expense_account_id, total_amount, due_date, reference)
      values (fixture_id('tenant-a'), next_bill_code(fixture_id('tenant-a')), fixture_id('prv'),
        'Proveedor sintético', fixture_id('costo'), 42, '2026-12-15', 'CA0001')
    `);
    expect(await bills()).toEqual(Array.from({ length: 2 }, () =>
      expect.objectContaining({ purchase_order_id: null, reference: "CA0001" })));
  });

  it("rechaza otro tenant y exige rol activo y edición de compras", async () => {
    const notFound = { code: "PT404", message: "PO_BILL_ORDER_NOT_FOUND" };
    await expect(receive("orden-ajena")).rejects.toMatchObject(notFound);
    await expect(receive("orden-inexistente")).rejects.toMatchObject(notFound);
    for (const user of ["comercial", "suspendido"]) {
      await db.query("select set_config('fixture.user', fixture_id($1)::text, false)", [user]);
      await expect(receive()).rejects.toMatchObject({ message: "PO_BILL_FORBIDDEN", code: "42501" });
    }
    await db.exec(`
      select set_config('fixture.user', fixture_id('contabilidad')::text, false);
      select set_config('fixture.edit_orders', 'off', false);
    `);
    await expect(receive()).rejects.toMatchObject({ message: "PO_BILL_FORBIDDEN", code: "42501" });
    await expect(db.exec("update purchase_orders set bill_origin_ready = true"))
      .rejects.toMatchObject({ code: "42501" });
    await db.exec("set role anon");
    await expect(receive()).rejects.toMatchObject({ code: "42501" });
  });

  it("la base impide que las escrituras directas dejen un vínculo unilateral", async () => {
    await expect(db.exec(`
      update purchase_orders set status = 'facturada', bill_id = fixture_id('cxp-manual')
      where id = fixture_id('orden')
    `)).rejects.toMatchObject({ code: "23503", constraint: "order_has_matching_bill" });
    await expect(db.exec(`
      insert into supplier_bills (
        tenant_id, purchase_order_id, bill_code, supplier_id, supplier_name,
        expense_account_id, total_amount, due_date
      ) values (
        fixture_id('tenant-a'), fixture_id('orden'), next_bill_code(fixture_id('tenant-a')),
        fixture_id('prv'), 'Proveedor sintético', fixture_id('costo'), 42, '2026-12-15'
      )
    `)).rejects.toMatchObject({ code: "23503", constraint: "bill_has_matching_order" });
    expect(await orderState()).toEqual({ status: "recibida", bill_id: null });
    expect(await bills()).toHaveLength(1);
  });

  it("conserva el origen al anular y rechaza un segundo INSERT o una edición del monto", async () => {
    const first = await receive();
    await expect(db.exec(`
      update purchase_orders set total_cost_usd = 100 where id = fixture_id('orden')
    `)).rejects.toMatchObject({ message: "PO_BILL_IMMUTABLE" });
    await db.query("update supplier_bills set status = 'anulada' where id = $1", [first.bill_id]);
    await expect(receive()).rejects.toMatchObject({ message: "PO_BILL_VOIDED" });
    await expect(db.exec(`
      insert into supplier_bills (
        tenant_id, purchase_order_id, bill_code, supplier_id, supplier_name,
        expense_account_id, total_amount, due_date
      ) values (
        fixture_id('tenant-a'), fixture_id('orden'), next_bill_code(fixture_id('tenant-a')),
        fixture_id('prv'), 'Proveedor sintético', fixture_id('costo'), 42, '2026-12-15'
      )
    `)).rejects.toMatchObject({ code: "23505", constraint: "one_bill_per_purchase_order" });
    expect(await orderState()).toEqual({ status: "facturada", bill_id: first.bill_id });
    expect(await bills()).toHaveLength(2);
  });
});
