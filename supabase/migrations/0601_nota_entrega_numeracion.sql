-- 0601_nota_entrega_numeracion.sql
-- Nota de entrega: correlativo NT sin año, con prefijo y relleno configurables
-- por empresa. La factura fiscal no desaparece del modelo (invoices sigue
-- siendo la tabla); lo que cambia es el correlativo y la presentación del
-- documento, que es una nota de entrega y no una factura.
--
-- Migrate-first: la app tolera las columnas y la RPC ausentes y cae a los
-- valores por defecto (NT, 4 dígitos) mientras la migración no esté aplicada.

set lock_timeout = '5s';
set statement_timeout = '30s';

alter table public.tenants
  add column if not exists invoice_code_prefix text not null default 'NT';
alter table public.tenants
  add column if not exists invoice_code_padding smallint not null default 4;

do $preflight$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tenants_invoice_code_prefix_format'
      and conrelid = 'public.tenants'::regclass
  ) then
    alter table public.tenants
      add constraint tenants_invoice_code_prefix_format
      check (invoice_code_prefix ~ '^[A-Z][A-Z0-9]{0,7}$');
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'tenants_invoice_code_padding_range'
      and conrelid = 'public.tenants'::regclass
  ) then
    alter table public.tenants
      add constraint tenants_invoice_code_padding_range
      check (invoice_code_padding between 1 and 6);
  end if;

  if to_regprocedure(
    'public.append_audit_event(uuid,text,uuid,text,uuid,text,text,text,text,jsonb,jsonb,jsonb,text,integer,text)'
  ) is null then
    raise exception '0601 requiere append_audit_event de Corte B1';
  end if;
end
$preflight$;

-- Próximo código: prefijo de la empresa + guion + correlativo sin año.
-- El consecutivo mira TODOS los códigos del tenant (incluidos los F-YYYY-NNNN
-- históricos) para no reiniciar en 1 ni reemitir un número ya usado.
create or replace function public.next_invoice_code(p_tenant_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_prefix text;
  v_padding smallint;
  v_next int;
  v_number text;
begin
  select coalesce(nullif(btrim(t.invoice_code_prefix), ''), 'NT'),
         coalesce(t.invoice_code_padding, 4)
    into v_prefix, v_padding
  from public.tenants t
  where t.id = p_tenant_id;

  v_prefix := coalesce(v_prefix, 'NT');
  v_padding := coalesce(v_padding, 4);

  select coalesce(max((regexp_match(invoice_code, '([0-9]+)$'))[1]::int), 0) + 1
    into v_next
  from public.invoices
  where tenant_id = p_tenant_id;

  v_number := v_next::text;
  if char_length(v_number) < v_padding then
    v_number := lpad(v_number, v_padding, '0');
  end if;

  return v_prefix || '-' || v_number;
end;
$function$;

comment on function public.next_invoice_code(uuid) is
  'SDD-0728: próximo código de nota de entrega (prefijo configurable + correlativo sin año; relleno configurable).';

-- Guardado de la configuración de numeración. Admin-only, con auditoría en la
-- misma transacción. No acepta tenant desde el navegador: lo deriva de la
-- membresía activa de auth.uid().
create or replace function public.update_invoice_numbering_settings(
  p_prefix text,
  p_padding smallint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_tenant_id uuid;
  v_prefix text := upper(btrim(coalesce(p_prefix, '')));
  v_before jsonb;
  v_after jsonb;
begin
  if auth.uid() is null then
    raise exception 'permission_denied' using errcode = '42501';
  end if;

  select ut.tenant_id
    into v_tenant_id
  from public.user_tenants ut
  where ut.user_id = auth.uid()
    and ut.role = 'admin'
    and ut.disabled_at is null
  order by ut.created_at
  limit 1;

  if v_tenant_id is null then
    raise exception 'permission_denied' using errcode = '42501';
  end if;

  if v_prefix !~ '^[A-Z][A-Z0-9]{0,7}$'
     or p_padding is null
     or p_padding < 1
     or p_padding > 6 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'prefix', t.invoice_code_prefix,
    'padding', t.invoice_code_padding
  )
    into v_before
  from public.tenants t
  where t.id = v_tenant_id
  for update;

  if v_before is null then
    raise exception 'invalid_state' using errcode = 'P0002';
  end if;

  update public.tenants
  set
    invoice_code_prefix = v_prefix,
    invoice_code_padding = p_padding
  where id = v_tenant_id;

  v_after := jsonb_build_object('prefix', v_prefix, 'padding', p_padding);

  perform public.append_audit_event(
    v_tenant_id,
    'tenant',
    v_tenant_id,
    'user',
    auth.uid(),
    'invoice_numbering_updated',
    'rpc',
    'succeeded',
    'Cambio de prefijo y relleno de la numeración de notas de entrega.',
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

alter function public.update_invoice_numbering_settings(text, smallint) owner to postgres;
revoke all on function public.update_invoice_numbering_settings(text, smallint) from public, anon;
grant execute on function public.update_invoice_numbering_settings(text, smallint)
  to authenticated, service_role;

comment on function public.update_invoice_numbering_settings(text, smallint) is
  'SDD-0728: guarda el prefijo y el relleno del correlativo de nota de entrega del tenant del admin de sesión, con auditoría atómica.';
