-- Lecturas de solo lectura del smoke del 2026-11-20 (SDD-0672 entrega 2, SDD-0675, SDD-0676). Sin filas de negocio: solo catalogo y conteos.
-- Se corrieron una por una con: ssh … 'docker exec -i dtd-cargo-db-1 psql -X -U postgres -d postgres' < este-archivo (cada bloque termina en rollback).
-- SOLO LECTURA. Forma (catalogo) y conteos. Nada de nombres, correos, telefonos, documentos ni montos.
begin transaction read only;
\pset pager off
\pset null '(null)'

\echo '== L1. Ledger: las tres migraciones'
select version, name, created_by, array_length(statements,1) as n_statements,
       (select sum(length(s)) from unnest(statements) s) as chars
  from supabase_migrations.schema_migrations
 where name in ('0562_registro_link_autoservicio','0565_bandeja_concedible_por_persona','0566_chatwoot_vincular_canal')
 order by name;

\echo '== L1b. Ledger: ultimas 3 versiones (para ver que no hay nada mas nuevo sin saberlo)'
select version, name from supabase_migrations.schema_migrations order by version desc limit 3;

\echo '== A1. 0562: funciones (secdef, search_path, privilegios por rol)'
select p.proname,
       pg_get_function_identity_arguments(p.oid) is not null as ok,
       p.prosecdef as secdef,
       coalesce(array_to_string(p.proconfig, ','), '(sin config)') as config,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth,
       has_function_privilege('service_role', p.oid, 'EXECUTE') as service,
       exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee = 0 and a.privilege_type = 'EXECUTE') as public_exec,
       pg_get_userbyid(p.proowner) as dueno
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname in ('portal_registration_link_peek','portal_registration_link_complete',
                     'portal_registration_doc_key','portal_registration_link_create_self',
                     'portal_registration_link_peek_self','portal_registration_link_complete_self',
                     'portal_registration_link_bind_self')
 order by p.proname;

\echo '== A2. 0562: columnas nuevas de client_registration_links'
select column_name, data_type, is_nullable, column_default
  from information_schema.columns
 where table_schema='public' and table_name='client_registration_links'
   and column_name in ('link_origin','issued_to_email','guard_failures')
 order by column_name;

\echo '== A3. 0562: constraints nuevas'
select conname, pg_get_constraintdef(oid) as def
  from pg_constraint
 where conrelid = 'public.client_registration_links'::regclass
   and conname in ('client_registration_links_link_origin_check','client_registration_links_guard_failures_check','client_registration_links_autoservicio_email')
 order by conname;

\echo '== A4. client_registration_links: RLS, policies, privilegios de tabla'
select c.relrowsecurity as rls, c.relforcerowsecurity as force_rls,
       has_table_privilege('anon','public.client_registration_links','SELECT,INSERT,UPDATE,DELETE') as anon_any,
       has_table_privilege('authenticated','public.client_registration_links','INSERT,UPDATE,DELETE') as auth_write,
       has_table_privilege('service_role','public.client_registration_links','SELECT') as service_select
  from pg_class c where c.oid='public.client_registration_links'::regclass;
select polname, polcmd, (select string_agg(pg_get_userbyid(r),',') from unnest(polroles) r) as roles
  from pg_policy where polrelid='public.client_registration_links'::regclass order by polname;

\echo '== A5. Llamadas inocuas (STABLE/IMMUTABLE, sin escribir): hash inventado y documentos de ejemplo'
select 'peek_self(hash inventado) filas' as prueba, count(*)::text as resultado
  from public.portal_registration_link_peek_self(repeat('0',64))
union all
select 'peek equipo(hash inventado) filas', count(*)::text
  from public.portal_registration_link_peek(repeat('0',64))
union all
select 'doc_key(V-12.345.678)', coalesce(public.portal_registration_doc_key('V-12.345.678'),'(null)')
union all
select 'doc_key(J-12345678-9)', coalesce(public.portal_registration_doc_key('J-12345678-9'),'(null)')
union all
select 'doc_key(12345) corto', coalesce(public.portal_registration_doc_key('12345'),'(null)')
union all
select 'doc_key(null)', coalesce(public.portal_registration_doc_key(null),'(null)')
union all
select 'doc_key(2108108.0) excel', coalesce(public.portal_registration_doc_key('2108108.0'),'(null)');

\echo '== A6. Conteos de enlaces (solo cantidades)'
select count(*) as total,
       count(*) filter (where link_origin='autoservicio') as autoservicio,
       count(*) filter (where link_origin='equipo') as equipo,
       count(*) filter (where link_origin='autoservicio' and used_at is not null) as auto_usados,
       count(*) filter (where link_origin='autoservicio' and revoked_at is not null) as auto_revocados,
       count(*) filter (where guard_failures>0) as con_fallos_de_guarda,
       count(*) filter (where link_origin='autoservicio' and issued_to_email is null) as auto_sin_correo_emitido
  from public.client_registration_links;

