// @vitest-environment node
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pgliteLimpio } from "@/vitest/pglite-limpio";
import { montoDeFacturaDesdeUsd } from "@/lib/shared/cobro-en-dolares";
import { sqlDeFixture } from "./fixtures/cobro-manual-fixture";

const FIRMA = "public.registrar_cobro_manual_idempotente(text,uuid,uuid,numeric,text,uuid,text,date,text,text,text,text,text,boolean)";

type Intento = Readonly<{
  requestId: string;
  invoice: string;
  amount: string;
  unit: "USD" | "original";
  cash: string;
  method: string;
  date: string;
  reference: string | null;
  notes: string | null;
  kind: "cliente" | "tercero";
  name: string | null;
  relation: string | null;
  licit: boolean;
}>;

const crearIntento = (cambios: Partial<Omit<Intento, "requestId">> = {}): Intento => Object.freeze({
  requestId: randomUUID(), invoice: "inv-open", amount: "100", unit: "USD", cash: "cash-A",
  method: "transferencia", date: "2026-06-01", reference: "REF-SINTETICA", notes: null,
  kind: "cliente", name: null, relation: null, licit: false, ...cambios,
});

type Recibo = {
  request_id: string;
  receipt_id: string;
  receipt_code: string;
  paid_amount?: number;
  amount?: number;
  cash_account_id?: string;
  fully_paid?: boolean;
  replayed: boolean;
  receipt_state: "active" | "voided" | "unavailable";
};

let db: PGlite;

beforeEach(async () => {
  db = await pgliteLimpio({ pgcrypto });
  await db.exec(sqlDeFixture());
}, 60_000);

afterEach(async () => db?.close());

async function cobro(intento: Intento, actor: string | null = "accounting-A", rol = "authenticated", modulo = "collections"): Promise<Recibo> {
  const { rows } = await db.query<{ result: Recibo }>(`
    select pg_temp.as_actor($1::text,
      format('select public.registrar_cobro_manual_idempotente(%L,%L::uuid,%L::uuid,%L::numeric,%L,%L::uuid,%L,%L::date,%L,%L,%L,%L,%L,%L::boolean)',
        $16::text, $2::uuid, pg_temp.fixture_id($3::text), $4::numeric, $5::text, pg_temp.fixture_id($6::text),
        $7::text, $8::date, $9::text, $10::text, $11::text, $12::text, $13::text, $14::boolean), $15::text) as result`,
  [actor, intento.requestId, intento.invoice, intento.amount, intento.unit, intento.cash,
    intento.method, intento.date, intento.reference, intento.notes, intento.kind, intento.name,
    intento.relation, intento.licit, rol, modulo]);
  return rows[0].result;
}

async function estado() {
  const { rows } = await db.query(`select pg_temp.state() as rows,
    (select jsonb_agg(to_jsonb(c) || jsonb_build_object('tuple', c.ctid::text) order by request_id)
       from cobros_privado.intentos c) as attempts,
    (select jsonb_agg(i.ctid::text order by id) from public.invoices i) as invoice_tuples,
    (select jsonb_agg(r.ctid::text order by id) from public.payment_receipts r) as receipt_tuples`);
  return rows[0];
}

async function constancia(intento: Intento, actor = "accounting-A", modulo = "collections") {
  const { rows } = await db.query<{ result: unknown }>(`select pg_temp.as_actor($1::text,
    format('select public.constancia_cobro_manual(%L, %L::uuid, %L::uuid)',
      $2::text, $3::uuid, pg_temp.fixture_id($4::text))) as result`,
  [actor, modulo, intento.requestId, intento.invoice]);
  return rows[0].result;
}

async function contar(invoice = "inv-open") {
  const { rows } = await db.query(`select (pg_temp.invoice($1::text)).paid_amount::text as pagado,
    (select count(*)::int from public.payment_receipts where invoice_id = pg_temp.fixture_id($1::text)) as recibos,
    (select count(*)::int from cobros_privado.intentos where invoice_id = pg_temp.fixture_id($1::text)) as intentos`,
  [invoice]);
  return rows[0];
}

async function rechazaSinCambios(accion: () => Promise<unknown>, message: string, code: string) {
  const antes = await estado();
  await expect(accion()).rejects.toMatchObject({ message, code, detail: undefined });
  expect(await estado()).toEqual(antes);
}

