// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { funcionReal, sqlDeFixture } from "./fixtures/cobro-manual-fixture";

const diaCobro = "2026-12-10";
const db = new PGlite({ extensions: { pgcrypto } });
let escritorOriginal: { oid: string; cuerpo: string };
const migracion = (archivo: string) => readFileSync(`supabase/migrations/${archivo}`, "utf8");

async function accion(
  actor: string,
  sql: string,
  args: unknown[] = [],
  rol: "authenticated" | "service_role" = "authenticated",
) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', pg_temp.fixture_id($1)::text, true)", [actor]);
    await tx.exec(`set local role ${rol}`);
    const { rows } = await tx.query<{ resultado: Record<string, unknown> }>(sql, args);
    return rows[0]?.resultado;
  });
}

async function crearCobro(numero: number) {
  const intento = `58010000-0000-4000-8000-${String(numero).padStart(12, "0")}`;
  const resultado = await accion("accounting-A", `
    select public.registrar_cobro_manual_idempotente('collections',$1::uuid,
      pg_temp.fixture_id('inv-open'),40,'USD',pg_temp.fixture_id('cash-A'),'transferencia',
      $2::date,null,null,'cliente',null,null,false) as resultado
  `, [intento, diaCobro]);
  if (typeof resultado?.receipt_id !== "string") throw new Error("La fixture no creó el recibo manual");
  return resultado.receipt_id;
}

const postear = (id: string, modulo = "collections", actor = "accounting-A") =>
  accion(actor, "select public.postear_cobro_manual_recuperable($1::uuid,$2) as resultado", [id, modulo]);
const anular = (id: string, actor = "accounting-A") =>
  accion(actor, "select public.anular_cobro_manual_recuperable($1::uuid,'Motivo ficticio de prueba') as resultado", [id]);
const anularVia0467 = (id: string, actor = "accounting-A") =>
  accion(actor, "select public.void_collection_receipt($1::uuid,'Motivo ficticio de compatibilidad') as resultado", [id]);
const cerrar = (fecha: string | null) =>
  db.query("update public.accounting_settings set closing_date=$1::date where tenant_id=pg_temp.fixture_id('tenant-A')", [fecha]);

async function estadoRecibo(id: string) {
  const { rows: [fila] } = await db.query<{
    anulado: boolean; asiento: string | null; codigo: string | null; estado: string | null; pagado: number; lineas: number;
  }>(`
    select r.deleted_at is not null as anulado, r.journal_entry_id as asiento,
      j.entry_code as codigo, j.status as estado, i.paid_amount::float8 as pagado, count(l.id)::int as lineas
    from public.payment_receipts r join public.invoices i on i.id = r.invoice_id
    left join public.journal_entries j on j.receipt_id = r.id
    left join public.journal_lines l on l.entry_id = j.id
    where r.id = $1 group by r.id,i.id,j.id
  `, [id]);
  if (!fila) throw new Error("Falta el recibo de la prueba");
  return fila;
}

beforeAll(async () => {
  await db.exec(sqlDeFixture());
  await db.exec(migracion("0133_period_close.sql"));
  await db.exec(`
    alter function public.journal_entries_validate_closing() set search_path = public;
    alter function public.journal_lines_validate_closing() set search_path = public;
  `);
  await db.exec(funcionReal("0453_portal_helpers_principal_determinista.sql", "get_user_tenant_id"));
  await db.exec(migracion("0493_cierre_contable_superclave.sql"));
  await db.exec(funcionReal("0497_reverso_al_anular_factura.sql", "i3_lock_entry"));
  await db.exec("alter table public.journal_entries add column reverses_entry_id uuid");
  await db.exec(migracion("0167_bank_reconciliation.sql"));
  const controlEscritura = "0470_rls_escritura_cobros_proveedores.sql";
  const politicas = migracion(controlEscritura).match(
    /^drop policy "payment_receipts by tenant"[\s\S]+?^revoke delete on public\.payment_receipts from authenticated;/m,
  );
  if (!politicas) throw new Error("No se encontraron las ACL de recibos de 0470");
  await db.exec(politicas[0]);
  await db.exec(funcionReal("0351_operario_rpc_exige_rol.sql", "assert_studio_role"));
  await db.exec(funcionReal(controlEscritura, "void_payment_receipt_with_audit_reason"));
  await db.exec("grant all on public.payment_receipts to service_role");
  const { rows: [anterior] } = await db.query<typeof escritorOriginal>(`
    select oid::text as oid, prosrc as cuerpo from pg_proc
    where oid = 'public.void_collection_receipt(uuid,text)'::regprocedure
  `);
  escritorOriginal = anterior;
  await db.exec("begin;\n" + migracion("0581_cobro_manual_posteo_recuperable.sql") + "\ncommit;");
  await db.exec(`
    insert into public.accounting_settings(tenant_id) values (pg_temp.fixture_id('tenant-A'));
    insert into public.accounts(tenant_id,code,name,type,is_postable)
      values (pg_temp.fixture_id('tenant-A'),'1.1.2','Clientes ficticios','A',true);
  `);
}, 60_000);
afterAll(async () => { await db.close(); });

