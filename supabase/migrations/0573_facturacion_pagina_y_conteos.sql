-- SDD-0688 F18. PREPARADA LOCALMENTE; aplicación real NO AUTORIZADA.
-- Probar solo en PostgreSQL sintético nuevo, nunca en una base existente.
-- Lectura acotada; respeta RLS de invoices bajo el rol invocador.
-- No modifica tablas, politicas, importes, KPI ni el lector legado listInvoices.
create function public.studio_invoice_page(
  p_q text default null,
  p_client text default null,
  p_tab text default 'all',
  p_sort text default 'created_at',
  p_direction text default 'desc',
  p_page integer default 1,
  p_page_size integer default 50,
  p_today date default (statement_timestamp() at time zone 'America/Caracas')::date
) returns jsonb
language plpgsql stable security invoker
set search_path = ''
as $function$
declare
  v_q text := btrim(regexp_replace(regexp_replace(coalesce(p_q, ''), '[,()]', ' ', 'g'), '[[:space:]]+', ' ', 'g'));
  v_result jsonb;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '42501', message = 'Necesitas una sesión para consultar facturas.';
  end if;
  if p_tab is null or p_tab not in ('all', 'pending', 'overdue', 'paid')
    or p_sort is null or p_sort not in ('created_at', 'invoice_code', 'client_name', 'issued_at', 'due_date', 'total_amount')
    or p_direction is null or p_direction not in ('asc', 'desc')
    or p_page is null or p_page < 1
    or p_page_size is null or p_page_size < 1 or p_page_size > 50
    or p_today is null then
    raise exception using errcode = '22023', message = 'La página o los filtros de facturas no son válidos.';
  end if;

  -- Una sola sentencia y snapshot para población, conteos y página. No recibe
  -- tenant ni IDs permitidos desde el cliente: esa frontera sigue siendo RLS.
  with filtered as materialized (
    -- Solo claves de filtro/orden y clasificación. Las líneas, notas y demás
    -- columnas completas se leen al final únicamente para los IDs de página.
    select i.id, i.invoice_code, i.client_name, i.total_amount,
      i.status, i.issued_at, i.due_date, i.created_at,
      -- computeBalance(coerce(row)): numeric(14,2) conserva centavos. La
      -- normalizacion no convierte NaN de origen en un saldo positivo ficticio.
      round(
        (case when i.total_amount::text in ('NaN', 'Infinity', '-Infinity') then 0 else coalesce(i.total_amount, 0) end)
        - (case when i.paid_amount::text in ('NaN', 'Infinity', '-Infinity') then 0 else coalesce(i.paid_amount, 0) end), 2
      ) as balance,
      coalesce(i.due_date < p_today and i.status::text not in ('pagada', 'anulada'), false) as overdue
    from public.invoices i
    where i.deleted_at is null
      and (nullif(p_client, '') is null or i.client_markbox = p_client)
      and (v_q = '' or i.invoice_code ilike '%' || v_q || '%'
        or i.client_name ilike '%' || v_q || '%'
        or i.client_markbox ilike '%' || v_q || '%'
        or i.shipment_code ilike '%' || v_q || '%')
  ), classified as materialized (
    select f.*, f.status::text = 'pagada' as paid,
      f.balance > 0 and f.status::text not in ('anulada', 'pagada') and not f.overdue as pending
    from filtered f
  ), counts as (
    select count(*) as all_count,
      count(*) filter (where pending) as pending_count,
      count(*) filter (where overdue) as overdue_count,
      count(*) filter (where paid) as paid_count
    from classified
  ), total as (
    select c.*, case p_tab when 'pending' then pending_count when 'overdue' then overdue_count
      when 'paid' then paid_count else all_count end as active_count
    from counts c
  ), bounds as (
    select t.*, least(p_page::bigint, greatest(1::bigint, (active_count + p_page_size - 1) / p_page_size)) as effective_page
    from total t
  ), ordered as (
    select c.*, row_number() over (order by
      case when p_sort = 'created_at' and p_direction = 'asc' then created_at end asc nulls last,
      case when p_sort = 'created_at' and p_direction = 'desc' then created_at end desc nulls last,
      case when p_sort = 'invoice_code' and p_direction = 'asc' then invoice_code end asc nulls last,
      case when p_sort = 'invoice_code' and p_direction = 'desc' then invoice_code end desc nulls last,
      case when p_sort = 'client_name' and p_direction = 'asc' then client_name end asc nulls last,
      case when p_sort = 'client_name' and p_direction = 'desc' then client_name end desc nulls last,
      case when p_sort = 'issued_at' and p_direction = 'asc' then issued_at end asc nulls last,
      case when p_sort = 'issued_at' and p_direction = 'desc' then issued_at end desc nulls last,
      case when p_sort = 'due_date' and p_direction = 'asc' then due_date end asc nulls last,
      case when p_sort = 'due_date' and p_direction = 'desc' then due_date end desc nulls last,
      case when p_sort = 'total_amount' and p_direction = 'asc' then nullif(total_amount, 'NaN'::numeric) end asc nulls last,
      case when p_sort = 'total_amount' and p_direction = 'desc' then nullif(total_amount, 'NaN'::numeric) end desc nulls last,
      case when p_direction = 'asc' then id end asc,
      case when p_direction = 'desc' then id end desc
    ) as position
    from classified c
    where p_tab = 'all' or (p_tab = 'pending' and pending)
      or (p_tab = 'overdue' and overdue) or (p_tab = 'paid' and paid)
  ), selected as (
    select o.* from ordered o cross join bounds b
    where o.position > (b.effective_page - 1) * p_page_size
      and o.position <= b.effective_page * p_page_size
  )
  select jsonb_build_object(
    'rows', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'tenant_id', s.tenant_id, 'invoice_code', s.invoice_code,
      'client_markbox', s.client_markbox, 'client_name', s.client_name,
      'client_rif', s.client_rif, 'client_doc_kind', s.client_doc_kind,
      'shipment_id', s.shipment_id, 'shipment_code', s.shipment_code,
      'currency', s.currency, 'fx_rate', s.fx_rate, 'fx_rate_valid_on', s.fx_rate_valid_on,
      'fx_rate_source', s.fx_rate_source, 'iva_rate', s.iva_rate,
      'iva_mode', s.iva_mode, 'base_amount', s.base_amount, 'iva_amount', s.iva_amount,
      'total_amount', s.total_amount, 'status', s.status, 'issued_at', s.issued_at,
      'due_date', s.due_date, 'paid_amount', s.paid_amount, 'last_payment_at', s.last_payment_at,
      'lines', s.lines, 'notes', s.notes, 'created_at', s.created_at,
      'updated_at', s.updated_at, 'deleted_at', s.deleted_at
    ) order by picked.position), '[]'::jsonb)
      from selected picked join public.invoices s on s.id = picked.id),
    'counts', jsonb_build_object('all', b.all_count, 'pending', b.pending_count, 'overdue', b.overdue_count, 'paid', b.paid_count),
    'total', b.active_count, 'page', b.effective_page, 'pageSize', p_page_size
  ) into v_result from bounds b;
  return v_result;
end;
$function$;

revoke all on function public.studio_invoice_page(text,text,text,text,text,integer,integer,date) from public, anon, service_role;
grant execute on function public.studio_invoice_page(text,text,text,text,text,integer,integer,date) to authenticated;
comment on function public.studio_invoice_page(text,text,text,text,text,integer,integer,date) is
  'SDD-0688 F18: página acotada y conteos del filtro completo; SECURITY INVOKER, población RLS, sin mutaciones ni KPI.';
