-- 0581 · SDD-0488. Posteo recuperable y anulación de recibos manuales de 0578.
-- En espera. Instalar durante el cambio coordinado de los consumidores.
set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $preflight$
begin
  if pg_catalog.to_regclass('cobros_privado.intentos') is null
     or pg_catalog.to_regprocedure('public.i3_lock_entry(uuid)') is null
     or not exists (
       select 1 from pg_catalog.pg_proc p
       where p.oid = pg_catalog.to_regprocedure('public.void_payment_receipt_with_audit_reason(uuid,text)')
         and not p.prosecdef
     )
     or pg_catalog.to_regprocedure('public.void_collection_receipt(uuid,text)') is null
     or pg_catalog.to_regprocedure('cobros_privado.void_collection_receipt_base(uuid,text)') is not null
     or pg_catalog.to_regprocedure('public.user_has_module(text,boolean)') is null
     or pg_catalog.to_regprocedure('public.to_usd(numeric,text,numeric)') is null
     or pg_catalog.to_regprocedure('public.excepcion_al_cierre_vigente(uuid)') is null
     or pg_catalog.to_regclass('public.bank_statement_lines') is null then
    raise exception '0581 requiere los contratos de cobro, Diario, cierre y conciliación.';
  end if;
end;
$preflight$;

-- La envoltura de auditoría 0470 sigue ejecutando con el rol de quien la llama.
-- El WHEN del trigger usa ese rol efectivo; el cuerpo tiene acceso solo al
-- índice privado del intento. El motivo de auditoría no concede autorización.
create function cobros_privado.proteger_ciclo_recibo_manual()
returns trigger language plpgsql security definer set search_path = ''
as $func$
declare
  v_anterior uuid;
  v_nuevo uuid;
begin
  if tg_op <> 'INSERT' then v_anterior := old.id; end if;
  if tg_op <> 'DELETE' then v_nuevo := new.id; end if;

  if exists (
    select 1 from cobros_privado.intentos i where i.receipt_id in (v_anterior, v_nuevo)
  ) then
    raise exception 'RECIBO_MANUAL_REQUIERE_ANULACION_CONTABLE' using errcode = '55000';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$func$;

alter function cobros_privado.proteger_ciclo_recibo_manual() owner to postgres;
revoke all on function cobros_privado.proteger_ciclo_recibo_manual()
  from public, anon, authenticated, service_role;

-- La 0578 vincula un recibo nuevo después de insertarlo en la misma transacción.
-- Si un intento ya reserva el ID, este no puede cambiar de recibo por DML.
create trigger proteger_recibo_manual_al_insertar
before insert on public.payment_receipts for each row
when (current_user <> 'postgres')
execute function cobros_privado.proteger_ciclo_recibo_manual();

create trigger proteger_ciclo_recibo_manual_al_actualizar
before update on public.payment_receipts for each row
when (current_user <> 'postgres' and
  (old.deleted_at is distinct from new.deleted_at or old.id is distinct from new.id))
execute function cobros_privado.proteger_ciclo_recibo_manual();

create trigger proteger_recibo_manual_al_borrar
before delete on public.payment_receipts for each row
when (current_user <> 'postgres')
execute function cobros_privado.proteger_ciclo_recibo_manual();

-- Se conserva el cuerpo y OID de 0467. Solo los procedimientos propietarios pueden llamarlo.
alter function public.void_collection_receipt(uuid,text) set schema cobros_privado;
alter function cobros_privado.void_collection_receipt(uuid,text) rename to void_collection_receipt_base;

-- Conserva período abierto sin crear configuración. Con fila existente, el
-- candado del cierre comparte el orden recibo → factura → configuración.
-- Si falta la fila, la FK de la primera configuración toma KEY SHARE en el
-- mismo tenant. La segunda lectura usa una nueva instantánea READ COMMITTED.
create function cobros_privado.bloquear_cierre_recibo_manual(p_tenant uuid)
returns date language plpgsql set search_path = ''
as $func$
declare
  v_fecha_cierre date;
