-- SDD-0718. Catálogo de venta inmutable por empresa. No genera asientos.
-- Se guardan los mínimos en orden. El precio base cubre el intervalo inicial.
create function public.invoice_catalog_tramos_validos(unidad text, tramos jsonb)
returns boolean language plpgsql immutable strict set search_path = '' as $$
declare
  tramo jsonb;
  anterior numeric := 0;
  minimo numeric;
  precio numeric;
begin
  if jsonb_typeof(tramos) <> 'array' then return false; end if;
  for tramo in select value from jsonb_array_elements(tramos) loop
    if unidad <> 'm³' or jsonb_typeof(tramo->'desde') is distinct from 'number'
      or jsonb_typeof(tramo->'precio') is distinct from 'number' then return false; end if;
    minimo := (tramo->>'desde')::numeric;
    precio := (tramo->>'precio')::numeric;
    if minimo <= anterior or minimo >= 1000000000 or round(minimo, 4) <> minimo
      or precio <= 0 or precio >= 1000000000 or round(precio, 2) <> precio then return false; end if;
    anterior := minimo;
  end loop;
  return true;
end;
$$;
revoke all on function public.invoice_catalog_tramos_validos(text,jsonb) from public, anon;
grant execute on function public.invoice_catalog_tramos_validos(text,jsonb) to authenticated;

create table public.invoice_catalog (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9][A-Z0-9._-]{0,31}$'),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 120),
  kind text not null check (kind in ('Servicio','Producto','Flete')),
  unit text not null check (unit in ('unidad','servicio','m³','kg','caja','hora','día','viaje','contenedor')),
  currency text not null check (currency in ('USD','VES','CNY','USDT')),
  price numeric not null check (price > 0 and price < 1000000000 and round(price,2) = price),
  tramos jsonb not null default '[]'::jsonb check (public.invoice_catalog_tramos_validos(unit, tramos)),
  account_id uuid not null references public.accounts(id) on delete restrict,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique(tenant_id, code)
);
alter table public.invoice_catalog enable row level security;
revoke all on public.invoice_catalog from public, anon, authenticated;
grant select, insert(tenant_id,code,name,kind,unit,currency,price,tramos,account_id)
  on public.invoice_catalog to authenticated;
create policy catalog_read on public.invoice_catalog for select to authenticated
using (tenant_id = (select public.get_user_tenant_id())
  and (select public.current_studio_role()) in ('admin','accounting')
  and (select public.user_has_module('invoices',true)));
create policy catalog_create on public.invoice_catalog for insert to authenticated
with check (tenant_id = (select public.get_user_tenant_id())
  and created_by = (select auth.uid())
  and (select public.current_studio_role()) in ('admin','accounting')
  and (select public.user_has_module('invoices',true))
  and exists (select 1 from public.accounts a
    where a.id = invoice_catalog.account_id and a.tenant_id = invoice_catalog.tenant_id
      and a.type = 'I' and a.is_postable));
