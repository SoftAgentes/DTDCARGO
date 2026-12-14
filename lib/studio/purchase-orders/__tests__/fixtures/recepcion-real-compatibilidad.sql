-- Se ejecuta después del replay de origin/main y del SQL candidato.
begin;

create function compras_test.check(p_ok boolean, p_label text) returns void
language plpgsql as $$
begin
  if p_ok is not true then
    raise exception 'OC_CXP_%', p_label;
  end if;
end;
$$;

select compras_test.check(
  (select status = 'facturada' and bill_id = compras_test.id('cxp-historica')
     and not bill_origin_ready and enforced_bill_id is null
   from public.purchase_orders where id = compras_test.id('oc-historica'))
  and (select status = 'facturada' and bill_id is null and not bill_origin_ready and enforced_bill_id is null
       from public.purchase_orders where id = compras_test.id('oc-ambigua'))
  and (select purchase_order_id is null and total_amount = 42 and reference = 'CA9091'
       from public.supplier_bills where id = compras_test.id('cxp-historica')),
  'HISTORICO_PREEXISTENTE_INTACTO'
);

create function compras_test.as_user(p_label text) returns text language sql as $$
  select set_config('request.jwt.claim.sub', compras_test.id(p_label)::text, false)
$$;

create function compras_test.receive(p_order text, p_supplier text default 'prv', p_account text default 'costo')
returns jsonb language sql as $$
  select public.receive_purchase_order_and_create_bill(
    compras_test.id(p_order), compras_test.id(p_supplier), compras_test.id(p_account)
  )
$$;

create function compras_test.manual_bill(p_label text, p_code text, p_ref text) returns uuid
language sql as $$
  insert into public.supplier_bills (
    id, tenant_id, bill_code, supplier_id, supplier_name, expense_account_id,
    currency, total_amount, issue_date, due_date, reference
  ) values (
    compras_test.id(p_label), compras_test.id('tenant'), p_code, compras_test.id('prv'),
    'Proveedor sintético', compras_test.id('costo'), 'USD', 42, current_date, current_date, p_ref
  ) returning id
$$;

create function compras_test.new_order(p_label text, p_code text) returns uuid
language sql as $$
  insert into public.purchase_orders (
    id, tenant_id, purchase_order_code, client_markbox, supplier_id, supplier_name,
    sales_order_id, status, total_cost_usd, notes
  ) values (
    compras_test.id(p_label), compras_test.id('tenant'), p_code, null, null,
    'Proveedor sintético', null, 'borrador', 42, null
  ) returning id
$$;

grant execute on all functions in schema compras_test to authenticated, anon;

insert into auth.users (id, email) values
  (compras_test.id('contabilidad'), 'compras-contabilidad@fixture.invalid'),
  (compras_test.id('admin'), 'compras-admin@fixture.invalid'),
  (compras_test.id('comercial'), 'compras-comercial@fixture.invalid'),
  (compras_test.id('suspendido'), 'compras-suspendido@fixture.invalid');
insert into public.user_profiles (user_id) values
  (compras_test.id('contabilidad')), (compras_test.id('admin')),
  (compras_test.id('comercial')), (compras_test.id('suspendido'))
on conflict (user_id) do nothing;
insert into public.tenants (id, slug, display_name) values
  (compras_test.id('tenant'), 'compras-fixture', 'Compras fixture'),
  (compras_test.id('otro'), 'compras-ajeno-fixture', 'Compras ajeno fixture');
insert into public.user_tenants (user_id, tenant_id, role, disabled_at) values
  (compras_test.id('contabilidad'), compras_test.id('tenant'), 'accounting', null),
  (compras_test.id('admin'), compras_test.id('tenant'), 'admin', null),
  (compras_test.id('comercial'), compras_test.id('tenant'), 'commercial', null),
  (compras_test.id('suspendido'), compras_test.id('tenant'), 'accounting', current_timestamp);
