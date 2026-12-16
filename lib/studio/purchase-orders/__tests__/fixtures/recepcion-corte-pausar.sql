-- Operador dueño de la tabla y la función, después de cerrar el ingreso de
-- escrituras de Studio. En este repositorio solo se ensaya en base ficticia.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
alter table public.purchase_orders alter column bill_origin_ready set default false;
revoke execute on function public.receive_purchase_order_and_create_bill(uuid, uuid, uuid, date)
  from authenticated;
do $$
begin
  if has_function_privilege('authenticated',
       'public.receive_purchase_order_and_create_bill(uuid,uuid,uuid,date)', 'EXECUTE') then
    raise exception 'PO_BILL_PAUSE_INEFFECTIVE';
  end if;
end;
$$;
commit;
