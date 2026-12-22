-- SDD-0732: regla única de sobrepeso, configurable en calculator_settings.
--
-- Sam aprobó el 2026-12-21 la regla de sobrepeso (1.000 kg/CBM incluidos y
-- $2/kg de exceso) y aclaró que los valores se leen de la CONFIGURACIÓN del
-- sistema (Ajustes → Calculadora pública → Modelo de peso:
-- calculator_settings.peso_incluido_kg / recargo_excedente_kg). Sin fila de
-- configuración para el tenant, aplican los defaults aprobados: 1.000 y 2.
--
-- Fórmula hacia adelante:
--   exceso = greatest(coalesce(weight_kg, 0) - round(cbm * incluidos, 2), 0)
--   amount_to_invoice = greatest(round(cbm * per_cbm, 2) + round(exceso * precio, 2), min_charge)
--
-- Las tarifas congeladas antes de esta migración NO se recalculan: conservan
-- su included_kg_per_cbm (incluidas las de 500 kg/m³), su exceso y su monto
-- (los contenedores 59 y 64 salen del Excel y no cambian). Cambiar la
-- configuración en Ajustes solo afecta a recepciones/consolidados NUEVOS.
-- Para eso amount_to_invoice dejó de ser columna generada sin reescribir
-- valores: DROP EXPRESSION conserva el valor almacenado de cada fila.
--
-- Automatización: la recepción en China y la consolidación congelan la tarifa
-- automáticamente con `congelar_tarifa_recepcion_automatica`: estimado
-- aceptado de la orden (directa o vía prealerta) → tarifa propia/pactada/
-- descuento del cliente → precio público vigente (`rates.is_public` según
-- `public_calc_modo`) → sin tarifa. No toca tarifas manuales/Excel ni las ya
-- facturadas. Si al recibir solo había precio público (sin destino/OV) y al
-- consolidar se conoce el destino/OV, reemplaza esa tarifa automática pública
-- por la del cliente (o la pública del servicio consolidado) siguiendo la
-- semántica de snapshot: fila nueva y la anterior queda reemplazada.
-- Si falta CBM o peso no se inventa un monto: se marca la recepción como
-- `rate_pending_reason = 'medida'` y se congela cuando la medida exista.
--
-- NO APLICADA A PRODUCCIÓN. NO SE APLICA SIN EL OK NOMINAL DE SAM. Migrate-first:
-- la PR despliega el código que lee la configuración y usa la regla nueva; el
-- Director aplica esta migración con el runbook antes de publicar la web.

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
  if pg_catalog.to_regprocedure('public.resolve_price_book(uuid)') is null then
    raise exception '0602 requiere public.resolve_price_book de 0382';
  end if;
  if pg_catalog.to_regclass('public.calculator_settings') is null then
    raise exception '0602 requiere public.calculator_settings';
  end if;
  if pg_catalog.to_regclass('public.sales_orders') is null then
    raise exception '0602 requiere public.sales_orders para el estimado aceptado automático';
  end if;
  if pg_catalog.to_regclass('public.prealertas') is null then
    raise exception '0602 requiere public.prealertas para resolver la OV del escaneo';
  end if;
  if pg_catalog.to_regclass('public.invoices') is null then
    raise exception '0602 requiere public.invoices para no tocar lo ya facturado';
  end if;
  if not exists (
    select 1 from pg_catalog.pg_attribute a
    where a.attrelid = 'public.rates'::pg_catalog.regclass
      and a.attname in ('is_public', 'status', 'public_calc_modo', 'valid_from', 'updated_at')
      and not a.attisdropped
    group by a.attrelid
    having pg_catalog.count(*) = 5
  ) then
    raise exception '0602 requiere las columnas públicas de rates (0255/0458)';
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
--    pasa de (500, 1000) a positivo: ahora el valor sale de calculator_settings.
alter table public.shipment_rate_snapshots
  drop constraint shipment_rate_snapshots_excepcion_con_motivo;
alter table public.shipment_rate_snapshots
  drop constraint shipment_rate_snapshots_peso_incluido;
