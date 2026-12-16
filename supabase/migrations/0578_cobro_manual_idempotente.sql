-- 0578 · SDD-0488. Cobro manual por intención compartida entre Cobranzas y Facturación.
-- Instalación aditiva antes del cambio de imagen, previa aprobación de release.
-- Depende del escritor de 0467 vigente, de 0495 y del permiso de módulo de 0538.
-- La confirmación del Portal de 0537 conserva su camino.
do $preflight$
begin
  if pg_catalog.to_regprocedure('public.register_collection_receipt(uuid,numeric,uuid,text,date,text,text,text,text,text,boolean)') is null
     or pg_catalog.to_regprocedure('public.to_usd(numeric,text,numeric)') is null
     or pg_catalog.to_regprocedure('public.user_has_module(text,boolean)') is null
     or pg_catalog.to_regprocedure('public.get_user_tenant_id()') is null
     or pg_catalog.to_regclass('public.invoices') is null
     or pg_catalog.to_regclass('public.payment_receipts') is null
     or pg_catalog.to_regclass('public.accounts') is null then
    raise exception '0578 requiere el contrato de cobro atómico, conversión a USD y permisos de Studio';
  end if;
end;
$preflight$;

create schema cobros_privado;
revoke all on schema cobros_privado from public, anon, authenticated, service_role;

create table cobros_privado.intentos (
  request_id uuid primary key,
  tenant_id uuid not null,
  actor_id uuid not null,
  invoice_id uuid not null,
  input_hash bytea not null check (pg_catalog.octet_length(input_hash) = 32),
  receipt_id uuid not null unique,
  result jsonb not null
);
revoke all on table cobros_privado.intentos from public, anon, authenticated, service_role;

-- Cobranzas y Facturación llaman al mismo contrato. El monto y su unidad son
-- los del intento, antes de convertirlos. La fecha de cobro se congela al
-- iniciar; la fecha del reintento no cambia la huella.
create function public.registrar_cobro_manual_idempotente(
  p_module text, p_request_id uuid, p_invoice_id uuid, p_amount numeric, p_amount_unit text,
  p_cash_account_id uuid, p_method text, p_received_at date,
  p_reference text, p_notes text, p_payer_kind text, p_payer_name text,
  p_payer_relation text, p_licit_declared boolean
) returns jsonb
language plpgsql security definer set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_tenant uuid := public.get_user_tenant_id();
  v_invoice public.invoices%rowtype;
  v_attempt cobros_privado.intentos%rowtype;
  v_method text := coalesce(p_method, 'transferencia');
  v_kind text := coalesce(p_payer_kind, 'cliente');
  v_licit boolean := coalesce(p_licit_declared, false);
  v_reference text := nullif(pg_catalog.btrim(p_reference), '');
  v_notes text := nullif(pg_catalog.btrim(p_notes), '');
  v_name text := nullif(pg_catalog.btrim(p_payer_name), '');
  v_hash bytea;
  v_balance numeric;
  v_balance_usd numeric;
  v_book_amount numeric;
  v_remaining numeric;
  v_rate_missing boolean;
  v_result jsonb;
  v_receipt_id uuid;
  v_receipt_state text;
