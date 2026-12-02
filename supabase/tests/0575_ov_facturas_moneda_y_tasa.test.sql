\set ON_ERROR_STOP on

-- Contrato desechable de la migración 0575 (addendum de la SDD-0687). Fixtures
-- ficticios y rollback total: no toca producción. Corre en `verify` (Docker) y,
-- con el MISMO texto, en PGlite desde
-- lib/studio/__tests__/ov-facturas-moneda-y-tasa.pglite.test.ts.
--
-- Carga la 0413 real y encima la 0575, que es el camino que seguirá producción.
-- Lo que defiende (cada punto es una aserción nombrada):
--   1. la forma del retorno: lo de la 0413 en el mismo orden, más currency y
--      fx_rate al final;
--   2. cada factura trae SU moneda y SU tasa (VES con tasa, VES sin tasa, USD);
--   3. sigue el filtro de tenant y de soft-delete (orden y factura);
--   4. siguen el permiso efectivo de sales-orders, los overrides por tenant y el
--      tope de 500;
--   5. SECURITY DEFINER, search_path vacío y anon sin EXECUTE.

-- RED: `-v apply_fix=false` no aplica la 0575 y la primera aserción falla.
\if :{?apply_fix}
\else
\set apply_fix true
\endif
begin;
do $roles$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end;
$roles$;
grant usage on schema public to anon, authenticated;
create schema auth;
grant usage on schema auth to authenticated;
create function auth.uid() returns uuid
language sql stable set search_path = '' as $$
  select nullif(pg_catalog.current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table public.user_tenants (
  user_id uuid primary key, tenant_id uuid not null, role text not null,
  disabled_at timestamptz
);
create function public.get_user_tenant_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select ut.tenant_id from public.user_tenants as ut
  where ut.user_id = (select auth.uid()) and ut.disabled_at is null limit 1
$$;
create function public.current_studio_role() returns text
language sql stable security definer set search_path = '' as $$
  select ut.role from public.user_tenants as ut
  where ut.user_id = (select auth.uid()) and ut.disabled_at is null limit 1
$$;
create table public.studio_role_module_overrides (
  tenant_id uuid not null, role text not null, module_id text not null,
  can_view boolean not null, primary key (tenant_id, role, module_id)
);
create table public.sales_orders (
  id uuid primary key, tenant_id uuid not null, deleted_at timestamptz
);
create type public.invoice_currency as enum ('USD', 'VES', 'USDT', 'CNY');
create table public.invoices (
  id uuid primary key, tenant_id uuid not null, sales_order_id uuid,
  invoice_code text not null, total_amount numeric not null, status text not null,
  created_at timestamptz not null, deleted_at timestamptz,
  currency public.invoice_currency not null default 'USD',
  fx_rate numeric(20,8)
);
insert into public.user_tenants values
  ('aaaaaaaa-5750-0000-0000-000000000001', '10000000-5750-0000-0000-000000000001', 'admin', null),
  ('aaaaaaaa-5750-0000-0000-000000000002', '10000000-5750-0000-0000-000000000001', 'commercial', null),
  ('aaaaaaaa-5750-0000-0000-000000000003', '10000000-5750-0000-0000-000000000001', 'operations', null),
  ('aaaaaaaa-5750-0000-0000-000000000004', '10000000-5750-0000-0000-000000000001', 'accounting', null),
  ('aaaaaaaa-5750-0000-0000-000000000005', '10000000-5750-0000-0000-000000000001', 'support', null),
  ('aaaaaaaa-5750-0000-0000-000000000006', '10000000-5750-0000-0000-000000000001', 'commercial', now()),
  ('bbbbbbbb-5750-0000-0000-000000000001', '20000000-5750-0000-0000-000000000002', 'commercial', null);
insert into public.sales_orders values
  ('71000000-5750-0000-0000-000000000001', '10000000-5750-0000-0000-000000000001', null),
  ('71000000-5750-0000-0000-000000000002', '10000000-5750-0000-0000-000000000001', now()),
  ('72000000-5750-0000-0000-000000000001', '20000000-5750-0000-0000-000000000002', null);
insert into public.invoices
  (id, tenant_id, sales_order_id, invoice_code, total_amount, status, created_at, deleted_at, currency, fx_rate)
values
  ('81000000-5750-0000-0000-000000000001', '10000000-5750-0000-0000-000000000001', '71000000-5750-0000-0000-000000000001', 'F-USD', 100, 'emitida', now(), null, 'USD', null),
  ('81000000-5750-0000-0000-000000000002', '10000000-5750-0000-0000-000000000001', '71000000-5750-0000-0000-000000000001', 'F-VES', 3650, 'emitida', now(), null, 'VES', 36.5),
  ('81000000-5750-0000-0000-000000000003', '10000000-5750-0000-0000-000000000001', '71000000-5750-0000-0000-000000000001', 'F-VES-SIN', 5220, 'borrador', now(), null, 'VES', null),
  ('81000000-5750-0000-0000-000000000004', '10000000-5750-0000-0000-000000000001', '71000000-5750-0000-0000-000000000001', 'F-BORRADA', 50, 'anulada', now(), now(), 'VES', 40),
  ('81000000-5750-0000-0000-000000000005', '10000000-5750-0000-0000-000000000001', '71000000-5750-0000-0000-000000000002', 'F-OV-BORRADA', 50, 'emitida', now(), null, 'USD', null),
  ('82000000-5750-0000-0000-000000000001', '20000000-5750-0000-0000-000000000002', '72000000-5750-0000-0000-000000000001', 'F-B1', 777, 'emitida', now(), null, 'CNY', 7.1),
  ('82000000-5750-0000-0000-000000000002', '20000000-5750-0000-0000-000000000002', '71000000-5750-0000-0000-000000000001', 'F-B2', 888, 'emitida', now(), null, 'VES', 99);

\ir ../migrations/0413_sales_order_invoice_facade.sql
\if :apply_fix
\ir ../migrations/0575_ov_facturas_moneda_y_tasa.sql
\endif

create temp sequence aserciones;
grant usage on sequence pg_temp.aserciones to authenticated;
create function pg_temp.afirmar(p_ok boolean, p_mensaje text) returns void
language plpgsql as $$
begin
  perform nextval('pg_temp.aserciones');
  if p_ok is not true then raise exception 'TEST 0575: %', p_mensaje; end if;
end;
$$;

-- 1 y 5 · forma, seguridad y ACL.
select pg_temp.afirmar(
  pg_catalog.pg_get_function_result(pg_catalog.to_regprocedure('public.sales_order_invoice_refs(uuid[])'))
    = 'TABLE(id uuid, sales_order_id uuid, invoice_code text, total_amount numeric, status text, created_at timestamp with time zone, currency text, fx_rate numeric)',
  'la RPC debía devolver lo de la 0413 más currency y fx_rate al final');
select pg_temp.afirmar(
  exists (select 1 from pg_catalog.pg_proc as p
          where p.oid = pg_catalog.to_regprocedure('public.sales_order_invoice_refs(uuid[])')
            and p.prosecdef and p.proconfig @> array['search_path=""']),
  'la RPC debía seguir SECURITY DEFINER con search_path vacío');
select pg_temp.afirmar(
  pg_catalog.has_function_privilege('authenticated', 'public.sales_order_invoice_refs(uuid[])', 'EXECUTE'),
  'authenticated debía poder ejecutar la RPC');
select pg_temp.afirmar(
  not pg_catalog.has_function_privilege('anon', 'public.sales_order_invoice_refs(uuid[])', 'EXECUTE'),
  'anon no debía poder ejecutar la RPC');

set local role authenticated;
set local "request.jwt.claim.sub" = 'aaaaaaaa-5750-0000-0000-000000000002';

-- 2 · cada factura con su moneda y su tasa.
select pg_temp.afirmar(
  exists (select 1 from public.sales_order_invoice_refs(array['71000000-5750-0000-0000-000000000001'::uuid]) as r
          where r.invoice_code = 'F-VES' and r.currency = 'VES' and r.fx_rate = 36.5 and r.total_amount = 3650),
  'la factura VES debía traer su moneda y su tasa');
select pg_temp.afirmar(
  exists (select 1 from public.sales_order_invoice_refs(array['71000000-5750-0000-0000-000000000001'::uuid]) as r
          where r.invoice_code = 'F-VES-SIN' and r.currency = 'VES' and r.fx_rate is null and r.status = 'borrador'),
  'la factura VES sin tasa debía traer su moneda y la tasa en null');
select pg_temp.afirmar(
  exists (select 1 from public.sales_order_invoice_refs(array['71000000-5750-0000-0000-000000000001'::uuid]) as r
          where r.invoice_code = 'F-USD' and r.currency = 'USD' and r.total_amount = 100),
  'la factura USD debía traer USD');

-- 3 · tenant y soft-delete.
select pg_temp.afirmar(
  (select count(*) from public.sales_order_invoice_refs(array[
    '71000000-5750-0000-0000-000000000001'::uuid,
    '71000000-5750-0000-0000-000000000002'::uuid,
    '72000000-5750-0000-0000-000000000001'::uuid
  ])) = 3,
  'filtro de tenant o de soft-delete incorrecto: debían salir 3 facturas');
select pg_temp.afirmar(
  not exists (select 1 from public.sales_order_invoice_refs(array[
    '71000000-5750-0000-0000-000000000001'::uuid,
    '72000000-5750-0000-0000-000000000001'::uuid
  ]) as r where r.invoice_code in ('F-B1', 'F-B2') or r.currency = 'CNY'),
  'otro tenant no debía aparecer');
select pg_temp.afirmar(
  not exists (select 1 from public.sales_order_invoice_refs(array[
    '71000000-5750-0000-0000-000000000001'::uuid,
    '71000000-5750-0000-0000-000000000002'::uuid
  ]) as r where r.invoice_code in ('F-BORRADA', 'F-OV-BORRADA')),
  'una factura o una orden borrada no debía aparecer');

-- 4 · lote vacío y tope.
select pg_temp.afirmar(
  (select count(*) from public.sales_order_invoice_refs(array[]::uuid[])) = 0,
  'un lote vacío no debía devolver facturas');
do $tope$
declare v_blocked boolean := false;
begin
  begin
    perform * from public.sales_order_invoice_refs(array_fill('71000000-5750-0000-0000-000000000001'::uuid, array[501]));
  exception when invalid_parameter_value then v_blocked := true;
  end;
  perform pg_temp.afirmar(v_blocked, 'un lote de más de 500 debía rechazarse');
end;
$tope$;

-- 4 · roles sin acceso: soporte (sin override) y una identidad deshabilitada.
do $denied_roles$
declare v_user uuid; v_blocked boolean;
begin
  foreach v_user in array array[
    'aaaaaaaa-5750-0000-0000-000000000005'::uuid,
    'aaaaaaaa-5750-0000-0000-000000000006'::uuid
  ] loop
    perform pg_catalog.set_config('request.jwt.claim.sub', v_user::text, true);
    v_blocked := false;
    begin
      perform * from public.sales_order_invoice_refs(array['71000000-5750-0000-0000-000000000001'::uuid]);
    exception when insufficient_privilege then v_blocked := true;
    end;
    perform pg_temp.afirmar(v_blocked, 'una identidad sin acceso ejecutó la RPC');
  end loop;
end;
$denied_roles$;
do $allowed_roles$
declare v_user uuid;
begin
  foreach v_user in array array[
    'aaaaaaaa-5750-0000-0000-000000000001'::uuid,
    'aaaaaaaa-5750-0000-0000-000000000003'::uuid,
    'aaaaaaaa-5750-0000-0000-000000000004'::uuid
  ] loop
    perform pg_catalog.set_config('request.jwt.claim.sub', v_user::text, true);
    perform pg_temp.afirmar(
      (select count(*) from public.sales_order_invoice_refs(array['71000000-5750-0000-0000-000000000001'::uuid])) = 3,
      'un rol permitido perdió sus referencias');
  end loop;
end;
$allowed_roles$;

reset role;
insert into public.studio_role_module_overrides values
  ('10000000-5750-0000-0000-000000000001', 'commercial', 'sales-orders', false),
  ('10000000-5750-0000-0000-000000000001', 'support', 'sales-orders', true);
set local role authenticated;
set local "request.jwt.claim.sub" = 'aaaaaaaa-5750-0000-0000-000000000002';
do $revoke$
declare v_blocked boolean := false;
begin
  begin
    perform * from public.sales_order_invoice_refs(array['71000000-5750-0000-0000-000000000001'::uuid]);
  exception when insufficient_privilege then v_blocked := true;
  end;
  perform pg_temp.afirmar(v_blocked, 'la revocación explícita del override se ignoró');
end;
$revoke$;
set local "request.jwt.claim.sub" = 'aaaaaaaa-5750-0000-0000-000000000005';
select pg_temp.afirmar(
  (select count(*) from public.sales_order_invoice_refs(array['71000000-5750-0000-0000-000000000001'::uuid])) = 3,
  'la concesión explícita del override se ignoró');
set local "request.jwt.claim.sub" = 'bbbbbbbb-5750-0000-0000-000000000001';
select pg_temp.afirmar(
  (select count(*) from public.sales_order_invoice_refs(array['72000000-5750-0000-0000-000000000001'::uuid]) as r
   where r.currency = 'CNY' and r.fx_rate = 7.1) = 1,
  'el tenant B debía ver solo su factura CNY con su tasa, sin el override del A');
select pg_temp.afirmar(
  (select count(*) from public.sales_order_invoice_refs(array['71000000-5750-0000-0000-000000000001'::uuid])) = 0,
  'el tenant B no debía ver facturas colgadas de una orden del A');
reset role;

select 'TEST 0575 GREEN: ' || currval('pg_temp.aserciones') || ' aserciones' as resultado;
rollback;
select pg_catalog.to_regclass('public.invoices') is null as ov_facturas_0575_fixture_rolled_back;
