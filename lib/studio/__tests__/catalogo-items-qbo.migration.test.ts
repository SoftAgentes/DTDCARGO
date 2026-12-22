// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const NOMBRE = "0600_catalogo_items_qbo";

it("SDD-0727 · ficha completa, compra con cuenta de gasto, edición por columnas y sin borrado", async () => {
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
      insert into accounts values
        ('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','I',false),
        ('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001','G',true),
        ('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000001','CGS',true);
    `);
    await db.exec(readFileSync(resolve(ROOT, "supabase/migrations/0598_catalogo_productos_servicios.sql"), "utf8"));
    await db.exec(readFileSync(resolve(ROOT, `supabase/migrations/${NOMBRE}.sql`), "utf8"));
    await db.exec(`set role authenticated; set test.rol='accounting'; set test.edita='true';
      set test.empresa='00000000-0000-4000-8000-000000000001';`);

    // Compra y venta: costo, cuenta de gasto y proveedor, con descripciones y comentario.
    const visa = await db.query(
      `insert into invoice_catalog(tenant_id,code,name,kind,unit,currency,price,account_id,
        sales_description,notes,sells,purchases,cost,expense_account_id,preferred_vendor)
       values(get_user_tenant_id(),'VISA-CN','Trámite de visa','Servicio','servicio','USD',300,
        get_user_tenant_id(),'Visa de negocios china','revisar precio con OFIDOC',true,true,150,
        '00000000-0000-4000-8000-000000000004','OFIDOC VISAS') returning code,cost,notes`,
    );
    expect(visa.rows).toEqual([{ code: "VISA-CN", cost: "150", notes: "revisar precio con OFIDOC" }]);

    // Mercancía como tipo nuevo.
    expect((await db.query(
      `insert into invoice_catalog(tenant_id,code,name,kind,unit,currency,price,account_id)
       values(get_user_tenant_id(),'CAJA-EXPORT','Caja de exportación','Mercancía','unidad','USD',5,get_user_tenant_id()) returning kind`,
    )).rows).toEqual([{ kind: "Mercancía" }]);

    // Editar tarifa, comentario y desactivar: permitido. Código y borrado: no.
    expect((await db.query(
      `update invoice_catalog set price=310, notes='tarifa 2027', deactivated_at=now() where code='VISA-CN'
       returning price,notes,deactivated_at is not null as inactivo`,
    )).rows).toEqual([{ price: "310", notes: "tarifa 2027", inactivo: true }]);
    await expect(db.exec("update invoice_catalog set code='OTRO'")).rejects.toMatchObject({ code: "42501" });
    await expect(db.exec("update invoice_catalog set currency='VES'")).rejects.toMatchObject({ code: "42501" });
    await expect(db.exec("delete from invoice_catalog")).rejects.toMatchObject({ code: "42501" });

    // La cuenta de gasto debe ser de gasto/costo y postable, no de ingresos.
    await expect(db.query(
      `insert into invoice_catalog(tenant_id,code,name,kind,unit,currency,price,account_id,purchases,expense_account_id)
       values(get_user_tenant_id(),'MAL-GASTO','Cuenta incorrecta','Servicio','servicio','USD',10,
        get_user_tenant_id(),true,get_user_tenant_id())`,
    )).rejects.toMatchObject({ code: "42501" });
    // Sin compra no se admiten restos de costo.
    await expect(db.query(
      `insert into invoice_catalog(tenant_id,code,name,kind,unit,currency,price,account_id,purchases,cost)
       values(get_user_tenant_id(),'MAL-COSTO','Costo suelto','Servicio','servicio','USD',10,get_user_tenant_id(),false,10)`,
    )).rejects.toMatchObject({ code: "23514" });

    // Otro tenant no ve ni toca la fila; un rol sin permiso tampoco la actualiza.
    await db.exec("set test.empresa='00000000-0000-4000-8000-000000000002'");
    expect((await db.query("update invoice_catalog set price=1 returning code")).rows).toEqual([]);
    await db.exec("set test.empresa='00000000-0000-4000-8000-000000000001'; set test.rol='support'");
    expect((await db.query("update invoice_catalog set price=1 returning code")).rows).toEqual([]);
    await db.exec("set test.rol='accounting'; set test.edita='false'");
    expect((await db.query("update invoice_catalog set price=1 returning code")).rows).toEqual([]);
  } finally {
    await db.close();
  }
}, 60000);

it("0600 aplicada en producción: sin espera, sellada con identidad exacta y sin degradación declarada", () => {
  const lock = JSON.parse(readFileSync(resolve(ROOT, "supabase/migrations.lock.json"), "utf8")) as {
    selladas: Record<string, unknown>;
  };
  const baseline = JSON.parse(readFileSync(resolve(ROOT, "supabase/migrations-baseline.json"), "utf8")) as {
    pendingBelowCutoff: Record<string, string>;
  };
  const declarations = JSON.parse(
    readFileSync(resolve(ROOT, "supabase/pending-migration-symbol-declarations.json"), "utf8"),
  ) as { degradations?: Array<{ migration?: string }> };
  expect(baseline.pendingBelowCutoff).not.toHaveProperty(NOMBRE);
  expect(lock.selladas[NOMBRE]).toMatchObject({
    bytes: readFileSync(resolve(ROOT, `supabase/migrations/${NOMBRE}.sql`)).length,
    md5: "3768f06401918a3985707c7f545c1e16",
    sha256: "5d32082a9f67b932dda9a408e73ec62b97fe0c65ca8704968765eb25adca93f5",
    ledger: { forma: "exacta" },
  });
  expect((declarations.degradations ?? []).some((d) => d.migration === NOMBRE)).toBe(false);
});
