-- Extiende el modelo mínimo de recepción. El replay nativo usa 0078, 0133,
-- 0495 y 0511 reales, en especial sus ACL y triggers contables.
create table public.accounting_settings (tenant_id uuid primary key, closing_date date);

create function public.assert_studio_role(p_roles text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.user_tenants u where u.user_id = auth.uid()
    and u.tenant_id = public.get_user_tenant_id() and u.disabled_at is null and u.role = any(p_roles)) then
    raise exception 'Sin permiso en laboratorio' using errcode = '42501';
  end if;
end;
$$;

create function public.get_accounting_closing_date(p_tenant_id uuid) returns date
language sql stable as $$ select closing_date from public.accounting_settings where tenant_id = p_tenant_id $$;

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  entry_code text not null,
  entry_date date not null,
  memo text,
  status text not null,
  source text not null,
  bill_id uuid references public.supplier_bills(id),
  posted_at timestamptz,
  deleted_at timestamptz,
  reverses_entry_id uuid references public.journal_entries(id),
  unique (tenant_id, entry_code)
);

create table public.journal_lines (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.journal_entries(id),
  account_id uuid not null references public.accounts(id),
  debit numeric(14,2) not null,
  credit numeric(14,2) not null,
  line_memo text,
  check ((debit > 0 and credit = 0) or (credit > 0 and debit = 0))
);

alter table public.supplier_bills add column journal_entry_id uuid references public.journal_entries(id);

create sequence public.fixture_journal_sequence;
create function public.next_entry_code(p_tenant_id uuid) returns text language sql as $$
  select 'A-2026-' || lpad(nextval('public.fixture_journal_sequence')::text, 4, '0')
$$;

grant select, insert, update, delete on public.journal_entries to authenticated;
grant select, insert on public.journal_lines to authenticated;
grant select on public.accounting_settings to authenticated;
grant usage on sequence public.fixture_journal_sequence to authenticated;
grant update (journal_entry_id) on public.supplier_bills to authenticated;

alter table public.journal_entries enable row level security;
alter table public.journal_lines enable row level security;
create policy fixture_journal_entries on public.journal_entries to authenticated
  using (tenant_id = public.get_user_tenant_id()) with check (tenant_id = public.get_user_tenant_id());
create policy fixture_journal_lines on public.journal_lines to authenticated using (
  exists(select 1 from public.journal_entries where id = entry_id and tenant_id = public.get_user_tenant_id())
) with check (exists(select 1 from public.journal_entries where id = entry_id and tenant_id = public.get_user_tenant_id()));

create function public.fixture_fail_credit_line() returns trigger language plpgsql as $$
begin
  if new.credit > 0 and current_setting('fixture.fail_credit_line', true) = 'on' then
    raise exception 'FALLO_DE_LINEA_FICTICIO' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger fixture_fail_credit_line before insert on public.journal_lines
for each row execute function public.fixture_fail_credit_line();