begin
  -- Mismo alcance del escritor 0467. SHARE espera una revocación concurrente.
  perform 1 from public.user_tenants ut
  where ut.user_id = v_actor and ut.tenant_id = v_tenant and ut.disabled_at is null
    and ut.role in ('accounting', 'admin')
  for share;
  if not found or p_module is null or p_module not in ('collections', 'invoices')
     or public.user_has_module(p_module, true) is distinct from true then
    raise exception 'PAYMENT_FORBIDDEN' using errcode = '42501';
  end if;

  if p_request_id is null or p_invoice_id is null or p_cash_account_id is null
     or p_amount is null or p_amount <= 0 or p_amount >= 1000000000000
     or pg_catalog.round(p_amount, 2) <> p_amount
     or p_amount_unit is null or p_amount_unit not in ('USD', 'original')
     or p_received_at is null or not pg_catalog.isfinite(p_received_at)
     or v_method not in ('efectivo', 'transferencia', 'zelle', 'pago_movil', 'usdt', 'otro')
     or v_kind not in ('cliente', 'tercero')
     or (v_kind = 'tercero' and (v_name is null or p_payer_relation is null
         or p_payer_relation not in ('familiar', 'socio', 'empleado', 'otro') or not v_licit))
     or (v_kind = 'cliente' and (v_name is not null or p_payer_relation is not null or v_licit)) then
    raise exception 'PAYMENT_INPUT' using errcode = '22023';
  end if;

  -- El hash cubre los campos efectivos. No guardamos los textos de entrada en
  -- el registro del intento. El JSON fijo normaliza orden y escala decimal.
  v_hash := pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.jsonb_build_object(
    'version', 1, 'invoice_id', p_invoice_id, 'amount', p_amount::numeric(14,2),
    'unit', p_amount_unit, 'account', p_cash_account_id, 'method', v_method,
    'received_at', p_received_at, 'reference', v_reference, 'notes', v_notes,
    'payer_kind', v_kind, 'payer_name', v_name, 'payer_relation', p_payer_relation,
    'licit_declared', v_licit)::text, 'UTF8'));

  -- Orden: membresía → intento → factura → correlativo de 0467.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    'cobro-manual:' || p_request_id::text, 0));
  if public.get_user_tenant_id() is distinct from v_tenant
     or public.user_has_module(p_module, true) is distinct from true then
    raise exception 'PAYMENT_FORBIDDEN' using errcode = '42501';
  end if;
  select * into v_invoice from public.invoices
  where id = p_invoice_id and tenant_id = v_tenant for update;
  if not found then
    raise exception 'PAYMENT_INVOICE_NOT_FOUND' using errcode = 'P0002';
  end if;

  select * into v_attempt from cobros_privado.intentos where request_id = p_request_id;
  if found then
    if v_attempt.tenant_id <> v_tenant or v_attempt.actor_id <> v_actor
       or v_attempt.invoice_id <> p_invoice_id or v_attempt.input_hash <> v_hash then
      raise exception 'PAYMENT_REQUEST_CONFLICT' using errcode = '23505';
    end if;

    -- Anular toma recibo antes de factura. La lectura sin lock del recibo
    -- evita invertir ese orden. El resultado describe la vigencia observada.
    select case when r.deleted_at is not null then 'voided'
      when r.application_status = 'aplicado' then 'active' end into v_receipt_state
    from public.payment_receipts r
    where r.id = v_attempt.receipt_id and r.tenant_id = v_tenant and r.invoice_id = p_invoice_id
      and r.receipt_code = v_attempt.result ->> 'receipt_code'
      and v_invoice.invoice_code = v_attempt.result ->> 'invoice_code';
    if v_receipt_state = 'active' then
      return v_attempt.result || pg_catalog.jsonb_build_object('replayed', true);
    end if;
    -- Mantener la clave consumida aunque el recibo haya sido revertido o ya
    -- no esté disponible. El resultado terminal no afirma un saldo vigente.
    return pg_catalog.jsonb_build_object('request_id', p_request_id, 'invoice_id', p_invoice_id,
      'invoice_code', v_invoice.invoice_code,
      'receipt_id', v_attempt.receipt_id, 'receipt_code', v_attempt.result ->> 'receipt_code',
      'replayed', true, 'receipt_state', coalesce(v_receipt_state, 'unavailable'));
  end if;

  -- La elegibilidad y la conversión 0687 §25 pertenecen al intento nuevo.
  -- Importes en la moneda del documento y efectos de saldo los escribe 0467.
  if v_invoice.status = 'pagada' and v_invoice.deleted_at is null then
    raise exception 'PAYMENT_INVOICE_PAID' using errcode = '23514';
  end if;
  if v_invoice.deleted_at is not null or v_invoice.status not in ('emitida', 'parcial', 'vencida') then
    raise exception 'PAYMENT_STATE' using errcode = '23514';
  end if;
  v_balance := v_invoice.total_amount - v_invoice.paid_amount;
  if v_balance <= 0 then
    raise exception 'PAYMENT_EXCEEDS_BALANCE' using errcode = '23514';
  end if;
  v_rate_missing := v_invoice.currency in ('VES', 'CNY') and
    (v_invoice.fx_rate is null or v_invoice.fx_rate <= 0 or v_invoice.fx_rate >= 1000000000000);
  if not v_rate_missing then
    v_balance_usd := public.to_usd(v_balance, v_invoice.currency::text, v_invoice.fx_rate);
  end if;
  if p_amount_unit = 'original' then
    if not v_rate_missing and v_balance_usd <> 0 then
      raise exception 'PAYMENT_CURRENCY' using errcode = '22023';
    end if;
    v_book_amount := p_amount;
  elsif v_rate_missing or v_balance_usd = 0 then
    raise exception 'PAYMENT_CURRENCY' using errcode = '22023';
  elsif p_amount > v_balance_usd then
    raise exception 'PAYMENT_EXCEEDS_BALANCE' using errcode = '23514';
  elsif p_amount = v_balance_usd then
    v_book_amount := v_balance;
  elsif v_invoice.currency in ('USD', 'USDT') then
    v_book_amount := p_amount;
  else
    v_book_amount := pg_catalog.round(p_amount * v_invoice.fx_rate, 2);
    v_remaining := v_balance - v_book_amount;
    if v_remaining <= 0
       or public.to_usd(v_book_amount, v_invoice.currency::text, v_invoice.fx_rate) <> p_amount
       or public.to_usd(v_remaining, v_invoice.currency::text, v_invoice.fx_rate) = 0 then
      raise exception 'PAYMENT_FX_NOT_EXACT' using errcode = '22023';
    end if;
  end if;

  -- Cuenta postable del mismo tenant, siguiendo 0537 e isCashAccount.
  perform 1 from public.accounts a
  where a.id = p_cash_account_id and a.tenant_id = v_tenant and a.is_postable
    and (a.qbo_type = 'Bank' or a.code like '1.1.1%')
  for share;
  if not found then
    raise exception 'PAYMENT_CASH_ACCOUNT' using errcode = '22023';
  end if;

  v_result := public.register_collection_receipt(p_invoice_id, v_book_amount, p_cash_account_id,
    v_method, p_received_at, v_reference, v_notes, v_kind, v_name, p_payer_relation, v_licit);
  v_receipt_id := (v_result ->> 'receipt_id')::uuid;
  v_result := v_result || pg_catalog.jsonb_build_object('request_id', p_request_id, 'replayed', false,
    'receipt_state', 'active', 'cash_account_id', p_cash_account_id, 'received_at', p_received_at);
  insert into cobros_privado.intentos (request_id, tenant_id, actor_id, invoice_id, input_hash, receipt_id, result)
  values (p_request_id, v_tenant, v_actor, p_invoice_id, v_hash, v_receipt_id, v_result);
  return v_result;
