-- SDD-0762 · Reportes Memorizados con persistencia en servidor por tenant.
--
-- NO APLICADA A PRODUCCIÓN. Aplicar exige OK nominal de Sam nombrando este
-- archivo y el runbook docs/runbooks/aplicar-migraciones-prod.md.
--
-- Crea las tablas de vistas memorizadas:
--   public.reportes_memorizados_carpetas
--   public.reportes_memorizados
--   public.reportes_memorizados_accesos
--   public.reportes_memorizados_historial
--
-- Reglas:
--   * Multi-tenant con RLS por get_user_tenant_id() y lectura de dinero
--     fail-closed con studio_can_read_money() (solo accounting/admin).
--   * SOLO se guarda configuración de la vista (nombre, reporte base, período
--     fijo o relativo, filtros, orden, columnas, agrupación, moneda,
--     comparación, carpeta, visibilidad, autor, fechas e historial). El trigger
--     de validación rechaza claves de cifras/resultados en filtros; no existen
--     columnas para importes ni filas calculadas.
--   * Compartición por rol, equipo o usuario (sus destinos activos; la
--     revocación es lógica con revocado_en/revocado_por/motivo).
--   * Historial append-only (sin UPDATE ni DELETE para authenticated).
--   * Idempotente: se puede aplicar dos veces sin error ni pérdida de filas.
--   * Aditiva y compatible con la web anterior: no toca tablas existentes.

set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $preflight$
begin
  if pg_catalog.to_regclass('public.tenants') is null then
    raise exception '0606 requiere public.tenants';
  end if;
  if pg_catalog.to_regprocedure('public.get_user_tenant_id()') is null
     or pg_catalog.to_regprocedure('public.current_studio_role()') is null
     or pg_catalog.to_regprocedure('public.studio_can_read_money()') is null
     or pg_catalog.to_regprocedure('auth.uid()') is null then
    raise exception '0606 requiere get_user_tenant_id, current_studio_role, studio_can_read_money y auth.uid';
  end if;

  if pg_catalog.to_regclass('public.reportes_memorizados_carpetas') is not null then
    if (select count(*)
          from information_schema.columns
         where table_schema = 'public'
           and table_name = 'reportes_memorizados_carpetas'
           and column_name in ('id', 'tenant_id', 'propietario_id', 'nombre',
                               'creado_en', 'actualizado_en')) <> 6 then
      raise exception '0606 abortado: public.reportes_memorizados_carpetas ya existe con columnas distintas';
    end if;
  end if;
  if pg_catalog.to_regclass('public.reportes_memorizados') is not null then
    if (select count(*)
          from information_schema.columns
         where table_schema = 'public'
           and table_name = 'reportes_memorizados'
           and column_name in ('id', 'tenant_id', 'propietario_id', 'nombre',
                               'reporte_id', 'ruta_base', 'periodo', 'filtros',
                               'orden', 'columnas', 'agrupacion', 'moneda',
                               'comparacion', 'carpeta_id', 'visibilidad',
                               'solo_destinatarios', 'autor', 'creado_en',
                               'actualizado_en', 'eliminada_en', 'eliminada_por')) <> 21 then
      raise exception '0606 abortado: public.reportes_memorizados ya existe con columnas distintas';
    end if;
  end if;
  if pg_catalog.to_regclass('public.reportes_memorizados_accesos') is not null then
    if (select count(*)
          from information_schema.columns
         where table_schema = 'public'
           and table_name = 'reportes_memorizados_accesos'
           and column_name in ('id', 'tenant_id', 'memoria_id', 'sujeto_tipo',
                               'sujeto_id', 'permiso', 'otorgado_por',
                               'otorgado_en', 'revocado_en', 'revocado_por',
                               'motivo_revocacion')) <> 11 then
      raise exception '0606 abortado: public.reportes_memorizados_accesos ya existe con columnas distintas';
    end if;
  end if;
  if pg_catalog.to_regclass('public.reportes_memorizados_historial') is not null then
    if (select count(*)
          from information_schema.columns
         where table_schema = 'public'
           and table_name = 'reportes_memorizados_historial'
           and column_name in ('id', 'tenant_id', 'memoria_id', 'fecha', 'autor',
                               'accion', 'detalle')) <> 7 then
      raise exception '0606 abortado: public.reportes_memorizados_historial ya existe con columnas distintas';
    end if;
  end if;
end;
$preflight$;

-- ─── Carpetas propias ────────────────────────────────────────────────────────
create table if not exists public.reportes_memorizados_carpetas (
  id              text primary key,
  tenant_id       uuid not null references public.tenants(id) on delete cascade,
  propietario_id  uuid not null default auth.uid(),
  nombre          text not null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  constraint reportes_memorizados_carpetas_id_check
    check (id = btrim(id) and char_length(id) between 1 and 80),
  constraint reportes_memorizados_carpetas_nombre_check
    check (nombre = btrim(nombre) and char_length(nombre) between 1 and 80)
);

