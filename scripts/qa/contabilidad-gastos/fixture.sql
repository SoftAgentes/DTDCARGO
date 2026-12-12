-- Fixture desechable para el recorrido de solo lectura de Contabilidad a Gastos.
begin;
insert into public.tenants (id, slug, display_name) values
  (md5('gastos-lab:tenant-a')::uuid, 'gastos-lab-a', 'Tenant ficticio A'),
  (md5('gastos-lab:tenant-b')::uuid, 'gastos-lab-b', 'Tenant ficticio B');

insert into auth.users (id, email) values
  (md5('gastos-lab:contabilidad-a')::uuid, 'contabilidad-a@fixture.invalid'),
  (md5('gastos-lab:contabilidad-b')::uuid, 'contabilidad-b@fixture.invalid');

insert into public.user_profiles (user_id, locale) values
  (md5('gastos-lab:contabilidad-a')::uuid, 'es-VE'),
  (md5('gastos-lab:contabilidad-b')::uuid, 'es-VE');

insert into public.user_tenants (user_id, tenant_id, role, region)
select md5('gastos-lab:contabilidad-' || suffix)::uuid, md5('gastos-lab:tenant-' || suffix)::uuid,
       'accounting', 've'
from (values ('a'), ('b')) as subjects(suffix);

insert into public.shipments (id, tenant_id, code, shipment_service)
values (md5('gastos-lab:shipment-a')::uuid, md5('gastos-lab:tenant-a')::uuid, 'GASTOS-LAB-CA', 'consolidado_lcl');

-- Los códigos largos comparten el término que el enlace coloca en q. Sus filas
-- solo desaparecen del resultado de Gastos cuando se aplica el mes correcto.
insert into public.expenses
  (id, tenant_id, user_id, expense_code, scope, shipment_id, amount, amount_usd,
   fx_rate, category, occurred_at, deleted_at)
select md5('gastos-lab:' || code)::uuid, md5('gastos-lab:tenant-' || owner)::uuid,
       md5('gastos-lab:contabilidad-' || owner)::uuid, code, scope::expense_scope,
       case when scope = 'shipment' then md5('gastos-lab:shipment-a')::uuid end,
       amount, amount, 1, 'otro', occurred_at::timestamptz, deleted_at::timestamptz
from (values
  ('a','EXP-2026-4101', 'external', 12.50, '2026-12-01T03:59:59.999999Z', null),
  ('a','EXP-2026-41010','external', 11.25, '2026-12-01T04:00:00.000000Z', null),
  ('a','EXP-2026-4201', 'shipment', 27.75, '2026-12-01T04:00:00.000000Z', null),
  ('a','EXP-2026-42010','shipment', 24.00, '2026-12-01T03:59:59.999999Z', null),
  ('a','EXP-2026-4103', 'external',  8.00, '2026-12-02T14:00:00Z', null),
  ('a','EXP-2026-4104', 'external',  9.00, '2026-12-02T14:00:00Z', '2026-12-03T14:00:00Z'),
  ('a','EXP-2026-4105', 'external',  7.00, '2026-12-02T14:00:00Z', null),
  ('b','EXP-2026-5101', 'external', 17.00, '2026-12-01T03:59:59.999999Z', null)
) as gastos(owner, code, scope, amount, occurred_at, deleted_at);

insert into public.accounts (id, tenant_id, code, name, type, is_postable) values
  (md5('gastos-lab:cuenta-gasto')::uuid, md5('gastos-lab:tenant-a')::uuid, '6.991', 'Gastos ficticios', 'G', true),
  (md5('gastos-lab:cuenta-caja')::uuid, md5('gastos-lab:tenant-a')::uuid, '1.1.1.991', 'Caja ficticia', 'A', true);

insert into public.journal_entries
  (id, tenant_id, entry_code, entry_date, status, source, expense_id, posted_at)
values
  (md5('gastos-lab:asiento-activo')::uuid, md5('gastos-lab:tenant-a')::uuid,
   'A-2026-9001', '2026-12-02', 'asentado', 'expense', md5('gastos-lab:EXP-2026-4103')::uuid, now()),
  (md5('gastos-lab:asiento-anulado')::uuid, md5('gastos-lab:tenant-a')::uuid,
   'A-2026-9002', '2026-12-01', 'anulado', 'expense', md5('gastos-lab:EXP-2026-4201')::uuid, now()),
  -- Ventana entre la inserción de la cabecera y la de las líneas.
  (md5('gastos-lab:asiento-incompleto')::uuid, md5('gastos-lab:tenant-a')::uuid,
   'A-2026-9003', '2026-12-02', 'asentado', 'expense', md5('gastos-lab:EXP-2026-4105')::uuid, now());

insert into public.journal_lines (entry_id, account_id, debit, credit) values
  (md5('gastos-lab:asiento-activo')::uuid, md5('gastos-lab:cuenta-gasto')::uuid, 8, 0),
  (md5('gastos-lab:asiento-activo')::uuid, md5('gastos-lab:cuenta-caja')::uuid, 0, 8),
  (md5('gastos-lab:asiento-anulado')::uuid, md5('gastos-lab:cuenta-gasto')::uuid, 27.75, 0),
  (md5('gastos-lab:asiento-anulado')::uuid, md5('gastos-lab:cuenta-caja')::uuid, 0, 27.75);
commit;