\echo '== B1. 0565: studio_module_is_grantable'
select m.id, public.studio_module_is_grantable(m.id) as grantable
  from unnest(array['kommo','clients','quotes','sales-orders','purchase-orders','conversaciones','rates','suppliers','bandeja','admin','users','inventado']) as m(id)
 order by (case when m.id in ('kommo','clients','quotes','sales-orders','purchase-orders','conversaciones','rates','suppliers') then 0 when m.id='bandeja' then 1 else 2 end), m.id;

\echo '== B2. 0565: atributos y literales del cuerpo'
select p.provolatile as volatil, p.prosecdef as secdef, coalesce(array_to_string(p.proconfig, ','),'(sin config)') as config,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth,
       has_function_privilege('service_role', p.oid, 'EXECUTE') as service,
       exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee = 0 and a.privilege_type = 'EXECUTE') as public_exec,
       (select array_agg(l[1] order by l[1] collate "C") from regexp_matches(p.prosrc, '''([^'']*)''', 'g') as l) as literales,
       length(p.prosrc) as largo_cuerpo
  from pg_proc p where p.oid = 'public.studio_module_is_grantable(text)'::regprocedure;

\echo '== B3. 0565: quienes consumen la lista (solo nombres de funciones del catalogo)'
select p.proname, pg_get_function_identity_arguments(p.oid) as args,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth
  from pg_proc p
 where p.pronamespace='public'::regnamespace
   and p.prosrc like '%studio_module_is_grantable%' and p.proname <> 'studio_module_is_grantable'
 order by 1;

\echo '== B4. 0565: tabla de accesos por persona (estructura, RLS, conteo por modulo)'
select column_name, data_type from information_schema.columns
 where table_schema='public' and table_name='studio_user_module_grants' order by ordinal_position;
select c.relrowsecurity as rls,
       has_table_privilege('anon','public.studio_user_module_grants','SELECT,INSERT,UPDATE,DELETE') as anon_any
  from pg_class c where c.oid='public.studio_user_module_grants'::regclass;

\echo '== C1. 0566: columnas nuevas'
select table_name, column_name, data_type
  from information_schema.columns
 where table_schema='public'
   and ((table_name='chatwoot_contact_links' and column_name='canal_chat')
     or (table_name='crm_tarjetas' and column_name in ('absorbida_en','absorbida_at'))
     or (table_name='chatwoot_conversations' and column_name='chat_contact_id'))
 order by 1,2;

\echo '== C2. 0566: CHECK del origen de las uniones'
select conname, pg_get_constraintdef(oid) as def
  from pg_constraint
 where conrelid='public.chatwoot_contact_links'::regclass and contype='c' order by conname;

\echo '== C3. 0566: funciones (privilegios por rol)'
select p.proname, pg_get_function_identity_arguments(p.oid) as args_n,
       p.prosecdef as secdef, coalesce(array_to_string(p.proconfig, ','),'(sin config)') as config,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth,
       has_function_privilege('service_role', p.oid, 'EXECUTE') as service,
       exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee = 0 and a.privilege_type = 'EXECUTE') as public_exec
  from pg_proc p
 where p.pronamespace='public'::regnamespace
   and p.proname in ('chatwoot_ficha_de_contacto','chatwoot_vincular_contacto','chatwoot_registrar_evento',
                     'crm_entrada_chatwoot','crm_asesor_desde_chatwoot','chatwoot_quitar_union','chatwoot_portal_vincular')
 order by p.proname, args_n;

\echo '== C4. 0566: cuantos tenants tienen contactos del portal (para correr el conteo)'
select count(distinct tenant_id) as tenants_con_portal from public.chatwoot_portal_contactos;
rollback;

-- SOLO LECTURA. Conteos y huellas. Ningun nombre, correo, telefono, documento, id ni monto en la salida.
begin transaction read only;
\pset pager off
\pset null '(null)'

\echo '== L2. Ledger: md5 y bytes del texto aplicado (comparar con lo que dicen los handoffs)'
select name, md5(statements[1]) as md5, octet_length(statements[1]) as bytes
  from supabase_migrations.schema_migrations
 where name in ('0562_registro_link_autoservicio','0565_bandeja_concedible_por_persona','0566_chatwoot_vincular_canal')
 order by name;

\echo '== A7. Policy de client_registration_links y get_user_tenant_id (codigo, no datos)'
select pg_get_expr(polqual, polrelid) as using_expr from pg_policy where polrelid='public.client_registration_links'::regclass;
select has_table_privilege('authenticated','public.client_registration_links','SELECT') as auth_select,
       has_column_privilege('authenticated','public.client_registration_links','token_hash','SELECT') as auth_ve_token_hash,
       has_column_privilege('authenticated','public.client_registration_links','issued_to_email','SELECT') as auth_ve_issued_to_email;
