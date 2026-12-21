-- ─────────────────────────────────────────────────────────────
-- 0586 · SDD-0720 · API de solo lectura (Hermes / Miguel)
--
-- Habilita el consumo de `api_keys` para una cuenta de servicio de
-- solo lectura, con alcance mínimo y límite de uso por minuto:
--   · `api_keys.api_role` siempre `viewer` (único rol de esta API).
--   · `api_keys.api_scopes` lista cerrada de permisos de lectura; nada de
--     facturación, contabilidad, nómina ni administración.
--   · `api_keys.api_rate_limit_per_minute` 1..600 (default 60).
--   · `api_rate_windows` + `api_key_consume()`: ventana fija por minuto
--     atómica; actualiza `last_used_at` en la misma llamada.
--   · RLS de `api_keys` se endurece: antes cualquier miembro autenticado
--     del tenant podía leer/escribir llaves por PostgREST; ahora solo
--     un admin activo del tenant. Las acciones admin siguen usando
--     `audit_d1_execute` (SECURITY DEFINER).
--
-- El token en claro nunca se guarda: solo su SHA-256 (`key_hash`) y un
-- prefijo visible (`key_prefix`). El prefijo de las llaves de lectura es
-- `dtd_ro_`; la API rechaza cualquier otro formato.
--
-- Aditiva e idempotente. No aplica a prod desde la rama: requiere OK
-- nominal de Sam y docs/runbooks/aplicar-migraciones-prod.md.
-- ─────────────────────────────────────────────────────────────

set lock_timeout = '5s';
set statement_timeout = '30s';

do $preflight$
begin
  if to_regclass('public.api_keys') is null then
    raise exception '0586 requiere public.api_keys (0193_api_keys_webhooks)';
  end if;
  if to_regclass('public.tenants') is null then
    raise exception '0586 requiere public.tenants';
  end if;
  if to_regprocedure('public.is_tenant_admin()') is null then
    raise exception '0586 requiere public.is_tenant_admin() (0386)';
  end if;
  if to_regprocedure('public.get_user_tenant_id()') is null then
    raise exception '0586 requiere public.get_user_tenant_id() (0453)';
  end if;
end;
$preflight$;

-- ── 1. Columnas de la cuenta de servicio ──────────────────────
alter table public.api_keys
  add column if not exists api_role text not null default 'viewer',
  add column if not exists api_scopes text[] not null default '{}'::text[],
  add column if not exists api_rate_limit_per_minute integer not null default 60;

do $checks$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'api_keys_role_lectura_check'
      and conrelid = 'public.api_keys'::regclass
  ) then
    alter table public.api_keys
      add constraint api_keys_role_lectura_check check (api_role = 'viewer');
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'api_keys_scopes_lectura_check'
      and conrelid = 'public.api_keys'::regclass
  ) then
    alter table public.api_keys
      add constraint api_keys_scopes_lectura_check check (
        api_scopes <@ array[
          'shipments:read',
          'containers:read',
          'clients:read',
          'preorders:read',
          'reports:read'
        ]::text[]
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'api_keys_rate_limit_check'
      and conrelid = 'public.api_keys'::regclass
  ) then
    alter table public.api_keys
      add constraint api_keys_rate_limit_check
      check (api_rate_limit_per_minute between 1 and 600);
  end if;
end;
$checks$;

comment on column public.api_keys.api_role is
  'SDD-0720: único rol admitido para la API de lectura: viewer. Las llaves admin antiguas (dtd_live_) quedan con api_scopes vacíos y no autorizan nada.';
comment on column public.api_keys.api_scopes is
  'SDD-0720: permisos de lectura de la cuenta de servicio. Lista cerrada; no incluye facturación, contabilidad, nómina ni administración.';
comment on column public.api_keys.api_rate_limit_per_minute is
  'SDD-0720: techo de peticiones por minuto de esta llave (1..600, default 60).';

-- ── 2. RLS de api_keys: solo admin activo del tenant ──────────
-- Las server actions de Administración siguen pasando por
-- `audit_d1_execute` (SECURITY DEFINER) y su gate de rol admin.
drop policy if exists "api_keys by tenant" on public.api_keys;
drop policy if exists "api_keys solo admin del tenant" on public.api_keys;
create policy "api_keys solo admin del tenant"
  on public.api_keys for all
  to authenticated
  using (
    tenant_id = public.get_user_tenant_id()
    and public.is_tenant_admin()
  )
  with check (
    tenant_id = public.get_user_tenant_id()
    and public.is_tenant_admin()
  );

grant select, insert, update on public.api_keys to service_role;

-- ── 3. Ventana de límite de uso ───────────────────────────────
create table if not exists public.api_rate_windows (
  key_id       uuid not null references public.api_keys(id) on delete cascade,
  window_start timestamptz not null,
  count        integer not null check (count > 0),
  primary key (key_id, window_start)
);

comment on table public.api_rate_windows is
  'SDD-0720: conteo por minuto de peticiones por llave de API. Solo service_role la lee/escribe; se limpia sola al consultar.';

create index if not exists api_rate_windows_start_idx
  on public.api_rate_windows (window_start);

alter table public.api_rate_windows enable row level security;
revoke all on public.api_rate_windows from public, anon, authenticated;
grant select, insert, update, delete on public.api_rate_windows to service_role;

-- ── 4. Consumo atómico del límite ─────────────────────────────
create or replace function public.api_key_consume(
  p_key_id uuid,
  p_limit integer
)
returns table (allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 60), 1), 600);
  v_window timestamptz := date_trunc('minute', now());
  v_count integer;
begin
  if not exists (
    select 1
    from public.api_keys k
    where k.id = p_key_id
      and k.revoked_at is null
      and k.api_role = 'viewer'
  ) then
    return query select false, 0, v_window + interval '1 minute';
    return;
  end if;

  delete from public.api_rate_windows w
  where w.key_id = p_key_id
    and w.window_start < v_window - interval '10 minutes';

  insert into public.api_rate_windows as w (key_id, window_start, count)
  values (p_key_id, v_window, 1)
  on conflict (key_id, window_start)
  do update set count = w.count + 1
  returning w.count into v_count;

  update public.api_keys
  set last_used_at = now()
  where id = p_key_id;

  return query
  select v_count <= v_limit,
         greatest(v_limit - v_count, 0),
         v_window + interval '1 minute';
end;
$fn$;

comment on function public.api_key_consume(uuid, integer) is
  'SDD-0720: registra una petición de la llave en la ventana de un minuto y devuelve si está dentro del límite. Solo service_role.';

revoke all on function public.api_key_consume(uuid, integer) from public, anon, authenticated;
grant execute on function public.api_key_consume(uuid, integer) to service_role;
