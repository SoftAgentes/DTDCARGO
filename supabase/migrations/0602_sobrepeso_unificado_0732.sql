-- SDD-0732: regla única de sobrepeso, aprobada por Sam el 2026-12-21.
--
-- Hacia adelante, la tarifa congelada por recepción incluye 1.000 kg por CBM
-- y cobra $2 por cada kilo que exceda ese peso:
--
--   amount_to_invoice = greatest(round(cbm * per_cbm, 2) + exceso * 2, min_charge)
--   exceso            = greatest(coalesce(weight_kg, 0) - round(cbm * 1000, 2), 0)
--
-- Las tarifas congeladas antes de esta migración NO se recalculan: conservan
-- su included_kg_per_cbm (incluidas las de 500 kg/m³), su exceso y su monto
-- (los contenedores 59 y 64 salen del Excel y no cambian). Para eso
-- amount_to_invoice dejó de ser columna generada sin reescribir valores:
-- DROP EXPRESSION conserva el valor almacenado de cada fila existente.
--
-- NO APLICADA A PRODUCCIÓN. NO SE APLICA SIN EL OK NOMINAL DE SAM. Migrate-first: la PR despliega el
-- código que pide 1.000 kg/m³ y el Director aplica esta migración con el
-- runbook antes de publicar la web. Mientras no esté aplicada, la app nueva
-- falla al congelar con 1.000 kg/m³ sin motivo; el gate de publicación impide
-- publicar la imagen con esta migración pendiente.

set lock_timeout = '5s';
set statement_timeout = '30s';

do $preflight$
declare
  v_generated "char";
begin
  if pg_catalog.to_regclass('public.shipment_rate_snapshots') is null then
    raise exception '0602 requiere public.shipment_rate_snapshots de 0496';
  end if;
  if pg_catalog.to_regprocedure(
    'public.congelar_tarifa_recepcion(uuid,text,uuid,uuid,numeric,numeric,public.shipment_service,integer,text,boolean)'
  ) is null then
    raise exception '0602 requiere public.congelar_tarifa_recepcion de 0496';
  end if;
  if pg_catalog.to_regclass('public.calculator_settings') is null then
    raise exception '0602 requiere public.calculator_settings';
  end if;
  select a.attgenerated
    into v_generated
  from pg_catalog.pg_attribute a
  where a.attrelid = 'public.shipment_rate_snapshots'::pg_catalog.regclass
    and a.attname = 'amount_to_invoice'
    and not a.attisdropped;
  if v_generated is distinct from 's' then
    raise exception '0602 abortado: amount_to_invoice ya no es columna generada (la migración ya se aplicó)';
  end if;
end;
$preflight$;

-- 1. La regla nueva solo aplica a filas nuevas. Las existentes conservan sus
--    valores: DROP EXPRESSION convierte la columna en normal sin recalcularla.
alter table public.shipment_rate_snapshots
  alter column amount_to_invoice drop expression,
  alter column amount_to_invoice set not null,
  alter column included_kg_per_cbm set default 1000;

-- 1.000 kg/m³ deja de ser excepción y ya no exige motivo. El CHECK de valores
--    (500 o 1.000) se conserva para las filas históricas con 500.
alter table public.shipment_rate_snapshots
  drop constraint shipment_rate_snapshots_excepcion_con_motivo;

-- El valor por defecto del calculador público también vive en la base: los
-- tenants nuevos nacen con la regla única. No se tocan filas existentes.
alter table public.calculator_settings
  alter column peso_incluido_kg set default 1000,
  alter column recargo_excedente_kg set default 2;

-- 2. El guardián ahora también protege amount_to_invoice: al ser una columna
--    normal, un UPDATE por API no puede alterar el monto congelado.
create or replace function public.shipment_rate_snapshots_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_fixed_old jsonb;
  v_fixed_new jsonb;
