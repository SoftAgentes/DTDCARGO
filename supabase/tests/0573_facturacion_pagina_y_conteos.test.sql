\set ON_ERROR_STOP on
-- SOLO para PostgreSQL sintético desechable. Nunca aplicar a una base existente.
begin;
-- Falla cerrado si se intenta usar un esquema Auth existente.
create schema auth;
do $$ begin
  if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin; end if;
end $$;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table public.invoices (
  id uuid primary key, tenant_id uuid not null, invoice_code text not null,
  client_markbox text not null, client_name text not null, client_rif text, client_doc_kind text,
  shipment_id uuid, shipment_code text, currency text not null default 'USD',
  fx_rate_valid_on date, fx_rate_source text, fx_rate numeric(20,8), iva_rate numeric(5,2) default 0, iva_mode text,
  base_amount numeric(14,2) default 100, iva_amount numeric(14,2) default 0,
  total_amount numeric(14,2) not null default 100, status text not null default 'emitida',
  issued_at date default '2026-01-01', due_date date default '2099-01-01',
  paid_amount numeric(14,2) not null default 0, last_payment_at timestamptz,
  lines jsonb not null default '[]', notes text,
  created_at timestamptz not null default '2026-01-01T00:00:00Z',
  updated_at timestamptz default '2026-01-01T00:00:00Z', deleted_at timestamptz,
  internal_private_marker text default 'NO EXPONER'
);
alter table public.invoices enable row level security;
create policy poblacion_ficticia on public.invoices for select to authenticated
  using (tenant_id = nullif(current_setting('test.tenant', true), '')::uuid);
grant usage on schema public, auth to authenticated;
grant select on public.invoices to authenticated;
\ir ../migrations/0573_facturacion_pagina_y_conteos.sql

insert into public.invoices(id,tenant_id,invoice_code,client_markbox,client_name,status,paid_amount)
select ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
  'aaaaaaaa-0000-4000-8000-000000000001', 'F-FICTICIO-'||lpad(n::text,6,'0'),
  'DTD-FICTICIO','Cliente ficticio F18',case when n=201 then 'pagada' else 'emitida' end,
  case when n=201 then 100 else 0 end from generate_series(1,201) n;
-- Filas que nunca deben contaminar página ni conteos del usuario A.
insert into public.invoices(id,tenant_id,invoice_code,client_markbox,client_name,status)
values ('bbbbbbbb-0000-4000-8000-000000000001','bbbbbbbb-0000-4000-8000-000000000001','AJENA','DTD-AJENO','Otro cliente ficticio','pagada');
insert into public.invoices(id,tenant_id,invoice_code,client_markbox,client_name,status,deleted_at)
values ('aaaaaaaa-0000-4000-8000-000000009999','aaaaaaaa-0000-4000-8000-000000000001','ELIMINADA','DTD-FICTICIO','Borrada ficticia','pagada',now());

