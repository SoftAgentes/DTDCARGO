"""Causación con PostgREST, backends separados y datos ficticios."""

from concurrent.futures import ThreadPoolExecutor
from http.client import RemoteDisconnected
import json
import time

from recepcion_postgrest import RPC, check, error_is, fixture_id, payload, receipt, request


POST = "/rpc/post_purchase_order_bill"


def snapshot(sql, parameters):
    # Los dos UUID proceden de la semilla y del recibo validado por la prueba.
    return json.loads(sql(f"""select json_build_object(
      'bills', (select count(*) from supplier_bills where purchase_order_id = '{parameters['p_order_id']}'::uuid),
      'headers', (select count(*) from journal_entries where bill_id = b.id),
      'lines', (select count(*) from journal_lines l join journal_entries j on j.id = l.entry_id where j.bill_id = b.id),
      'pointer', b.journal_entry_id) from supplier_bills b where b.id = '{parameters['p_bill_id']}'::uuid"""))


def one_posting(sql, parameters, entry_id):
    check(snapshot(sql, parameters) == {"bills": 1, "headers": 1, "lines": 2, "pointer": entry_id},
          "una obligación, una cabecera, dos líneas y puntero")
    check(sql(f"""select j.status = 'asentado' and j.source = 'supplier_bill' and j.entry_date = b.issue_date
      and j.tenant_id = b.tenant_id and j.deleted_at is null
      and (select count(*) = 1 from journal_lines l where l.entry_id = j.id
        and l.account_id = b.expense_account_id and l.debit = b.total_amount and l.credit = 0)
      and (select count(*) = 1 from journal_lines l join accounts a on a.id = l.account_id where l.entry_id = j.id
        and a.code = '2.1.1' and a.tenant_id = b.tenant_id and l.debit = 0 and l.credit = b.total_amount)
      from supplier_bills b join journal_entries j on j.id = b.journal_entry_id
      where b.id = '{parameters['p_bill_id']}'::uuid""") == "t", "fecha y DR costo/CR 2.1.1 desde el recibo guardado")


def run_posting_contract(port, jwt, commercial, other_tenant, sql, open_session):
    check(sql("""select not p.prosecdef
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
      and not has_function_privilege('anon', p.oid, 'EXECUTE')
      and not has_function_privilege('service_role', p.oid, 'EXECUTE')
      from pg_proc p where p.oid = 'public.post_purchase_order_bill(uuid,uuid)'::regprocedure""") == "t",
          "invocador y ACL de la RPC sin accesos ajenos al rol autenticado")
    sql("""insert into accounts (id, tenant_id, code, name, type, is_postable)
      values (compras_test.id('control-posteo'), compras_test.id('tenant'), '2.1.1', 'Control CxP ficticio', 'P', true);
      select compras_test.ready_order('post-carrera', 'CA9041');
      select compras_test.ready_order('post-rollback', 'CA9042');
      select compras_test.ready_order('post-respuesta', 'CA9043');""")

    def create_order_payable(label):
        body = payload(label)
        bill = receipt(request(port, "POST", RPC, jwt, body), body, "created", label)
        return {"p_order_id": body["p_order_id"], "p_bill_id": bill["bill_id"]}

    race = create_order_payable("post-carrera")
    with ThreadPoolExecutor(max_workers=2) as pool, open_session() as blocker:
        blocker("BEGIN")
        pid = int(blocker("SELECT pg_backend_pid()"))
        blocker(f"SELECT id FROM supplier_bills WHERE id = '{race['p_bill_id']}'::uuid FOR UPDATE")
        attempts = [pool.submit(request, port, "POST", POST, jwt, race) for _ in range(2)]
        deadline = time.monotonic() + 6
        try:
            while sql(f"""select count(*) >= 2 and coalesce(bool_or({pid} = any(pg_blocking_pids(pid))), false)
              from pg_stat_activity where datname = current_database() and usename = 'authenticator'
                and query like '%post_purchase_order_bill%' and wait_event_type = 'Lock'""") != "t":
                check(time.monotonic() < deadline and not any(f.done() for f in attempts),
                      "dos backends HTTP esperan el bloqueo de la CxP")
                time.sleep(0.02)
        finally:
            blocker("COMMIT")
        results = [f.result(timeout=12) for f in attempts]
    check(all(status == 200 for status, _ in results), "dos respuestas de causación válidas")
    first, second = sorted((body for _, body in results), key=lambda result: result["outcome"], reverse=True)
    check(first["outcome"] == "posted" and second == {**first, "outcome": "already_posted"},
          "la concurrencia recuperó el mismo ID")
    one_posting(sql, race, first["entry_id"])
    print("CAUSACION_DOS_BACKENDS_UN_ASIENTO_OK", flush=True)

    rollback = create_order_payable("post-rollback")
    sql("""create function compras_test.reject_credit_line() returns trigger language plpgsql as $$
      begin if new.credit > 0 then raise exception 'PO_TEST_LINE_FAILURE' using errcode = '23514'; end if;
      return new; end $$;
      create trigger reject_fixture_credit_line before insert on journal_lines
      for each row execute function compras_test.reject_credit_line();""")
    try:
        error_is(request(port, "POST", POST, jwt, rollback), 400, "23514", "POSTEO_LINEA_FALLIDA", "PO_TEST_LINE_FAILURE")
        check(snapshot(sql, rollback) == {"bills": 1, "headers": 0, "lines": 0, "pointer": None},
              "fallo de línea conserva solo la obligación")
    finally:
        sql("DROP TRIGGER reject_fixture_credit_line ON journal_lines; DROP FUNCTION compras_test.reject_credit_line();")
    status, recovered = request(port, "POST", POST, jwt, rollback)
    check(status == 200 and recovered["outcome"] == "posted", "reintento después del rollback")
    one_posting(sql, rollback, recovered["entry_id"])

    from recepcion_studio import gateway
    lost = create_order_payable("post-respuesta")
    posted = []
    with gateway(port, {"contabilidad": jwt}, [], post_events=posted, lose_post_response=True) as proxy:
        try:
            request(proxy, "POST", "/rest/v1" + POST, jwt, lost)
        except (RemoteDisconnected, ConnectionResetError):
            pass
        else:
            raise RuntimeError("Se esperaba una respuesta de causación perdida tras el commit")
        check(len(posted) == 1 and posted[0][0] == 200 and posted[0][1]["outcome"] == "posted",
              "PostgREST confirmó antes del corte de transporte")
        status, response = request(proxy, "POST", "/rest/v1" + POST, jwt, lost)
        check((status, response) == (200, {**posted[0][1], "outcome": "already_posted"}),
              "pérdida de respuesta recupera el asiento confirmado")
        one_posting(sql, lost, response["entry_id"])
    error_is(request(port, "POST", POST, commercial, lost), 403, "42501", "POSTEO_ROL_COMERCIAL")
    error_is(request(port, "POST", POST, other_tenant, lost), 404, "PT404", "POSTEO_OTRO_TENANT")
    error_is(request(port, "POST", POST, None, lost), 401, "42501", "POSTEO_ANON")
    print("CAUSACION_HTTP_RECUPERACION_Y_ROLLBACK_OK", flush=True)