comment on table public.reportes_memorizados_carpetas is
  'SDD-0762: carpetas propias de Reportes Memorizados por tenant y propietario. RLS owner + lectura de dinero.';

create unique index if not exists reportes_memorizados_carpetas_nombre_uidx
  on public.reportes_memorizados_carpetas (tenant_id, propietario_id, lower(nombre));
create index if not exists reportes_memorizados_carpetas_tenant_idx
  on public.reportes_memorizados_carpetas (tenant_id);

-- ─── Vistas memorizadas (solo configuración) ─────────────────────────────────
create table if not exists public.reportes_memorizados (
  id              text primary key,
  tenant_id       uuid not null references public.tenants(id) on delete cascade,
  propietario_id  uuid not null default auth.uid(),
  nombre          text not null,
  reporte_id      text not null,
  ruta_base       text not null,
  periodo         jsonb not null,
  filtros         jsonb not null default '{}'::jsonb,
  orden           jsonb,
  columnas        text[] not null default '{}'::text[],
  agrupacion      text,
  moneda          text not null default 'USD',
  comparacion     boolean not null default false,
  carpeta_id      text references public.reportes_memorizados_carpetas(id) on delete set null,
  visibilidad     text not null default 'personal',
  solo_destinatarios boolean not null default false,
  autor           text not null,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  eliminada_en    timestamptz,
  eliminada_por   text,
  constraint reportes_memorizados_id_check
    check (id = btrim(id) and char_length(id) between 1 and 80),
  constraint reportes_memorizados_moneda_check
    check (moneda in ('USD', 'VES', 'CNY')),
  constraint reportes_memorizados_visibilidad_check
    check (visibilidad in ('personal', 'compartida')),
  constraint reportes_memorizados_solo_destinatarios_check
    check (not solo_destinatarios or visibilidad = 'compartida'),
  constraint reportes_memorizados_id_tenant_key unique (id, tenant_id)
);

comment on table public.reportes_memorizados is
  'SDD-0762: vistas memorizadas de reportes por tenant. Solo configuración; nunca cifras ni resultados. RLS de dinero y compartición por rol/equipo/usuario.';

create index if not exists reportes_memorizados_tenant_idx
  on public.reportes_memorizados (tenant_id);
create index if not exists reportes_memorizados_tenant_propietario_idx
  on public.reportes_memorizados (tenant_id, propietario_id);
create index if not exists reportes_memorizados_carpeta_idx
  on public.reportes_memorizados (carpeta_id);

-- ─── Compartición explícita por rol, equipo o usuario ────────────────────────
create table if not exists public.reportes_memorizados_accesos (
  id                text primary key,
  tenant_id         uuid not null references public.tenants(id) on delete cascade,
  memoria_id        text not null,
  sujeto_tipo       text not null,
  sujeto_id         text not null,
  permiso           text not null,
  otorgado_por      text not null,
  otorgado_en       timestamptz not null default now(),
  revocado_en       timestamptz,
  revocado_por      text,
  motivo_revocacion text,
  constraint reportes_memorizados_accesos_id_check
    check (id = btrim(id) and char_length(id) between 1 and 80),
  constraint reportes_memorizados_accesos_sujeto_tipo_check
    check (sujeto_tipo in ('rol', 'equipo', 'usuario')),
  constraint reportes_memorizados_accesos_sujeto_id_check
    check (sujeto_id = btrim(sujeto_id) and char_length(sujeto_id) between 1 and 120),
  constraint reportes_memorizados_accesos_permiso_check
    check (permiso in ('ver', 'editar')),
  constraint reportes_memorizados_accesos_otorgado_por_check
    check (otorgado_por = btrim(otorgado_por) and char_length(otorgado_por) between 1 and 120),
  constraint reportes_memorizados_accesos_revocado_por_check
    check (revocado_por is null or (revocado_por = btrim(revocado_por) and char_length(revocado_por) between 1 and 120)),
  constraint reportes_memorizados_accesos_motivo_check
    check (motivo_revocacion is null or char_length(motivo_revocacion) <= 300),
  constraint reportes_memorizados_accesos_memoria_tenant_fkey
    foreign key (memoria_id, tenant_id)
    references public.reportes_memorizados(id, tenant_id) on delete cascade
);

comment on table public.reportes_memorizados_accesos is
  'SDD-0762: comparticiones de vistas memorizadas por rol/equipo/usuario con permiso ver/editar y revocación lógica.';

create index if not exists reportes_memorizados_accesos_memoria_idx
  on public.reportes_memorizados_accesos (tenant_id, memoria_id);