alter table public.shipment_rate_snapshots
  add constraint shipment_rate_snapshots_peso_incluido
  check (included_kg_per_cbm > 0);

-- La fuente `publico` entra para el fallback automático de precio público.
alter table public.shipment_rate_snapshots
  drop constraint shipment_rate_snapshots_source_valida;
alter table public.shipment_rate_snapshots
  add constraint shipment_rate_snapshots_source_valida
  check (source in ('estimado', 'lista', 'casa', 'manual', 'excel_yiwu', 'publico'));

-- El valor por defecto del calculador público también vive en la base: los
-- tenants nuevos nacen con la regla aprobada. No se tocan filas existentes.
alter table public.calculator_settings
  alter column peso_incluido_kg set default 1000,
  alter column recargo_excedente_kg set default 2;

-- Motivo de tarifa pendiente. El escaneo PWA puede crear la recepción sin
-- medida: en vez de calcular un monto vacío o cero, la automática marca
-- 'medida' y congela cuando llegue el CBM/peso.
alter table public.warehouse_receipts_cn
  add column if not exists rate_pending_reason text;
alter table public.warehouse_receipts_cn
  drop constraint if exists warehouse_receipts_cn_rate_pending_reason_check;
alter table public.warehouse_receipts_cn
  add constraint warehouse_receipts_cn_rate_pending_reason_check
  check (rate_pending_reason is null or rate_pending_reason in ('medida'));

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

-- 3. La RPC congela con la regla configurada. El parámetro
--    p_included_kg_per_cbm se conserva por compatibilidad de firma (500/1000),
--    pero NO define el umbral: el umbral y el precio por kilo salen de
--    calculator_settings del tenant (defaults 1000/2 si no hay fila).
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
  v_rule_kg numeric;
  v_rule_price numeric;
  v_included integer;
  v_excess_rate numeric;
  v_modo text;
  v_public record;
  v_audit_before jsonb;
  v_audit_id uuid;
  v_today date := (pg_catalog.now() at time zone 'America/Caracas')::date;
