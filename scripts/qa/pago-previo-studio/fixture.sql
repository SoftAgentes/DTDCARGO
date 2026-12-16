-- Datos desechables. El runner comprueba el directorio exacto del clúster local.
begin;
do $$
begin
  if current_database() <> 'dtd_pago_0582_lab'
     or inet_server_addr() is distinct from '127.0.0.1'::inet
     or current_setting('data_directory') is distinct from current_setting('dtd.qa_data_dir') then
    raise exception 'Esta semilla requiere el clúster efímero verificado del ensayo';
  end if;
end;
$$;
create function pg_temp.ficticio(etiqueta text) returns uuid language sql immutable as $$
  select md5('oc-cxp-esquema-real:' || etiqueta)::uuid
$$;

insert into public.tenants(id, slug, display_name) values
  (pg_temp.ficticio('empresa'), 'pagos-previos-qa', 'Compras ficticias');
insert into auth.users(id, email)
select pg_temp.ficticio(actor), actor || '@fixture.invalid'
from unnest(array['solicita','aprueba','supervisa']) actor;
insert into public.user_profiles(user_id, locale, first_name)
select pg_temp.ficticio(actor), 'es-VE', 'Perfil ficticio ' || actor
from unnest(array['solicita','aprueba','supervisa']) actor
on conflict (user_id) do nothing;
insert into public.user_tenants(user_id, tenant_id, role, region) values
  (pg_temp.ficticio('solicita'), pg_temp.ficticio('empresa'), 'admin', 've'),
  (pg_temp.ficticio('aprueba'), pg_temp.ficticio('empresa'), 'admin', 've'),
  (pg_temp.ficticio('supervisa'), pg_temp.ficticio('empresa'), 'support', 've');
insert into public.platform_admins(user_id) values (pg_temp.ficticio('supervisa'));
insert into public.studio_user_module_grants
  (tenant_id,user_id,module_id,can_view,can_edit,reason,sensitive_confirmed_at,effects_version)
  values (pg_temp.ficticio('empresa'),pg_temp.ficticio('supervisa'),'treasury',true,false,
          'Supervisión de prueba',now(),'test');

insert into public.suppliers(id, tenant_id, supplier_code, name) values
  (pg_temp.ficticio('proveedor'), pg_temp.ficticio('empresa'), 'PRV-0001', 'Proveedor de laboratorio');
insert into public.accounts(id, tenant_id, code, name, type, qbo_type, is_postable) values
  (pg_temp.ficticio('costo'), pg_temp.ficticio('empresa'), '5.12', 'Costo ficticio', 'CGS', null, true),
  (pg_temp.ficticio('control'), pg_temp.ficticio('empresa'), '2.1.1', 'Control CxP ficticio', 'P', null, true),
  (pg_temp.ficticio('banco'), pg_temp.ficticio('empresa'), '1.9.584', 'Banco ficticio', 'A', 'Bank', true);
insert into public.purchase_orders(id, tenant_id, purchase_order_code, supplier_name, status, total_cost_usd, bill_origin_ready)
values (pg_temp.ficticio('compra'), pg_temp.ficticio('empresa'), 'CA9584', 'Proveedor de laboratorio', 'recibida', 42, true);
set local role authenticated;
select set_config('request.jwt.claim.sub', md5('oc-cxp-esquema-real:supervisa')::uuid::text, true);
do $$
begin
  if (public.is_platform_admin() and public.user_has_module('treasury', false)
      and not public.user_has_module('treasury', true)) is not true then
    raise exception 'Falta la identidad de supervisión del ensayo';
  end if;
end;
$$;
select set_config('request.jwt.claim.sub', md5('oc-cxp-esquema-real:solicita')::uuid::text, true);
select public.receive_purchase_order_and_create_bill(
  md5('oc-cxp-esquema-real:compra')::uuid, md5('oc-cxp-esquema-real:proveedor')::uuid,
  md5('oc-cxp-esquema-real:costo')::uuid, null::date
);
commit;
