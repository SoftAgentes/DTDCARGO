-- Operador dueño de la tabla y la función, tras drenar y retirar toda versión
-- con el escritor anterior. Este guion no se ejecuta durante 0577.
-- La instalación real también exige resolver el posteo idempotente de CxP.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
lock table public.purchase_orders in access exclusive mode;
do $$
begin
  if has_function_privilege('authenticated',
       'public.receive_purchase_order_and_create_bill(uuid,uuid,uuid,date)', 'EXECUTE')
     or not exists (
       select 1 from pg_attrdef d join pg_attribute a
         on a.attrelid = d.adrelid and a.attnum = d.adnum
       where d.adrelid = 'public.purchase_orders'::regclass and a.attname = 'bill_origin_ready'
         and pg_get_expr(d.adbin, d.adrelid) = 'false'
     ) then
    raise exception 'PO_BILL_ACTIVATION_REQUIRES_PAUSE';
  end if;
end;
$$;
alter table public.purchase_orders alter column bill_origin_ready set default true;
grant execute on function public.receive_purchase_order_and_create_bill(uuid, uuid, uuid, date)
  to authenticated;
commit;