describe("Cobro manual · prototipo fuera de migraciones", () => {
  it("recupera desde Facturación el cobro total de Cobranzas cuya respuesta se perdió tras el COMMIT", async () => {
    const intento = crearIntento({ amount: "1000" });
    const enviar = {
      Cobranzas: (i: Intento) => cobro(i),
      Facturacion: (i: Intento) => cobro(i, "accounting-A", "authenticated", "invoices"),
    };
    await db.exec("begin");
    await enviar.Cobranzas(intento);
    await db.exec("commit");
    const antes = await estado();
    const { rows: [original] } = await db.query<{ receipt_id: string; result: Recibo }>(
      "select receipt_id, result from cobros_privado.intentos where request_id = $1", [intento.requestId]);

    const repetido = await enviar.Facturacion({ ...intento, amount: "1000.00" });
    expect(repetido).toEqual({ ...original.result, replayed: true });
    expect(repetido).toMatchObject({ receipt_id: original.receipt_id, fully_paid: true, receipt_state: "active" });
    expect(await contar()).toEqual({ pagado: "1000.00", recibos: 1, intentos: 1 });
    expect(await estado()).toEqual(antes);
  });

  it("acepta dos pagos legítimos con el mismo contenido y UUID distintos", async () => {
    const primero = crearIntento();
    const segundo = crearIntento();
    expect(primero.requestId).not.toBe(segundo.requestId);
    const uno = await cobro(primero);
    const dos = await cobro(segundo);
    expect(uno.receipt_id).not.toBe(dos.receipt_id);
    expect(uno.receipt_code).not.toBe(dos.receipt_code);
    expect(uno.replayed).toBe(false);
    expect(dos.replayed).toBe(false);
    expect(await contar()).toEqual({ pagado: "200.00", recibos: 2, intentos: 2 });
    const antes = await estado();
    expect(await cobro(primero)).toEqual({ ...uno, replayed: true });
    expect(await estado()).toEqual(antes);
  });

  it.each([
    { amount: "101" }, { unit: "original" }, { cash: "cash-B" }, { method: "zelle" },
    { date: "2026-06-02" }, { reference: "OTRA" }, { notes: "Otra nota" },
    { kind: "tercero", name: "Persona sintética", relation: "socio", licit: true },
    { invoice: "inv-local" },
  ] satisfies Partial<Intento>[])("rechaza una alteración de la huella sin eco del intento: %o", async (cambio) => {
    const original = crearIntento();
    await cobro(original);
    await rechazaSinCambios(() => cobro({ ...original, ...cambio }), "PAYMENT_REQUEST_CONFLICT", "23505");
  });

  it("un actor distinto o un tenant distinto no puede usar ni leer el recibo de la misma clave", async () => {
    const original = crearIntento();
    await cobro(original);
    await rechazaSinCambios(() => cobro(original, "admin-A"), "PAYMENT_REQUEST_CONFLICT", "23505");
    await rechazaSinCambios(() => cobro({ ...original, invoice: "inv-B", cash: "cash-B" }, "accounting-B"),
      "PAYMENT_REQUEST_CONFLICT", "23505");
    await rechazaSinCambios(() => cobro(original, "accounting-B"), "PAYMENT_INVOICE_NOT_FOUND", "P0002");
    await rechazaSinCambios(() => cobro(crearIntento(), "accounting-B"), "PAYMENT_INVOICE_NOT_FOUND", "P0002");
  });

  it("exige permiso vigente antes de acceder a un intento", async () => {
    const original = crearIntento();
    await cobro(original);
    for (const actor of [null, "unlinked", "dual", "commercial-A"]) {
      await rechazaSinCambios(() => cobro(original, actor), "PAYMENT_FORBIDDEN", "42501");
    }
    await db.exec("update public.user_tenants set disabled_at = now() where user_id = pg_temp.fixture_id('accounting-A')");
    await rechazaSinCambios(() => cobro(original), "PAYMENT_FORBIDDEN", "42501");
  });

  it("mantiene privada la tabla y concede la función solo a authenticated", async () => {
    const { rows: [acl] } = await db.query(`select
      has_function_privilege('authenticated', $1, 'EXECUTE') as cobro,
      has_function_privilege('anon', $1, 'EXECUTE') as anon,
      has_function_privilege('service_role', $1, 'EXECUTE') as servicio,
      has_function_privilege('authenticated', $2, 'EXECUTE') as constancia,
      has_function_privilege('anon', $2, 'EXECUTE') as constancia_anon,
      has_function_privilege('service_role', $2, 'EXECUTE') as constancia_servicio,
      has_schema_privilege('authenticated', 'cobros_privado', 'USAGE') as esquema,
      has_table_privilege('authenticated', 'cobros_privado.intentos', 'SELECT, INSERT, UPDATE, DELETE') as tabla`,
    [FIRMA, "public.constancia_cobro_manual(text,uuid,uuid)"]);
    expect(acl).toEqual({ cobro: true, anon: false, servicio: false, constancia: true,
      constancia_anon: false, constancia_servicio: false, esquema: false, tabla: false });
    await expect(db.query(`select pg_temp.as_actor('accounting-A',
       'select to_jsonb(t) from cobros_privado.intentos t limit 1')`)).rejects.toMatchObject({ code: "42501" });
  });

  it("devuelve una constancia mínima después del cobro total en una transacción READ ONLY", async () => {
    const intento = crearIntento({ amount: "1000" });
    const registro = await cobro(intento);
    const antes = await estado();
    await db.exec("begin read only");
    try {
      expect(await constancia(intento, "accounting-A", "invoices")).toEqual({
        request_id: intento.requestId, invoice_id: expect.any(String), invoice_code: "F-OPEN",
        receipt_id: registro.receipt_id, receipt_code: registro.receipt_code, receipt_state: "active",
      });
    } finally {
      await db.exec("rollback");
    }
    expect(await estado()).toEqual(antes);
  });

  it("una constancia ajena, ausente o con el vínculo alterado da la misma denegación", async () => {
    const intento = crearIntento();
    await cobro(intento);
    for (const solicitud of [
      () => constancia(crearIntento()), () => constancia(intento, "admin-A"),
      () => constancia(intento, "accounting-B"), () => constancia({ ...intento, invoice: "inv-local" }),
      () => constancia(intento, "commercial-A"),
    ]) {
      await rechazaSinCambios(solicitud, "PAYMENT_CONSTANCIA_UNAVAILABLE", "42501");
    }
    await db.exec(`update cobros_privado.intentos
      set result = jsonb_set(result, '{receipt_code}', '"R-2000-0000"')`);
    await rechazaSinCambios(() => constancia(intento), "PAYMENT_CONSTANCIA_UNAVAILABLE", "42501");
    const antes = await estado();
    expect(await cobro(intento)).toMatchObject({ replayed: true, receipt_state: "unavailable" });
    expect(await estado()).toEqual(antes);
  });

  it.each(["collections", "invoices"])("la llamada directa exige el permiso efectivo de %s", async (modulo) => {
    const otro = modulo === "collections" ? "invoices" : "collections";
    const intento = crearIntento();
    await cobro(intento, "accounting-A", "authenticated", otro);
    // Control: en la matriz actual los dos defaults coinciden. Retirar uno en
    // la fixture conserva el rol contable pero fuerza una autorización distinta.
    await db.exec(`create or replace function public.studio_module_default_roles(p_module_id text)
      returns text[] language sql immutable security invoker set search_path = '' as $$
        select case when p_module_id = '${modulo}' then array[]::text[] else array['accounting']::text[] end
      $$`);
    await rechazaSinCambios(() => cobro(crearIntento(), "accounting-A", "authenticated", modulo),
      "PAYMENT_FORBIDDEN", "42501");
    await rechazaSinCambios(() => cobro(intento, "accounting-A", "authenticated", modulo),
      "PAYMENT_FORBIDDEN", "42501");
    await rechazaSinCambios(() => constancia(intento, "accounting-A", modulo), "PAYMENT_CONSTANCIA_UNAVAILABLE", "42501");

    await db.exec(`insert into public.studio_user_module_grants
      values (pg_temp.fixture_id('tenant-A'), pg_temp.fixture_id('accounting-A'), '${modulo}', true, false, null, now())`);
    expect(await constancia(intento, "accounting-A", modulo)).toMatchObject({ request_id: intento.requestId });
    await rechazaSinCambios(() => cobro(crearIntento(), "accounting-A", "authenticated", modulo),
      "PAYMENT_FORBIDDEN", "42501");
    expect(await cobro(intento, "accounting-A", "authenticated", otro)).toMatchObject({ replayed: true });
  });

  it("rechaza una cuenta ajena en un cobro nuevo aunque pertenezca al plan de caja", async () => {
    await rechazaSinCambios(() => cobro(crearIntento({ cash: "cash-B" })), "PAYMENT_CASH_ACCOUNT", "22023");
  });

  it("revierte recibo, saldo y auditoría si falla la persistencia del intento", async () => {
    const original = crearIntento();
    await db.exec("alter table cobros_privado.intentos add constraint fallo_sintetico check (false) not valid");
    const antes = await estado();
    await expect(cobro(original)).rejects.toMatchObject({ code: "23514", constraint: "fallo_sintetico" });
    expect(await estado()).toEqual(antes);
    await db.exec("alter table cobros_privado.intentos drop constraint fallo_sintetico");
    expect(await cobro(original)).toMatchObject({ replayed: false });
    expect(await contar()).toEqual({ pagado: "100.00", recibos: 1, intentos: 1 });
  });

  it("un ROLLBACK exterior tampoco deja la clave consumida", async () => {
    const intento = crearIntento();
    const antes = await estado();
    await db.exec("begin");
    await cobro(intento);
    await db.exec("rollback");
    expect(await estado()).toEqual(antes);
    expect(await cobro(intento)).toMatchObject({ replayed: false });
    expect(await contar()).toEqual({ pagado: "100.00", recibos: 1, intentos: 1 });
  });

  it("rechaza saldo insuficiente sin registrar intención ni recibo", async () => {
    const intento = crearIntento({ invoice: "inv-edge", amount: "400.01" });
    await rechazaSinCambios(() => cobro(intento), "PAYMENT_EXCEEDS_BALANCE", "23514");
    const liquidacion = crearIntento({ invoice: "inv-edge", amount: "400.00" });
    expect(await cobro(liquidacion)).toMatchObject({ fully_paid: true, amount: 400 });
    expect(await contar("inv-edge")).toEqual({ pagado: "1000.00", recibos: 1, intentos: 1 });
  });

  it("la reversión conserva la clave y el reintento devuelve un estado terminal sin reaplicar", async () => {
    const intento = crearIntento();
    const primero = await cobro(intento);
    await db.query(`select pg_temp.as_actor('accounting-A', pg_temp.void_sql($1::uuid))`, [primero.receipt_id]);
    const antes = await estado();
    expect(await cobro(intento)).toEqual({
      request_id: intento.requestId, invoice_id: expect.any(String), invoice_code: "F-OPEN", receipt_id: primero.receipt_id,
      receipt_code: primero.receipt_code, replayed: true, receipt_state: "voided",
    });
    expect(await constancia(intento)).toMatchObject({ receipt_state: "voided", receipt_id: primero.receipt_id });
    expect(await estado()).toEqual(antes);
    expect(await contar()).toEqual({ pagado: "0.00", recibos: 1, intentos: 1 });
    expect((await cobro(crearIntento())).receipt_id).not.toBe(primero.receipt_id);
    expect(await contar()).toEqual({ pagado: "100.00", recibos: 2, intentos: 2 });
  });

  it("el escritor nominal existente conserva la firma y su resultado", async () => {
    const { rows: [legacy] } = await db.query<{ result: Recibo }>(`select
      pg_temp.as_actor('accounting-A', pg_temp.cobro_sql('inv-open', 75)) as result`);
    expect(legacy.result).toMatchObject({ receipt_code: expect.any(String), amount: 75, paid_amount: 75 });
    expect(legacy.result).not.toHaveProperty("request_id");
    expect(await contar()).toEqual({ pagado: "75.00", recibos: 1, intentos: 0 });
    expect(await cobro(crearIntento())).toMatchObject({ amount: 100, paid_amount: 175 });
  });

  it.each([
    { currency: "VES", fxRate: 36.5, total: 500, usd: 2.50 },
    { currency: "CNY", fxRate: 7.2, total: 17.99, usd: 2.50 },
    { currency: "USDT", fxRate: null, total: 100, usd: 30 },
  ])("conserva la conversión 0687 en $currency", async ({ currency, fxRate, total, usd }) => {
    await db.query(`update public.invoices set currency=$1::public.invoice_currency,
      fx_rate=$2::numeric, total_amount=$3::numeric where id=pg_temp.fixture_id('inv-open')`, [currency, fxRate, total]);
    const esperado = montoDeFacturaDesdeUsd({ currency, fxRate, total, paid: 0, usd });
    expect(esperado.ok).toBe(true);
    if (!esperado.ok) throw new Error("La fixture requiere un monto convertible");
    const intento = crearIntento({ amount: String(usd) });
    const resultado = await cobro(intento);
    expect(resultado).toMatchObject({ amount: esperado.montoFactura, fully_paid: esperado.liquida });
    const antes = await estado();
    expect(await cobro(intento)).toEqual({ ...resultado, replayed: true });
    expect(await estado()).toEqual(antes);
  });

  it.each([{ rate: null, amount: "1" }, { rate: 36.5, amount: "0.01" }])(
    "permite la moneda original cuando falta tasa o el saldo USD redondea a cero: %o", async ({ rate, amount }) => {
      await db.query(`update public.invoices set currency='VES', fx_rate=$1::numeric,
        total_amount=$2::numeric where id=pg_temp.fixture_id('inv-open')`, [rate, amount]);
      await rechazaSinCambios(() => cobro(crearIntento({ amount })), "PAYMENT_CURRENCY", "22023");
      const intento = crearIntento({ amount, unit: "original" });
      expect(await cobro(intento)).toMatchObject({ amount: Number(amount), fully_paid: true });
      expect(await cobro(intento)).toMatchObject({ replayed: true, receipt_state: "active" });
    },
  );
});