select prosrc from pg_proc where oid = 'public.get_user_tenant_id()'::regprocedure;

\echo '== B5. Accesos por persona: conteo por modulo (sin identidades)'
select module_id, count(*) as concedidos,
       count(*) filter (where expires_at is not null and expires_at <= now()) as vencidos
  from public.studio_user_module_grants group by 1 order by 1;

\echo '== C5. Conteo del relleno (misma logica de conteo.sql de la 0566, tenant leido de la base)'
select tenant_id as tenant from public.chatwoot_portal_contactos limit 1 \gset
with portal as (
  select k.client_id, k.chatwoot_contact_id, c.deleted_at is null as viva
  from public.chatwoot_portal_contactos k
  join public.clients c on c.id = k.client_id and c.tenant_id = k.tenant_id
  where k.tenant_id = :'tenant'::uuid and k.chatwoot_contact_id is not null
), cruzado as (
  select p.client_id, p.viva, l.client_id as unido_a
  from portal p
  left join public.chatwoot_contact_links l on l.chatwoot_contact_id = p.chatwoot_contact_id
)
select '1. contactos del portal con contacto de Chatwoot' as dato, count(*) as cuantos from cruzado
union all
select '2. ya unidos a su ficha (no se tocan)', count(*) from cruzado where unido_a = client_id
union all
select '3. unidos a OTRA ficha (no se tocan; los resuelve una persona)', count(*) from cruzado
  where unido_a is not null and unido_a <> client_id
union all
select '4. de una ficha borrada (no se crean)', count(*) from cruzado where unido_a is null and not viva
union all
select '5. ESPERADAS: uniones que el relleno va a crear', count(*) from cruzado where unido_a is null and viva
union all
select '6. conversaciones del portal sin contacto anotado', count(*)
  from public.chatwoot_portal_hilos h
  join public.conversations t on t.id = h.conversation_id and t.tenant_id = h.tenant_id
  join public.chatwoot_portal_contactos k on k.tenant_id = h.tenant_id and k.client_id = t.client_id
  join public.chatwoot_conversations cc on cc.tenant_id = h.tenant_id and cc.conversation_id = h.chatwoot_conversation_id
  where h.tenant_id = :'tenant'::uuid and k.chatwoot_contact_id is not null and cc.chat_contact_id is null
union all
select '7. uniones de origen portal que ya existen', count(*)
  from public.chatwoot_contact_links l
  where l.tenant_id = :'tenant'::uuid and l.origen = 'portal'
union all
select '8. fichas del portal todavia sin contacto de Chatwoot (informativo)', count(*)
  from public.chatwoot_portal_contactos k
  where k.tenant_id = :'tenant'::uuid and k.chatwoot_contact_id is null
order by 1;

\echo '== C6. Uniones: por origen y canal (conteos); uniones del portal con canal distinto de portal; con ficha borrada'
select origen, coalesce(canal_chat,'(null)') as canal_chat, count(*) as cuantas
  from public.chatwoot_contact_links group by 1,2 order by 1,2;
select count(*) as uniones_portal_con_ficha_borrada
  from public.chatwoot_contact_links l join public.clients c on c.id = l.client_id
 where l.origen='portal' and c.deleted_at is not null;

rollback;

begin transaction read only;
\pset pager off
\echo '== C7. Auditoria: eventos chatwoot_contact_linked de origen portal (conteos)'
select count(*) as eventos_union_portal,
       count(*) filter (where occurred_at >= '2026-11-19' and occurred_at < '2026-11-20') as del_19_nov,
       count(*) filter (where actor_type = 'system') as actor_system,
       count(*) filter (where payload ->> 'relleno' = '0566') as marcados_relleno_0566
  from public.entity_audit_log
 where event_type = 'chatwoot_contact_linked' and (after_data ->> 'origen') = 'portal';
\echo '== C8. Conversaciones del portal: con y sin contacto anotado (conteo)'
select count(*) filter (where cc.chat_contact_id is not null) as con_contacto,
       count(*) filter (where cc.chat_contact_id is null) as sin_contacto
  from public.chatwoot_portal_hilos h
  join public.chatwoot_conversations cc on cc.tenant_id = h.tenant_id and cc.conversation_id = h.chatwoot_conversation_id;
\echo '== C9. CRM: tarjetas absorbidas (conteo)'
select count(*) as absorbidas from public.crm_tarjetas where absorbida_en is not null;
\echo '== C10. Uniones del portal: cuantos clientes distintos y cuantos con mas de una union'
select count(distinct client_id) as clientes, count(*) as uniones from public.chatwoot_contact_links where origen='portal';
rollback;