begin
  if tg_op = 'DELETE' then
    -- Solo el borrado en cascada: la recepción o el tenant ya no existen.
    if exists (select 1 from public.warehouse_receipts_cn r where r.id = old.receipt_id)
       and exists (select 1 from public.tenants t where t.id = old.tenant_id) then
      raise exception 'TARIFA_INMUTABLE: una tarifa congelada no se borra'
        using errcode = '42501', hint = 'dtd-tarifa';
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    if not exists (select 1 from public.warehouse_receipts_cn r
                   where r.id = new.receipt_id and r.tenant_id = new.tenant_id)
       or not exists (select 1 from public.clients c
                      where c.id = new.client_id and c.tenant_id = new.tenant_id)
       or (new.shipment_id is not null and not exists (
             select 1 from public.shipments s where s.id = new.shipment_id and s.tenant_id = new.tenant_id))
       or (new.rate_id is not null and not exists (
             select 1 from public.rates x where x.id = new.rate_id and x.tenant_id = new.tenant_id))
       or (new.price_book_id is not null and not exists (
             select 1 from public.price_books b where b.id = new.price_book_id and b.tenant_id = new.tenant_id))
       or (new.quote_id is not null and not exists (
             select 1 from public.quotes q where q.id = new.quote_id and q.tenant_id = new.tenant_id)) then
      raise exception 'TARIFA_OTRO_TENANT: la recepción, el cliente o la fila de origen no son de este tenant'
        using errcode = '42501', hint = 'dtd-tarifa';
    end if;
    if new.superseded_at is not null then
      raise exception 'TARIFA_NACE_REEMPLAZADA: una tarifa nueva nace viva'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;
    return new;
  end if;

  -- UPDATE: todo queda fijo salvo el reemplazo y el envío, una sola vez cada uno.
  -- excess_weight_kg sigue siendo generada y no aparece calculada en un BEFORE;
  -- amount_to_invoice ya es columna normal y por eso sí se compara.
  v_fixed_old := pg_catalog.to_jsonb(old) - 'superseded_at' - 'superseded_by_id' - 'shipment_id'
                 - 'excess_weight_kg';
  v_fixed_new := pg_catalog.to_jsonb(new) - 'superseded_at' - 'superseded_by_id' - 'shipment_id'
                 - 'excess_weight_kg';
  if v_fixed_new is distinct from v_fixed_old then
    raise exception 'TARIFA_INMUTABLE: una tarifa congelada no se edita; reemplázala con motivo'
      using errcode = '42501', hint = 'dtd-tarifa';
  end if;
  if old.superseded_at is not null
     and (new.superseded_at is distinct from old.superseded_at
          or new.superseded_by_id is distinct from old.superseded_by_id) then
    raise exception 'TARIFA_INMUTABLE: el reemplazo de una tarifa no se cambia'
      using errcode = '42501', hint = 'dtd-tarifa';
  end if;
  if old.shipment_id is not null and new.shipment_id is distinct from old.shipment_id then
    raise exception 'TARIFA_INMUTABLE: el envío de una tarifa congelada no se cambia'
      using errcode = '42501', hint = 'dtd-tarifa';
  end if;
  if old.shipment_id is null and new.shipment_id is not null and not exists (
       select 1 from public.shipments s where s.id = new.shipment_id and s.tenant_id = new.tenant_id) then
    raise exception 'TARIFA_OTRO_TENANT: el envío no es de este tenant'
      using errcode = '42501', hint = 'dtd-tarifa';
  end if;
  return new;
end;
$function$;

