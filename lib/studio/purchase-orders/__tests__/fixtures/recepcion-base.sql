-- Modelo mínimo de laboratorio. Los roles, sesión y políticas son sintéticos.
-- Columnas usadas del contrato SDD-0044 y SDD-0071.
create role anon;
create role authenticated;
create role service_role nologin bypassrls;
create schema auth;
grant usage on schema auth to authenticated;

create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('fixture.user', true), '')::uuid
$$;

create table public.user_tenants (
  user_id uuid not null,
  tenant_id uuid not null,
  role text not null,
  disabled_at timestamptz,
  primary key (user_id, tenant_id)
);

create function public.get_user_tenant_id() returns uuid language sql stable as $$
  select nullif(current_setting('fixture.tenant', true), '')::uuid
$$;

create function public.user_has_module(p_module text, p_edit boolean) returns boolean
language sql stable as $$
  select p_module = 'purchase-orders' and p_edit
    and coalesce(current_setting('fixture.edit_orders', true) = 'on', false)
$$;

create table public.suppliers (
  id uuid primary key,
  tenant_id uuid not null,
  name text not null,
  deleted_at timestamptz
);

create table public.accounts (
  id uuid primary key,
  tenant_id uuid not null,
  code text not null,
  qbo_type text,
  is_postable boolean not null
);

create table public.supplier_bills (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  bill_code text not null,
  supplier_id uuid not null references public.suppliers(id),
  supplier_name text not null,
  concept text,
  expense_account_id uuid not null references public.accounts(id),
  currency text not null default 'USD',
  fx_rate numeric(20,8),
  total_amount numeric(14,2) not null,
  paid_amount numeric(14,2) not null default 0,
  status text not null default 'pendiente',
  issue_date date not null default current_date,
  due_date date not null,
  reference text,
  notes text,
  deleted_at timestamptz,
  unique (tenant_id, bill_code)
);

create table public.purchase_orders (
  id uuid primary key,
  tenant_id uuid not null,
  purchase_order_code text not null,
  status text not null check (status in ('borrador','confirmada','recibida','facturada','cerrada','cancelada')),
  total_cost_usd numeric(14,2) not null,
  bill_id uuid references public.supplier_bills(id) on delete set null,
  deleted_at timestamptz,
  unique (tenant_id, purchase_order_code)
);

-- El correlativo de 0088 usa MAX+1. La identidad de origen no depende de él.
create function public.next_bill_code(p_tenant_id uuid) returns text
language plpgsql set search_path = '' as $$
declare
  v_year int := extract(year from current_date);
  v_next int;
begin
  select coalesce(max((regexp_match(bill_code, '^CXP-\d{4}-(\d+)$'))[1]::int), 0) + 1
    into v_next
    from public.supplier_bills
   where tenant_id = p_tenant_id and bill_code like 'CXP-' || v_year || '-%';
  return 'CXP-' || v_year || '-' || lpad(v_next::text, greatest(4, length(v_next::text)), '0');
end;
$$;

grant select on public.user_tenants, public.purchase_orders, public.supplier_bills,
  public.suppliers, public.accounts to authenticated;
grant insert on public.supplier_bills to authenticated;
grant update (bill_id, status, total_cost_usd) on public.purchase_orders to authenticated;
-- Los bloqueos de fila requieren UPDATE sobre alguna columna. No damos
-- acceso de edición al marcador que habilita órdenes para el contrato nuevo.
grant update (status) on public.supplier_bills to authenticated;
grant update (code) on public.accounts to authenticated;
grant update (name) on public.suppliers to authenticated;

alter table public.purchase_orders enable row level security;
alter table public.supplier_bills enable row level security;
create policy fixture_orders on public.purchase_orders to authenticated
  using (tenant_id = public.get_user_tenant_id())
  with check (tenant_id = public.get_user_tenant_id());
create policy fixture_bills on public.supplier_bills to authenticated
  using (tenant_id = public.get_user_tenant_id())
  with check (tenant_id = public.get_user_tenant_id());

-- IDs reproducibles para PGlite y el PostgreSQL desechable.
create function public.fixture_id(p_name text) returns uuid language sql immutable as $$
  select md5('compras-laboratorio:' || p_name)::uuid
$$;
