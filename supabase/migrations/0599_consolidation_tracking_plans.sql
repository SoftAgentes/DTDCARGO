-- 0599 - SDD-0721 - Seguimiento manual por contenedor con privacidad del cliente.
-- NO APLICADA A PRODUCCION: requiere OK nominal de Sam con el name exacto
-- 0599_consolidation_tracking_plans y el runbook de migraciones.
--
-- Crea:
--   consolidation_tracking_plans: un plan editable por tenant y consolidado.
--   consolidation_tracking_plan_history: bitacora append-only de cambios.
--   save_consolidation_tracking_plan: guardado transaccional con autor de sesion.
--
-- RLS por tenant en ambas tablas. No siembra contenedores ni publica planes:
-- published nace en false y lo activa un empleado desde la pantalla.
-- authenticated lee, pero no escribe directamente ninguna de las dos tablas.

set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $preflight$
begin
  if pg_catalog.to_regprocedure('public.consolidation_in_tenant(uuid,uuid)') is null then
    raise exception '0599 requiere public.consolidation_in_tenant (0241)';
  end if;
  if pg_catalog.to_regprocedure('public.touch_updated_at()') is null then
    raise exception '0599 requiere public.touch_updated_at (0002)';
  end if;
end
$preflight$;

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
  'SDD-0721: bitacora append-only de cambios al plan manual de seguimiento; se escribe solo con el plan en la misma RPC.';

create index if not exists consolidation_tracking_plan_history_consolidation_idx
  on public.consolidation_tracking_plan_history (tenant_id, consolidation_id, changed_at desc);

-- La FK por separado NO impide vincular una consolidacion de otro tenant.
create or replace function public.consolidation_tracking_same_tenant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.consolidation_in_tenant(new.consolidation_id, new.tenant_id) then
    raise exception 'seguimiento: la consolidacion % no pertenece al tenant % o esta borrada',
      new.consolidation_id, new.tenant_id using errcode = '42501';
  end if;
  return new;
end;
$$;

comment on function public.consolidation_tracking_same_tenant() is
  'SDD-0721: exige consolidacion viva del mismo tenant en el plan y en su bitacora.';

drop trigger if exists consolidation_tracking_plans_same_tenant on public.consolidation_tracking_plans;
create trigger consolidation_tracking_plans_same_tenant
  before insert or update of tenant_id, consolidation_id on public.consolidation_tracking_plans
  for each row execute function public.consolidation_tracking_same_tenant();

drop trigger if exists consolidation_tracking_history_same_tenant on public.consolidation_tracking_plan_history;
create trigger consolidation_tracking_history_same_tenant
  before insert or update of tenant_id, consolidation_id on public.consolidation_tracking_plan_history
  for each row execute function public.consolidation_tracking_same_tenant();

revoke execute on function public.consolidation_tracking_same_tenant() from public, anon, authenticated;

-- La unica escritura de authenticated es esta RPC. Deriva tenant y actor de la
-- membresia activa; plan e historial se confirman o se revierten juntos (AUD-01).
create or replace function public.save_consolidation_tracking_plan(
  p_consolidation_id uuid,
  p_departure_date date,
  p_transit_days integer,
  p_arrival_date date,
  p_customs_days integer,
  p_warehouse_days integer,
  p_delivery_days integer,
  p_published boolean
)
returns public.consolidation_tracking_plans
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_tenant uuid;
  v_consolidation uuid;
  v_previous public.consolidation_tracking_plans;
  v_plan public.consolidation_tracking_plans;