insert into public.suppliers (id, tenant_id, supplier_code, name, deleted_at) values
  (compras_test.id('prv'), compras_test.id('tenant'), 'PRV-0001', 'Proveedor sintético', null),
  (compras_test.id('homonimo'), compras_test.id('tenant'), 'PRV-0002', 'Proveedor sintético', null),
  (compras_test.id('archivado'), compras_test.id('tenant'), 'PRV-0003', 'Archivado', current_timestamp),
  (compras_test.id('prv-ajeno'), compras_test.id('otro'), 'PRV-0001', 'Proveedor sintético', null);
insert into public.accounts (id, tenant_id, code, name, type, is_postable) values
  (compras_test.id('costo'), compras_test.id('tenant'), '5.12', 'Costo', 'CGS', true),
  (compras_test.id('costo-no-posteable'), compras_test.id('tenant'), '5.13', 'Grupo', 'CGS', false),
  (compras_test.id('costo-ajeno'), compras_test.id('otro'), '5.12', 'Costo', 'CGS', true);

select compras_test.check(
  not p.prosecdef
  and has_function_privilege('authenticated', p.oid, 'EXECUTE')
  and not has_function_privilege('anon', p.oid, 'EXECUTE')
  and not has_function_privilege('service_role', p.oid, 'EXECUTE'),
  'INVOKER_Y_ACL'
)
from pg_proc p
where p.oid = 'public.receive_purchase_order_and_create_bill(uuid,uuid,uuid,date)'::regprocedure;

select compras_test.check(
  not has_column_privilege('authenticated', 'purchase_orders', 'bill_origin_ready', 'INSERT')
  and not has_column_privilege('authenticated', 'purchase_orders', 'bill_origin_ready', 'UPDATE')
  and not has_column_privilege('authenticated', 'purchase_orders', 'enforced_bill_id', 'INSERT')
  and not has_column_privilege('authenticated', 'purchase_orders', 'enforced_bill_id', 'UPDATE')
  and (select bool_and(has_column_privilege('authenticated', 'purchase_orders', attname, 'INSERT')
                       and has_column_privilege('authenticated', 'purchase_orders', attname, 'UPDATE'))
       from pg_attribute where attrelid = 'purchase_orders'::regclass and attnum > 0
         and not attisdropped and attname not in ('bill_origin_ready', 'enforced_bill_id')),
  'MARCADOR_Y_COLUMNAS_COMPATIBLES'
);

set role authenticated;
select compras_test.as_user('contabilidad');
select compras_test.check(user_has_module('purchase-orders', true), 'CONTABILIDAD_EDITA_OC');
select compras_test.new_order('legada', 'CA9001');
select compras_test.new_order('legada-enlazada', 'CA9002');
update purchase_orders set status = 'recibida'
where id in (compras_test.id('legada'), compras_test.id('legada-enlazada'));
select compras_test.manual_bill('manual-legada', next_bill_code(compras_test.id('tenant')), 'CA9002');
update purchase_orders set status = 'facturada', bill_id = compras_test.id('manual-legada')
where id = compras_test.id('legada-enlazada');
select compras_test.check(
  (select not bill_origin_ready and status = 'facturada' and bill_id = compras_test.id('manual-legada')
   from purchase_orders where id = compras_test.id('legada-enlazada')),
  'WEB_ANTERIOR_EN_FASE_COMPATIBLE'
);
reset role;

-- Solo las órdenes ficticias de este ensayo nacen con el marcador explícito.
-- El default de la instalación sigue en false durante todos los escenarios.
create function compras_test.ready_order(p_label text, p_code text) returns uuid
language sql as $$
  insert into public.purchase_orders (
    id, tenant_id, purchase_order_code, supplier_name, status, total_cost_usd, bill_origin_ready
  ) values (
    compras_test.id(p_label), compras_test.id('tenant'), p_code,
    'Proveedor logístico ficticio', 'recibida', 42, true
  ) returning id
$$;
revoke all on function compras_test.ready_order(text, text) from public, authenticated, anon;
select compras_test.ready_order('nueva', 'CA9003');
select compras_test.ready_order('carrera-misma', 'CA9004');
select compras_test.ready_order('carrera-una', 'CA9005');
select compras_test.ready_order('carrera-dos', 'CA9006');
select compras_test.ready_order('directa', 'CA9007');

