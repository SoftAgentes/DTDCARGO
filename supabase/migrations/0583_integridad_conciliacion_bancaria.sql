-- SDD-0105 · Integridad del vínculo entre extracto bancario y Diario.
set local lock_timeout = '5s';

create or replace function public.bank_statement_lines_validate_match()
returns trigger
language plpgsql
volatile security definer set search_path = ''
as $function$
declare
  v_account uuid;
begin
  -- Una nota o una corrección sin vínculo no valida retrospectivamente el histórico.
  if tg_op = 'UPDATE' then
    if row(new.matched_entry_id, new.tenant_id, new.statement_id, new.status)
       is not distinct from row(old.matched_entry_id, old.tenant_id, old.statement_id, old.status) then
      return new;
    end if;
  end if;

  if (new.status = 'matched') is distinct from (new.matched_entry_id is not null) then
    raise exception 'El estado conciliado requiere un vínculo con el Diario.' using errcode = '23514';
  end if;
  if new.matched_entry_id is null then return new; end if;
  if pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'La conciliación requiere una transacción READ COMMITTED.' using errcode = '25000';
  end if;

  select s.account_id into v_account
    from public.bank_statements s
    join public.accounts a on a.id = s.account_id and a.tenant_id = s.tenant_id
    where s.id = new.statement_id and s.tenant_id = new.tenant_id;
  if not found then
    raise exception 'No se encontró la cuenta del extracto.' using errcode = '23514';
  end if;

  -- Evita esperar por un UUID inexistente o de otro tenant. La lectura decisoria es la siguiente.
  perform 1 from public.journal_entries e
    where e.id = new.matched_entry_id and e.tenant_id = new.tenant_id;
  if not found then
    raise exception 'Asiento no disponible para conciliar.' using errcode = '23514';
  end if;

  -- Orden compartido con 0497/0581: i3 primero, fila del Diario después.
  perform public.i3_lock_entry(new.matched_entry_id);
  perform e.id from public.journal_entries e
    where e.id = new.matched_entry_id and e.tenant_id = new.tenant_id
      and e.status = 'asentado' and e.deleted_at is null
    for share;
  if not found then
    raise exception 'Asiento no disponible para conciliar.' using errcode = '23514';
  end if;

  if not exists (select 1 from public.journal_lines l
    where l.entry_id = new.matched_entry_id and l.account_id = v_account) then
    raise exception 'El asiento no mueve la cuenta de este extracto.' using errcode = '23514';
  end if;
  return new;
end;
$function$;

create function public.bank_reconciliation_keep_linked_entry_live()
returns trigger
language plpgsql
volatile security definer set search_path = ''
as $function$
begin
  if tg_op = 'UPDATE' then
    if old.status <> 'asentado' or old.deleted_at is not null
       or row(new.status, new.deleted_at, new.id, new.tenant_id)
          is not distinct from row(old.status, old.deleted_at, old.id, old.tenant_id) then
      return new;
    end if;
  end if;
  -- El borrado físico del borrador manual conserva su contrato en otros aislamientos.
  -- Un borrador no admite vínculos nuevos. La FK también rechaza un vínculo histórico
  -- confirmado fuera del snapshot si su acción referencial encuentra esa versión.
  if pg_catalog.current_setting('transaction_isolation') <> 'read committed'
     and not (tg_op = 'DELETE' and old.status = 'borrador' and old.source = 'manual') then
    raise exception 'La operación de Diario requiere una transacción READ COMMITTED.' using errcode = '25000';
  end if;

  -- PostgreSQL ya bloqueó la fila de Diario. Lee el vínculo sin bloquearlo ni volver a tomar i3.
  -- La consulta alcanza vínculos históricos visibles, incluso del borrador manual.
  -- En READ COMMITTED también ve un cruce que confirmó mientras esperaba el UPDATE.
  if exists (select 1 from public.bank_statement_lines l where l.matched_entry_id = old.id) then
    raise exception 'Revierte primero la conciliación bancaria de este asiento.' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

alter function public.bank_statement_lines_validate_match() owner to postgres;
alter function public.bank_reconciliation_keep_linked_entry_live() owner to postgres;
revoke all on function public.bank_statement_lines_validate_match() from public, anon, authenticated, service_role;
revoke all on function public.bank_reconciliation_keep_linked_entry_live() from public, anon, authenticated, service_role;

create trigger bank_reconciliation_keep_linked_entry_live_trg
before update of id, tenant_id, status, deleted_at or delete on public.journal_entries
for each row execute function public.bank_reconciliation_keep_linked_entry_live();