begin
  select ut.tenant_id into v_tenant
    from public.user_tenants ut
    where ut.user_id = v_actor
      and ut.disabled_at is null
      and ut.role is not null
    limit 1;
  if v_actor is null or v_tenant is null then
    raise exception 'seguimiento: se requiere una membresia activa del Studio' using errcode = '42501';
  end if;

  select c.id into v_consolidation
    from public.consolidations c
    where c.id = p_consolidation_id
      and c.tenant_id = v_tenant
      and c.deleted_at is null
    for update;
  if v_consolidation is null then
    raise exception 'seguimiento: el contenedor no existe, esta borrado o pertenece a otro tenant'
      using errcode = '42501';
  end if;

  select p.* into v_previous
    from public.consolidation_tracking_plans p
    where p.tenant_id = v_tenant
      and p.consolidation_id = v_consolidation;

  insert into public.consolidation_tracking_plans (
    tenant_id, consolidation_id, departure_date, transit_days, arrival_date,
    customs_days, warehouse_days, delivery_days, published, updated_by
  ) values (
    v_tenant, v_consolidation, p_departure_date, p_transit_days, p_arrival_date,
    p_customs_days, p_warehouse_days, p_delivery_days, p_published, v_actor
  )
  on conflict (tenant_id, consolidation_id) do update set
    departure_date = excluded.departure_date,
    transit_days = excluded.transit_days,
    arrival_date = excluded.arrival_date,
    customs_days = excluded.customs_days,
    warehouse_days = excluded.warehouse_days,
    delivery_days = excluded.delivery_days,
    published = excluded.published,
    updated_by = excluded.updated_by
  returning * into v_plan;

  insert into public.consolidation_tracking_plan_history (
    tenant_id, consolidation_id, changed_by, previous, next
  ) values (
    v_tenant,
    v_consolidation,
    v_actor,
    case when v_previous.id is null then null else pg_catalog.to_jsonb(v_previous) end,
    pg_catalog.to_jsonb(v_plan)
  );

  return v_plan;
end;
$$;

comment on function public.save_consolidation_tracking_plan(uuid,date,integer,date,integer,integer,integer,boolean) is
  'SDD-0721: guarda plan y bitacora atomicamente; tenant y autor salen de la membresia activa y auth.uid(), nunca del cliente.';

revoke all on function public.save_consolidation_tracking_plan(uuid,date,integer,date,integer,integer,integer,boolean) from public, anon;
grant execute on function public.save_consolidation_tracking_plan(uuid,date,integer,date,integer,integer,integer,boolean) to authenticated;

-- Lectura por RLS; escritura solo por la RPC. Se revocan tambien los grants de
-- la version anterior para que un replay en staging no conserve DELETE ni INSERT.
revoke all on public.consolidation_tracking_plans from anon;
revoke all on public.consolidation_tracking_plan_history from anon;
revoke insert, update, delete on public.consolidation_tracking_plans from authenticated;
revoke insert, update, delete on public.consolidation_tracking_plan_history from authenticated;
grant select on public.consolidation_tracking_plans to authenticated;
grant select on public.consolidation_tracking_plan_history to authenticated;
grant all on public.consolidation_tracking_plans to service_role;
grant all on public.consolidation_tracking_plan_history to service_role;

alter table public.consolidation_tracking_plans enable row level security;
alter table public.consolidation_tracking_plan_history enable row level security;

drop policy if exists "consolidation_tracking_plans by tenant" on public.consolidation_tracking_plans;
create policy "consolidation_tracking_plans by tenant"
  on public.consolidation_tracking_plans for select to authenticated
  using (tenant_id = public.get_user_tenant_id());

drop policy if exists "consolidation_tracking_plans service_role all" on public.consolidation_tracking_plans;
create policy "consolidation_tracking_plans service_role all"
  on public.consolidation_tracking_plans for all to service_role
  using (true) with check (true);

drop policy if exists "consolidation_tracking_plan_history read by tenant" on public.consolidation_tracking_plan_history;
create policy "consolidation_tracking_plan_history read by tenant"
  on public.consolidation_tracking_plan_history for select to authenticated
  using (tenant_id = public.get_user_tenant_id());

drop policy if exists "consolidation_tracking_plan_history insert by tenant" on public.consolidation_tracking_plan_history;

drop policy if exists "consolidation_tracking_plan_history service_role all" on public.consolidation_tracking_plan_history;
create policy "consolidation_tracking_plan_history service_role all"
  on public.consolidation_tracking_plan_history for all to service_role
  using (true) with check (true);

drop trigger if exists consolidation_tracking_plans_touch on public.consolidation_tracking_plans;
create trigger consolidation_tracking_plans_touch
  before update on public.consolidation_tracking_plans
  for each row execute function public.touch_updated_at();