begin
  if v_tenant is null or v_role is null
     or v_role not in ('admin', 'operations', 'warehouse', 'support', 'accounting') then
    raise exception 'TARIFA_SIN_PERMISO: tu rol no puede ver ni congelar tarifas'
      using errcode = '42501', hint = 'dtd-tarifa';
  end if;

  if p_source is null or p_source not in ('estimado', 'tarifario', 'manual', 'excel_yiwu', 'publico') then
    raise exception 'TARIFA_FUENTE_INVALIDA: la fuente es estimado, tarifario, manual, excel_yiwu o publico'
      using errcode = '22023', hint = 'dtd-tarifa';
  end if;
  if p_included_kg_per_cbm is null or p_included_kg_per_cbm not in (500, 1000) then
    raise exception 'TARIFA_PESO_INVALIDO: p_included_kg_per_cbm es legado (500 o 1000); la regla sale de calculator_settings'
      using errcode = '22023', hint = 'dtd-tarifa';
  end if;
  if v_reason is not null and pg_catalog.char_length(v_reason) not between 10 and 1000 then
    raise exception 'TARIFA_MOTIVO_INVALIDO: el motivo lleva de 10 a 1000 caracteres'
      using errcode = '22023', hint = 'dtd-tarifa';
  end if;

  -- Regla configurable en Ajustes (calculator_settings). Los literales 1000/2
  -- son SOLO el default aprobado si el tenant todavía no tiene fila.
  select cs.peso_incluido_kg, cs.recargo_excedente_kg
    into v_rule_kg, v_rule_price
  from public.calculator_settings cs
  where cs.tenant_id = v_tenant;
  if not found then
    v_rule_kg := 1000;
    v_rule_price := 2;
  end if;
  if coalesce(v_rule_kg, 0) <= 0 or coalesce(v_rule_price, -1) < 0 then
    raise exception 'TARIFA_CONFIG_INVALIDA: calculator_settings tiene una regla de sobrepeso inválida'
      using errcode = '22023', hint = 'dtd-tarifa';
  end if;
  v_included := greatest(1, pg_catalog.round(v_rule_kg))::integer;
  v_excess_rate := v_rule_price;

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

  elsif p_source = 'publico' then
    if p_service is null then
      raise exception 'TARIFA_SERVICIO_REQUERIDO: elige el servicio'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;
    if p_service = 'puerta_a_puerta_DDP' then
      v_modo := 'ddp';
    elsif p_service = 'consolidado_lcl' then
      v_modo := 'consolidado';
    else
      raise exception 'TARIFA_PUBLICA_NO_ENCONTRADA: el precio público solo existe para DDP y Consolidado LCL'
        using errcode = '22023', hint = 'dtd-tarifa';
    end if;
    select r.id, r.per_cbm, coalesce(r.min_charge, 0) as min_charge, r.price_book_id
      into v_public
    from public.rates r
    where r.tenant_id = v_tenant
      and r.is_public = true
      and r.status = 'published'
      and r.deleted_at is null
      and r.per_cbm is not null
      and r.public_calc_modo = v_modo
      and (r.valid_from is null or r.valid_from <= v_today)
    order by r.valid_from desc nulls last, r.updated_at desc, r.id
    limit 1;
    if not found then
      raise exception 'TARIFA_PUBLICA_NO_ENCONTRADA: no hay precio público vigente para ese servicio'
        using errcode = 'P0002', hint = 'dtd-tarifa';
    end if;
    v_source := 'publico';
    v_service := p_service;
    v_rate_id := v_public.id;
    v_book_id := v_public.price_book_id;
    v_per := v_public.per_cbm;
    v_min := v_public.min_charge;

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
  v_min := coalesce(v_min, 0);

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
  v_row.included_kg_per_cbm := v_included;
  v_row.reason := v_reason;

  v_excess := greatest(coalesce(v_row.weight_kg, 0)
                       - pg_catalog.round(v_row.cbm * v_row.included_kg_per_cbm, 2), 0);
  v_row.excess_weight_kg := v_excess;
  v_row.amount_to_invoice := greatest(
    pg_catalog.round(v_row.cbm * v_row.per_cbm, 2) + pg_catalog.round(v_excess * v_excess_rate, 2),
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

-- 4. Cálculo automático al recibir en China y al consolidar. Se invoca con
--    service_role desde el servidor (recepciones de Studio y PWA; consolidado
--    de Almacén CN). Deriva el tenant de la recepción y resuelve: estimado
--    aceptado (OV directa o vía prealerta) → tarifa del cliente → precio
--    público vigente. Si falta CBM o peso, no calcula: marca la recepción como
--    pendiente de medida. No toca tarifas manuales/Excel ni las ya facturadas;
--    una tarifa automática pública sí se reemplaza cuando el consolidado o una
--    corrección de medida da una fuente mejor, siguiendo la semántica de
--    snapshot (fila nueva y la anterior reemplazada). Usa la misma
--    configuración y fórmula que la RPC manual.
create or replace function public.congelar_tarifa_recepcion_automatica(
  p_receipt_id uuid,
  p_service public.shipment_service default 'puerta_a_puerta_DDP'
)
returns setof public.shipment_rate_snapshots
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  v_receipt record;
  v_tenant uuid;
  v_client_id uuid;
  v_clients integer;
  v_live_row public.shipment_rate_snapshots;
  v_live uuid;
  v_so_id uuid;
  v_facturado boolean := false;
  v_source text;
  v_origin text;
  v_service public.shipment_service;
  v_per numeric;
  v_min numeric;
  v_pct numeric;
  v_rate_id uuid;
  v_book_id uuid;
  v_quote_id uuid;
  v_quote record;
  v_rate record;
  v_client_book uuid;
  v_house uuid;
  v_book_base numeric;
  v_book_pct numeric;
  v_row public.shipment_rate_snapshots;
  v_excess numeric;
  v_amount numeric;
  v_rule_kg numeric;
  v_rule_price numeric;
  v_included integer;
  v_excess_rate numeric;
  v_modo text;
  v_public record;
  v_new_id uuid;
  v_audit_before jsonb;
  v_audit_id uuid;
  v_reason_reemplazo text := 'Actualización automática de la tarifa al consolidar o corregir la medida';
  v_today date := (pg_catalog.now() at time zone 'America/Caracas')::date;
begin
  select r.id, r.tenant_id, r.client_markbox, r.is_orphan, r.total_cbm,
         r.total_weight_kg, r.destination_city, r.sales_order_id, r.prealerta_id
    into v_receipt
  from public.warehouse_receipts_cn r
  where r.id = p_receipt_id and r.deleted_at is null
  for update;
  if not found then return; end if;
  v_tenant := v_receipt.tenant_id;
  if v_receipt.is_orphan
     or pg_catalog.btrim(coalesce(v_receipt.client_markbox, '')) = '' then
    return;
  end if;

  -- Sin CBM o sin peso no se calcula un monto vacío/cero: queda pendiente de
  -- medida y se congela cuando la medida exista (p. ej. edición o escaneo).
  if coalesce(v_receipt.total_cbm, 0) <= 0
     or coalesce(v_receipt.total_weight_kg, 0) <= 0 then
    if not exists (
      select 1 from public.shipment_rate_snapshots s
      where s.receipt_id = p_receipt_id and s.superseded_at is null
    ) then
      update public.warehouse_receipts_cn
         set rate_pending_reason = 'medida'
       where id = p_receipt_id
         and rate_pending_reason is distinct from 'medida';
    end if;
    return;
  end if;
  update public.warehouse_receipts_cn
     set rate_pending_reason = null
   where id = p_receipt_id
     and rate_pending_reason is not null;

  -- Tarifa viva: solo una tarifa automática de fallback público puede
  -- corregirse al consolidar o al cambiar la medida. Manual/Excel (frozen_by no
  -- nulo) o las ya resueltas por cliente/estimado no se tocan.
  select s.* into v_live_row
  from public.shipment_rate_snapshots s
  where s.receipt_id = p_receipt_id and s.superseded_at is null
  for update;
  v_live := v_live_row.id;
  if v_live is not null
     and (v_live_row.frozen_by is not null or v_live_row.source <> 'publico') then
    return;
  end if;

  select pg_catalog.count(*), (pg_catalog.array_agg(c.id))[1]
    into v_clients, v_client_id
  from public.clients c
  where c.tenant_id = v_tenant and c.deleted_at is null
    and pg_catalog.upper(pg_catalog.btrim(c.markbox))
        = pg_catalog.upper(pg_catalog.btrim(v_receipt.client_markbox));
  if v_clients <> 1 then return; end if;

  v_service := coalesce(p_service, 'puerta_a_puerta_DDP'::public.shipment_service);

  -- 1) Estimado aceptado de la orden de venta ligada a la recepción, directa
  --    en la recepción o a través de su prealerta (el escaneo PWA solo ata la
  --    prealerta). Se lee antes de resolver cliente/público para que gane.
  v_so_id := v_receipt.sales_order_id;
  if v_so_id is null and v_receipt.prealerta_id is not null then
    select p.sales_order_id into v_so_id
    from public.prealertas p
    where p.id = v_receipt.prealerta_id
      and p.tenant_id = v_tenant
      and p.deleted_at is null;
  end if;
  if v_so_id is not null then
    select q.id, q.client_markbox, q.service, q.rate_per_cbm, q.rate_used_id, q.status
      into v_quote
    from public.sales_orders o
    join public.quotes q
      on q.id = o.quote_id and q.tenant_id = v_tenant and q.deleted_at is null
    where o.id = v_so_id
      and o.tenant_id = v_tenant
      and o.deleted_at is null;
    if found
       and v_quote.status = 'accepted'
       and pg_catalog.upper(pg_catalog.btrim(coalesce(v_quote.client_markbox, '')))
           = pg_catalog.upper(pg_catalog.btrim(v_receipt.client_markbox))
       and v_quote.rate_per_cbm is not null and v_quote.rate_per_cbm > 0 then
      v_source := 'estimado';
      v_quote_id := v_quote.id;
      v_service := v_quote.service;
      v_per := v_quote.rate_per_cbm;
      select x.id, coalesce(x.min_charge, 0) into v_rate_id, v_min
      from public.rates x
      where x.id = v_quote.rate_used_id and x.tenant_id = v_tenant;
      v_min := coalesce(v_min, 0);
    end if;
  end if;

  -- 2) Tarifa del cliente (propia, pactada o descuento; la casa no compite
  --    contra el precio público).
  if v_source is null and pg_catalog.btrim(coalesce(v_receipt.destination_city, '')) <> '' then
    select b.id into v_house
    from public.price_books b
    where b.tenant_id = v_tenant and b.is_house and b.deleted_at is null
    limit 1;
    v_client_book := public.resolve_price_book(v_client_id);
    if v_client_book is not null then
      select b.discount_pct, b.base_per_cbm into v_book_pct, v_book_base
      from public.price_books b
      where b.id = v_client_book and b.tenant_id = v_tenant and b.deleted_at is null;
      if not found then v_client_book := null; end if;
    end if;
    if v_client_book is not null and v_client_book is distinct from v_house then
      select x.id, x.per_cbm, coalesce(x.min_charge, 0)
        into v_rate_id, v_per, v_min
      from public.rates x
      where x.tenant_id = v_tenant
        and x.price_book_id = v_client_book
        and x.deleted_at is null
        and x.service = v_service
        and x.per_cbm is not null and x.per_cbm > 0
        and (x.valid_from is null or x.valid_from <= v_today)
        and (x.valid_until is null or x.valid_until >= v_today)
        and x.destination ilike '%' || pg_catalog.btrim(v_receipt.destination_city) || '%'
      order by x.valid_until desc nulls last, x.updated_at desc, x.id
      limit 1;
      if found then
        v_source := 'lista'; v_origin := 'propia'; v_book_id := v_client_book;
      elsif v_house is not null then
        select x.id, x.per_cbm, coalesce(x.min_charge, 0)
          into v_rate_id, v_per, v_min
        from public.rates x
        where x.tenant_id = v_tenant
          and x.price_book_id = v_house
          and x.deleted_at is null
          and x.service = v_service
          and x.per_cbm is not null and x.per_cbm > 0
          and (x.valid_from is null or x.valid_from <= v_today)
          and (x.valid_until is null or x.valid_until >= v_today)
          and x.destination ilike '%' || pg_catalog.btrim(v_receipt.destination_city) || '%'
        order by x.valid_until desc nulls last, x.updated_at desc, x.id
        limit 1;
        if found then
          if v_book_base is not null and v_book_base > 0 then
            v_source := 'lista'; v_origin := 'pactada';
            v_per := v_book_base; v_book_id := v_client_book;
          elsif v_book_pct is not null then
            v_source := 'lista'; v_origin := 'descuento';
            v_pct := v_book_pct;
            v_per := pg_catalog.round(v_per * (1 - v_pct / 100), 2);
            v_book_id := v_client_book;
          end if;
        end if;
      end if;
    end if;
  end if;

  -- 3) Precio público vigente para el servicio (fallback del cliente).
  if v_source is null then
    if v_service = 'puerta_a_puerta_DDP' then
      v_modo := 'ddp';
    elsif v_service = 'consolidado_lcl' then
      v_modo := 'consolidado';
    else
      return;
    end if;
    select r.id, r.per_cbm, coalesce(r.min_charge, 0) as min_charge, r.price_book_id
      into v_public
    from public.rates r
    where r.tenant_id = v_tenant
      and r.is_public = true
      and r.status = 'published'
      and r.deleted_at is null
      and r.per_cbm is not null
      and r.public_calc_modo = v_modo
      and (r.valid_from is null or r.valid_from <= v_today)
    order by r.valid_from desc nulls last, r.updated_at desc, r.id
    limit 1;
    if not found then return; end if;
    v_source := 'publico';
    v_service := coalesce(p_service, 'puerta_a_puerta_DDP'::public.shipment_service);
    v_rate_id := v_public.id;
    v_book_id := v_public.price_book_id;
    v_per := v_public.per_cbm;
    v_min := v_public.min_charge;
  end if;

  if v_per is null or v_per <= 0 then return; end if;
  v_min := coalesce(v_min, 0);

  -- Regla configurable del tenant.
  select cs.peso_incluido_kg, cs.recargo_excedente_kg
    into v_rule_kg, v_rule_price
  from public.calculator_settings cs
  where cs.tenant_id = v_tenant;
  if not found then
    v_rule_kg := 1000;
    v_rule_price := 2;
  end if;
  if coalesce(v_rule_kg, 0) <= 0 or coalesce(v_rule_price, -1) < 0 then
    return;
  end if;
  v_included := greatest(1, pg_catalog.round(v_rule_kg))::integer;
  v_excess_rate := v_rule_price;

  v_excess := greatest(coalesce(v_receipt.total_weight_kg, 0)
                       - pg_catalog.round(v_receipt.total_cbm * v_included, 2), 0);
  v_amount := greatest(pg_catalog.round(v_receipt.total_cbm * v_per, 2)
                       + pg_catalog.round(v_excess * v_excess_rate, 2), v_min);

  if v_live is not null then
    -- Lo ya facturado manda: si la caja o la OV tiene factura emitida, no se
    -- reemplaza la tarifa congelada.
    select exists (
      select 1 from public.prealertas p
      where p.id = v_receipt.prealerta_id
        and p.tenant_id = v_tenant
        and p.invoice_id is not null
    ) into v_facturado;
    if not v_facturado and v_so_id is not null then
      select exists (
        select 1 from public.invoices i
        where i.tenant_id = v_tenant
          and i.sales_order_id = v_so_id
          and i.deleted_at is null
          and i.status not in ('borrador', 'anulada')
      ) into v_facturado;
    end if;
    if v_facturado then return; end if;

    -- Sin cambios reales no se crea otra fila ni auditoría.
    if v_live_row.service = v_service
       and v_live_row.source = v_source
       and v_live_row.rate_origin is not distinct from v_origin
       and v_live_row.rate_id is not distinct from v_rate_id
       and v_live_row.price_book_id is not distinct from v_book_id
       and v_live_row.quote_id is not distinct from v_quote_id
       and v_live_row.discount_pct is not distinct from v_pct
       and v_live_row.per_cbm = v_per
       and v_live_row.min_charge = v_min
       and v_live_row.cbm = v_receipt.total_cbm
       and v_live_row.weight_kg is not distinct from v_receipt.total_weight_kg
       and v_live_row.included_kg_per_cbm = v_included
       and v_live_row.amount_to_invoice = v_amount
       and v_live_row.destination is not distinct from v_receipt.destination_city then
      return;
    end if;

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
    per_cbm, min_charge, cbm, weight_kg, included_kg_per_cbm, amount_to_invoice,
    reason, frozen_by
  ) values (
    v_new_id, v_tenant, p_receipt_id, v_client_id, pg_catalog.btrim(v_receipt.client_markbox),
    v_service, v_receipt.destination_city, v_source, v_origin, v_rate_id, v_book_id,
    v_quote_id, v_pct, v_per, v_min, v_receipt.total_cbm, v_receipt.total_weight_kg,
    v_included, v_amount,
    case when v_live is not null then v_reason_reemplazo else null end,
    null
  )
  returning * into v_row;

  v_audit_id := public.append_audit_event(
    v_tenant, 'warehouse_receipt_cn', p_receipt_id,
    'system', null,
    case when v_live is null then 'rate_snapshot_frozen' else 'rate_snapshot_replaced' end,
    'rpc', 'succeeded',
    case when v_live is not null then v_reason_reemplazo else null end,
    v_audit_before,
    pg_catalog.to_jsonb(v_row) - 'client_markbox' - 'reason',
    pg_catalog.jsonb_build_object(
      'operation', 'congelar_tarifa_recepcion_automatica',
      'snapshot_id', v_row.id, 'replaced_snapshot_id', v_live,
      'service', v_service, 'source', v_source),
    pg_catalog.concat('rate-snapshot:', v_row.id::text),
    1, 'internal'
  );
  if v_audit_id is null then
    raise exception 'TARIFA_AUDITORIA_NO_PERSISTIDA: no se pudo registrar la congelación automática'
      using errcode = 'P0001', hint = 'dtd-tarifa';
  end if;

  return next v_row;
  return;
