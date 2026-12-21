-- 0603_siglas_por_tipo_documento.sql
-- SDD-0733 · Siglas por tipo de documento (generaliza la 0601 / SDD-0728).
--
-- Cada tipo de documento implementado tiene su sigla (prefijo) y relleno de
-- ceros configurables por empresa, con correlativo independiente por tipo y
-- por tenant y SIN año en el código visible. Mapa aprobado por Sam el
-- 2026-12-21 (DTD-AGT-010):
--   quote            (cotización/presupuesto) → PR
--   sales_order      (orden de venta)         → OR
--   dispatch_order   (orden de despacho)      → OD
--   invoice          (nota de entrega)        → NT
--   purchase_order   (orden de compra)        → OC
--   payment_receipt  (recibo de cobro)        → RC
--   supplier_payment (orden de pago)          → OP
-- FA (factura), NC (nota de crédito) y ND (nota de débito) no tienen aún un
-- tipo de documento implementado en el modelo; quedan documentados como
-- pendientes en la spec SDD-0733, no se crea funcionalidad nueva acá.
--
-- El código emitido sigue siendo INMUTABLE: se asigna al crear el documento y
-- se persiste en su tabla/columna (quote_code, sales_order_code, order_code,
-- invoice_code, purchase_order_code, receipt_code, payment_code). Cambiar la
-- sigla o el relleno solo afecta a documentos nuevos; ninguna RPC renumera
-- históricos. Cada tabla conserva su unique (tenant_id, código).
--
-- Reutiliza el mecanismo de la 0601: tabla de configuración por tenant, RPC
-- admin-only con auditoría atómica y validación fail-closed. Las columnas
-- tenants.invoice_code_prefix/padding se conservan y se mantienen sincronizadas
-- para compatibilidad con la app anterior.
--
-- Migrate-first: la app tolera la tabla/RPC ausentes y cae a los valores por
-- defecto del mapa aprobado; el guardado responde error explícito.
--
-- ORDEN DE DESPLIEGUE (app anterior viva): primero se despliega la app que
-- acepta tanto los códigos históricos R-AAAA-NNNN como los nuevos
-- PREFIJO-NNNN (validadores tolerantes en Studio y Portal); recién después se
-- aplica esta migración. Mientras no se aplica, next_receipt_code sigue dando
-- R-AAAA-NNNN y la app tolerante lo acepta; al aplicarla, los recibos nuevos
-- salen RC-NNNN y la app tolerante también los acepta. La migración no cambia
-- ningún validador existente: solo agrega la configuración y cambia los
-- generadores de correlativo. Aplicar antes de desplegar la app tolerante
-- rompería a la app vieja, que solo valida R-.

set lock_timeout = '5s';
set statement_timeout = '30s';

do $preflight$
begin
  if to_regprocedure(
    'public.append_audit_event(uuid,text,uuid,text,uuid,text,text,text,text,jsonb,jsonb,jsonb,text,integer,text)'
  ) is null then
    raise exception '0603 requiere append_audit_event de Corte B1';
  end if;

  if to_regprocedure('public.get_user_tenant_id()') is null then
    raise exception '0603 requiere get_user_tenant_id() (0001)';
  end if;

  if to_regprocedure('public.assert_tenant_match(uuid)') is null then
    raise exception '0603 requiere assert_tenant_match(uuid) (0012)';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_attribute
    where attrelid = 'public.tenants'::regclass
      and attname = 'invoice_code_prefix' and not attisdropped
  ) or not exists (
    select 1 from pg_catalog.pg_attribute
    where attrelid = 'public.tenants'::regclass
      and attname = 'invoice_code_padding' and not attisdropped
  ) then
    raise exception '0603 requiere la 0601 (tenants.invoice_code_prefix/padding)';
  end if;

  if to_regclass('public.quotes') is null
     or to_regclass('public.sales_orders') is null
     or to_regclass('public.dispatch_orders') is null
     or to_regclass('public.invoices') is null
     or to_regclass('public.purchase_orders') is null
     or to_regclass('public.payment_receipts') is null
     or to_regclass('public.supplier_payments') is null then
    raise exception '0603 requiere las tablas de documentos del modelo actual';
  end if;
end
$preflight$;

