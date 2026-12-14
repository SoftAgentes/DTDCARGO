begin;

insert into auth.users (id, email) values
  (compras_test.id('http-otro-tenant'), 'compras-otro-tenant@fixture.invalid');
insert into public.user_profiles (user_id) values (compras_test.id('http-otro-tenant'))
  on conflict (user_id) do nothing;
insert into public.user_tenants (user_id, tenant_id, role) values
  (compras_test.id('http-otro-tenant'), compras_test.id('otro'), 'accounting');

select compras_test.ready_order('http-vinculo', 'CA9021');
select compras_test.ready_order('http-colision', 'CA9022');
select compras_test.ready_order('navegador', 'CA9023');
select compras_test.ready_order('navegador-reintento', 'CA9024');

commit;