-- 3. La RPC congela siempre con la regla única. El parámetro
--    p_included_kg_per_cbm se conserva por compatibilidad de firma: acepta
--    500 o 1000, pero normaliza a 1000 y nunca aplica el umbral viejo.
create or replace function public.congelar_tarifa_recepcion(
  p_receipt_id uuid,
  p_source text,
  p_rate_id uuid default null,
  p_quote_id uuid default null,
  p_per_cbm numeric default null,
  p_min_charge numeric default null,
  p_service public.shipment_service default 'puerta_a_puerta_DDP',
  p_included_kg_per_cbm integer default 1000,
  p_reason text default null,
  p_dry_run boolean default false
)
returns setof public.shipment_rate_snapshots
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  c_included_kg constant integer := 1000;
  c_excess_rate constant numeric := 2;
  v_tenant uuid := public.get_user_tenant_id();
  v_role text := public.current_studio_role();
  v_receipt record;
  v_client_id uuid;
  v_clients integer;
  v_live uuid;
  v_reason text := nullif(pg_catalog.btrim(coalesce(p_reason, '')), '');
  v_elevated boolean;
  v_source text;
  v_origin text;
  v_service public.shipment_service;
  v_per numeric;
  v_min numeric;
  v_pct numeric;
  v_rate_id uuid;
  v_book_id uuid;
  v_quote_id uuid;
  v_rate record;
  v_quote record;
  v_client_book uuid;
  v_house uuid;
  v_book_base numeric;
  v_book_pct numeric;
  v_new_id uuid;
  v_row public.shipment_rate_snapshots;
  v_excess numeric;
  v_audit_before jsonb;
  v_audit_id uuid;
  v_today date := (pg_catalog.now() at time zone 'America/Caracas')::date;