-- 1. Configuración de numeración por tenant y tipo de documento.
create table if not exists public.tenant_document_numbering (
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  doc_type    text not null,
  prefix      text not null,
  padding     smallint not null default 4,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint tenant_document_numbering_pkey primary key (tenant_id, doc_type),
  constraint tenant_document_numbering_doc_type_check
    check (doc_type in (
      'quote', 'sales_order', 'dispatch_order', 'invoice',
      'purchase_order', 'payment_receipt', 'supplier_payment'
    )),
  constraint tenant_document_numbering_prefix_format
    check (prefix ~ '^[A-Z][A-Z0-9]{0,7}$'),
  constraint tenant_document_numbering_padding_range
    check (padding between 1 and 6)
);

comment on table public.tenant_document_numbering is
  'SDD-0733: sigla (prefijo) y relleno del correlativo de cada tipo de documento por empresa. El código emitido se persiste en su documento y no se recalcula; cambiar la configuración solo afecta a documentos nuevos. Escritura solo por RPC admin-only.';

alter table public.tenant_document_numbering enable row level security;

revoke all on public.tenant_document_numbering from public, anon, authenticated;
grant select on public.tenant_document_numbering to authenticated;
grant all on public.tenant_document_numbering to service_role;

drop policy if exists "tenant_document_numbering select by tenant"
  on public.tenant_document_numbering;
create policy "tenant_document_numbering select by tenant"
  on public.tenant_document_numbering for select
  to authenticated
  using (tenant_id = public.get_user_tenant_id());

-- Migra la configuración vigente de la nota de entrega (0601) a la tabla
-- general. Si un tenant no tenía fila explícita, el default sigue siendo NT/4.
insert into public.tenant_document_numbering (tenant_id, doc_type, prefix, padding)
select t.id, 'invoice',
       case when t.invoice_code_prefix ~ '^[A-Z][A-Z0-9]{0,7}$'
            then t.invoice_code_prefix else 'NT' end,
       case when t.invoice_code_padding between 1 and 6
            then t.invoice_code_padding else 4::smallint end
from public.tenants t
on conflict (tenant_id, doc_type) do nothing;

-- 2. Mapa aprobado de valores por defecto (sin año).
create or replace function public.document_numbering_defaults(p_doc_type text)
returns table (prefix text, padding smallint)
language sql
immutable
set search_path = public
as $function$
  select d.prefix, d.padding
  from (values
    ('quote',            'PR', 4::smallint),
    ('sales_order',      'OR', 4::smallint),
    ('dispatch_order',   'OD', 4::smallint),
    ('invoice',          'NT', 4::smallint),
    ('purchase_order',   'OC', 4::smallint),
    ('payment_receipt',  'RC', 4::smallint),
    ('supplier_payment', 'OP', 4::smallint)
  ) as d(doc_type, prefix, padding)
  where d.doc_type = p_doc_type;
$function$;

comment on function public.document_numbering_defaults(text) is
  'SDD-0733: sigla y relleno por defecto de cada tipo de documento implementado (mapa aprobado DTD-AGT-010).';

-- 3. Motor interno: siguiente código por tenant y tipo (prefijo + guion +
--    correlativo sin año). Cuenta TODOS los códigos numéricos históricos de la
--    tabla del tipo para no reiniciar ni reemitir; ignora los códigos demo
--    F-YYYY-Dnn (no terminan en un correlativo puro). El código se persiste en
--    el documento: esta función nunca renumera filas existentes.
create or replace function public.next_document_code_for(p_tenant_id uuid, p_doc_type text)
returns text
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_prefix  text;
  v_padding smallint;
  v_next    int;
  v_number  text;
