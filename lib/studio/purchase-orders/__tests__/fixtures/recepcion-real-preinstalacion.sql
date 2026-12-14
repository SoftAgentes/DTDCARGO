-- Datos de la web anterior presentes antes de instalar la migración.
begin;
create schema compras_test;
grant usage on schema compras_test to authenticated, anon;

create function compras_test.id(p_label text) returns uuid language sql immutable as $$
  select md5('oc-cxp-esquema-real:' || p_label)::uuid
$$;

insert into public.tenants (id, slug, display_name) values
  (compras_test.id('preinstalacion'), 'compras-preinstalacion', 'Preinstalación ficticia');
insert into public.suppliers (id, tenant_id, supplier_code, name) values
  (compras_test.id('prv-historico'), compras_test.id('preinstalacion'), 'PRV-0001', 'Proveedor ficticio');
insert into public.accounts (id, tenant_id, code, name, type, is_postable) values
  (compras_test.id('costo-historico'), compras_test.id('preinstalacion'), '5.12', 'Costo', 'CGS', true);
insert into public.supplier_bills (
  id, tenant_id, bill_code, supplier_id, supplier_name, expense_account_id, total_amount, due_date, reference
) values (
  compras_test.id('cxp-historica'), compras_test.id('preinstalacion'),
  'CXP-2026-0001', compras_test.id('prv-historico'), 'Proveedor ficticio',
  compras_test.id('costo-historico'), 42, '2026-12-15', 'CA9091'
);
insert into public.purchase_orders (
  id, tenant_id, purchase_order_code, supplier_name, status, total_cost_usd, bill_id
) values
  (compras_test.id('oc-historica'), compras_test.id('preinstalacion'), 'CA9091', 'Proveedor logístico',
    'facturada', 42, compras_test.id('cxp-historica')),
  (compras_test.id('oc-ambigua'), compras_test.id('preinstalacion'), 'CA9092', 'Proveedor logístico',
    'facturada', 42, null);
commit;
