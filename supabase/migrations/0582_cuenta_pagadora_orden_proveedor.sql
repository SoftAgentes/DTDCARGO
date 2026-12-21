-- SDD-0489. Validar la cuenta pagadora antes de incorporar el pago al saldo.
set local lock_timeout = '5s';
set local statement_timeout = '30s';

create function public.guard_supplier_payment_cash_account()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  -- La referencia histórica se conserva si el pago sigue en la misma cuenta.
  if tg_op = 'UPDATE' and new.tenant_id is not distinct from old.tenant_id
    and new.cash_account_id is not distinct from old.cash_account_id then
    return new;
  end if;

  -- La clasificación de la cuenta queda estable hasta confirmar el pago.
  perform 1 from public.accounts as a
   where a.id = new.cash_account_id
     and a.tenant_id = new.tenant_id
     and a.is_postable
     and (a.qbo_type = 'Bank' or a.code like '1.1.1%')
   for share;
  if not found then
    raise exception 'PAYMENT_CASH_ACCOUNT' using errcode = '22023';
  end if;
  return new;
end;
$function$;

revoke all on function public.guard_supplier_payment_cash_account()
  from public, anon, authenticated, service_role;

create trigger supplier_payment_cash_account_guard
before insert or update of tenant_id, cash_account_id on public.supplier_payments
for each row execute function public.guard_supplier_payment_cash_account();