set role authenticated;
select compras_test.as_user('contabilidad');
select compras_test.new_order('alta-default', 'CA9008');
select compras_test.check(
  (select count(*) = 5 from purchase_orders
   where bill_origin_ready and purchase_order_code between 'CA9003' and 'CA9007')
  and (select not bill_origin_ready from purchase_orders where id = compras_test.id('legada'))
  and (select not bill_origin_ready from purchase_orders where id = compras_test.id('alta-default')),
  'FIXTURES_EXPLICITAS_Y_DEFAULT_FALSO'
);

do $$
declare
  v_case text[];
  v_constraint text;
begin
  perform compras_test.check(
    exists (select 1 from suppliers where id = compras_test.id('prv') for share)
    and exists (select 1 from accounts where id = compras_test.id('costo') for share),
    'CONTABILIDAD_FOR_SHARE'
  );
  begin
    update purchase_orders set bill_origin_ready = true where id = compras_test.id('legada');
    raise exception 'MARCADOR_EDITABLE';
  exception when insufficient_privilege then null;
  end;
  foreach v_case slice 1 in array array[
    ['legada', 'prv', 'costo', 'PO_BILL_LEGACY_REVIEW'],
    ['legada-enlazada', 'prv', 'costo', 'PO_BILL_LEGACY_REVIEW'],
    ['nueva', 'archivado', 'costo', 'PO_BILL_SUPPLIER_INVALID'],
    ['nueva', 'prv-ajeno', 'costo', 'PO_BILL_SUPPLIER_INVALID'],
    ['nueva', 'prv', 'costo-ajeno', 'PO_BILL_ACCOUNT_INVALID'],
    ['nueva', 'prv', 'costo-no-posteable', 'PO_BILL_ACCOUNT_INVALID']
  ] loop
    begin
      perform compras_test.receive(v_case[1], v_case[2], v_case[3]);
      raise exception 'FALTA_RECHAZO %', v_case[4];
    exception when check_violation then
      perform compras_test.check(sqlerrm = v_case[4], 'RECHAZO_' || v_case[4]);
    end;
  end loop;

  begin
    -- El flujo anterior marca recibida y crea una CxP sin origen antes del cierre.
    -- La FK solo bloquea el enlace final. Encapsular aquí las escrituras evita
    -- dejar ese escenario de riesgo persistido en el resto del replay.
    update purchase_orders set status = 'confirmada' where id = compras_test.id('directa');
    update purchase_orders set status = 'recibida' where id = compras_test.id('directa');
    perform compras_test.manual_bill('riesgo-escritor-anterior', next_bill_code(compras_test.id('tenant')), 'CA9007');
    perform compras_test.check(
      exists(select 1 from supplier_bills where id = compras_test.id('riesgo-escritor-anterior') and purchase_order_id is null),
      'ESCRITOR_ANTERIOR_PUEDE_CREAR_CXP_ANTES_DEL_VINCULO'
    );
    update purchase_orders set status = 'facturada', bill_id = compras_test.id('riesgo-escritor-anterior')
      where id = compras_test.id('directa');
    set constraints order_has_matching_bill immediate;
    raise exception 'ESCRITOR_ANTERIOR_ENLAZO_OBLIGACION_SIN_ORIGEN';
  exception when foreign_key_violation then
    get stacked diagnostics v_constraint = constraint_name;
    perform compras_test.check(v_constraint = 'order_has_matching_bill', 'FK_BLOQUEA_SOLO_EL_ENLACE_ANTERIOR');
  end;
  perform compras_test.check(
    (select status = 'recibida' and bill_id is null from purchase_orders where id = compras_test.id('directa'))
    and not exists (select 1 from supplier_bills where id = compras_test.id('riesgo-escritor-anterior')),
    'ROLLBACK_DEL_ENSAYO_ANTERIOR'
  );
  raise notice 'LA_FK_NO_CIERRA_EL_ESCRITOR_ANTERIOR';

  begin
    update purchase_orders set status = 'facturada', bill_id = compras_test.id('manual-legada')
    where id = compras_test.id('directa');
    set constraints order_has_matching_bill immediate;
    raise exception 'VINCULO_DIRECTO_INCOMPATIBLE';
  exception when foreign_key_violation then null;
  end;

  begin
    insert into supplier_bills (tenant_id, purchase_order_id, bill_code, supplier_id,
      expense_account_id, total_amount, due_date)
    values (compras_test.id('tenant'), compras_test.id('directa'), next_bill_code(compras_test.id('tenant')),
      compras_test.id('prv-ajeno'), compras_test.id('costo'), 42, current_date);
    raise exception 'ALTA_DIRECTA_CON_PROVEEDOR_AJENO';
  exception when check_violation then
    perform compras_test.check(sqlerrm = 'PO_BILL_SUPPLIER_INVALID', 'GUARDA_PRV_AJENO');
  end;

  begin
    insert into supplier_bills (tenant_id, purchase_order_id, bill_code, supplier_id,
      expense_account_id, total_amount, due_date)
    values (compras_test.id('tenant'), compras_test.id('directa'), next_bill_code(compras_test.id('tenant')),
      compras_test.id('prv'), compras_test.id('costo'), 42, current_date);
    set constraints bill_has_matching_order immediate;
    raise exception 'ALTA_DIRECTA_SIN_ENLACE';
  exception when foreign_key_violation then null;
  end;
