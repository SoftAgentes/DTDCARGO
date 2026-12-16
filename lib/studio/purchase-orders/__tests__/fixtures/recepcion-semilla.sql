insert into public.user_tenants (user_id, tenant_id, role, disabled_at) values
  (fixture_id('contabilidad'), fixture_id('tenant-a'), 'accounting', null),
  (fixture_id('comercial'), fixture_id('tenant-a'), 'commercial', null),
  (fixture_id('suspendido'), fixture_id('tenant-a'), 'accounting', current_timestamp);

insert into public.suppliers (id, tenant_id, name, deleted_at) values
  (fixture_id('prv'), fixture_id('tenant-a'), 'Proveedor sintético', null),
  (fixture_id('homonimo'), fixture_id('tenant-a'), 'Proveedor sintético', null),
  (fixture_id('prv-ajeno'), fixture_id('tenant-b'), 'Proveedor sintético', null),
  (fixture_id('prv-archivado'), fixture_id('tenant-a'), 'Proveedor archivado', current_timestamp);

insert into public.accounts (id, tenant_id, code, qbo_type, is_postable) values
  (fixture_id('costo'), fixture_id('tenant-a'), '5.1', null, true),
  (fixture_id('costo-ajeno'), fixture_id('tenant-b'), '5.1', null, true),
  (fixture_id('costo-inactivo'), fixture_id('tenant-a'), '5.2', null, false),
  (fixture_id('banco'), fixture_id('tenant-a'), '1.1.1', 'Bank', true);

insert into public.supplier_bills (
  id, tenant_id, bill_code, supplier_id, supplier_name, expense_account_id,
  total_amount, due_date, reference
) values (
  fixture_id('cxp-manual'), fixture_id('tenant-a'), next_bill_code(fixture_id('tenant-a')),
  fixture_id('prv'), 'Proveedor sintético', fixture_id('costo'), 42, '2026-12-15', 'CA0001'
);

insert into public.purchase_orders (
  id, tenant_id, purchase_order_code, status, total_cost_usd, bill_id, bill_origin_ready
) values
  (fixture_id('orden'), fixture_id('tenant-a'), 'CA0001', 'recibida', 42, null, true),
  (fixture_id('orden-confirmada'), fixture_id('tenant-a'), 'CA0002', 'confirmada', 42, null, true),
  (fixture_id('orden-carrera'), fixture_id('tenant-a'), 'CA0003', 'recibida', 42, null, true),
  (fixture_id('orden-legada'), fixture_id('tenant-a'), 'CA0004', 'recibida', 42, null, false),
  (fixture_id('orden-legada-sin-id'), fixture_id('tenant-a'), 'CA0005', 'facturada', 42, null, false),
  (fixture_id('orden-legada-vinculada'), fixture_id('tenant-a'), 'CA0006', 'facturada', 42, fixture_id('cxp-manual'), false),
  (fixture_id('orden-ajena'), fixture_id('tenant-b'), 'CA0001', 'recibida', 42, null, true);

-- Un trigger de prueba simula una escritura suprimida después del INSERT.
create function public.fixture_reject_purchase_link() returns trigger
language plpgsql as $$
begin
  if current_setting('fixture.reject_link', true) = 'on' and new.bill_id is not null then
    return null;
  end if;
  return new;
end;
$$;

create trigger fixture_reject_purchase_link before update of bill_id on public.purchase_orders
  for each row execute function public.fixture_reject_purchase_link();
