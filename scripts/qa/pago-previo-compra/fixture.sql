-- Solo después del replay del esquema y las dos semillas de compras en el clúster efímero.
reset request.jwt.claim.sub;
insert into public.accounts (id, tenant_id, code, name, type, qbo_type, is_postable) values
  (compras_test.id('ap'), compras_test.id('tenant'), '2.1.1', 'Control', 'P', null, true),
  (compras_test.id('banco'), compras_test.id('tenant'), '1.9.584', 'Banco', 'A', 'Bank', true);
insert into auth.users (id,email) values
  (compras_test.id('admin2'),'admin2@fixture.invalid'),
  (compras_test.id('admin-otro'),'otro@fixture.invalid'),
  (compras_test.id('plataforma'),'plataforma@fixture.invalid');
insert into public.user_profiles(user_id) values
  (compras_test.id('admin2')),(compras_test.id('admin-otro')),(compras_test.id('plataforma'))
  on conflict (user_id) do nothing;
insert into public.user_tenants (user_id,tenant_id,role) values
  (compras_test.id('admin2'),compras_test.id('tenant'),'admin'),
  (compras_test.id('admin-otro'),compras_test.id('otro'),'admin'),
  (compras_test.id('plataforma'),compras_test.id('tenant'),'support');
insert into public.platform_admins(user_id) values (compras_test.id('plataforma'));
insert into public.studio_user_module_grants
  (tenant_id,user_id,module_id,can_view,can_edit,reason,sensitive_confirmed_at,effects_version)
  values (compras_test.id('tenant'),compras_test.id('plataforma'),'treasury',true,false,'Prueba de lectura',now(),'test');

create function compras_test.pedir(p_label text,p_bill uuid,p_amount numeric default 12)
returns jsonb language sql as $$
  select public.request_purchase_payment(compras_test.id(p_label),p_bill,p_amount,compras_test.id('banco'),
    'transferencia',date '2026-12-16',null,null,'Abono por excepción','Documento ficticio')
$$;

create function compras_test.pago_ordinario(p_bill uuid) returns jsonb language sql as $$
  select public.register_supplier_payment_order(p_bill, 1, compras_test.id('banco'),
    'transferencia',date '2026-12-16',null,null)
$$;
grant execute on function compras_test.pedir(text,uuid,numeric), compras_test.pago_ordinario(uuid) to authenticated;
