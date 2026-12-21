-- 0599 - SDD-0721 - Seguimiento manual por contenedor con privacidad del cliente.
-- NO APLICADA A PRODUCCION: requiere OK nominal de Sam con el name exacto
-- 0599_consolidation_tracking_plans y el runbook de migraciones.
--
-- Crea:
--   consolidation_tracking_plans: un plan editable por tenant y consolidado.
--   consolidation_tracking_plan_history: bitacora append-only de cambios.
--
-- RLS por tenant en ambas tablas. No siembra contenedores ni publica planes:
-- published nace en false y lo activa un empleado desde la pantalla.

set local lock_timeout = '5s';
set local statement_timeout = '30s';

create table if not exists public.consolidation_tracking_plans (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id) on delete cascade,
  consolidation_id uuid not null references public.consolidations(id) on delete cascade,
  departure_date  date,
  transit_days    integer,
  arrival_date    date,
  customs_days    integer not null default 10,
  warehouse_days  integer not null default 2,
  delivery_days   integer not null default 2,
  published       boolean not null default false,
  updated_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (tenant_id, consolidation_id),
  constraint consolidation_tracking_plans_departure_arrival_chk
    check (departure_date is null or arrival_date is null or arrival_date >= departure_date),
  constraint consolidation_tracking_plans_transit_chk
    check (transit_days is null or (transit_days >= 1 and transit_days <= 120)),
  constraint consolidation_tracking_plans_customs_chk
    check (customs_days >= 0 and customs_days <= 90),
  constraint consolidation_tracking_plans_warehouse_chk
    check (warehouse_days >= 0 and warehouse_days <= 90),
  constraint consolidation_tracking_plans_delivery_chk
    check (delivery_days >= 0 and delivery_days <= 90)
);

comment on table public.consolidation_tracking_plans is
  'SDD-0721: plan manual de seguimiento por consolidado. published controla si el Portal usa estas fechas.';

create index if not exists consolidation_tracking_plans_tenant_idx
  on public.consolidation_tracking_plans (tenant_id, consolidation_id);

create table if not exists public.consolidation_tracking_plan_history (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id) on delete cascade,
  consolidation_id uuid not null references public.consolidations(id) on delete cascade,
  changed_by      uuid references auth.users(id) on delete set null,
  changed_at      timestamptz not null default now(),
  previous        jsonb,
  next            jsonb not null
);

comment on table public.consolidation_tracking_plan_history is
  'SDD-0721: bitacora append-only de cambios al plan manual de seguimiento.';

create index if not exists consolidation_tracking_plan_history_consolidation_idx
  on public.consolidation_tracking_plan_history (tenant_id, consolidation_id, changed_at desc);

grant select, insert, update, delete on public.consolidation_tracking_plans to authenticated;
grant select, insert on public.consolidation_tracking_plan_history to authenticated;
grant all on public.consolidation_tracking_plans to service_role;
grant all on public.consolidation_tracking_plan_history to service_role;

alter table public.consolidation_tracking_plans enable row level security;
alter table public.consolidation_tracking_plan_history enable row level security;

create policy "consolidation_tracking_plans by tenant"
  on public.consolidation_tracking_plans for all to authenticated
  using (tenant_id = public.get_user_tenant_id())
  with check (tenant_id = public.get_user_tenant_id());

create policy "consolidation_tracking_plans service_role all"
  on public.consolidation_tracking_plans for all to service_role
  using (true) with check (true);

create policy "consolidation_tracking_plan_history read by tenant"
  on public.consolidation_tracking_plan_history for select to authenticated
  using (tenant_id = public.get_user_tenant_id());

create policy "consolidation_tracking_plan_history insert by tenant"
  on public.consolidation_tracking_plan_history for insert to authenticated
  with check (tenant_id = public.get_user_tenant_id());

create policy "consolidation_tracking_plan_history service_role all"
  on public.consolidation_tracking_plan_history for all to service_role
  using (true) with check (true);

create trigger consolidation_tracking_plans_touch
  before update on public.consolidation_tracking_plans
  for each row execute function public.touch_updated_at();