end;
$function$;

revoke all on function public.registrar_cobro_manual_idempotente(
  text, uuid, uuid, numeric, text, uuid, text, date, text, text, text, text, text, boolean
) from public, anon, authenticated, service_role;
grant execute on function public.registrar_cobro_manual_idempotente(
  text, uuid, uuid, numeric, text, uuid, text, date, text, text, text, text, text, boolean
) to authenticated;

-- Constancia acotada de lectura. Misma respuesta para una clave ausente, ajena,
-- inválida para este módulo o con vínculos que no se pueden probar.
create function public.constancia_cobro_manual(
  p_module text, p_request_id uuid, p_invoice_id uuid
) returns jsonb
language plpgsql stable security definer set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_tenant uuid := public.get_user_tenant_id();
  v_constancia jsonb;
begin
  if p_module is null or p_module not in ('collections', 'invoices')
     or public.user_has_module(p_module, false) is distinct from true
     or not exists (select 1 from public.user_tenants ut
       where ut.user_id = v_actor and ut.tenant_id = v_tenant and ut.disabled_at is null
         and ut.role in ('accounting', 'admin')) then
    raise exception 'PAYMENT_CONSTANCIA_UNAVAILABLE' using errcode = '42501';
  end if;

  select pg_catalog.jsonb_build_object('request_id', a.request_id, 'invoice_id', i.id,
    'invoice_code', i.invoice_code, 'receipt_id', r.id, 'receipt_code', r.receipt_code,
    'receipt_state', case when r.deleted_at is not null then 'voided' else 'active' end)
  into v_constancia
  from cobros_privado.intentos a
  join public.invoices i on i.id = a.invoice_id and i.tenant_id = a.tenant_id
  join public.payment_receipts r on r.id = a.receipt_id and r.invoice_id = i.id and r.tenant_id = i.tenant_id
  where a.request_id = p_request_id and a.invoice_id = p_invoice_id and a.actor_id = v_actor
    and a.tenant_id = v_tenant and r.application_status = 'aplicado'
    and a.result ->> 'invoice_code' = i.invoice_code and a.result ->> 'receipt_code' = r.receipt_code;
  if v_constancia is null then
    raise exception 'PAYMENT_CONSTANCIA_UNAVAILABLE' using errcode = '42501';
  end if;
  return v_constancia;
end;
$function$;

revoke all on function public.constancia_cobro_manual(text, uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.constancia_cobro_manual(text, uuid, uuid) to authenticated;