begin
  if p_tenant_id is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  select d.prefix, d.padding
    into v_prefix, v_padding
  from public.document_numbering_defaults(p_doc_type) d;

  if v_prefix is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  -- SDD-0733 · serializa por tenant + tipo dentro de la transacción del
  -- llamador. En RPC llamadas aparte el lock dura solo la llamada (el insert de
  -- la app va en otro request y reintenta ante 23505); en SQL que llama y luego
  -- inserta en la misma transacción (split P2, cobros/pagos atómicos) el lock
  -- cubre el insert hasta el COMMIT.
  perform pg_catalog.pg_advisory_xact_lock(
    733,
    pg_catalog.hashtext(p_tenant_id::text || ':' || p_doc_type)
  );

  select coalesce(
           (select n.prefix from public.tenant_document_numbering n
             where n.tenant_id = p_tenant_id and n.doc_type = p_doc_type),
           v_prefix
         ),
         coalesce(
           (select n.padding from public.tenant_document_numbering n
             where n.tenant_id = p_tenant_id and n.doc_type = p_doc_type),
           v_padding
         )
    into v_prefix, v_padding;

  if p_doc_type = 'quote' then
    select coalesce(max((regexp_match(
        quote_code,
        '^[A-Z][A-Z0-9]{0,7}(-[0-9]{4})?-([0-9]+)$'
      ))[2]::int), 0) + 1
      into v_next
    from public.quotes
    where tenant_id = p_tenant_id;
  elsif p_doc_type = 'sales_order' then
    select coalesce(max((regexp_match(
        sales_order_code,
        '^[A-Z][A-Z0-9]{0,7}(-[0-9]{4})?-([0-9]+)$'
      ))[2]::int), 0) + 1
      into v_next
    from public.sales_orders
    where tenant_id = p_tenant_id;
  elsif p_doc_type = 'dispatch_order' then
    select coalesce(max((regexp_match(
        order_code,
        '^[A-Z][A-Z0-9]{0,7}(-[0-9]{4})?-([0-9]+)$'
      ))[2]::int), 0) + 1
      into v_next
    from public.dispatch_orders
    where tenant_id = p_tenant_id;
  elsif p_doc_type = 'invoice' then
    select coalesce(max((regexp_match(
        invoice_code,
        '^[A-Z][A-Z0-9]{0,7}(-[0-9]{4})?-([0-9]+)$'
      ))[2]::int), 0) + 1
      into v_next
    from public.invoices
    where tenant_id = p_tenant_id;
  elsif p_doc_type = 'purchase_order' then
    -- Históricos sin guion CA#### (0208), con año OC-YYYY-NNNN (0124) y nuevo
    -- PREFIJO-NNNN: el consecutivo sigue tras el mayor de todos.
    select greatest(
      coalesce(max((regexp_match(
          purchase_order_code,
          '^[A-Z][A-Z0-9]{0,7}(-[0-9]{4})?-([0-9]+)$'
        ))[2]::int), 0),
      coalesce(max((regexp_match(
          purchase_order_code,
          '^CA([0-9]+)$'
        ))[1]::int), 0)
    ) + 1
      into v_next
    from public.purchase_orders
    where tenant_id = p_tenant_id;
  elsif p_doc_type = 'payment_receipt' then
    select coalesce(max((regexp_match(
        receipt_code,
        '^[A-Z][A-Z0-9]{0,7}(-[0-9]{4})?-([0-9]+)$'
      ))[2]::int), 0) + 1
      into v_next
    from public.payment_receipts
    where tenant_id = p_tenant_id;
  elsif p_doc_type = 'supplier_payment' then
    select coalesce(max((regexp_match(
        payment_code,
        '^[A-Z][A-Z0-9]{0,7}(-[0-9]{4})?-([0-9]+)$'
      ))[2]::int), 0) + 1
      into v_next
    from public.supplier_payments
    where tenant_id = p_tenant_id;
  end if;

  v_number := coalesce(v_next, 1)::text;
  if char_length(v_number) < v_padding then
    v_number := lpad(v_number, v_padding, '0');
  end if;

  return v_prefix || '-' || v_number;
end;
$function$;

comment on function public.next_document_code_for(uuid, text) is
  'SDD-0733: próximo código PREFIJO-NNNN por tenant y tipo, con sigla/relleno configurables y consecutivo tras los históricos. Uso interno de las RPC next_*_code.';