end;
$function$;

alter function public.congelar_tarifa_recepcion_automatica(uuid, public.shipment_service) owner to postgres;
revoke all on function public.congelar_tarifa_recepcion_automatica(uuid, public.shipment_service)
  from public, anon, authenticated, service_role;
grant execute on function public.congelar_tarifa_recepcion_automatica(uuid, public.shipment_service)
  to service_role;

comment on column public.shipment_rate_snapshots.included_kg_per_cbm is
  'SDD-0732: kg por CBM incluidos leídos de calculator_settings al congelar (default aprobado 1000 si no hay fila). Las filas anteriores a 0602 conservan su valor.';
comment on column public.shipment_rate_snapshots.amount_to_invoice is
  'SDD-0732: monto congelado al crear la fila = greatest(round(cbm*per_cbm,2) + exceso*precio_configurado, min_charge). Las filas anteriores a 0602 conservan su valor.';
comment on function public.congelar_tarifa_recepcion(uuid, text, uuid, uuid, numeric, numeric, public.shipment_service, integer, text, boolean) is
  'SDD-0732: congela la tarifa por CBM de una recepción en Yiwu con la regla de sobrepeso de calculator_settings '
  '(defaults 1000 kg/m³ incluidos y $2/kg de exceso): amount_to_invoice = greatest(round(cbm*per_cbm,2) + exceso*precio, min_charge). '
  'Deriva tarifa y mínimo de estimado aceptado, lista/casa o precio público; manual y excel_yiwu con motivo. '
  'p_dry_run devuelve lo que congelaría. p_included_kg_per_cbm queda como parámetro legado de firma y no define el umbral.';