create unique index if not exists reportes_memorizados_accesos_activo_uidx
  on public.reportes_memorizados_accesos (tenant_id, memoria_id, sujeto_tipo, sujeto_id)
  where revocado_en is null;

-- ─── Historial append-only ───────────────────────────────────────────────────
create table if not exists public.reportes_memorizados_historial (
  id          bigint generated always as identity primary key,
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  memoria_id  text not null,
  fecha       timestamptz not null default now(),
  autor       text not null,
  accion      text not null,
  detalle     text not null,
  constraint reportes_memorizados_historial_autor_check
    check (autor = btrim(autor) and char_length(autor) between 1 and 120),
  constraint reportes_memorizados_historial_accion_check
    check (accion in ('creada', 'editada', 'renombrada', 'duplicada', 'movida',
                      'visibilidad', 'eliminada', 'carpeta-creada',
                      'carpeta-renombrada', 'carpeta-eliminada',
                      'acceso-otorgado', 'acceso-revocado')),
  constraint reportes_memorizados_historial_detalle_check
    check (char_length(detalle) between 1 and 500),
  constraint reportes_memorizados_historial_memoria_tenant_fkey
    foreign key (memoria_id, tenant_id)
    references public.reportes_memorizados(id, tenant_id) on delete cascade
);

comment on table public.reportes_memorizados_historial is
  'SDD-0762: historial append-only de cambios de vistas memorizadas (autor, fecha, acción, detalle).';

create index if not exists reportes_memorizados_historial_memoria_idx
  on public.reportes_memorizados_historial (tenant_id, memoria_id, fecha);

-- ─── Triggers de integridad y validación de configuración ───────────────────
create or replace function public.reportes_memorizados_carpetas_validate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if TG_OP = 'UPDATE' and (new.tenant_id <> old.tenant_id or new.propietario_id <> old.propietario_id) then
    raise exception 'reportes_memorizados_carpetas: tenant y propietario son inmutables' using errcode = '23514';
  end if;
  if new.nombre is null or new.nombre <> btrim(new.nombre) or char_length(new.nombre) not between 1 and 80 then
    raise exception 'reportes_memorizados_carpetas: nombre inválido' using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function public.reportes_memorizados_carpetas_validate() is
  'SDD-0762: valida nombre y ownership inmutable de carpetas de memorizados.';
revoke execute on function public.reportes_memorizados_carpetas_validate() from public, anon, authenticated;

create or replace function public.reportes_memorizados_validate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clave text;
  v_clave_lower text;
  v_valor jsonb;
  v_item jsonb;
  v_col text;
  v_ok boolean;
