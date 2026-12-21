"""Mide el DDL canónico de recepción sobre órdenes y CxP ficticias."""

from concurrent.futures import ThreadPoolExecutor
import json
import time


ORDERS = "public.purchase_orders"
BILLS = "public.supplier_bills"
RELATIONS = (ORDERS, BILLS)


def measure(order_count, sql, open_session, migration):
    bill_count = order_count // 5
    # El replay coloca primero un vínculo anterior y una orden ambigua en esta base.
    sql(f"""
      begin;
      set local statement_timeout = '180s';
      insert into {BILLS} (
        id, tenant_id, bill_code, supplier_id, supplier_name, expense_account_id, total_amount, due_date
      ) select md5('volumen-cxp-' || g)::uuid, compras_test.id('preinstalacion'),
        'CXP-2026-' || lpad((g + 1)::text, 7, '0'), compras_test.id('prv-historico'),
        'PRV ficticio', compras_test.id('costo-historico'), 42, '2026-12-15'
      from generate_series(1, {bill_count}) g;
      insert into {ORDERS} (
        id, tenant_id, purchase_order_code, supplier_name, status, total_cost_usd, bill_id
      ) select md5('volumen-oc-' || g)::uuid, compras_test.id('preinstalacion'),
        'CA' || lpad((g + 10000)::text, 7, '0'), 'Proveedor logístico ficticio',
        case when g <= {bill_count} then 'facturada' else 'recibida' end, 42,
        case when g <= {bill_count} then md5('volumen-cxp-' || g)::uuid end
      from generate_series(1, {order_count}) g;
      analyze {ORDERS}; analyze {BILLS};
      commit;
    """)
    sizes = f"""select json_build_object(
      'ordenes', (select count(*) from {ORDERS}), 'cxp', (select count(*) from {BILLS}),
      'oc_heap_bytes', pg_relation_size('{ORDERS}'), 'oc_total_bytes', pg_total_relation_size('{ORDERS}'),
      'cxp_heap_bytes', pg_relation_size('{BILLS}'), 'cxp_total_bytes', pg_total_relation_size('{BILLS}'),
      'oc_filenode', pg_relation_filenode('{ORDERS}'), 'cxp_filenode', pg_relation_filenode('{BILLS}'))"""
    before = json.loads(sql(sizes))
    if (before["ordenes"], before["cxp"]) != (order_count + 2, bill_count + 1):
        raise RuntimeError("El volumen inicial de la base efímera difiere del ensayo")

    def install(connection):
        start = time.perf_counter()
        connection(migration)
        return time.perf_counter() - start

    def read_table(relation):
        with open_session() as reader:
            reader("set statement_timeout = '35s'")
            start = time.perf_counter()
            reader(f"select 1 from {relation} limit 1")
            return (time.perf_counter() - start) * 1000

    observed, readers, waits = {}, {}, set()
    with open_session() as writer, ThreadPoolExecutor(max_workers=3) as pool:
        pid = int(writer("select pg_backend_pid()"))
        writer("set statement_timeout = '90s'")
        start = time.perf_counter()
        installation = pool.submit(install, writer)
        while not installation.done():
            snapshot = json.loads(sql(f"""
              select json_build_object(
                'locks', coalesce((select json_agg(c.relname) from pg_locks l join pg_class c on c.oid = l.relation
                  where l.pid = {pid} and l.granted and l.mode = 'AccessExclusiveLock'
                  and l.relation in ('{ORDERS}'::regclass, '{BILLS}'::regclass)), '[]'::json),
                'readers', coalesce((select json_agg(c.relname) from pg_locks l join pg_class c on c.oid = l.relation
                  where not l.granted and l.mode = 'AccessShareLock' and {pid} = any(pg_blocking_pids(l.pid))
                  and l.relation in ('{ORDERS}'::regclass, '{BILLS}'::regclass)), '[]'::json))
            """))
            elapsed = (time.perf_counter() - start) * 1000
            for name in snapshot["locks"]:
                observed.setdefault(name, [elapsed, elapsed])[1] = elapsed
                if name not in readers:
                    readers[name] = pool.submit(read_table, f"public.{name}")
            waits.update(snapshot["readers"])
            time.sleep(0.005)
        duration = installation.result()
        reader_ms = {name: round(reader.result(), 1) for name, reader in readers.items()}

    after = json.loads(sql(sizes))
    if (after["ordenes"], after["cxp"]) != (before["ordenes"], before["cxp"]):
        raise RuntimeError("El DDL alteró la cantidad de filas")
    if (after["oc_filenode"] == before["oc_filenode"] or after["cxp_filenode"] != before["cxp_filenode"]):
        raise RuntimeError("La reescritura esperada no coincide con los relfilenode observados")
    if sql(f"""select (select count(*) = 2 from pg_constraint where contype = 'f' and convalidated and condeferrable
      and conname in ('bill_has_matching_order', 'order_has_matching_bill'))
      and (select indisvalid and indisunique from pg_index where indexrelid = 'public.one_bill_per_purchase_order'::regclass)
      and (select pg_get_expr(d.adbin, d.adrelid) = 'false' from pg_attrdef d join pg_attribute a
        on a.attrelid = d.adrelid and a.attnum = d.adnum
        where d.adrelid = '{ORDERS}'::regclass and a.attname = 'bill_origin_ready')
      and not exists (select 1 from {ORDERS} where bill_origin_ready or enforced_bill_id is not null)
      and not exists (select 1 from {BILLS} where purchase_order_id is not null)""") != "t":
        raise RuntimeError("Índice, FK, default o datos incompatibles tras el ensayo de volumen")
    print("MEDICION_DDL " + json.dumps({
        "instalacion_ms": round(duration * 1000, 1), "antes": before, "despues": after,
        "access_exclusive_muestras_ms": {k: [round(t, 1) for t in v] for k, v in observed.items()},
        "select_bloqueados": sorted(waits), "select_ms": reader_ms,
    }, sort_keys=True), flush=True)