comment on function public.congelar_tarifa_recepcion_automatica(uuid, public.shipment_service) is
  'SDD-0732: congelación automática al recibir/consolidar con service_role. Resuelve estimado aceptado de la orden '
  '(directa o vía prealerta) → tarifa del cliente (propia/pactada/descuento) → precio público vigente y aplica la '
  'regla de calculator_settings (defaults 1000 kg/m³ y $2/kg). Sin CBM/peso marca rate_pending_reason=medida y no '
  'calcula. No toca tarifas manuales/Excel ni las ya facturadas; reemplaza (fila nueva, anterior superseded) una '
  'tarifa automática pública cuando el consolidado o la medida da una fuente del cliente/estimado o del servicio consolidado.';
comment on column public.warehouse_receipts_cn.rate_pending_reason is
  'SDD-0732: motivo por el que la tarifa automática no se calculó todavía. medida = falta CBM o peso; se limpia al congelar.';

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
  if not exists (
    select 1 from pg_catalog.pg_proc p
    where p.oid = 'public.congelar_tarifa_recepcion_automatica(uuid,public.shipment_service)'::pg_catalog.regprocedure
      and p.prosecdef
      and exists (select 1 from pg_catalog.unnest(p.proconfig) c where c like 'search_path=%')
      and has_function_privilege('service_role', p.oid, 'EXECUTE')
      and not has_function_privilege('authenticated', p.oid, 'EXECUTE')
      and not has_function_privilege('anon', p.oid, 'EXECUTE')
  ) then
    raise exception '0602: postflight — congelar_tarifa_recepcion_automatica sin DEFINER, search_path o ACL esperada';
  end if;
  if not exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid = 'public.shipment_rate_snapshots'::pg_catalog.regclass
      and conname = 'shipment_rate_snapshots_source_valida'
      and pg_catalog.pg_get_constraintdef(oid) like '%publico%'
  ) then
    raise exception '0602: postflight — source_valida no admite publico';
  end if;
end;
$postflight$;
