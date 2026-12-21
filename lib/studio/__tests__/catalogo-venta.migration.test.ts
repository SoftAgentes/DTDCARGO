// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { it, expect } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const NOMBRE = "0598_catalogo_productos_servicios";
const MIGRACION = resolve(ROOT, `supabase/migrations/${NOMBRE}.sql`);

it("catálogo por empresa con permisos, cuenta imputable, tarifa y código único", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create function auth.uid() returns uuid language sql as $$ select '00000000-0000-4000-8000-000000000001'::uuid $$;
      create function public.get_user_tenant_id() returns uuid language sql as $$ select current_setting('test.empresa')::uuid $$;
      create function public.current_studio_role() returns text language sql as $$ select current_setting('test.rol') $$;
      create function public.user_has_module(text,boolean) returns boolean language sql as $$ select current_setting('test.edita')::boolean $$;
      create table tenants(id uuid primary key);
      create table accounts(id uuid primary key,tenant_id uuid,type text,is_postable boolean);
      grant select on accounts to authenticated;
      grant usage on schema auth to authenticated;
      insert into tenants values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
      insert into accounts select id,id,'I',true from tenants;
      insert into accounts values ('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','I',false);
    `);
    await db.exec(readFileSync(MIGRACION, "utf8"));
    await db.exec(`set role authenticated; set test.rol='accounting'; set test.edita='true';
      set test.empresa='00000000-0000-4000-8000-000000000001';`);
    const insertar = (cuenta: number, codigo = "F01", precio = 10) => db.query(
      `insert into invoice_catalog(tenant_id,code,name,kind,unit,currency,price,account_id)
        values(get_user_tenant_id(),$1,'Servicio ficticio','Flete','m³','USD',$2,$3) returning code`,
      [codigo, precio, `00000000-0000-4000-8000-00000000000${cuenta}`]);
    expect((await insertar(1)).rows).toEqual([{ code: "F01" }]);
    const escalonada = (codigo: string, unidad: string, tramos: unknown) => db.query(
      `insert into invoice_catalog(tenant_id,code,name,kind,unit,currency,price,account_id,tramos)
        values(get_user_tenant_id(),$1,'Prueba','Flete',$2,'USD',40,get_user_tenant_id(),$3) returning tramos`,
      [codigo, unidad, JSON.stringify(tramos)]);
    const tabla = [{ desde: 3, precio: 35 }, { desde: 5.25, precio: 30 }];
    expect((await escalonada("ESC", "m³", tabla)).rows).toEqual([{ tramos: tabla }]);
    await expect(escalonada("KG", "kg", tabla)).rejects.toMatchObject({ code: "23514" });
    for (const mal of [null, {}, [null], [{ desde: 1 }], [tabla[0], tabla[0]], [...tabla].reverse(),
      [{ desde: 0, precio: 1 }], [{ desde: 1.00001, precio: 1 }], [{ desde: 1, precio: -1 }]]) {
      await expect(escalonada("MAL", "m³", mal)).rejects.toMatchObject({ code: "23514" });
    }
    await expect(insertar(1)).rejects.toMatchObject({ code: "23505" });
    await expect(insertar(2, "OTRA")).rejects.toMatchObject({ code: "42501" });
    await expect(insertar(3, "GRUPO")).rejects.toMatchObject({ code: "42501" });
    await expect(insertar(1, "PRECIO", -1)).rejects.toMatchObject({ code: "23514" });
    await expect(db.exec("delete from invoice_catalog")).rejects.toMatchObject({ code: "42501" });
    await db.exec("set test.empresa='00000000-0000-4000-8000-000000000002'");
    expect((await db.query("select * from invoice_catalog")).rows).toEqual([]);
    expect((await insertar(2)).rows).toHaveLength(1);
    await db.exec("set test.rol='support'");
    expect((await db.query("select * from invoice_catalog")).rows).toEqual([]);
    await expect(insertar(2, "ROL")).rejects.toMatchObject({ code: "42501" });
    await db.exec("set test.rol='accounting'; set test.edita='false'");
    await expect(insertar(2, "PERMISO")).rejects.toMatchObject({ code: "42501" });
  } finally {
    await db.close();
  }
}, 60000);

it("0598 aplicada en producción: sin espera, sellada con identidad exacta y sin degradación declarada", () => {
  const lock = JSON.parse(
    readFileSync(resolve(ROOT, "supabase/migrations.lock.json"), "utf8"),
  ) as { selladas: Record<string, unknown> };
  const baseline = JSON.parse(
    readFileSync(resolve(ROOT, "supabase/migrations-baseline.json"), "utf8"),
  ) as { pendingBelowCutoff: Record<string, string> };
  const declarations = JSON.parse(
    readFileSync(resolve(ROOT, "supabase/pending-migration-symbol-declarations.json"), "utf8"),
  ) as { degradations?: Array<{ migration?: string }> };

  expect(baseline.pendingBelowCutoff).not.toHaveProperty(NOMBRE);
  expect(lock.selladas[NOMBRE]).toMatchObject({
    bytes: readFileSync(MIGRACION).length,
    md5: "183557c7d83171b45f30d84126b2ce78",
    sha256: "604c8250aaeeadc2b9d4ab89573d4445704e34c0212add886cb7442843ae5ac2",
    ledger: { forma: "exacta" },
  });
  expect((declarations.degradations ?? []).some((d) => d.migration === NOMBRE)).toBe(false);
});
