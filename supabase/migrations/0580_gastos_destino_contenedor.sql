-- SDD-0039. Instalar y verificar la 0580 antes de habilitar este ámbito.
alter type public.expense_scope add value if not exists 'container';

alter table public.expenses
  add column expense_consolidation_id uuid references public.consolidations(id) on delete restrict,
  add column expense_client_id uuid references public.clients(id) on delete restrict;

alter table public.expenses drop constraint expenses_scope_shipment_check;

-- Comparar el enum como texto permite instalar el valor y el CHECK en una
-- transacción. Se conserva la regla histórica de los dos ámbitos anteriores.
alter table public.expenses add constraint expenses_scope_destination_check check (
  (scope::text = 'container' and shipment_id is null and expense_consolidation_id is not null and not billable)
  or
  (scope::text in ('shipment', 'external') and expense_consolidation_id is null and expense_client_id is null
    and (scope::text = 'external' or shipment_id is not null))
) not valid;

alter table public.expenses validate constraint expenses_scope_destination_check;

create index expenses_consolidation_idx
  on public.expenses (tenant_id, expense_consolidation_id)
  where expense_consolidation_id is not null;

-- Las políticas permisivas de dueño/equipo no bastan para el ámbito nuevo.
create policy expenses_container_edit_insert on public.expenses
  as restrictive for insert to authenticated
  with check (scope::text <> 'container' or coalesce((select public.user_has_module('expenses', true)), false));

create policy expenses_container_edit_update on public.expenses
  as restrictive for update to authenticated
  using (scope::text <> 'container' or coalesce((select public.user_has_module('expenses', true)), false))
  with check (scope::text <> 'container' or coalesce((select public.user_has_module('expenses', true)), false));

-- Control invoker compartido entre la comprobación temprana y el trigger.
create function public.expense_container_client_matches(p_tenant_id uuid, p_container_id uuid, p_client_id uuid)
returns boolean
language sql
stable
set search_path = pg_catalog, public
as $$
  select (
    current_user <> 'authenticated' or coalesce((select public.user_has_module('expenses', true)), false)
  ) and exists (
    select 1
    from public.clients cl
    join public.shipments s on s.tenant_id = cl.tenant_id
      and upper(btrim(s.client_markbox)) = upper(btrim(cl.markbox))
      and s.deleted_at is null
    join lateral (
      select ci.consolidation_id
      from public.consolidation_items ci
      where ci.tenant_id = s.tenant_id and ci.shipment_id = s.id
      order by ci.created_at desc, ci.id desc
      limit 1
    ) vigente on vigente.consolidation_id = p_container_id
    where cl.id = p_client_id and cl.tenant_id = p_tenant_id
      and cl.deleted_at is null and cl.merged_into_client_id is null
      and nullif(btrim(cl.markbox), '') is not null and upper(btrim(cl.markbox)) <> 'DTD-0000'
      and not exists (
        select 1 from public.clients otro
        where otro.tenant_id = cl.tenant_id and otro.id <> cl.id
          and otro.deleted_at is null and otro.merged_into_client_id is null
          and upper(btrim(otro.markbox)) = upper(btrim(cl.markbox))
      )
  );
$$;

revoke all on function public.expense_container_client_matches(uuid, uuid, uuid) from public, anon;
grant execute on function public.expense_container_client_matches(uuid, uuid, uuid) to authenticated, service_role;

-- RLS conserva la elección de quién puede escribir el gasto. Esta función
-- evita cruces de destino incluso si un escritor llama directamente al API.
create function public.check_expense_container_destination()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'UPDATE' and new.scope is distinct from old.scope
    and (new.scope::text = 'container' or old.scope::text = 'container')
  then
    raise exception 'El ámbito del gasto de contenedor no se puede cambiar.' using errcode = '23514';
  end if;

  if new.scope::text <> 'container' then
    return new;
  end if;

  if tg_op = 'UPDATE'
    and new.tenant_id is not distinct from old.tenant_id
    and new.scope is not distinct from old.scope
    and new.expense_consolidation_id is not distinct from old.expense_consolidation_id
    and new.expense_client_id is not distinct from old.expense_client_id
  then
    return new;
  end if;

  if not exists (
    select 1 from public.consolidations c
    where c.id = new.expense_consolidation_id and c.tenant_id = new.tenant_id and c.deleted_at is null
  ) then
    raise exception 'El contenedor del gasto no está disponible.' using errcode = '23514';
  end if;

  if new.expense_client_id is not null and not public.expense_container_client_matches(
    new.tenant_id, new.expense_consolidation_id, new.expense_client_id
  ) then
    raise exception 'El cliente no tiene un embarque vigente en ese contenedor.' using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.check_expense_container_destination() from public, anon, authenticated;

create trigger expenses_container_destination_guard
before insert or update of scope, tenant_id, expense_consolidation_id, expense_client_id on public.expenses
for each row execute function public.check_expense_container_destination();

comment on column public.expenses.expense_consolidation_id is
  'Contenedor real para el ámbito container. No sustituye un shipment_id.';
comment on column public.expenses.expense_client_id is
  'Atribución opcional dentro del contenedor. No genera CxC ni cambia el posteo.';