update public.invoices set fx_rate=0.12345678, fx_rate_valid_on='2026-11-24', fx_rate_source='sintetica';
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000002',true);
select set_config('test.tenant','aaaaaaaa-0000-4000-8000-000000000001',true);
do $$ declare a jsonb; b jsonb; paid jsonb; begin
  a:=public.studio_invoice_page(p_direction=>'asc',p_today=>'2026-11-24');
  b:=public.studio_invoice_page(p_direction=>'asc',p_page=>2,p_today=>'2026-11-24');
  paid:=public.studio_invoice_page(p_tab=>'paid',p_direction=>'asc',p_today=>'2026-11-24');
  if (a#>>'{counts,all}')::int<>201 or (a#>>'{counts,paid}')::int<>1
    or jsonb_array_length(a->'rows')<>50 or jsonb_array_length(paid->'rows')<>1
    or paid#>>'{rows,0,invoice_code}'<>'F-FICTICIO-000201' then
    raise exception 'F18: conteos parciales o pagada 201 perdida';
  end if;
  if a#>>'{rows,0,id}'<>'00000000-0000-4000-8000-000000000001'
    or b#>>'{rows,0,id}'<>'00000000-0000-4000-8000-000000000051' then
    raise exception 'F18: falta desempate estable por id';
  end if;
  if exists(select 1 from jsonb_array_elements(a->'rows') r
    where r->>'invoice_code' in ('AJENA','ELIMINADA') or r ? 'internal_private_marker') then
    raise exception 'F18: RLS, eliminadas o proyeccion explicita rotos';
  end if;
  a:=public.studio_invoice_page(p_q=>'F-FICTICIO-000201',p_today=>'2026-11-24');
  if (a#>>'{counts,all}')::int<>1 or (a#>>'{counts,paid}')::int<>1 then
    raise exception 'F18: conteos no respetan busqueda';
  end if;
  a:=public.studio_invoice_page(p_client=>'SIN-COINCIDENCIAS',p_today=>'2026-11-24');
  if (a->>'total')::int<>0 or jsonb_array_length(a->'rows')<>0 or (a->>'page')::int<>1 then
    raise exception 'F18: vacio inventa filas/paginas';
  end if;
  a:=public.studio_invoice_page(p_q=>'Cliente,(ficticio)',p_today=>'2026-11-24');
  if (a#>>'{counts,all}')::int<>201 then raise exception 'F18: cambia normalizacion de busqueda'; end if;
end $$;
reset role;

-- Más de 1.000: el listado no depende del tope PostgREST ni del primer prefijo.
insert into public.invoices(id,tenant_id,invoice_code,client_markbox,client_name)
select ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
  'aaaaaaaa-0000-4000-8000-000000000001', 'F-FICTICIO-'||lpad(n::text,6,'0'),
  'DTD-FICTICIO','Cliente ficticio F18' from generate_series(202,1201) n;
-- Mismos casos semánticos que computeBalance/isOverdue en la prueba TS.
insert into public.invoices(id,tenant_id,invoice_code,client_markbox,client_name,status,due_date,total_amount,paid_amount)
select ('cccccccc-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
  'aaaaaaaa-0000-4000-8000-000000000001', 'CASO-'||n,'CASOS','Casos ficticios',status,due,total,paid
from (values
  (1,'borrador','2026-11-23'::date,0::numeric,0::numeric),
  (2,'borrador',null::date,100,0),
  (3,'pagada','2026-11-23'::date,100,0),
  (4,'anulada','2026-11-23'::date,100,0),
  (5,'emitida','2026-11-23'::date,0,0),
  (6,'vencida','2026-11-25'::date,100,0),
  (7,'emitida','2026-11-24'::date,100,0),
  (8,'emitida',null::date,999999999999.99,999999999999.98),
  (9,'emitida',null::date,'NaN'::numeric,0)
) v(n,status,due,total,paid);
set local role authenticated;
do $$ declare a jsonb; b jsonb; begin
  -- Esta factura pertenece al grupo al que se sembró la tasa.
  a:=public.studio_invoice_page(p_q=>'F-FICTICIO-000201',p_today=>'2026-11-24');
  if a#>>'{rows,0,invoice_code}' is distinct from 'F-FICTICIO-000201'
    or a#>'{rows,0,fx_rate}' is distinct from '0.12345678'::jsonb
    or a#>'{rows,0,fx_rate_source}' is distinct from to_jsonb('sintetica'::text)
    or a#>'{rows,0,fx_rate_valid_on}' is distinct from to_jsonb('2026-11-24'::text) then
    raise exception 'F18: tasa ocho decimales o metadatos perdidos';
  end if;
  a:=public.studio_invoice_page(p_client=>'DTD-FICTICIO',p_page=>1000000,p_direction=>'asc',p_today=>'2026-11-24');
  if (a->>'total')::int<>1201 or (a->>'page')::int<>25 or jsonb_array_length(a->'rows')<>1
    or (a#>>'{counts,paid}')::int<>1 then raise exception 'F18: cap o ultima pagina falsa'; end if;
  a:=public.studio_invoice_page(p_client=>'CASOS',p_today=>'2026-11-24');
  if (a#>>'{counts,all}')::int<>9 or (a#>>'{counts,pending}')::int<>4
    or (a#>>'{counts,overdue}')::int<>2 or (a#>>'{counts,paid}')::int<>1 then
    raise exception 'F18: cambio de poblacion pendiente/vencida o precision';
  end if;
  a:=public.studio_invoice_page(p_client=>'CASOS',p_tab=>'overdue',p_today=>'2026-11-24');
  if not exists(select 1 from jsonb_array_elements(a->'rows') r where r->>'status'='borrador') then
    raise exception 'F18: se excluyo borrador vencido';
  end if;
  a:=public.studio_invoice_page(p_client=>'CASOS',p_tab=>'pending',p_today=>'2026-11-24');
  if exists(select 1 from jsonb_array_elements(a->'rows') r where r->>'invoice_code'='CASO-9') then
    raise exception 'F18: NaN se convirtio en pendiente';
  end if;
  begin perform public.studio_invoice_page(p_sort=>'created_at; drop table invoices'); raise exception 'Acepto sort arbitrario'; exception when invalid_parameter_value then null; end;
  begin perform public.studio_invoice_page(p_page_size=>51); raise exception 'Acepto mas de una pagina'; exception when invalid_parameter_value then null; end;
  perform set_config('test.tenant','',true);
  a:=public.studio_invoice_page(p_today=>'2026-11-24');
  if (a#>>'{counts,all}')::int<>0 then raise exception 'F18: conteo revela tenant no permitido'; end if;
  perform set_config('request.jwt.claim.sub','',true);
  begin perform public.studio_invoice_page(); raise exception 'Sin sesion pudo leer'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if (select prosecdef from pg_proc where oid='public.studio_invoice_page(text,text,text,text,text,integer,integer,date)'::regprocedure) then
    raise exception 'F18: RPC elevo privilegios';
  end if;
  if has_function_privilege('anon','public.studio_invoice_page(text,text,text,text,text,integer,integer,date)','EXECUTE')
    or has_function_privilege('service_role','public.studio_invoice_page(text,text,text,text,text,integer,integer,date)','EXECUTE') then
    raise exception 'F18: grants demasiado amplios';
  end if;
end $$;
-- Solo el runner dedicado, en un contenedor NUEVO propio, conserva el fixture
-- para contrastar los lectores TS y el builder CSV reales. El harness normal
-- conserva el rollback y no deja datos entre contratos.
\if :{?F18_PERSIST_FIXTURE}
commit;
\else
rollback;
\endif
