-- ─────────────────────────────────────────────────────────────
-- 0597 · SDD-0683 · Reparación de replay del gate de 0587
--
-- SÓLO toca `supabase_migrations.schema_migrations` (mismo patrón que 0388):
-- no crea, borra ni modifica tablas, funciones, policies ni datos de negocio.
--
-- En un branch efímero el bootstrap fijo de platform_admins se omite
-- (0273/0282) y la tabla queda vacía. El preflight operativo de 0587 exigía
-- al menos un platform_admin y abortaba el replay antes de aplicar la
-- restricción de RLS. Esta reparación baja ese único `raise exception` a
-- `raise notice` en la fila del ledger de 0587; el resto del payload queda
-- byte a byte igual. No siembra usuarios ni relaja las policies: la
-- restricción de 0587 se sigue aplicando completa.
--
-- La verificación operativa de "hay al menos un platform_admin" queda del
-- lado de la aplicación operativa (previa a producción), no en el SQL que
-- se replaya en entornos vacíos.
--
-- No editar 0587: ya está aplicada y sellada. Esta migración no se aplica
-- todavía: queda declarada en pendingBelowCutoff con OK nominal de Sam.
-- ─────────────────────────────────────────────────────────────

set lock_timeout = '5s';
set statement_timeout = '30s';

do $m0597$
declare
  -- Marca propia para excluir esta fila de las búsquedas por contenido.
  v_marca   constant text := '0597-ledger-gate-0587-marca';
  v_viejo   constant text := $viejo$raise exception '0587 abortado:$viejo$;
  v_nuevo   constant text := $nuevo$raise notice '0587 abortado:$nuevo$;
  v_sin     int;
  v_con     int;
  v_filas   int;
  v_id      text;
  v_antes   text[];
  v_despues text[];
begin
  if to_regclass('supabase_migrations.schema_migrations') is null then
    raise exception '0597 requiere supabase_migrations.schema_migrations - ledger ausente';
  end if;

  select count(*) into v_sin
  from supabase_migrations.schema_migrations m
  where not exists (select 1 from unnest(m.statements) s where strpos(s, v_marca) > 0)
    and exists (select 1 from unnest(m.statements) s where strpos(s, v_viejo) > 0);

  select count(*) into v_con
  from supabase_migrations.schema_migrations m
  where not exists (select 1 from unnest(m.statements) s where strpos(s, v_marca) > 0)
    and exists (select 1 from unnest(m.statements) s where strpos(s, v_nuevo) > 0);

  if v_sin + v_con <> 1 then
    raise exception
      '0597 abortada: en supabase_migrations se esperaba EXACTAMENTE 1 entrada con el gate de la 0587 (sin parchear=%, ya parcheadas=%)',
      v_sin, v_con;
  end if;

  if v_sin = 1 then
    select m.version, m.statements into v_id, v_antes
    from supabase_migrations.schema_migrations m
    where not exists (select 1 from unnest(m.statements) s where strpos(s, v_marca) > 0)
      and exists (select 1 from unnest(m.statements) s where strpos(s, v_viejo) > 0);

    update supabase_migrations.schema_migrations m
    set statements = (
      select array_agg(replace(s, v_viejo, v_nuevo) order by ord)
      from unnest(m.statements) with ordinality as u(s, ord)
    )
    where m.version = v_id;

    get diagnostics v_filas = row_count;
    if v_filas <> 1 then
      raise exception
        '0597 abortada: el UPDATE de la 0587 tocó % filas de supabase_migrations (se esperaba 1)',
        v_filas;
    end if;

    select m.statements into v_despues
    from supabase_migrations.schema_migrations m
    where m.version = v_id;

    -- Ida y vuelta: deshacer el reemplazo debe reconstruir el original exacto.
    if (
      select array_agg(replace(s, v_nuevo, v_viejo) order by ord)
      from unnest(v_despues) with ordinality as u(s, ord)
    ) is distinct from v_antes then
      raise exception
        '0597 abortada: el payload de la 0587 cambió FUERA del gate (la ida y vuelta no reconstruye el original)';
    end if;

    raise notice '0597: gate operativo de la 0587 bajado a notice en el ledger (version %)', v_id;
  else
    raise notice '0597: el gate de la 0587 ya estaba en notice - no-op (replay)';
  end if;

  select count(*) into v_sin
  from supabase_migrations.schema_migrations m
  where not exists (select 1 from unnest(m.statements) s where strpos(s, v_marca) > 0)
    and exists (select 1 from unnest(m.statements) s where strpos(s, v_viejo) > 0);

  select count(*) into v_con
  from supabase_migrations.schema_migrations m
  where not exists (select 1 from unnest(m.statements) s where strpos(s, v_marca) > 0)
    and exists (select 1 from unnest(m.statements) s where strpos(s, v_nuevo) > 0);

  if v_sin <> 0 or v_con <> 1 then
    raise exception
      '0597: postcondición fallida para la 0587 en supabase_migrations (sin parchear=%, ya parcheadas=%)',
      v_sin, v_con;
  end if;
end;
$m0597$;
