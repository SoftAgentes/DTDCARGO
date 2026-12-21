-- ─────────────────────────────────────────────────────────────
-- 0587 · SDD-0683 · Financiero China: RLS alineada con el candado
-- de superadministrador de la app
--
-- Cierra el hallazgo de seguridad reportado en SDD-0681 (fuera de Git).
-- Las tablas del Financiero con el Socio China tenían RLS por tenant
-- sin predicado de rol, aunque la app reserva el módulo a admin del
-- tenant + superadministrador de plataforma (`SUPERADMIN_ONLY_MODULES`).
-- Además, `authenticated` conservaba DELETE directo pese a que el
-- borrado del dominio es lógico (`deleted_at`).
--
-- Esta migración:
--   · Reemplaza la policy "X by tenant" de las 7 tablas del módulo por
--     una policy de superadministrador (tenant activo + admin del tenant
--     + platform_admin), manteniendo la policy de service_role.
--   · Revoca DELETE directo a anon/authenticated en esas 7 tablas.
--   · No cambia grants de SELECT/INSERT/UPDATE ni funciones/RPC; las
--     funciones SECURITY DEFINER existentes siguen el camino de servicio.
--
-- Tablas: supplier_charges, supplier_credit_notes, currency_conversions,
-- partner_ledger_entries, supplier_claim_offsets, partner_statements,
-- partner_statement_lines.
--
-- Aditiva e idempotente. Aplicar con OK nominal de Sam y el runbook
-- docs/runbooks/aplicar-migraciones-prod.md.
-- ─────────────────────────────────────────────────────────────

set lock_timeout = '5s';
set statement_timeout = '30s';

do $preflight$
begin
  if to_regprocedure('public.is_platform_admin()') is null then
    raise exception '0587 requiere public.is_platform_admin() (0058)';
  end if;
  if to_regprocedure('public.is_tenant_admin()') is null then
    raise exception '0587 requiere public.is_tenant_admin() (0386)';
  end if;
  if to_regprocedure('public.get_user_tenant_id()') is null then
    raise exception '0587 requiere public.get_user_tenant_id() (0453)';
  end if;
  if not exists (select 1 from public.platform_admins) then
    raise exception '0587 abortado: platform_admins está vacía y dejaría Financiero China sin acceso';
  end if;

  if to_regclass('public.supplier_charges') is null
     or to_regclass('public.supplier_credit_notes') is null
     or to_regclass('public.currency_conversions') is null
     or to_regclass('public.partner_ledger_entries') is null
     or to_regclass('public.supplier_claim_offsets') is null
     or to_regclass('public.partner_statements') is null
     or to_regclass('public.partner_statement_lines') is null then
    raise exception '0587 requiere las 7 tablas del Financiero China (0114 y 0115)';
  end if;
end;
$preflight$;

do $policies$
declare
  v_tabla text;
  v_tablas text[] := array[
    'supplier_charges',
    'supplier_credit_notes',
    'currency_conversions',
    'partner_ledger_entries',
    'supplier_claim_offsets',
    'partner_statements',
    'partner_statement_lines'
  ];
begin
  foreach v_tabla in array v_tablas loop
    execute format('drop policy if exists %I on public.%I', v_tabla || ' by tenant', v_tabla);
    execute format('drop policy if exists %I on public.%I', v_tabla || ' superadmin', v_tabla);
    execute format(
      'create policy %I on public.%I for all to authenticated '
      || 'using (tenant_id = public.get_user_tenant_id() '
      || 'and (select public.is_tenant_admin()) '
      || 'and (select public.is_platform_admin())) '
      || 'with check (tenant_id = public.get_user_tenant_id() '
      || 'and (select public.is_tenant_admin()) '
      || 'and (select public.is_platform_admin()))',
      v_tabla || ' superadmin',
      v_tabla
    );
    execute format('comment on policy %I on public.%I is %L',
      v_tabla || ' superadmin',
      v_tabla,
      'SDD-0683: solo administrador del tenant que además es superadministrador de plataforma. Antes la policy solo filtraba por tenant.'
    );
    execute format('revoke delete on public.%I from anon, authenticated', v_tabla);
  end loop;
end;
$policies$;

do $postflight$
declare
  v_tabla text;
  v_tablas text[] := array[
    'supplier_charges',
    'supplier_credit_notes',
    'currency_conversions',
    'partner_ledger_entries',
    'supplier_claim_offsets',
    'partner_statements',
    'partner_statement_lines'
  ];
begin
  foreach v_tabla in array v_tablas loop
    if exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = v_tabla
        and policyname = v_tabla || ' by tenant'
    ) then
      raise exception '0587: la policy vieja "% by tenant" sigue viva', v_tabla;
    end if;
    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = v_tabla
        and policyname = v_tabla || ' superadmin'
    ) then
      raise exception '0587: no quedó la policy "% superadmin"', v_tabla;
    end if;
    if has_table_privilege('authenticated', 'public.' || v_tabla, 'DELETE') then
      raise exception '0587: authenticated conserva DELETE en public.%', v_tabla;
    end if;
  end loop;
end;
$postflight$;