end;
$$;

select compras_test.as_user('comercial');
do $$
begin
  begin
    perform compras_test.receive('nueva');
    raise exception 'COMERCIAL_CAUSO';
  exception when insufficient_privilege then
    perform compras_test.check(sqlerrm = 'PO_BILL_FORBIDDEN', 'ROL_COMERCIAL');
  end;
end;
$$;

select compras_test.as_user('suspendido');
do $$
begin
  begin
    perform compras_test.receive('nueva');
    raise exception 'SUSPENDIDO_CAUSO';
  exception when insufficient_privilege then
    perform compras_test.check(sqlerrm = 'PO_BILL_FORBIDDEN', 'ROL_SUSPENDIDO');
  end;
end;
$$;

select compras_test.as_user('admin');
select compras_test.check(user_has_module('purchase-orders', true), 'ADMIN_EDITA_OC');
select compras_test.check(
  exists (select 1 from suppliers where id = compras_test.id('prv') for share)
  and exists (select 1 from accounts where id = compras_test.id('costo') for share),
  'ADMIN_FOR_SHARE'
);
select compras_test.check(compras_test.receive('nueva', 'homonimo')->>'result' = 'created', 'ADMIN_CAUSA');
select compras_test.as_user('contabilidad');
select compras_test.check(compras_test.receive('nueva', 'homonimo')->>'result' = 'already_linked', 'CONTABILIDAD_REINTENTA');
select compras_test.check(
  (select supplier_id = compras_test.id('homonimo') from supplier_bills where purchase_order_id = compras_test.id('nueva')),
  'HOMONIMO_ELEGIDO_POR_ID'
);
reset role;

insert into public.studio_role_module_overrides (tenant_id, role, module_id, can_view, can_edit)
values (compras_test.id('tenant'), 'accounting', 'purchase-orders', true, false);
set role authenticated;
select compras_test.as_user('contabilidad');
select compras_test.check(
  user_has_module('purchase-orders', false) and not user_has_module('purchase-orders', true),
  'CONTABILIDAD_SOLO_LECTURA'
);
do $$
begin
  begin
    perform compras_test.receive('directa');
    raise exception 'CONTABILIDAD_SIN_EDICION_CAUSO';
  exception when insufficient_privilege then
    perform compras_test.check(sqlerrm = 'PO_BILL_FORBIDDEN', 'EDICION_EFECTIVA');
  end;
end;
$$;
reset role;
delete from public.studio_role_module_overrides
where tenant_id = compras_test.id('tenant') and role = 'accounting' and module_id = 'purchase-orders';

do $$ begin raise notice 'ACL_Y_COMPATIBILIDAD_REAL_OK'; end $$;
commit;