begin
  if v_tenant is null or v_role is null
     or v_role not in ('admin', 'operations', 'warehouse', 'support', 'accounting') then
    raise exception 'TARIFA_SIN_PERMISO: tu rol no puede ver ni congelar tarifas'
      using errcode = '42501', hint = 'dtd-tarifa';
  end if;

  if p_source is null or p_source not in ('estimado', 'tarifario', 'manual', 'excel_yiwu') then
    raise exception 'TARIFA_FUENTE_INVALIDA: la fuente es estimado, tarifario, manual o excel_yiwu'
      using errcode = '22023', hint = 'dtd-tarifa';
  end if;
  if p_included_kg_per_cbm is null or p_included_kg_per_cbm not in (500, 1000) then
    raise exception 'TARIFA_PESO_INVALIDO: el peso incluido es 1000 kg/m³'
      using errcode = '22023', hint = 'dtd-tarifa';
  end if;
  if v_reason is not null and pg_catalog.char_length(v_reason) not between 10 and 1000 then
    raise exception 'TARIFA_MOTIVO_INVALIDO: el motivo lleva de 10 a 1000 caracteres'
      using errcode = '22023', hint = 'dtd-tarifa';
  end if;

  -- La recepción, bloqueada al congelar: dos congelaciones a la vez se ordenan
  -- aquí. La vista previa no bloquea (revisión de seguridad, punto 6).
  if coalesce(p_dry_run, false) then
    select r.id, r.client_markbox, r.is_orphan, r.total_cbm, r.total_weight_kg, r.destination_city
      into v_receipt
    from public.warehouse_receipts_cn r
    where r.id = p_receipt_id and r.tenant_id = v_tenant and r.deleted_at is null;
  else
    select r.id, r.client_markbox, r.is_orphan, r.total_cbm, r.total_weight_kg, r.destination_city
      into v_receipt
    from public.warehouse_receipts_cn r
    where r.id = p_receipt_id and r.tenant_id = v_tenant and r.deleted_at is null
    for update;
  end if;
  if not found then
    raise exception 'TARIFA_RECEPCION_NO_ENCONTRADA: la recepción no existe o fue eliminada'
      using errcode = 'P0002', hint = 'dtd-tarifa';
  end if;
  if v_receipt.is_orphan then
    raise exception 'TARIFA_RECEPCION_HUERFANA: una recepción huérfana no tiene cliente al que cobrarle'
      using errcode = '22023', hint = 'dtd-tarifa';
  end if;
  if v_receipt.total_cbm is null or v_receipt.total_cbm <= 0 then
    raise exception 'TARIFA_RECEPCION_SIN_CBM: falta el CBM medido de la recepción'
      using errcode = '22023', hint = 'dtd-tarifa';
  end if;

  select pg_catalog.count(*), (pg_catalog.array_agg(c.id))[1]
    into v_clients, v_client_id
  from public.clients c
  where c.tenant_id = v_tenant and c.deleted_at is null
    and pg_catalog.upper(pg_catalog.btrim(c.markbox))
        = pg_catalog.upper(pg_catalog.btrim(coalesce(v_receipt.client_markbox, '')));
  if v_clients <> 1 then
    raise exception 'TARIFA_RECEPCION_SIN_CLIENTE: el Shipping Mark de la recepción no corresponde a un cliente'
      using errcode = '22023', hint = 'dtd-tarifa';
  end if;

  -- Los números salen de la fila de origen, no de quien llama.
  if p_source = 'estimado' then
    select q.id, q.client_markbox, q.service, q.rate_per_cbm, q.rate_used_id, q.status
      into v_quote
    from public.quotes q
    where q.id = p_quote_id and q.tenant_id = v_tenant and q.deleted_at is null;
    if not found then
      raise exception 'TARIFA_ESTIMADO_NO_ENCONTRADO: el estimado no existe'
        using errcode = 'P0002', hint = 'dtd-tarifa';
    end if;
    if v_quote.status <> 'accepted' then
      raise exception 'TARIFA_ESTIMADO_NO_ACEPTADO: solo cuenta un estimado aceptado'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;
    if pg_catalog.upper(pg_catalog.btrim(coalesce(v_quote.client_markbox, '')))
       <> pg_catalog.upper(pg_catalog.btrim(v_receipt.client_markbox)) then
      raise exception 'TARIFA_ESTIMADO_OTRO_CLIENTE: el estimado es de otro cliente'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;
    if v_quote.rate_per_cbm is null or v_quote.rate_per_cbm <= 0 then
      raise exception 'TARIFA_ESTIMADO_SIN_CBM: el estimado no tiene precio por CBM'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;
    v_source := 'estimado';
    v_quote_id := v_quote.id;
    v_service := v_quote.service;
    v_per := v_quote.rate_per_cbm;
    select x.id, coalesce(x.min_charge, 0) into v_rate_id, v_min
    from public.rates x
    where x.id = v_quote.rate_used_id and x.tenant_id = v_tenant;
    v_min := coalesce(v_min, 0);

  elsif p_source = 'tarifario' then
    if p_service is null then
      raise exception 'TARIFA_SERVICIO_REQUERIDO: elige el servicio'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;
    select x.id, x.service, x.per_cbm, coalesce(x.min_charge, 0) as min_charge, x.price_book_id,
           x.destination, x.valid_until
      into v_rate
    from public.rates x
    where x.id = p_rate_id and x.tenant_id = v_tenant and x.deleted_at is null;
    if not found then
      raise exception 'TARIFA_FILA_NO_ENCONTRADA: la tarifa no existe o fue eliminada'
        using errcode = 'P0002', hint = 'dtd-tarifa';
    end if;
    if v_rate.per_cbm is null or v_rate.per_cbm <= 0 then
      raise exception 'TARIFA_FILA_SIN_CBM: esa tarifa no cobra por CBM'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;
    if v_rate.service <> p_service then
      raise exception 'TARIFA_FILA_OTRO_SERVICIO: esa tarifa es de otro servicio'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;
    -- Lo mismo que filtra findRateInBook (price-book-queries.ts:175): vigente
    -- (aquí con la fecha de Caracas) y con el destino de la recepción por el
    -- mismo ILIKE tolerante (revisión de seguridad, punto 2a y 2c).
    if v_rate.valid_until is not null and v_rate.valid_until < v_today then
      raise exception 'TARIFA_FILA_VENCIDA: esa tarifa ya venció'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;
    if pg_catalog.btrim(coalesce(v_receipt.destination_city, '')) = '' then
      raise exception 'TARIFA_RECEPCION_SIN_DESTINO: falta la ciudad destino de la recepción'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;
    if v_rate.destination not ilike '%' || pg_catalog.btrim(v_receipt.destination_city) || '%' then
      raise exception 'TARIFA_FILA_OTRO_DESTINO: esa tarifa es de otro destino'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;

    select b.id into v_house
    from public.price_books b
    where b.tenant_id = v_tenant and b.is_house and b.deleted_at is null
    limit 1;
    v_client_book := public.resolve_price_book(v_client_id);
    if v_client_book is not null then
      select b.discount_pct, b.base_per_cbm into v_book_pct, v_book_base
      from public.price_books b
      where b.id = v_client_book and b.tenant_id = v_tenant and b.deleted_at is null;
      if not found then
        v_client_book := null;
      end if;
    end if;

    v_service := p_service;
    v_rate_id := v_rate.id;
    v_min := v_rate.min_charge;
    -- La regla de resolveRateForClient (lib/studio/price-books/price-book-queries.ts:219),
    -- dada la fila elegida: propia → pactada → descuento → casa. El mínimo es
    -- siempre el de la fila (en pactada y descuento, el de la casa: no se descuenta).
    if v_client_book is not null and v_client_book is distinct from v_house
       and v_rate.price_book_id = v_client_book then
      v_source := 'lista'; v_origin := 'propia';
      v_per := v_rate.per_cbm; v_book_id := v_client_book;
    elsif v_house is not null and v_rate.price_book_id = v_house then
      -- El orden de la decisión 9: si la lista del cliente tiene su propia fila
      -- viva, vigente, del servicio y del destino, manda esa; la de la casa no
      -- se acepta (revisión de seguridad, punto 2b).
      if v_client_book is not null and v_client_book is distinct from v_house
         and exists (
           select 1 from public.rates o
           where o.tenant_id = v_tenant and o.price_book_id = v_client_book
             and o.deleted_at is null and o.service = p_service
             and (o.valid_until is null or o.valid_until >= v_today)
             and o.destination ilike '%' || pg_catalog.btrim(v_receipt.destination_city) || '%') then
        raise exception 'TARIFA_FILA_NO_APLICA: la lista del cliente tiene su propia tarifa para esta ruta'
          using errcode = '22023', hint = 'dtd-tarifa';
      end if;
      if v_client_book is not null and v_client_book is distinct from v_house
         and v_book_base is not null and v_book_base > 0 then
        v_source := 'lista'; v_origin := 'pactada';
        v_per := v_book_base; v_book_id := v_client_book;
      elsif v_client_book is not null and v_client_book is distinct from v_house
            and v_book_pct is not null then
        v_source := 'lista'; v_origin := 'descuento';
        v_pct := v_book_pct;
        v_per := pg_catalog.round(v_rate.per_cbm * (1 - v_pct / 100), 2);
        v_book_id := v_client_book;
      else
        v_source := 'casa';
        v_per := v_rate.per_cbm; v_book_id := v_house;
      end if;
    else
      raise exception 'TARIFA_FILA_OTRA_LISTA: esa tarifa no es de la lista del cliente ni de la casa'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;

  else
    if p_service is null then
      raise exception 'TARIFA_SERVICIO_REQUERIDO: elige el servicio'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;
    if p_per_cbm is null or p_per_cbm <= 0 or (p_min_charge is not null and p_min_charge < 0) then
      raise exception 'TARIFA_MONTO_INVALIDO: la tarifa es mayor que 0 y el mínimo no es negativo'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;
    v_source := p_source;
    v_service := p_service;
    v_per := pg_catalog.round(p_per_cbm, 2);
    v_min := pg_catalog.round(coalesce(p_min_charge, 0), 2);
  end if;

  if v_per is null or v_per <= 0 then
    raise exception 'TARIFA_MONTO_INVALIDO: la tarifa es mayor que 0'
      using errcode = '22023', hint = 'dtd-tarifa';
  end if;

  if coalesce(p_dry_run, false) then
    select s.id into v_live
    from public.shipment_rate_snapshots s
    where s.receipt_id = p_receipt_id and s.superseded_at is null;
  else
    select s.id into v_live
    from public.shipment_rate_snapshots s
    where s.receipt_id = p_receipt_id and s.superseded_at is null
    for update;
  end if;

  v_row.id := null;
  v_row.tenant_id := v_tenant;
  v_row.receipt_id := p_receipt_id;
  v_row.client_id := v_client_id;
  v_row.client_markbox := pg_catalog.btrim(v_receipt.client_markbox);
  v_row.service := v_service;
  v_row.destination := v_receipt.destination_city;
  v_row.source := v_source;
  v_row.rate_origin := v_origin;
  v_row.rate_id := v_rate_id;
  v_row.price_book_id := v_book_id;
  v_row.quote_id := v_quote_id;
  v_row.discount_pct := v_pct;
  v_row.per_cbm := v_per;
  v_row.min_charge := v_min;
  v_row.cbm := v_receipt.total_cbm;
  v_row.weight_kg := v_receipt.total_weight_kg;
  v_row.included_kg_per_cbm := c_included_kg;
  v_row.reason := v_reason;

  v_excess := greatest(coalesce(v_row.weight_kg, 0)
                       - pg_catalog.round(v_row.cbm * v_row.included_kg_per_cbm, 2), 0);
  v_row.excess_weight_kg := v_excess;
  v_row.amount_to_invoice := greatest(
    pg_catalog.round(v_row.cbm * v_row.per_cbm, 2) + pg_catalog.round(v_excess * c_excess_rate, 2),
    v_row.min_charge
  );

  if coalesce(p_dry_run, false) then
    v_row.superseded_by_id := v_live;   -- en la vista previa: la tarifa viva que reemplazaría
    return next v_row;
    return;
  end if;

  v_elevated := v_source in ('manual', 'excel_yiwu') or v_live is not null;
  if v_elevated and v_role not in ('admin', 'accounting') then
    raise exception 'TARIFA_SIN_PERMISO: fijar a mano, usar el Excel de Yiwu o cambiar una tarifa congelada lo hace admin o contabilidad'
      using errcode = '42501', hint = 'dtd-tarifa';
  end if;
  if not v_elevated and v_role not in ('admin', 'operations', 'warehouse', 'accounting') then
    raise exception 'TARIFA_SIN_PERMISO: tu rol no congela tarifas'
      using errcode = '42501', hint = 'dtd-tarifa';
  end if;
  if v_live is not null and v_reason is null then
    raise exception 'TARIFA_YA_CONGELADA: la recepción ya tiene tarifa; para cambiarla escribe el motivo'
      using errcode = '23505', hint = 'dtd-tarifa';
  end if;
  if v_elevated and v_reason is null then
    raise exception 'TARIFA_MOTIVO_REQUERIDO: escribe el motivo (de 10 a 1000 caracteres)'
      using errcode = '22023', hint = 'dtd-tarifa';
  end if;

  -- La fila viva ya está bloqueada. Conservar el estado previo al reemplazo,
  -- sin duplicar el Shipping Mark ni el motivo dentro del JSON de auditoría.
  if v_live is not null then
    select pg_catalog.to_jsonb(s) - 'client_markbox' - 'reason' into v_audit_before
    from public.shipment_rate_snapshots s where s.id = v_live;
  end if;

  v_new_id := pg_catalog.gen_random_uuid();
  if v_live is not null then
    update public.shipment_rate_snapshots
       set superseded_at = pg_catalog.now(), superseded_by_id = v_new_id
     where id = v_live;
  end if;

  insert into public.shipment_rate_snapshots (
    id, tenant_id, receipt_id, client_id, client_markbox, service, destination,
    source, rate_origin, rate_id, price_book_id, quote_id, discount_pct,
    per_cbm, min_charge, cbm, weight_kg, included_kg_per_cbm, amount_to_invoice, reason, frozen_by
  ) values (
    v_new_id, v_row.tenant_id, v_row.receipt_id, v_row.client_id, v_row.client_markbox,
    v_row.service, v_row.destination, v_row.source, v_row.rate_origin, v_row.rate_id,
    v_row.price_book_id, v_row.quote_id, v_row.discount_pct, v_row.per_cbm, v_row.min_charge,
    v_row.cbm, v_row.weight_kg, v_row.included_kg_per_cbm, v_row.amount_to_invoice, v_row.reason, (select auth.uid())
  )
  returning * into v_row;

  -- No se absorbe el error: fila nueva, marca anterior y evento son atómicos.
  v_audit_id := public.append_audit_event(
    v_tenant, 'warehouse_receipt_cn', v_row.receipt_id,
    'user', v_row.frozen_by,
    case when v_live is null then 'rate_snapshot_frozen' else 'rate_snapshot_replaced' end,
    'rpc', 'succeeded', v_reason,
    v_audit_before,
    pg_catalog.to_jsonb(v_row) - 'client_markbox' - 'reason',
    pg_catalog.jsonb_build_object(
      'operation', 'congelar_tarifa_recepcion',
      'snapshot_id', v_new_id, 'replaced_snapshot_id', v_live),
    pg_catalog.concat('rate-snapshot:', v_new_id::text),
    1, 'internal'
  );
  if v_audit_id is null then
    raise exception 'TARIFA_AUDITORIA_NO_PERSISTIDA: no se pudo registrar la congelación'
      using errcode = 'P0001', hint = 'dtd-tarifa';
  end if;

  return next v_row;
  return;
