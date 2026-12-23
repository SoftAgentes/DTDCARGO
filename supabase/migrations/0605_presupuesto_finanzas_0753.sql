-- SDD-0753 · Presupuesto financiero (Fase 4 de reportes estilo QuickBooks).
--
-- NO APLICADA A PRODUCCIÓN. Aplicar exige OK nominal de Sam nombrando este
-- archivo y el runbook docs/runbooks/aplicar-migraciones-prod.md.
--
-- Crea public.budgets: presupuesto por tenant, cuenta contable postable de
-- resultado (I, CGS o G), período/mes, monto, moneda con tasa explícita cuando
-- no es USD, responsable y versión. Es aditiva y compatible con la web
-- anterior (migrate-first): no toca tablas existentes ni sus RLS.
--
-- Idempotente: se puede aplicar dos veces sin error ni pérdida de filas.
-- RLS: lectura solo con studio_can_read_money() (accounting/admin, sin
-- ampliar); escritura solo accounting/admin del tenant. Sin anon ni rol de
-- servicio en el código de reportes/captura.

set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $preflight$
begin
  if pg_catalog.to_regclass('public.tenants') is null
     or pg_catalog.to_regclass('public.accounts') is null then
    raise exception '0605 requiere public.tenants y public.accounts';
  end if;
  if pg_catalog.to_regprocedure('public.get_user_tenant_id()') is null
     or pg_catalog.to_regprocedure('public.current_studio_role()') is null
     or pg_catalog.to_regprocedure('public.studio_can_read_money()') is null
     or pg_catalog.to_regprocedure('public.touch_updated_at()') is null
     or pg_catalog.to_regprocedure('auth.uid()') is null then
    raise exception '0605 requiere get_user_tenant_id, current_studio_role, studio_can_read_money, touch_updated_at y auth.uid';
  end if;
  if pg_catalog.to_regclass('public.budgets') is not null then
    if (select count(*)
          from information_schema.columns
         where table_schema = 'public'
           and table_name = 'budgets'
           and column_name in ('id', 'tenant_id', 'account_id', 'period_month',
                               'amount', 'currency', 'fx_rate', 'responsible',
                               'version', 'created_by', 'created_at', 'updated_at')) <> 12 then
      raise exception '0605 abortado: public.budgets ya existe con columnas distintas';
    end if;
  end if;
end;
$preflight$;

create table if not exists public.budgets (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants(id) on delete cascade,
  account_id    uuid not null references public.accounts(id) on delete restrict,
  period_month  date not null,
  amount        numeric(14,2) not null,
  currency      text not null default 'USD',
  fx_rate       numeric(20,8),
  responsible   text not null,
  version       text not null,
  created_by    uuid not null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint budgets_tenant_version_account_period_key
    unique (tenant_id, version, account_id, period_month),
  constraint budgets_period_month_first_day_check
    check (extract(day from period_month) = 1),
  constraint budgets_amount_range_check
    check (amount >= 0 and amount < 1000000000000 and round(amount, 2) = amount),
  constraint budgets_currency_check
    check (currency in ('USD', 'VES', 'CNY')),
  constraint budgets_fx_rate_check
    check (
      (currency = 'USD' and fx_rate is null)
      or (currency in ('VES', 'CNY') and fx_rate is not null and fx_rate > 0 and fx_rate < 1000000000000)
    ),
  constraint budgets_responsible_check
    check (responsible = btrim(responsible) and char_length(responsible) between 1 and 120),
  constraint budgets_version_check
    check (version = btrim(version) and char_length(version) between 1 and 60)
);

comment on table public.budgets is
  'SDD-0753: presupuesto por tenant, cuenta postable de resultado, mes, monto, moneda, responsable y versión. Idempotente; RLS de dinero (lectura accounting/admin, escritura accounting/admin).';

create index if not exists budgets_tenant_version_period_idx
  on public.budgets (tenant_id, version, period_month);
create index if not exists budgets_tenant_account_idx
  on public.budgets (tenant_id, account_id);