describe("0581 sobre los contratos SQL de cierre, saldo y conciliación", () => {
  it("recupera el mismo asiento desde ambos módulos sin reaplicar el pago", async () => {
    const id = await crearCobro(1);
    const antes = await estadoRecibo(id);
    await expect(postear(id, "collections", "accounting-B")).resolves.toEqual({ estado: "no_disponible" });
    await expect(postear(id, "collections", "admin-A")).resolves.toEqual({ estado: "no_disponible" });
    await expect(postear(id, "collections", "commercial-A")).rejects.toMatchObject({ code: "42501" });
    const creado = await postear(id);
    expect(creado?.estado).toBe("asentado");
    await expect(postear(id, "invoices")).resolves.toEqual({ estado: "ya_asentado", asiento_id: creado?.asiento_id });
    expect(await estadoRecibo(id)).toMatchObject({
      pagado: antes.pagado, asiento: creado?.asiento_id, estado: "asentado", lineas: 2,
    });
  });

  it("rechaza en período cerrado y revierte recibo y saldo si falla el asiento", async () => {
    const id = await crearCobro(2);
    await postear(id);
    const antes = await estadoRecibo(id);
    await cerrar(diaCobro);
    try {
      await expect(anular(id)).resolves.toEqual({ estado: "periodo_cerrado" });
      expect(await estadoRecibo(id)).toEqual(antes);
    } finally {
      await cerrar(null);
    }
    await db.exec(`
      create function pg_temp.fallo_de_diario() returns trigger language plpgsql as $$
      begin raise exception 'Fallo de Diario de prueba'; end $$;
      create trigger fallo_de_diario before update of status on public.journal_entries
        for each row execute function pg_temp.fallo_de_diario();
    `);
    try {
      await expect(anular(id)).rejects.toMatchObject({ message: "Fallo de Diario de prueba" });
      expect(await estadoRecibo(id)).toEqual(antes);
    } finally {
      await db.exec("drop trigger fallo_de_diario on public.journal_entries");
    }
    await expect(anular(id)).resolves.toEqual({ estado: "anulado", recibo_id: id, asiento_id: antes.asiento });
    expect(await estadoRecibo(id)).toMatchObject({
      anulado: true, estado: "anulado", pagado: antes.pagado - 40, lineas: 2,
    });
  });

  it("mantiene abierto el período sin fila contable ni la crea al postear o anular", async () => {
    const id = await crearCobro(3);
    const antes = await estadoRecibo(id);
    await db.exec("delete from public.accounting_settings where tenant_id=pg_temp.fixture_id('tenant-A')");
    try {
      const creado = await postear(id);
      expect(creado).toMatchObject({ estado: "asentado" });
      expect(await estadoRecibo(id)).toMatchObject({ pagado: antes.pagado, estado: "asentado", lineas: 2 });
      await expect(anular(id)).resolves.toEqual({ estado: "anulado", recibo_id: id, asiento_id: creado?.asiento_id });
      expect(await estadoRecibo(id)).toMatchObject({ anulado: true, pagado: antes.pagado - 40, estado: "anulado" });
      const { rows } = await db.query("select tenant_id from public.accounting_settings where tenant_id=pg_temp.fixture_id('tenant-A')");
      expect(rows).toEqual([]);
    } finally {
      await db.exec("insert into public.accounting_settings(tenant_id) values (pg_temp.fixture_id('tenant-A'))");
    }
  });

  it("conserva el movimiento ya conciliado", async () => {
    const id = await crearCobro(4);
    const creado = await postear(id);
    await db.query(`
      with extracto as (
        insert into public.bank_statements (tenant_id,account_id,period_label,opening_balance,closing_balance)
          values (pg_temp.fixture_id('tenant-A'),pg_temp.fixture_id('cash-A'),'2026-12',0,40)
          returning id,tenant_id
      )
      insert into public.bank_statement_lines (statement_id,tenant_id,line_date,description,direction,amount,status,matched_entry_id)
        select id,tenant_id,$2::date,'Depósito ficticio','credit',40,'matched',$1 from extracto
    `, [creado?.asiento_id, diaCobro]);
    const conciliado = await estadoRecibo(id);
    await expect(anular(id)).resolves.toEqual({ estado: "asiento_conciliado_requiere_revision" });
    expect(await estadoRecibo(id)).toEqual(conciliado);
    const { rows } = await db.query("select status from public.bank_statement_lines where matched_entry_id=$1", [creado?.asiento_id]);
    expect(rows).toEqual([{ status: "matched" }]);
  });

  it("la RPC 0467 pública rechaza cierre y anula en abierto con el JSON original", async () => {
    const id = await crearCobro(5);
    await postear(id);
    const antes = await estadoRecibo(id);
    await expect(anularVia0467(id, "commercial-A")).rejects.toMatchObject({ code: "42501" });
    await expect(anularVia0467(id, "accounting-B")).rejects.toMatchObject({ code: "P0002" });
    await cerrar(diaCobro);
    try {
      await expect(anularVia0467(id, "admin-A")).rejects.toMatchObject({
        code: "55000", message: "PAYMENT_RECEIPT_ACCOUNTING_REVIEW", detail: "periodo_cerrado",
      });
      expect(await estadoRecibo(id)).toEqual(antes);
    } finally {
      await cerrar(null);
    }
    const resultado = await anularVia0467(id, "admin-A");
    expect(resultado).toMatchObject({ receipt_id: id, paid_amount: antes.pagado - 40, status: "parcial" });
    expect(Object.keys(resultado ?? {}).sort()).toEqual(
      ["invoice_id", "paid_amount", "receipt_code", "receipt_id", "status", "tenant_id"],
    );
    expect(await estadoRecibo(id)).toMatchObject({
      anulado: true, estado: "anulado", pagado: antes.pagado - 40, lineas: 2,
    });
  });

  it("conserva el cuerpo y OID exactos del escritor y niega su ejecución a todos los roles de API", async () => {
    const { rows } = await db.query(`
      select has_function_privilege('authenticated','public.void_collection_receipt(uuid,text)','EXECUTE') as api,
        has_function_privilege('anon','public.void_collection_receipt(uuid,text)','EXECUTE') as anonimo,
        has_function_privilege('service_role','public.void_collection_receipt(uuid,text)','EXECUTE') as servicio_api,
        p.oid::text as oid, p.prosrc as cuerpo,
        has_function_privilege('authenticated',p.oid,'EXECUTE') as usuario_privado,
        has_function_privilege('anon',p.oid,'EXECUTE') as anonimo_privado,
        has_function_privilege('service_role',p.oid,'EXECUTE') as servicio_privado
      from pg_proc p where p.oid=to_regprocedure('cobros_privado.void_collection_receipt_base(uuid,text)')
    `);
    expect(rows).toEqual([{
      ...escritorOriginal, api: true, anonimo: false, servicio_api: false,
      usuario_privado: false, anonimo_privado: false, servicio_privado: false,
    }]);
    const { rows: guarda } = await db.query(`
      select rol, has_function_privilege(rol,'cobros_privado.proteger_ciclo_recibo_manual()','EXECUTE') as ejecuta
      from unnest(array['anon','authenticated','service_role']) rol order by rol
    `);
    expect(guarda).toEqual([
      { rol: "anon", ejecuta: false },
      { rol: "authenticated", ejecuta: false },
      { rol: "service_role", ejecuta: false },
    ]);
  });

  it("conserva el resultado y la autorización por rol de 0467 para legado, pero exige módulo para manual", async () => {
    const { rows: [fila] } = await db.query<{ id: string }>("select pg_temp.fixture_id('rec-reapply')::text as id");
    const antes = await estadoRecibo(fila.id);
    await expect(anular(fila.id)).resolves.toEqual({ estado: "legado", recibo_id: fila.id });
    expect(await estadoRecibo(fila.id)).toEqual(antes);
    const manual = await crearCobro(6);
    const manualAntes = await estadoRecibo(manual);
    // Aísla la política de transición frente a una denegación efectiva. La
    // matriz real de 0538 no permite quitar Cobranzas vía override por rol.
    await db.exec(`
      alter function public.user_has_module(text,boolean) rename to qa_permiso_real;
      create function public.user_has_module(p_modulo text,p_edit boolean) returns boolean
      language sql stable security definer set search_path = '' as $$
        select case when p_modulo='collections' and p_edit
          and auth.uid()=pg_temp.fixture_id('accounting-A') then false
          else public.qa_permiso_real(p_modulo,p_edit) end
      $$;
    `);
    try {
      await expect(anularVia0467(manual)).rejects.toMatchObject({ code: "42501" });
      await expect(anular(fila.id)).rejects.toMatchObject({ code: "42501" });
      await expect(anularVia0467(fila.id)).resolves.toMatchObject({
        receipt_id: fila.id, paid_amount: antes.pagado - 400, status: "emitida",
      });
      expect(await estadoRecibo(fila.id)).toMatchObject({
        anulado: true, pagado: antes.pagado - 400, asiento: null, lineas: 0,
      });
      expect(await estadoRecibo(manual)).toMatchObject({
        anulado: false, asiento: manualAntes.asiento, lineas: manualAntes.lineas, pagado: manualAntes.pagado,
      });
    } finally {
      await db.exec(`
        drop function public.user_has_module(text,boolean);
        alter function public.qa_permiso_real(text,boolean) rename to user_has_module;
      `);
    }
  });

  it("rechaza las bajas de recibos manuales que no pasan por el reverso contable", async () => {
    const id = await crearCobro(7);
    await postear(id);
    const antes = await estadoRecibo(id);
    const rechazado = { code: "55000", message: "RECIBO_MANUAL_REQUIERE_ANULACION_CONTABLE" };

    await expect(accion("accounting-A", "select current_user as resultado")).resolves.toBe("authenticated");
    await expect(accion("accounting-A", `
      select public.void_payment_receipt_with_audit_reason($1::uuid,'Motivo ficticio directo') as resultado
    `, [id])).rejects.toMatchObject(rechazado);
    await expect(accion("admin-A", `
      with contexto as materialized (
        select set_config('dtd.audit_reason','Motivo ficticio por sesión',true)
      )
      update public.payment_receipts set deleted_at=clock_timestamp() from contexto where id=$1::uuid
      returning id as resultado
    `, [id])).rejects.toMatchObject(rechazado);
    expect(await estadoRecibo(id)).toEqual(antes);
    const { rows } = await db.query(`
      select event_type from public.entity_audit_log where entity_id=$1 and event_type='payment_voided'
    `, [id]);
    expect(rows).toEqual([]);
  });

  it("rechaza reactivar por DML y conserva el motivo del reverso autorizado", async () => {
    const id = await crearCobro(8);
    const creado = await postear(id);
    const antes = await estadoRecibo(id);
    await expect(anular(id)).resolves.toMatchObject({
      estado: "anulado", recibo_id: id, asiento_id: creado?.asiento_id,
    });
    const despues = await estadoRecibo(id);
    expect(despues).toMatchObject({ anulado: true, pagado: antes.pagado - 40, estado: "anulado" });
    await expect(accion("accounting-A", `
      update public.payment_receipts set deleted_at=null where id=$1::uuid returning id as resultado
    `, [id])).rejects.toMatchObject({ code: "55000", message: "RECIBO_MANUAL_REQUIERE_ANULACION_CONTABLE" });
    expect(await estadoRecibo(id)).toEqual(despues);
    const { rows } = await db.query(`
      select reason, actor_id=pg_temp.fixture_id('accounting-A') as actor
      from public.entity_audit_log where entity_id=$1 and event_type='payment_voided'
    `, [id]);
    expect(rows).toEqual([{ reason: "Motivo ficticio de prueba", actor: true }]);
  });

  it("reserva la identidad del intento aun si falta su recibo, y deja insertar un legado", async () => {
    const id = await crearCobro(9);
    const { rows: [ids] } = await db.query<{ reservado: string; libre: string }>(`
      select pg_temp.fixture_id('rec-id-reservado') as reservado, pg_temp.fixture_id('rec-id-libre') as libre
    `);
    await db.query("update cobros_privado.intentos set receipt_id=$2 where receipt_id=$1", [id, ids.reservado]);
    const alta = `
      insert into public.payment_receipts (id,tenant_id,receipt_code,amount,cash_account_id,application_status,deleted_at)
      values ($1::uuid,pg_temp.fixture_id('tenant-A'),$2,10,pg_temp.fixture_id('cash-A'),'recibido_sin_ref',$3::timestamptz)
      returning id as resultado
    `;
    try {
      for (const fecha of [null, "2026-12-10T01:00:00Z"]) {
        await expect(accion("accounting-A", alta, [ids.reservado, "R-QA-RESERVADO", fecha])).rejects.toMatchObject({
          code: "55000", message: "RECIBO_MANUAL_REQUIERE_ANULACION_CONTABLE",
        });
      }
      await expect(accion("accounting-A", alta, [ids.libre, "R-QA-LEGADO", null])).resolves.toBe(ids.libre);
      await expect(accion("accounting-A", `
        update public.payment_receipts set id=$1::uuid where id=$2::uuid returning id as resultado
      `, [ids.reservado, ids.libre])).rejects.toMatchObject({
        code: "55000", message: "RECIBO_MANUAL_REQUIERE_ANULACION_CONTABLE",
      });
    } finally {
      await db.query("update cobros_privado.intentos set receipt_id=$2 where receipt_id=$1", [ids.reservado, id]);
    }
  });

  it("conserva la envoltura de auditoría para un recibo legado sin intento manual", async () => {
    const { rows: [fila] } = await db.query<{ id: string }>(`
      select pg_temp.fixture_id('rec-sinref-void') as id
    `);
    await expect(accion("accounting-A", `
      select public.void_payment_receipt_with_audit_reason($1::uuid,'Motivo ficticio de legado') as resultado
    `, [fila.id])).resolves.toBe(true);
    const { rows } = await db.query(`
      select reason from public.entity_audit_log where entity_id=$1 and event_type='payment_voided'
    `, [fila.id]);
    expect(rows).toEqual([{ reason: "Motivo ficticio de legado" }]);
  });

  it("el rol de servicio puede editar metadatos y requiere el productor para la baja del manual", async () => {
    const id = await crearCobro(10);
    const antes = await estadoRecibo(id);
    await expect(accion("accounting-A", "select current_user as resultado", [], "service_role")).resolves.toBe("service_role");
    await expect(accion("accounting-A", `
      update public.payment_receipts set notes='Nota ficticia' where id=$1::uuid returning id as resultado
    `, [id], "service_role")).resolves.toBe(id);
    await expect(accion("accounting-A", `
      update public.payment_receipts set deleted_at=clock_timestamp() where id=$1::uuid returning id as resultado
    `, [id], "service_role")).rejects.toMatchObject({
      code: "55000", message: "RECIBO_MANUAL_REQUIERE_ANULACION_CONTABLE",
    });
    await expect(accion("accounting-A", `
      delete from public.payment_receipts where id=$1::uuid returning id as resultado
    `, [id], "service_role")).rejects.toMatchObject({
      code: "55000", message: "RECIBO_MANUAL_REQUIERE_ANULACION_CONTABLE",
    });
    await expect(accion("accounting-A", `
      update public.payment_receipts set id=pg_temp.fixture_id('rec-reemplazo') where id=$1::uuid returning id as resultado
    `, [id], "service_role")).rejects.toMatchObject({
      code: "55000", message: "RECIBO_MANUAL_REQUIERE_ANULACION_CONTABLE",
    });
    expect(await estadoRecibo(id)).toEqual(antes);
  });
});