begin
  select s.closing_date into v_fecha_cierre from public.accounting_settings s
    where s.tenant_id = p_tenant for share;
  if found then
    return v_fecha_cierre;
  end if;
  perform t.id from public.tenants t where t.id = p_tenant for update;
  if not found then
    raise exception 'El tenant del recibo no está disponible.' using errcode = '55000';
  end if;
  select s.closing_date into v_fecha_cierre from public.accounting_settings s
    where s.tenant_id = p_tenant for share;
  return v_fecha_cierre;
end;
$func$;

create function cobros_privado.postear_recibo_manual_recuperable(p_receipt_id uuid, p_modulo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_tenant uuid := public.get_user_tenant_id();
  v_recibo public.payment_receipts%rowtype;
  v_asiento public.journal_entries%rowtype;
  v_ids uuid[];
  v_ar_id uuid;
  v_banco_id uuid;
  v_fecha_cierre date;
  v_monto numeric;
  v_lineas integer;
  v_validas integer;
  v_codigo text;
  v_id uuid;
begin
  if pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'El posteo requiere READ COMMITTED.' using errcode = '25000';
  end if;
  perform 1 from public.user_tenants u
    where u.user_id = v_actor and u.tenant_id = v_tenant and u.disabled_at is null
      and u.role in ('admin', 'accounting') for share;
  if not found or p_modulo is null or p_modulo not in ('collections', 'invoices')
    or public.user_has_module(p_modulo, true) is distinct from true then
    raise exception 'POSTEO_NO_AUTORIZADO' using errcode = '42501';
  end if;

  -- Mismo primer lock financiero que 0467. No toma ni escribe la factura.
  select r.* into v_recibo from public.payment_receipts r
    where r.id = p_receipt_id and r.tenant_id = v_tenant
      and exists (
        select 1 from cobros_privado.intentos i
        where i.tenant_id = r.tenant_id and i.receipt_id = r.id and i.invoice_id = r.invoice_id
          and i.actor_id = v_actor and i.result->>'receipt_code' = r.receipt_code
      )
    for update of r;
  if not found then
    return pg_catalog.jsonb_build_object('estado', 'no_disponible');
  end if;
  if public.get_user_tenant_id() is distinct from v_tenant
    or public.user_has_module(p_modulo, true) is distinct from true then
    raise exception 'POSTEO_NO_AUTORIZADO' using errcode = '42501';
  end if;
  if v_recibo.deleted_at is not null then
    return pg_catalog.jsonb_build_object('estado', 'recibo_anulado');
  end if;
  if v_recibo.application_status is distinct from 'aplicado' or v_recibo.identified_at is not null then
    return pg_catalog.jsonb_build_object('estado', 'recibo_no_posteable');
  end if;
  -- Factura antes del tenant: 0578 toma factura antes de insertar un recibo nuevo.
  perform i.id from public.invoices i
    where i.id = v_recibo.invoice_id and i.tenant_id = v_tenant
      and i.deleted_at is null and i.status in ('emitida','parcial','pagada','vencida')
    for update;
  if not found then
    return pg_catalog.jsonb_build_object('estado', 'recibo_no_posteable');
  end if;
  if v_recibo.received_at is null or not pg_catalog.isfinite(v_recibo.received_at) then
    return pg_catalog.jsonb_build_object('estado', 'fecha_invalida');
  end if;
  begin
    v_monto := public.to_usd(v_recibo.amount, v_recibo.currency::text, v_recibo.fx_rate);
  exception when invalid_parameter_value then
    if sqlerrm not in ('FX_AMOUNT_INVALID','FX_RATE_MISSING','FX_CURRENCY_UNKNOWN') then raise; end if;
    return pg_catalog.jsonb_build_object('estado', 'importe_contable_invalido');
  end;
  if v_monto is null or v_monto <= 0 or v_monto >= 1000000000000 then
    return pg_catalog.jsonb_build_object('estado', 'importe_contable_invalido');
  end if;

  v_fecha_cierre := cobros_privado.bloquear_cierre_recibo_manual(v_tenant);

  -- Bloquear líneas indirectamente con el guard común de 0497 antes de inspeccionarlas.
  -- Solo identifica asientos del mismo recibo; jamás corrige historial incoherente.
  select pg_catalog.array_agg(e.id order by e.id) into v_ids from public.journal_entries e
    where e.receipt_id = v_recibo.id or e.id = v_recibo.journal_entry_id;
  if pg_catalog.cardinality(v_ids) > 1 then
    return pg_catalog.jsonb_build_object('estado', 'asientos_en_conflicto');
  end if;
  if pg_catalog.cardinality(v_ids) = 1 then
    perform public.i3_lock_entry(v_ids[1]);
    select e.* into v_asiento from public.journal_entries e where e.id = v_ids[1] for share;
    if not found or v_asiento.tenant_id is distinct from v_tenant
      or v_asiento.source is distinct from 'receipt'
      or v_asiento.receipt_id is distinct from v_recibo.id
      or v_asiento.invoice_id is not null or v_asiento.reverses_entry_id is not null
      or (v_recibo.journal_entry_id is not null and v_recibo.journal_entry_id <> v_asiento.id) then
      return pg_catalog.jsonb_build_object('estado', 'vinculo_incoherente');
    end if;
    if v_asiento.deleted_at is not null or v_asiento.status = 'anulado' then
      return pg_catalog.jsonb_build_object('estado', 'asiento_anulado');
    end if;
    if v_asiento.status is distinct from 'asentado' or v_asiento.posted_at is null
      or v_asiento.entry_date <> v_recibo.received_at then
      return pg_catalog.jsonb_build_object('estado', 'asiento_incompleto');
    end if;
  elsif v_recibo.journal_entry_id is not null then
    return pg_catalog.jsonb_build_object('estado', 'vinculo_incoherente');
  end if;

  perform a.id from public.accounts a
    where a.tenant_id = v_tenant and (a.id = v_recibo.cash_account_id or a.code = '1.1.2')
    order by a.id for share;
  select a.id into v_banco_id from public.accounts a
    where a.tenant_id = v_tenant and a.id = v_recibo.cash_account_id and a.is_postable
      and (a.qbo_type = 'Bank' or a.code like '1.1.1%');
  select a.id into v_ar_id from public.accounts a
    where a.tenant_id = v_tenant and a.code = '1.1.2' and a.is_postable;
  if v_banco_id is null or v_ar_id is null or v_banco_id = v_ar_id then
    return pg_catalog.jsonb_build_object('estado', 'plan_incompleto');
  end if;

  if v_asiento.id is not null then
    select pg_catalog.count(*), pg_catalog.count(*) filter (
      where (l.account_id = v_banco_id and l.debit = v_monto and l.credit = 0)
        or (l.account_id = v_ar_id and l.debit = 0 and l.credit = v_monto)
    ) into v_lineas, v_validas from public.journal_lines l where l.entry_id = v_asiento.id;
    if v_lineas <> 2 or v_validas <> 2 or not exists (
      select 1 from public.journal_lines l where l.entry_id = v_asiento.id and l.account_id = v_ar_id
    ) or not exists (
      select 1 from public.journal_lines l where l.entry_id = v_asiento.id and l.account_id = v_banco_id
    ) then
      return pg_catalog.jsonb_build_object('estado', 'asiento_incompleto');
    end if;
    if v_recibo.journal_entry_id = v_asiento.id then
      return pg_catalog.jsonb_build_object('estado', 'ya_asentado', 'asiento_id', v_asiento.id);
    end if;
  end if;

  if v_fecha_cierre is not null and v_recibo.received_at <= v_fecha_cierre then
    return pg_catalog.jsonb_build_object('estado', 'periodo_cerrado');
  end if;
  if v_asiento.id is not null then
    update public.payment_receipts set journal_entry_id = v_asiento.id where id = v_recibo.id;
    return pg_catalog.jsonb_build_object('estado', 'vinculo_recuperado', 'asiento_id', v_asiento.id);
  end if;

  v_codigo := public.next_entry_code(v_tenant);
  insert into public.journal_entries(
    tenant_id, entry_code, entry_date, memo, status, source, receipt_id, posted_at
  ) values (
    v_tenant, v_codigo, v_recibo.received_at, 'Cobro ' || v_recibo.receipt_code,
    'asentado', 'receipt', v_recibo.id, pg_catalog.clock_timestamp()
  ) returning id into v_id;
  insert into public.journal_lines(entry_id, account_id, debit, credit, line_memo) values
    (v_id, v_banco_id, v_monto, 0, 'Ingreso a caja / banco por cobro'),
    (v_id, v_ar_id, 0, v_monto, 'Cancelación de cuenta por cobrar');
  update public.payment_receipts set journal_entry_id = v_id where id = v_recibo.id;
  return pg_catalog.jsonb_build_object('estado', 'asentado', 'asiento_id', v_id);
end;
$$;

create function public.postear_cobro_manual_recuperable(p_recibo uuid, p_modulo text)
returns jsonb language plpgsql security definer set search_path = ''
as $func$
declare
  v_esquema text;
  v_tabla text;
  v_constraint text;
begin
  return cobros_privado.postear_recibo_manual_recuperable(p_recibo, p_modulo);
exception when unique_violation then
  get stacked diagnostics
    v_esquema = schema_name, v_tabla = table_name, v_constraint = constraint_name;
  if (v_esquema, v_tabla, v_constraint) is not distinct from
    ('public', 'journal_entries', 'journal_entries_tenant_id_entry_code_key') then
    raise exception 'POSTEO_RECIBO_COLISION_CORRELATIVO'
      using errcode = 'P0001', hint = 'dtd-posteo-recibo-reintento';
  end if;
  raise;
end;
$func$;

create function cobros_privado.anular_recibo_manual_atomico(p_recibo uuid, p_motivo text)
returns jsonb language plpgsql security definer set search_path = ''
as $func$
declare
  v_actor uuid := auth.uid();
  v_tenant uuid := public.get_user_tenant_id();
  v_recibo public.payment_receipts%rowtype;
  v_intento cobros_privado.intentos%rowtype;
  v_asiento public.journal_entries%rowtype;
  v_asientos uuid[];
  v_cierre date;
  v_monto numeric;
  v_resultado jsonb;
  v_lineas integer;
  v_banco integer;
  v_cxc integer;
begin
  if pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'La anulación requiere READ COMMITTED.' using errcode = '25000';
  end if;
  perform 1 from public.user_tenants u
    where u.user_id = v_actor and u.tenant_id = v_tenant and u.disabled_at is null
      and u.role in ('admin', 'accounting') for share;
  if not found then
    raise exception 'ANULACION_NO_AUTORIZADA' using errcode = '42501';
  end if;

  -- Respeta el orden recibo → factura de 0467. El cierre se comprueba bajo el
  -- mismo bloqueo de configuración que usa el productor del asiento inicial.
  select r.* into v_recibo from public.payment_receipts r
    where r.id = p_recibo and r.tenant_id = v_tenant for update;
  if not found then
    return pg_catalog.jsonb_build_object('estado', 'no_disponible');
  end if;
  if public.get_user_tenant_id() is distinct from v_tenant then
    raise exception 'ANULACION_NO_AUTORIZADA' using errcode = '42501';
  end if;
  select i.* into v_intento from cobros_privado.intentos i where i.receipt_id = v_recibo.id;
  if not found then
    -- Un recibo anterior o de Portal sigue por su escritor de anulación vigente.
    return pg_catalog.jsonb_build_object('estado', 'legado', 'recibo_id', v_recibo.id);
  end if;
  if public.user_has_module('collections', true) is distinct from true then
    raise exception 'ANULACION_NO_AUTORIZADA' using errcode = '42501';
  end if;
  if v_intento.tenant_id is distinct from v_tenant or v_intento.invoice_id is distinct from v_recibo.invoice_id
    or (v_intento.result->>'receipt_code') is distinct from v_recibo.receipt_code then
    return pg_catalog.jsonb_build_object('estado', 'recibo_requiere_revision');
  end if;
  if v_recibo.deleted_at is not null then
    -- Resultado observado. No se usa para certificar reversión histórica.
    return pg_catalog.jsonb_build_object('estado', 'recibo_ya_anulado');
  end if;
  if v_recibo.application_status is distinct from 'aplicado'
    or v_recibo.identified_at is not null
    or v_recibo.received_at is null or not pg_catalog.isfinite(v_recibo.received_at) then
    return pg_catalog.jsonb_build_object('estado', 'recibo_requiere_revision');
  end if;

  perform i.id from public.invoices i
    where i.id = v_recibo.invoice_id and i.tenant_id = v_tenant for update;
  if not found then
    return pg_catalog.jsonb_build_object('estado', 'recibo_requiere_revision');
  end if;
  v_cierre := cobros_privado.bloquear_cierre_recibo_manual(v_tenant);
  if v_cierre is not null and v_recibo.received_at <= v_cierre then
    return pg_catalog.jsonb_build_object('estado', 'periodo_cerrado');
  end if;

  select pg_catalog.array_agg(e.id order by e.id) into v_asientos from public.journal_entries e
    where e.receipt_id = v_recibo.id or e.id = v_recibo.journal_entry_id;
  if pg_catalog.cardinality(v_asientos) > 1 then
    return pg_catalog.jsonb_build_object('estado', 'asiento_requiere_revision');
  end if;
  if pg_catalog.cardinality(v_asientos) = 1 then
    perform public.i3_lock_entry(v_asientos[1]);
    select e.* into v_asiento from public.journal_entries e where e.id = v_asientos[1] for update;
    if not found or v_asiento.tenant_id is distinct from v_tenant
      or v_asiento.source is distinct from 'receipt' or v_asiento.receipt_id is distinct from v_recibo.id
      or v_asiento.id is distinct from v_recibo.journal_entry_id
      or v_asiento.invoice_id is not null or v_asiento.reverses_entry_id is not null
      or v_asiento.status is distinct from 'asentado' or v_asiento.posted_at is null
      or v_asiento.deleted_at is not null or v_asiento.entry_date <> v_recibo.received_at then
      return pg_catalog.jsonb_build_object('estado', 'asiento_requiere_revision');
    end if;
    begin
      v_monto := public.to_usd(v_recibo.amount, v_recibo.currency::text, v_recibo.fx_rate);
    exception when invalid_parameter_value then
      if sqlerrm not in ('FX_AMOUNT_INVALID','FX_RATE_MISSING','FX_CURRENCY_UNKNOWN') then raise; end if;
      return pg_catalog.jsonb_build_object('estado', 'asiento_requiere_revision');
    end;
    select pg_catalog.count(*), pg_catalog.count(*) filter (
      where a.id = v_recibo.cash_account_id and l.debit = v_monto and l.credit = 0
    ), pg_catalog.count(*) filter (where a.code = '1.1.2' and l.debit = 0 and l.credit = v_monto)
    into v_lineas, v_banco, v_cxc
    from public.journal_lines l
      left join public.accounts a on a.id = l.account_id and a.tenant_id = v_tenant
    where l.entry_id = v_asiento.id;
    if v_monto is null or v_monto <= 0 or v_lineas <> 2 or v_banco <> 1 or v_cxc <> 1 then
      return pg_catalog.jsonb_build_object('estado', 'asiento_requiere_revision');
    end if;
    if exists (select 1 from public.bank_statement_lines m where m.matched_entry_id = v_asiento.id) then
      return pg_catalog.jsonb_build_object('estado', 'asiento_conciliado_requiere_revision');
    end if;
  elsif v_recibo.journal_entry_id is not null then
    return pg_catalog.jsonb_build_object('estado', 'asiento_requiere_revision');
  end if;

  -- Reutiliza el único escritor del saldo para anulación y su auditoría. Un
  -- error en la etapa contable aborta también esa mutación y la del recibo.
  v_resultado := cobros_privado.void_collection_receipt_base(v_recibo.id, p_motivo);
  if (v_resultado->>'receipt_id') is distinct from v_recibo.id::text then
    raise exception 'ANULACION_RESULTADO_INCOHERENTE' using errcode = '55000';
  end if;
  if v_asiento.id is not null then
    update public.journal_entries set status = 'anulado'
      where id = v_asiento.id and tenant_id = v_tenant and status = 'asentado' and deleted_at is null;
    if not found then raise exception 'ANULACION_ASIENTO_INCOHERENTE' using errcode = '55000'; end if;
  end if;
  return pg_catalog.jsonb_build_object(
    'estado', 'anulado', 'recibo_id', v_recibo.id, 'asiento_id', v_asiento.id, 'resultado_0467', v_resultado
  );
end;
$func$;

create function public.anular_cobro_manual_recuperable(p_recibo uuid, p_motivo text)
returns jsonb language plpgsql security definer set search_path = ''
as $func$
begin
  if public.user_has_module('collections', true) is distinct from true then
    raise exception 'ANULACION_NO_AUTORIZADA' using errcode = '42501';
  end if;
  return cobros_privado.anular_recibo_manual_atomico(p_recibo, p_motivo) - 'resultado_0467';
end;
$func$;

-- Conserva la firma, autorización y respuesta de la RPC anterior. La ruta
-- privada repliega únicamente recibos que carecen de intento manual 0578.
create function public.void_collection_receipt(p_receipt_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = ''
as $func$
declare
  v_tenant uuid := public.get_user_tenant_id();
  v_resultado jsonb;
  v_estado text;
begin
  if not exists (
    select 1 from public.user_tenants ut
    where ut.user_id = (select auth.uid()) and ut.tenant_id = v_tenant
      and ut.disabled_at is null and ut.role in ('admin','accounting')
  ) then
    raise exception 'PAYMENT_FORBIDDEN' using errcode = '42501';
  end if;
  if p_receipt_id is null then
    raise exception 'PAYMENT_INPUT' using errcode = '22023';
  end if;

  v_resultado := cobros_privado.anular_recibo_manual_atomico(p_receipt_id, p_reason);
  v_estado := v_resultado->>'estado';
  case v_estado
    when 'legado' then
      return cobros_privado.void_collection_receipt_base(p_receipt_id, p_reason);
    when 'anulado' then
      return v_resultado->'resultado_0467';
    when 'no_disponible' then
      raise exception 'PAYMENT_RECEIPT_NOT_FOUND' using errcode = 'P0002';
    when 'recibo_ya_anulado' then
      raise exception 'PAYMENT_RECEIPT_VOIDED' using errcode = '23514';
    else
      raise exception 'PAYMENT_RECEIPT_ACCOUNTING_REVIEW'
        using errcode = '55000', detail = coalesce(v_estado, 'resultado_invalido');
  end case;
end;
$func$;

alter function cobros_privado.void_collection_receipt_base(uuid,text) owner to postgres;
alter function cobros_privado.bloquear_cierre_recibo_manual(uuid) owner to postgres;
alter function cobros_privado.anular_recibo_manual_atomico(uuid,text) owner to postgres;
alter function public.void_collection_receipt(uuid,text) owner to postgres;
alter function cobros_privado.postear_recibo_manual_recuperable(uuid,text) owner to postgres;
alter function public.postear_cobro_manual_recuperable(uuid,text) owner to postgres;
alter function public.anular_cobro_manual_recuperable(uuid,text) owner to postgres;
revoke all on function cobros_privado.void_collection_receipt_base(uuid,text)
  from public, anon, authenticated, service_role;
revoke all on function cobros_privado.bloquear_cierre_recibo_manual(uuid)
  from public, anon, authenticated, service_role;
revoke all on function cobros_privado.anular_recibo_manual_atomico(uuid,text)
  from public, anon, authenticated, service_role;
revoke all on function public.void_collection_receipt(uuid,text)
  from public, anon, authenticated, service_role;
grant execute on function public.void_collection_receipt(uuid,text) to authenticated;
revoke all on function cobros_privado.postear_recibo_manual_recuperable(uuid,text)
  from public, anon, authenticated, service_role;
revoke all on function public.postear_cobro_manual_recuperable(uuid,text)
  from public, anon, authenticated, service_role;
revoke all on function public.anular_cobro_manual_recuperable(uuid,text)
  from public, anon, authenticated, service_role;
grant execute on function public.postear_cobro_manual_recuperable(uuid,text) to authenticated;
grant execute on function public.anular_cobro_manual_recuperable(uuid,text) to authenticated;

comment on function public.postear_cobro_manual_recuperable(uuid,text) is
  'SDD-0488: crea o recupera el asiento del recibo manual propio de 0578. No escribe pagado ni registra otro cobro.';
comment on function public.anular_cobro_manual_recuperable(uuid,text) is
  'SDD-0488: anula recibo manual, saldo y asiento juntos en período abierto. Los recibos de otros orígenes conservan su flujo.';

comment on function public.void_collection_receipt(uuid,text) is
  'SDD-0488: contrato 0467 preservado. Los recibos manuales de 0578 se anulan junto a su asiento en el corte 0581.';
