-- 0575 · SDD-0687 (addendum OV) · Las facturas de una orden de venta traen su
-- moneda y su tasa.
--
-- Por qué: el drawer de Órdenes de venta mostraba cada factura con `$` porque
-- `sales_order_invoice_refs` (0413) solo devolvía el monto. Una factura VES
-- salía como dólares. Decisión de Sam (2026-12-01): «Sí, prepárala», para
-- mostrarla en dólares con la tasa de la factura.
--
-- Qué hace: reemplaza la RPC con la MISMA firma de entrada, la misma
-- seguridad (SECURITY DEFINER, search_path vacío), el mismo filtro de tenant,
-- soft-delete y permiso efectivo de `sales-orders`, el mismo tope de 500 y los
-- mismos grants. Solo agrega dos columnas AL FINAL del retorno:
--   currency text     · la moneda de la factura (USD, VES, USDT, CNY)
--   fx_rate  numeric  · unidades de esa moneda por 1 USD; null si no tiene
-- La conversión a USD NO se hace aquí: la hace el conversor canónico de la app
-- (`usdOrNull`, SDD-0572), el mismo de Facturación y Reportes. Así hay una sola
-- regla de redondeo y la pantalla puede decir «Sin tasa» con el monto original.
--
-- Cambiar el tipo de retorno obliga a `drop function` + `create`. El drop va
-- sin cascade: si algo dependiera de la función, la migración para. Los grants
-- se vuelven a dar igual que en la 0413 y el postflight los comprueba.
--
-- No crea tablas, no toca datos, no cambia policies. lock_timeout 5 s.
-- Orden: migrate-first. APLICAR ANTES de publicar la web que lee `currency`;
-- sin la 0575 la pantalla sigue como hoy (todo como USD), sin error.
-- Requiere OK nominal de Sam y docs/runbooks/aplicar-migraciones-prod.md.
-- Desarme: volver a correr el cuerpo de la 0413 después de un
-- `drop function public.sales_order_invoice_refs(uuid[])`.

set local lock_timeout = '5s';
set local statement_timeout = '60s';

do $preflight$
declare
  v_result text;
begin
  if pg_catalog.to_regclass('public.sales_orders') is null
     or pg_catalog.to_regclass('public.invoices') is null
     or pg_catalog.to_regclass('public.studio_role_module_overrides') is null then
    raise exception '0575 requiere órdenes de venta, facturas y overrides';
  end if;
  if pg_catalog.to_regprocedure('public.get_user_tenant_id()') is null
     or pg_catalog.to_regprocedure('public.current_studio_role()') is null then
    raise exception '0575 requiere helpers activos de tenant y rol';
  end if;
  if not exists (
       select 1 from pg_catalog.pg_attribute as a
       where a.attrelid = 'public.invoices'::regclass and a.attname = 'currency'
         and not a.attisdropped)
     or not exists (
       select 1 from pg_catalog.pg_attribute as a
       where a.attrelid = 'public.invoices'::regclass and a.attname = 'fx_rate'
         and not a.attisdropped) then
    raise exception '0575 requiere invoices.currency e invoices.fx_rate';
  end if;
  v_result := pg_catalog.pg_get_function_result(
    pg_catalog.to_regprocedure('public.sales_order_invoice_refs(uuid[])'));
  if v_result is distinct from
     'TABLE(id uuid, sales_order_id uuid, invoice_code text, total_amount numeric, status text, created_at timestamp with time zone)' then
    raise exception '0575 requiere la sales_order_invoice_refs de la 0413 (encontrada: %)', v_result;
  end if;
end;
$preflight$;

drop function public.sales_order_invoice_refs(uuid[]);

create function public.sales_order_invoice_refs(p_sales_order_ids uuid[])
returns table (
  id uuid, sales_order_id uuid, invoice_code text, total_amount numeric,
  status text, created_at timestamptz, currency text, fx_rate numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := public.get_user_tenant_id();
  v_role text := public.current_studio_role();
  v_allowed boolean;
begin
  if v_tenant is null or v_role is null
     or v_role not in ('commercial', 'operations', 'accounting', 'warehouse', 'support', 'marketing', 'admin') then
    raise exception 'Acceso no autorizado a referencias de facturas'
      using errcode = '42501';
  end if;
  v_allowed := v_role = 'admin';
  if not v_allowed then
    select coalesce((
      select o.can_view from public.studio_role_module_overrides as o
      where o.tenant_id = v_tenant and o.role = v_role
        and o.module_id = 'sales-orders'
    ), v_role in ('commercial', 'operations', 'accounting'))
    into v_allowed;
  end if;
  if not v_allowed then
    raise exception 'Acceso no autorizado a referencias de facturas'
      using errcode = '42501';
  end if;

  if coalesce(pg_catalog.cardinality(p_sales_order_ids), 0) = 0 then
    return;
  end if;
  if pg_catalog.cardinality(p_sales_order_ids) > 500 then
    raise exception 'Demasiadas órdenes solicitadas' using errcode = '22023';
  end if;

  return query
  select i.id, i.sales_order_id, i.invoice_code, i.total_amount,
    i.status::text, i.created_at, i.currency::text, i.fx_rate::numeric
  from public.sales_orders as so
  join public.invoices as i
    on i.sales_order_id = so.id and i.tenant_id = v_tenant
      and i.deleted_at is null
  where so.id = any(p_sales_order_ids)
    and so.tenant_id = v_tenant and so.deleted_at is null
  order by i.sales_order_id, i.created_at desc, i.id;
end;
$$;

revoke all on function public.sales_order_invoice_refs(uuid[])
  from public, anon, authenticated;
grant execute on function public.sales_order_invoice_refs(uuid[]) to authenticated;
comment on function public.sales_order_invoice_refs(uuid[]) is
  'SDD-0356 + 0575 (SDD-0687): referencias de facturas para órdenes vivas del tenant activo, con permiso efectivo de sales-orders. Trae moneda y tasa para mostrar el monto en USD (Sam, 2026-12-01). No expone cliente, líneas, notas ni datos fiscales; created_at sirve sólo a paginación estable.';

do $postflight$
declare
  v_oid oid := pg_catalog.to_regprocedure('public.sales_order_invoice_refs(uuid[])');
begin
  if v_oid is null
     or pg_catalog.pg_get_function_result(v_oid) is distinct from
       'TABLE(id uuid, sales_order_id uuid, invoice_code text, total_amount numeric, status text, created_at timestamp with time zone, currency text, fx_rate numeric)' then
    raise exception '0575: forma de sales_order_invoice_refs inválida';
  end if;
  if not exists (
       select 1 from pg_catalog.pg_proc as p
       where p.oid = v_oid and p.prosecdef
         and p.proconfig @> array['search_path=""']) then
    raise exception '0575: sales_order_invoice_refs perdió SECURITY DEFINER o el search_path vacío';
  end if;
  if not pg_catalog.has_function_privilege('authenticated', v_oid, 'EXECUTE')
     or pg_catalog.has_function_privilege('anon', v_oid, 'EXECUTE') then
    raise exception '0575: ACL de sales_order_invoice_refs inválida';
  end if;
end;
$postflight$;