-- Integridad: la cuenta debe ser postable de resultado del mismo tenant.
create or replace function public.budgets_account_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.tenant_id is null or new.account_id is null then
    raise exception 'budgets: tenant y cuenta son obligatorios' using errcode = '23514';
  end if;
  if not exists (
    select 1
      from public.accounts a
     where a.id = new.account_id
       and a.tenant_id = new.tenant_id
       and a.type::text in ('I', 'CGS', 'G')
       and a.is_postable
  ) then
    raise exception 'budgets: la cuenta debe ser postable de resultado (I, CGS o G) del mismo tenant'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function public.budgets_account_guard() is
  'SDD-0753: exige cuenta postable de resultado (I, CGS o G) del mismo tenant en public.budgets.';

revoke execute on function public.budgets_account_guard() from public, anon, authenticated;

drop trigger if exists budgets_account_guard on public.budgets;
create trigger budgets_account_guard
  before insert or update of tenant_id, account_id on public.budgets
  for each row execute function public.budgets_account_guard();

drop trigger if exists budgets_touch_updated_at on public.budgets;
create trigger budgets_touch_updated_at
  before update on public.budgets
  for each row execute function public.touch_updated_at();

-- Grants explícitos (auto-expose new tables OFF).
revoke all on public.budgets from public, anon;
grant select, insert, update, delete on public.budgets to authenticated;

alter table public.budgets enable row level security;

drop policy if exists budgets_select_dinero on public.budgets;
create policy budgets_select_dinero
  on public.budgets for select
  to authenticated
  using (
    tenant_id = (select public.get_user_tenant_id())
    and (select public.studio_can_read_money())
  );

drop policy if exists budgets_insert_dinero on public.budgets;
create policy budgets_insert_dinero
  on public.budgets for insert
  to authenticated
  with check (
    tenant_id = (select public.get_user_tenant_id())
    and (select public.current_studio_role()) in ('accounting', 'admin')
  );

drop policy if exists budgets_update_dinero on public.budgets;
create policy budgets_update_dinero
  on public.budgets for update
  to authenticated
  using (
    tenant_id = (select public.get_user_tenant_id())
    and (select public.current_studio_role()) in ('accounting', 'admin')
  )
  with check (
    tenant_id = (select public.get_user_tenant_id())
    and (select public.current_studio_role()) in ('accounting', 'admin')
  );

drop policy if exists budgets_delete_dinero on public.budgets;
create policy budgets_delete_dinero
  on public.budgets for delete
  to authenticated
  using (
    tenant_id = (select public.get_user_tenant_id())
    and (select public.current_studio_role()) in ('accounting', 'admin')
  );

do $postflight$
begin
  if (select count(*)
        from information_schema.columns
       where table_schema = 'public'
         and table_name = 'budgets'
         and column_name in ('id', 'tenant_id', 'account_id', 'period_month',
                             'amount', 'currency', 'fx_rate', 'responsible',
                             'version', 'created_by', 'created_at', 'updated_at')) <> 12 then
    raise exception '0605: faltan columnas en public.budgets';
  end if;
  if not exists (
    select 1 from pg_catalog.pg_class c
     where c.oid = pg_catalog.to_regclass('public.budgets')
       and c.relrowsecurity
  ) then
    raise exception '0605: public.budgets no tiene RLS activa';
  end if;
  if (select count(*)
        from pg_catalog.pg_policies p
       where p.schemaname = 'public'
         and p.tablename = 'budgets'
         and p.policyname in ('budgets_select_dinero', 'budgets_insert_dinero',
                              'budgets_update_dinero', 'budgets_delete_dinero')) <> 4 then
    raise exception '0605: faltan políticas RLS en public.budgets';
  end if;
  if not exists (select 1 from pg_catalog.pg_trigger
                  where tgrelid = pg_catalog.to_regclass('public.budgets')
                    and tgname = 'budgets_account_guard'
                    and not tgisinternal)
     or not exists (select 1 from pg_catalog.pg_trigger
                     where tgrelid = pg_catalog.to_regclass('public.budgets')
                       and tgname = 'budgets_touch_updated_at'
                       and not tgisinternal) then
    raise exception '0605: faltan triggers en public.budgets';
  end if;
  if pg_catalog.has_table_privilege('anon', 'public.budgets', 'SELECT')
     or pg_catalog.has_table_privilege('anon', 'public.budgets', 'INSERT')
     or not pg_catalog.has_table_privilege('authenticated', 'public.budgets', 'SELECT') then
    raise exception '0605: privilegios de public.budgets inválidos';
  end if;
end;
$postflight$;