-- 4. RPC existentes: misma firma y permisos, ahora con la numeración general.
create or replace function public.next_quote_code(p_tenant_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $function$
begin
  -- SDD-0733: restaura el aislamiento por tenant que tenía desde la 0012.
  perform public.assert_tenant_match(p_tenant_id);
  return public.next_document_code_for(p_tenant_id, 'quote');
end;
$function$;

create or replace function public.next_estimate_code(p_tenant_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $function$
begin
  return public.next_document_code_for(p_tenant_id, 'quote');
end;
$function$;

create or replace function public.next_sales_order_code(p_tenant_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $function$
begin
  return public.next_document_code_for(p_tenant_id, 'sales_order');
end;
$function$;

create or replace function public.next_dispatch_order_code(p_tenant_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $function$
begin
  if not exists (
    select 1 from public.user_tenants
    where user_id = auth.uid() and tenant_id = p_tenant_id
  ) then
    raise exception 'No autorizado para tenant %', p_tenant_id;
  end if;

  return public.next_document_code_for(p_tenant_id, 'dispatch_order');
end;
$function$;

create or replace function public.next_invoice_code(p_tenant_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $function$
begin
  return public.next_document_code_for(p_tenant_id, 'invoice');
end;
$function$;

create or replace function public.next_purchase_order_code(p_tenant_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $function$
begin
  return public.next_document_code_for(p_tenant_id, 'purchase_order');
end;
$function$;

create or replace function public.next_receipt_code(p_tenant_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $function$
begin
  return public.next_document_code_for(p_tenant_id, 'payment_receipt');
end;
$function$;

create or replace function public.next_payment_order_code(p_tenant_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $function$
begin
  return public.next_document_code_for(p_tenant_id, 'supplier_payment');
end;
$function$;

comment on function public.next_quote_code(uuid) is
  'SDD-0733: próximo quote_code configurable (default PR-NNNN, sin año) con consecutivo tras Q-AAAA-NNNN y EST-AAAA-NNNN. Valida tenant del caller con assert_tenant_match.';
comment on function public.next_estimate_code(uuid) is
  'SDD-0733: próximo quote_code configurable (default PR-NNNN, sin año) con consecutivo tras Q-AAAA-NNNN y EST-AAAA-NNNN.';
comment on function public.next_sales_order_code(uuid) is
  'SDD-0733: próximo sales_order_code configurable (default OR-NNNN, sin año) con consecutivo tras OV-AAAA-NNNN.';
comment on function public.next_dispatch_order_code(uuid) is
  'SDD-0733: próximo order_code configurable (default OD-NNNN, sin año) con consecutivo tras OD-AAAA-NNNN. Verifica membresía del tenant.';
comment on function public.next_invoice_code(uuid) is
  'SDD-0728/0733: próximo código de nota de entrega (prefijo configurable por tipo invoice, default NT, correlativo sin año y relleno configurable).';
comment on function public.next_purchase_order_code(uuid) is
  'SDD-0733: próximo purchase_order_code configurable (default OC-NNNN, sin año) con consecutivo tras CA#### y OC-AAAA-NNNN.';
comment on function public.next_receipt_code(uuid) is
  'SDD-0733: próximo receipt_code configurable (default RC-NNNN, sin año) con consecutivo tras R-AAAA-NNNN.';
comment on function public.next_payment_order_code(uuid) is
  'SDD-0733: próximo payment_code configurable (default OP-NNNN, sin año) con consecutivo tras OP-AAAA-NNNN.';

revoke execute on function public.document_numbering_defaults(text) from public, anon, authenticated;
grant execute on function public.document_numbering_defaults(text) to service_role;

revoke execute on function public.next_document_code_for(uuid, text) from public, anon, authenticated;
grant execute on function public.next_document_code_for(uuid, text) to service_role;

revoke execute on function public.next_quote_code(uuid) from public, anon;
grant execute on function public.next_quote_code(uuid) to authenticated, service_role;

revoke execute on function public.next_estimate_code(uuid) from public, anon;
grant execute on function public.next_estimate_code(uuid) to authenticated, service_role;

revoke execute on function public.next_sales_order_code(uuid) from public, anon;
grant execute on function public.next_sales_order_code(uuid) to authenticated, service_role;

revoke execute on function public.next_dispatch_order_code(uuid) from public, anon;
grant execute on function public.next_dispatch_order_code(uuid) to authenticated, service_role;

revoke execute on function public.next_invoice_code(uuid) from public, anon;
grant execute on function public.next_invoice_code(uuid) to authenticated, service_role;

revoke execute on function public.next_purchase_order_code(uuid) from public, anon;
grant execute on function public.next_purchase_order_code(uuid) to authenticated, service_role;

revoke execute on function public.next_receipt_code(uuid) from public, anon;
grant execute on function public.next_receipt_code(uuid) to authenticated, service_role;

revoke execute on function public.next_payment_order_code(uuid) from public, anon;
grant execute on function public.next_payment_order_code(uuid) to authenticated, service_role;

-- 5. Guardado de la configuración por tipo. Admin-only, con auditoría en la
--    misma transacción. El tenant se recibe explícito y se valida contra la
--    membresía ACTIVA de auth.uid() en ese tenant.
create or replace function public.update_document_numbering_settings(
  p_tenant_id uuid,
  p_doc_type text,
  p_prefix text,
  p_padding smallint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_doc_type    text := btrim(coalesce(p_doc_type, ''));
  v_prefix      text := upper(btrim(coalesce(p_prefix, '')));
  v_def_prefix  text;
  v_def_padding smallint;
  v_before      jsonb;
  v_after       jsonb;
begin
  if auth.uid() is null or p_tenant_id is null then
    raise exception 'permission_denied' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.user_tenants ut
    where ut.user_id = auth.uid()
      and ut.tenant_id = p_tenant_id
      and ut.role = 'admin'
      and ut.disabled_at is null
  ) then
    raise exception 'permission_denied' using errcode = '42501';
  end if;

  select d.prefix, d.padding
    into v_def_prefix, v_def_padding
  from public.document_numbering_defaults(v_doc_type) d;

  if v_def_prefix is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  if v_prefix !~ '^[A-Z][A-Z0-9]{0,7}$'
     or p_padding is null
     or p_padding < 1
     or p_padding > 6 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'doc_type', v_doc_type,
    'prefix', coalesce(n.prefix, v_def_prefix),
    'padding', coalesce(n.padding, v_def_padding)
  )
    into v_before
  from public.tenants t
  left join public.tenant_document_numbering n
    on n.tenant_id = t.id and n.doc_type = v_doc_type
  where t.id = p_tenant_id
  for update of t;

  if v_before is null then
    raise exception 'invalid_state' using errcode = 'P0002';
  end if;

  insert into public.tenant_document_numbering
    (tenant_id, doc_type, prefix, padding, updated_at)
  values
    (p_tenant_id, v_doc_type, v_prefix, p_padding, now())
  on conflict (tenant_id, doc_type) do update
    set prefix = excluded.prefix,
        padding = excluded.padding,
        updated_at = now();

  -- Compatibilidad con la app anterior / SDD-0728: la nota de entrega sigue
  -- reflejada en las columnas de tenants.
  if v_doc_type = 'invoice' then
    update public.tenants
    set invoice_code_prefix = v_prefix,
        invoice_code_padding = p_padding
    where id = p_tenant_id;
  end if;

  v_after := jsonb_build_object(
    'doc_type', v_doc_type,
    'prefix', v_prefix,
    'padding', p_padding
  );

  perform public.append_audit_event(
    p_tenant_id,
    'tenant',
    p_tenant_id,
    'user',
    auth.uid(),
    'document_numbering_updated',
    'rpc',
    'succeeded',
    'Cambio de sigla y relleno de la numeración de documentos.',
    v_before,
    v_after,
    '{}'::jsonb,
    null,
    1,
    'internal'
  );

  return v_after;
end;
$function$;

comment on function public.update_document_numbering_settings(uuid, text, text, smallint) is
  'SDD-0733: guarda sigla y relleno del correlativo de un tipo de documento del tenant indicado, validando membresía admin activa de auth.uid(), con auditoría atómica.';

revoke all on function public.update_document_numbering_settings(uuid, text, text, smallint)
  from public, anon;
grant execute on function public.update_document_numbering_settings(uuid, text, text, smallint)
  to authenticated, service_role;

-- Compatibilidad SDD-0728: misma firma y retorno {prefix, padding}; ahora
-- delega en la configuración general del tipo invoice y sincroniza tenants.
create or replace function public.update_invoice_numbering_settings(
  p_tenant_id uuid,
  p_prefix text,
  p_padding smallint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
begin
  return public.update_document_numbering_settings(
    p_tenant_id, 'invoice', p_prefix, p_padding
  ) - 'doc_type';
end;
$function$;

comment on function public.update_invoice_numbering_settings(uuid, text, smallint) is
  'SDD-0728/0733: wrapper de update_document_numbering_settings para la nota de entrega (tipo invoice).';

revoke all on function public.update_invoice_numbering_settings(uuid, text, smallint)
  from public, anon;
grant execute on function public.update_invoice_numbering_settings(uuid, text, smallint)
  to authenticated, service_role;

-- 6. Bodeguero split P2 también genera la nueva OD con el correlativo
--    configurable (antes generaba OD-YYYY-NNNN inline y quedaba fuera del
--    mecanismo general). Se conserva el resto del cuerpo de la 0288.
create or replace function public.bodeguero_split_p2(
  p_operario_id        uuid,
  p_od_id              uuid,
  p_package_id         uuid,
  p_boxes_shipped      int,
  p_split_reason       dispatch_split_reason,
  p_split_reason_text  text
)
returns uuid           -- id de la OD P2 creada
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id      uuid;
  v_role           text;
  v_region         operario_region;
  v_active         boolean;
  v_pkg            public.dispatch_order_packages%rowtype;
  v_od             public.dispatch_orders%rowtype;
  v_remaining      int;
  v_new_od_id      uuid;
  v_new_code       text;
begin
  -- 1. Validar operario (igual pattern que bodeguero_advance_od)
  select tenant_id, role, region, active
    into v_tenant_id, v_role, v_region, v_active
    from public.operario_pins
   where id = p_operario_id;
  if v_tenant_id is null then raise exception 'Operario no encontrado' using errcode = 'P0001'; end if;
  if not v_active then raise exception 'Operario inactivo' using errcode = 'P0002'; end if;
  if v_region <> 've' then raise exception 'Solo operarios VE' using errcode = 'P0003'; end if;
  if v_role not in ('bodeguero', 'supervisor') then
    raise exception 'Solo bodeguero/supervisor puede fraccionar' using errcode = 'P0004';
  end if;

  -- 2. Lock + leer el paquete
  select * into v_pkg
    from public.dispatch_order_packages
   where od_id = p_od_id and package_id = p_package_id
   for update;
  if v_pkg.od_id is null then
    raise exception 'Paquete no encontrado en la OD' using errcode = 'P0008';
  end if;

  -- 3. Validar boxes_shipped
  if p_boxes_shipped <= 0 or p_boxes_shipped >= v_pkg.boxes_total then
    raise exception 'boxes_shipped debe estar entre 1 y boxes_total-1' using errcode = 'P0009';
  end if;

  v_remaining := v_pkg.boxes_total - p_boxes_shipped;

  -- 4. Validar OD tenant
  select * into v_od from public.dispatch_orders where id = p_od_id;
  if v_od.tenant_id <> v_tenant_id then
    raise exception 'Tenant mismatch' using errcode = 'P0006';
  end if;

  -- 5. Update el junction P1: boxes_shipped + motivo
  update public.dispatch_order_packages
     set boxes_shipped = p_boxes_shipped,
         split_reason = p_split_reason,
         split_reason_text = p_split_reason_text
   where od_id = p_od_id and package_id = p_package_id;

  -- 6. SDD-0733: correlativo configurable de la orden de despacho (sin año).
  v_new_code := public.next_document_code_for(v_tenant_id, 'dispatch_order');

  -- 7. Crear OD P2 (sin camión/chofer — status='creada')
  insert into public.dispatch_orders (
    tenant_id, order_code, status, hub,
    route_id, truck_id, driver_id,
    total_kg, total_cbm, package_count,
    cities_ordered,
    parent_od_id
  ) values (
    v_tenant_id,
    v_new_code,
    'creada',
    v_od.hub,
    v_od.route_id,
    null,                                              -- admin reasigna
    null,
    round((v_pkg.weight_kg * v_remaining / v_pkg.boxes_total)::numeric, 2),
    round((v_pkg.cbm        * v_remaining / v_pkg.boxes_total)::numeric, 3),
    1,
    array[v_pkg.city]::text[],
    p_od_id
  )
  returning id into v_new_od_id;

  -- 8. Insertar junction de la P2
  insert into public.dispatch_order_packages (
    od_id, package_kind, package_id, markbox, client_name, city, pay,
    description, boxes_total, boxes_shipped, weight_kg, cbm,
    hs_code, aes_code
  ) values (
    v_new_od_id, v_pkg.package_kind, v_pkg.package_id, v_pkg.markbox,
    v_pkg.client_name, v_pkg.city, v_pkg.pay,
    v_pkg.description, v_remaining, v_remaining,
    round((v_pkg.weight_kg * v_remaining / v_pkg.boxes_total)::numeric, 2),
    round((v_pkg.cbm        * v_remaining / v_pkg.boxes_total)::numeric, 3),
    v_pkg.hs_code, v_pkg.aes_code
  );

  return v_new_od_id;
end;
$$;

comment on function public.bodeguero_split_p2(uuid, uuid, uuid, int, dispatch_split_reason, text) is
  'Fracciona un paquete en la OD actual (P1) y crea OD nueva (P2) con el remanente. La P2 queda creada sin camión/chofer para que el admin la reasigne. SDD-0733: la P2 usa el correlativo configurable de órdenes de despacho.';

revoke all on function public.bodeguero_split_p2(uuid, uuid, uuid, int, dispatch_split_reason, text)
  from public, anon, authenticated;
grant execute on function public.bodeguero_split_p2(uuid, uuid, uuid, int, dispatch_split_reason, text)
  to service_role;