end;
$function$;

comment on column public.shipment_rate_snapshots.included_kg_per_cbm is
  'SDD-0732: 1000 kg/m³ es la regla hacia adelante; 500 solo permanece en filas históricas congeladas antes de la 0602.';
comment on column public.shipment_rate_snapshots.amount_to_invoice is
  'SDD-0732: monto congelado al crear la fila = greatest(round(cbm*per_cbm,2) + exceso*2, min_charge). Las filas anteriores a 0602 conservan su valor.';
comment on function public.congelar_tarifa_recepcion(uuid, text, uuid, uuid, numeric, numeric, public.shipment_service, integer, text, boolean) is
  'SDD-0732: congela la tarifa por CBM de una recepción en Yiwu con 1000 kg/m³ incluidos y $2 por kg de exceso: '
  'amount_to_invoice = greatest(round(cbm*per_cbm,2) + exceso*2, min_charge). Deriva tarifa y mínimo de la fila de origen '
  '(estimado aceptado del mismo cliente, o fila del tarifario clasificada lista propia/pactada/descuento o casa '
  'con la regla de resolveRateForClient); manual y excel_yiwu, con motivo. Lee CBM y peso de la recepción. '
  'Reemplazar una tarifa viva exige motivo y admin o accounting. p_dry_run devuelve lo que congelaría. '
  'p_included_kg_per_cbm se conserva por compatibilidad de firma y normaliza siempre a 1000.';