begin
  if TG_OP = 'UPDATE' and (new.tenant_id <> old.tenant_id or new.propietario_id <> old.propietario_id) then
    raise exception 'reportes_memorizados: tenant y propietario son inmutables' using errcode = '23514';
  end if;

  -- SDD-0762: solo el propietario puede mover la carpeta, cambiar la
  -- visibilidad o alternar solo_destinatarios. Un beneficiario con permiso
  -- editar puede editar el contenido, no la propiedad ni la exposición.
  if TG_OP = 'UPDATE' then
    if new.carpeta_id is distinct from old.carpeta_id
       or new.visibilidad is distinct from old.visibilidad
       or new.solo_destinatarios is distinct from old.solo_destinatarios then
      if old.propietario_id is distinct from (select auth.uid()) then
        raise exception 'reportes_memorizados: solo el propietario puede cambiar carpeta, visibilidad o solo_destinatarios'
          using errcode = '42501';
      end if;
    end if;
  end if;

  if new.id is null or new.id <> btrim(new.id) or char_length(new.id) not between 1 and 80 then
    raise exception 'reportes_memorizados: id inválido' using errcode = '23514';
  end if;
  if new.nombre is null or new.nombre <> btrim(new.nombre) or char_length(new.nombre) not between 1 and 120 then
    raise exception 'reportes_memorizados: nombre inválido' using errcode = '23514';
  end if;
  if new.reporte_id is null or new.reporte_id <> btrim(new.reporte_id) or char_length(new.reporte_id) not between 1 and 80 then
    raise exception 'reportes_memorizados: reporte base inválido' using errcode = '23514';
  end if;
  if new.ruta_base is null
     or char_length(new.ruta_base) > 500
     or new.ruta_base !~ '^/studio/reportes/[A-Za-z0-9/_.-]+(\?[A-Za-z0-9_=&.-]*)?$' then
    raise exception 'reportes_memorizados: ruta base inválida' using errcode = '23514';
  end if;
  if new.autor is null or new.autor <> btrim(new.autor) or char_length(new.autor) not between 1 and 120 then
    raise exception 'reportes_memorizados: autor inválido' using errcode = '23514';
  end if;
  if new.moneda not in ('USD', 'VES', 'CNY') then
    raise exception 'reportes_memorizados: moneda inválida' using errcode = '23514';
  end if;
  if new.visibilidad not in ('personal', 'compartida') then
    raise exception 'reportes_memorizados: visibilidad inválida' using errcode = '23514';
  end if;
  new.solo_destinatarios := coalesce(new.solo_destinatarios, false);
  if new.solo_destinatarios and new.visibilidad <> 'compartida' then
    raise exception 'reportes_memorizados: solo_destinatarios exige visibilidad compartida' using errcode = '23514';
  end if;
  if new.agrupacion is not null and char_length(new.agrupacion) > 80 then
    raise exception 'reportes_memorizados: agrupación inválida' using errcode = '23514';
  end if;
  if new.eliminada_por is not null and char_length(new.eliminada_por) > 120 then
    raise exception 'reportes_memorizados: eliminada_por inválido' using errcode = '23514';
  end if;

  -- Columnas: solo nombres cortos, sin límites abusivos.
  new.columnas := coalesce(new.columnas, '{}'::text[]);
  if array_length(new.columnas, 1) > 100 then
    raise exception 'reportes_memorizados: demasiadas columnas' using errcode = '23514';
  end if;
  foreach v_col in array new.columnas loop
    if v_col is null or v_col <> btrim(v_col) or char_length(v_col) not between 1 and 80 then
      raise exception 'reportes_memorizados: columna inválida' using errcode = '23514';
    end if;
  end loop;

  -- Período: fijo (desde/hasta ISO) o relativo (preset conocido). Nunca fechas resueltas extra.
  if new.periodo is null or jsonb_typeof(new.periodo) <> 'object' then
    raise exception 'reportes_memorizados: período inválido' using errcode = '23514';
  end if;
  if new.periodo->>'tipo' = 'fijo' then
    if not (new.periodo ?& array['tipo', 'desde', 'hasta'])
       or (new.periodo - 'tipo' - 'desde' - 'hasta') <> '{}'::jsonb then
      raise exception 'reportes_memorizados: período fijo con forma inválida' using errcode = '23514';
    end if;
    if (new.periodo->>'desde') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       or (new.periodo->>'hasta') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       or (new.periodo->>'desde') > (new.periodo->>'hasta') then
      raise exception 'reportes_memorizados: fechas de período fijo inválidas' using errcode = '23514';
    end if;
    perform pg_catalog.make_date(
      substring(new.periodo->>'desde' from 1 for 4)::integer,
      substring(new.periodo->>'desde' from 6 for 2)::integer,
      substring(new.periodo->>'desde' from 9 for 2)::integer);
    perform pg_catalog.make_date(
      substring(new.periodo->>'hasta' from 1 for 4)::integer,
      substring(new.periodo->>'hasta' from 6 for 2)::integer,
      substring(new.periodo->>'hasta' from 9 for 2)::integer);
  elsif new.periodo->>'tipo' = 'relativo' then
    if not (new.periodo ?& array['tipo', 'preset'])
       or (new.periodo - 'tipo' - 'preset') <> '{}'::jsonb then
      raise exception 'reportes_memorizados: período relativo con forma inválida' using errcode = '23514';
    end if;
    if (new.periodo->>'preset') not in (
      'mes-actual', 'mes-anterior', 'trimestre-actual', 'trimestre-anterior',
      'ano-actual', 'ano-anterior', 'ultimos-7-dias', 'ultimos-30-dias', 'ytd'
    ) then
      raise exception 'reportes_memorizados: preset de período inválido' using errcode = '23514';
    end if;
  else
    raise exception 'reportes_memorizados: tipo de período inválido' using errcode = '23514';
  end if;

  -- Filtros: objeto de clave/valor de texto; prohibido guardar cifras o resultados.
  new.filtros := coalesce(new.filtros, '{}'::jsonb);
  if jsonb_typeof(new.filtros) <> 'object' then
    raise exception 'reportes_memorizados: filtros inválidos' using errcode = '23514';
  end if;
  if (select count(*) from jsonb_object_keys(new.filtros)) > 100 then
    raise exception 'reportes_memorizados: demasiados filtros' using errcode = '23514';
  end if;
  for v_clave, v_valor in select e.key, e.value from jsonb_each(new.filtros) as e loop
    if v_clave !~ '^[a-zA-Z0-9_.-]{1,80}$' then
      raise exception 'reportes_memorizados: clave de filtro inválida' using errcode = '23514';
    end if;
    v_clave_lower := lower(v_clave);
    if v_clave_lower in ('cifras', 'filas', 'resultados', 'totales', 'valores',
                         'datos', 'montos', 'importes', 'favorito', 'favoritos') then
      raise exception 'reportes_memorizados: el filtro % no puede guardar cifras ni resultados', v_clave
        using errcode = '23514';
    end if;
    if jsonb_typeof(v_valor) = 'string' then
      if char_length(v_valor #>> '{}') > 500 then
        raise exception 'reportes_memorizados: valor de filtro demasiado largo' using errcode = '23514';
      end if;
    elsif jsonb_typeof(v_valor) = 'array' then
      if jsonb_array_length(v_valor) > 100 then
        raise exception 'reportes_memorizados: demasiados valores en filtro' using errcode = '23514';
      end if;
      for v_item in select e2.value from jsonb_array_elements(v_valor) as e2 loop
        if jsonb_typeof(v_item) <> 'string' or char_length(v_item #>> '{}') > 500 then
          raise exception 'reportes_memorizados: valor de filtro inválido' using errcode = '23514';
        end if;
      end loop;
    else
      raise exception 'reportes_memorizados: valor de filtro inválido' using errcode = '23514';
    end if;
  end loop;

  -- Orden: null o { campo, direccion }.
  if new.orden is not null then
    if jsonb_typeof(new.orden) <> 'object'
       or not (new.orden ?& array['campo', 'direccion'])
       or (new.orden - 'campo' - 'direccion') <> '{}'::jsonb
       or jsonb_typeof(new.orden->'campo') <> 'string'
       or char_length(new.orden->>'campo') not between 1 and 80
       or (new.orden->>'direccion') not in ('asc', 'desc') then
      raise exception 'reportes_memorizados: orden inválido' using errcode = '23514';
    end if;
  end if;

  -- Carpeta: debe existir, ser del mismo tenant y del propietario.
  if new.carpeta_id is not null then
    select exists (
      select 1 from public.reportes_memorizados_carpetas c
      where c.id = new.carpeta_id
        and c.tenant_id = new.tenant_id
        and c.propietario_id = new.propietario_id
    ) into v_ok;
    if not v_ok then
      raise exception 'reportes_memorizados: carpeta inexistente o de otro dueño' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

comment on function public.reportes_memorizados_validate() is
  'SDD-0762: valida configuración de una vista memorizada y rechaza cifras/resultados en filtros.';
revoke execute on function public.reportes_memorizados_validate() from public, anon, authenticated;

create or replace function public.reportes_memorizados_accesos_validate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if TG_OP = 'UPDATE' and (
    new.tenant_id <> old.tenant_id
    or new.memoria_id <> old.memoria_id
    or new.sujeto_tipo <> old.sujeto_tipo
    or new.sujeto_id <> old.sujeto_id
    or new.otorgado_por <> old.otorgado_por
    or new.otorgado_en <> old.otorgado_en
  ) then
    raise exception 'reportes_memorizados_accesos: destino y origen de la compartición son inmutables'
      using errcode = '23514';
  end if;
  if new.sujeto_id is null or new.sujeto_id <> btrim(new.sujeto_id)
     or char_length(new.sujeto_id) not between 1 and 120 then
    raise exception 'reportes_memorizados_accesos: sujeto inválido' using errcode = '23514';
  end if;
  if new.permiso not in ('ver', 'editar') then
    raise exception 'reportes_memorizados_accesos: permiso inválido' using errcode = '23514';
  end if;
  if new.revocado_en is not null and (new.revocado_por is null or new.revocado_por <> btrim(new.revocado_por)) then
    raise exception 'reportes_memorizados_accesos: revocación sin responsable' using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function public.reportes_memorizados_accesos_validate() is
  'SDD-0762: valida comparticiones y su revocación lógica.';
revoke execute on function public.reportes_memorizados_accesos_validate() from public, anon, authenticated;

create or replace function public.reportes_memorizados_touch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

comment on function public.reportes_memorizados_touch() is
  'SDD-0762: actualiza actualizado_en de memorizados y sus carpetas.';
revoke execute on function public.reportes_memorizados_touch() from public, anon, authenticated;

create or replace function public.reportes_memorizados_historial_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'reportes_memorizados_historial: el historial es append-only' using errcode = '42501';
end;
$$;

comment on function public.reportes_memorizados_historial_guard() is
  'SDD-0762: impide UPDATE o DELETE sobre el historial de memorizados.';
revoke execute on function public.reportes_memorizados_historial_guard() from public, anon, authenticated;

drop trigger if exists reportes_memorizados_carpetas_validate on public.reportes_memorizados_carpetas;
create trigger reportes_memorizados_carpetas_validate
  before insert or update on public.reportes_memorizados_carpetas
  for each row execute function public.reportes_memorizados_carpetas_validate();

drop trigger if exists reportes_memorizados_carpetas_touch on public.reportes_memorizados_carpetas;
create trigger reportes_memorizados_carpetas_touch
  before update on public.reportes_memorizados_carpetas
  for each row execute function public.reportes_memorizados_touch();

drop trigger if exists reportes_memorizados_validate on public.reportes_memorizados;
create trigger reportes_memorizados_validate
  before insert or update on public.reportes_memorizados
  for each row execute function public.reportes_memorizados_validate();

drop trigger if exists reportes_memorizados_touch on public.reportes_memorizados;
create trigger reportes_memorizados_touch
  before update on public.reportes_memorizados
  for each row execute function public.reportes_memorizados_touch();

drop trigger if exists reportes_memorizados_accesos_validate on public.reportes_memorizados_accesos;
create trigger reportes_memorizados_accesos_validate
  before insert or update on public.reportes_memorizados_accesos
  for each row execute function public.reportes_memorizados_accesos_validate();

drop trigger if exists reportes_memorizados_historial_guard on public.reportes_memorizados_historial;
create trigger reportes_memorizados_historial_guard
  before update or delete on public.reportes_memorizados_historial
  for each row execute function public.reportes_memorizados_historial_guard();

-- ─── Helpers de autorización (fail-closed) ──────────────────────────────────
create or replace function public.reportes_memorizados_puede_ver(p_memoria_id text, p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.reportes_memorizados m
    where m.id = p_memoria_id
      and m.tenant_id = p_tenant_id
      and m.eliminada_en is null
      and p_tenant_id = (select public.get_user_tenant_id())
      and (select public.studio_can_read_money())
      and (
        m.propietario_id = (select auth.uid())
        or (
          m.visibilidad = 'compartida'
          and (
            not m.solo_destinatarios
            or exists (
              select 1 from public.reportes_memorizados_accesos a
              where a.memoria_id = m.id
                and a.tenant_id = m.tenant_id
                and a.revocado_en is null
                and (
                  (a.sujeto_tipo = 'usuario' and a.sujeto_id = (select auth.uid())::text)
                  or (a.sujeto_tipo = 'rol' and a.sujeto_id = (select public.current_studio_role()))
                )
            )
          )
        )
      )
  )
$$;

create or replace function public.reportes_memorizados_puede_editar(p_memoria_id text, p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.reportes_memorizados m
    where m.id = p_memoria_id
      and m.tenant_id = p_tenant_id
      and m.eliminada_en is null
      and p_tenant_id = (select public.get_user_tenant_id())
      and (select public.studio_can_read_money())
      and (select public.current_studio_role()) in ('accounting', 'admin')
      and (
        m.propietario_id = (select auth.uid())
        or (
          m.visibilidad = 'compartida'
          and exists (
            select 1 from public.reportes_memorizados_accesos a
            where a.memoria_id = m.id
              and a.tenant_id = m.tenant_id
              and a.revocado_en is null
              and a.permiso = 'editar'
              and (
                (a.sujeto_tipo = 'usuario' and a.sujeto_id = (select auth.uid())::text)
                or (a.sujeto_tipo = 'rol' and a.sujeto_id = (select public.current_studio_role()))
              )
          )
        )
      )
  )
$$;

create or replace function public.reportes_memorizados_puede_gestionar(p_memoria_id text, p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.reportes_memorizados m
    where m.id = p_memoria_id
      and m.tenant_id = p_tenant_id
      and m.eliminada_en is null
      and p_tenant_id = (select public.get_user_tenant_id())
      and (select public.studio_can_read_money())
      and (select public.current_studio_role()) in ('accounting', 'admin')
      and m.propietario_id = (select auth.uid())
  )
$$;

comment on function public.reportes_memorizados_puede_editar(text, uuid) is
  'SDD-0762: edición de una vista memorizada (dueño o compartición activa con permiso editar).';
comment on function public.reportes_memorizados_puede_gestionar(text, uuid) is
  'SDD-0762: gestión de comparticiones (solo dueño con lectura de dinero).';
comment on function public.reportes_memorizados_puede_ver(text, uuid) is
  'SDD-0762: visibilidad de una vista memorizada (tenant + lectura de dinero + dueño, compartida abierta o compartición activa si está restringida a destinatarios).';

revoke all on function public.reportes_memorizados_puede_ver(text, uuid) from public, anon;
revoke all on function public.reportes_memorizados_puede_editar(text, uuid) from public, anon;
revoke all on function public.reportes_memorizados_puede_gestionar(text, uuid) from public, anon;
grant execute on function public.reportes_memorizados_puede_ver(text, uuid) to authenticated;
grant execute on function public.reportes_memorizados_puede_editar(text, uuid) to authenticated;
grant execute on function public.reportes_memorizados_puede_gestionar(text, uuid) to authenticated;

-- ─── Grants explícitos (auto-expose new tables OFF) ─────────────────────────
revoke all on public.reportes_memorizados_carpetas from public, anon;
revoke all on public.reportes_memorizados from public, anon;
revoke all on public.reportes_memorizados_accesos from public, anon;
revoke all on public.reportes_memorizados_historial from public, anon;

grant select, insert, update, delete on public.reportes_memorizados_carpetas to authenticated;
grant select, insert, update on public.reportes_memorizados to authenticated;
grant select, insert, update on public.reportes_memorizados_accesos to authenticated;
grant select, insert on public.reportes_memorizados_historial to authenticated;

revoke delete on public.reportes_memorizados from authenticated;
revoke delete on public.reportes_memorizados_accesos from authenticated;
revoke update, delete on public.reportes_memorizados_historial from authenticated;

-- ─── RLS ────────────────────────────────────────────────────────────────────
alter table public.reportes_memorizados_carpetas enable row level security;
alter table public.reportes_memorizados enable row level security;
alter table public.reportes_memorizados_accesos enable row level security;
alter table public.reportes_memorizados_historial enable row level security;

drop policy if exists reportes_memorizados_carpetas_select on public.reportes_memorizados_carpetas;
create policy reportes_memorizados_carpetas_select
  on public.reportes_memorizados_carpetas for select
  to authenticated
  using (
    tenant_id = (select public.get_user_tenant_id())
    and (select public.studio_can_read_money())
    and propietario_id = (select auth.uid())
  );

drop policy if exists reportes_memorizados_carpetas_insert on public.reportes_memorizados_carpetas;
create policy reportes_memorizados_carpetas_insert
  on public.reportes_memorizados_carpetas for insert
  to authenticated
  with check (
    tenant_id = (select public.get_user_tenant_id())
    and (select public.studio_can_read_money())
    and (select public.current_studio_role()) in ('accounting', 'admin')
    and propietario_id = (select auth.uid())
  );

drop policy if exists reportes_memorizados_carpetas_update on public.reportes_memorizados_carpetas;
create policy reportes_memorizados_carpetas_update
  on public.reportes_memorizados_carpetas for update
  to authenticated
  using (
    tenant_id = (select public.get_user_tenant_id())
    and (select public.studio_can_read_money())
    and propietario_id = (select auth.uid())
  )
  with check (
    tenant_id = (select public.get_user_tenant_id())
    and (select public.studio_can_read_money())
    and propietario_id = (select auth.uid())
  );

drop policy if exists reportes_memorizados_carpetas_delete on public.reportes_memorizados_carpetas;
create policy reportes_memorizados_carpetas_delete
  on public.reportes_memorizados_carpetas for delete
  to authenticated
  using (
    tenant_id = (select public.get_user_tenant_id())
    and (select public.studio_can_read_money())
    and (select public.current_studio_role()) in ('accounting', 'admin')
    and propietario_id = (select auth.uid())
  );

drop policy if exists reportes_memorizados_select on public.reportes_memorizados;
create policy reportes_memorizados_select
  on public.reportes_memorizados for select
  to authenticated
  using (public.reportes_memorizados_puede_ver(id, tenant_id));

drop policy if exists reportes_memorizados_insert on public.reportes_memorizados;
create policy reportes_memorizados_insert
  on public.reportes_memorizados for insert
  to authenticated
  with check (
    tenant_id = (select public.get_user_tenant_id())
    and (select public.studio_can_read_money())
    and (select public.current_studio_role()) in ('accounting', 'admin')
    and propietario_id = (select auth.uid())
  );

drop policy if exists reportes_memorizados_update on public.reportes_memorizados;
create policy reportes_memorizados_update
  on public.reportes_memorizados for update
  to authenticated
  using (public.reportes_memorizados_puede_editar(id, tenant_id))
  with check (
    tenant_id = (select public.get_user_tenant_id())
    and (select public.studio_can_read_money())
    and (select public.current_studio_role()) in ('accounting', 'admin')
  );

-- Lectura de accesos: el dueño ve todas las comparticiones de su vista; el
-- beneficiario solo ve su propia compartición activa (para poder ejercer
-- ver/editar en el almacén del servidor). Nadie más del tenant las ve.
drop policy if exists reportes_memorizados_accesos_select on public.reportes_memorizados_accesos;
create policy reportes_memorizados_accesos_select
  on public.reportes_memorizados_accesos for select
  to authenticated
  using (
    tenant_id = (select public.get_user_tenant_id())
    and (select public.studio_can_read_money())
    and (
      public.reportes_memorizados_puede_gestionar(memoria_id, tenant_id)
      or (
        revocado_en is null
        and (
          (sujeto_tipo = 'usuario' and sujeto_id = (select auth.uid())::text)
          or (sujeto_tipo = 'rol' and sujeto_id = (select public.current_studio_role()))
        )
      )
    )
  );

drop policy if exists reportes_memorizados_accesos_insert on public.reportes_memorizados_accesos;
create policy reportes_memorizados_accesos_insert
  on public.reportes_memorizados_accesos for insert
  to authenticated
  with check (
    tenant_id = (select public.get_user_tenant_id())
    and public.reportes_memorizados_puede_gestionar(memoria_id, tenant_id)
  );

drop policy if exists reportes_memorizados_accesos_update on public.reportes_memorizados_accesos;
create policy reportes_memorizados_accesos_update
  on public.reportes_memorizados_accesos for update
  to authenticated
  using (public.reportes_memorizados_puede_gestionar(memoria_id, tenant_id))
  with check (
    tenant_id = (select public.get_user_tenant_id())
    and public.reportes_memorizados_puede_gestionar(memoria_id, tenant_id)
  );

drop policy if exists reportes_memorizados_historial_select on public.reportes_memorizados_historial;
create policy reportes_memorizados_historial_select
  on public.reportes_memorizados_historial for select
  to authenticated
  using (public.reportes_memorizados_puede_ver(memoria_id, tenant_id));

drop policy if exists reportes_memorizados_historial_insert on public.reportes_memorizados_historial;
create policy reportes_memorizados_historial_insert
  on public.reportes_memorizados_historial for insert
  to authenticated
  with check (
    tenant_id = (select public.get_user_tenant_id())
    and public.reportes_memorizados_puede_editar(memoria_id, tenant_id)
  );

-- ─── Postflight ─────────────────────────────────────────────────────────────
do $postflight$
begin
  if pg_catalog.to_regclass('public.reportes_memorizados') is null
     or pg_catalog.to_regclass('public.reportes_memorizados_carpetas') is null
     or pg_catalog.to_regclass('public.reportes_memorizados_accesos') is null
     or pg_catalog.to_regclass('public.reportes_memorizados_historial') is null then
    raise exception '0606: faltan tablas de Reportes Memorizados';
  end if;

  if (select count(*)
        from pg_catalog.pg_class c
       where c.oid in (
         pg_catalog.to_regclass('public.reportes_memorizados'),
         pg_catalog.to_regclass('public.reportes_memorizados_carpetas'),
         pg_catalog.to_regclass('public.reportes_memorizados_accesos'),
         pg_catalog.to_regclass('public.reportes_memorizados_historial')
       )
         and c.relrowsecurity) <> 4 then
    raise exception '0606: las tablas de memorizados no tienen RLS activa';
  end if;

  if (select count(*)
        from pg_catalog.pg_policies p
       where p.schemaname = 'public'
         and p.policyname in (
           'reportes_memorizados_carpetas_select',
           'reportes_memorizados_carpetas_insert',
           'reportes_memorizados_carpetas_update',
           'reportes_memorizados_carpetas_delete',
           'reportes_memorizados_select',
           'reportes_memorizados_insert',
           'reportes_memorizados_update',
           'reportes_memorizados_accesos_select',
           'reportes_memorizados_accesos_insert',
           'reportes_memorizados_accesos_update',
           'reportes_memorizados_historial_select',
           'reportes_memorizados_historial_insert'
         )) <> 12 then
    raise exception '0606: faltan políticas RLS en las tablas de memorizados';
  end if;

  if pg_catalog.has_table_privilege('anon', 'public.reportes_memorizados', 'SELECT')
     or pg_catalog.has_table_privilege('anon', 'public.reportes_memorizados', 'INSERT')
     or pg_catalog.has_table_privilege('anon', 'public.reportes_memorizados_accesos', 'SELECT')
     or pg_catalog.has_table_privilege('anon', 'public.reportes_memorizados_historial', 'SELECT') then
    raise exception '0606: privilegios anónimos indebidos en memorizados';
  end if;
  if not pg_catalog.has_table_privilege('authenticated', 'public.reportes_memorizados', 'SELECT')
     or pg_catalog.has_table_privilege('authenticated', 'public.reportes_memorizados', 'DELETE')
     or pg_catalog.has_table_privilege('authenticated', 'public.reportes_memorizados_historial', 'UPDATE')
     or pg_catalog.has_table_privilege('authenticated', 'public.reportes_memorizados_historial', 'DELETE') then
    raise exception '0606: privilegios de authenticated inválidos en memorizados';
  end if;

  if pg_catalog.to_regprocedure('public.reportes_memorizados_puede_ver(text, uuid)') is null
     or pg_catalog.to_regprocedure('public.reportes_memorizados_puede_editar(text, uuid)') is null
     or pg_catalog.to_regprocedure('public.reportes_memorizados_puede_gestionar(text, uuid)') is null
     or pg_catalog.to_regprocedure('public.reportes_memorizados_touch()') is null then
    raise exception '0606: faltan helpers de autorización de memorizados';
  end if;
end;
$postflight$;