do $postflight$
begin
  if exists (
    select 1 from pg_catalog.pg_attribute a
    where a.attrelid = 'public.shipment_rate_snapshots'::pg_catalog.regclass
      and a.attname = 'amount_to_invoice' and a.attgenerated <> ''
  ) then
    raise exception '0602: postflight — amount_to_invoice sigue siendo generada';
  end if;
  if (select pg_catalog.pg_get_expr(d.adbin, d.adrelid) from pg_catalog.pg_attrdef d
      join pg_catalog.pg_attribute a on a.attnum = d.adnum and a.attrelid = d.adrelid
      where a.attrelid = 'public.shipment_rate_snapshots'::pg_catalog.regclass
        and a.attname = 'included_kg_per_cbm') not in ('1000', '1000::integer') then
    raise exception '0602: postflight — included_kg_per_cbm no quedó con default 1000';
  end if;
  if not exists (
    select 1 from pg_catalog.pg_proc p
    where p.oid = 'public.congelar_tarifa_recepcion(uuid,text,uuid,uuid,numeric,numeric,public.shipment_service,integer,text,boolean)'::pg_catalog.regprocedure
      and p.prosecdef
      and exists (select 1 from pg_catalog.unnest(p.proconfig) c where c like 'search_path=%')
  ) then
    raise exception '0602: postflight — congelar_tarifa_recepcion perdió DEFINER o search_path vacío';
  end if;
end;
$postflight$;
