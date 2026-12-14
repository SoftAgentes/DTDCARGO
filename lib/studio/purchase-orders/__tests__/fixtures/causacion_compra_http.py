"""Causación con PostgREST, backends separados y datos ficticios."""

from concurrent.futures import ThreadPoolExecutor
from http.client import RemoteDisconnected
import json
import time

from recepcion_postgrest import RPC, check, error_is, fixture_id, payload, receipt, request


POST = "/rpc/post_purchase_order_bill"
VOID = "/rpc/void_purchase_order_bill_with_audit_reason"
LEGACY_VOID = "/rpc/void_supplier_bill_with_audit_reason"
REASON = "Motivo ficticio de Compras"


def prove_unprotected_before_0579(open_session):
    with open_session() as session:
        session("BEGIN; SELECT compras_test.ready_order('integridad-sin-guarda', 'CA9050');"
                "SET LOCAL ROLE authenticated; SELECT compras_test.as_user('contabilidad');")
        try:
            session("SELECT compras_test.receive('integridad-sin-guarda')")
            session("""insert into journal_entries (id, tenant_id, bill_id, entry_code, entry_date, status, source, posted_at)
              select compras_test.id('cabecera-incompleta'), tenant_id, id, 'A-2026-9079', issue_date,
                'asentado', 'supplier_bill', now() from supplier_bills
              where purchase_order_id = compras_test.id('integridad-sin-guarda');
              set constraints all immediate;""")
            check(session("""select count(*) = 1 from journal_entries j
              where j.id = compras_test.id('cabecera-incompleta')
                and not exists (select 1 from journal_lines l where l.entry_id = j.id)""") == "t",
                  "0577 sin 0579 admite una cabecera de Compras sin líneas")
            session("""update journal_entries set memo = 'Cambio contable directo de laboratorio'
              where id = compras_test.id('cabecera-incompleta');
              insert into journal_lines (entry_id, account_id, debit, credit)
              values (compras_test.id('cabecera-incompleta'), compras_test.id('costo'), 1, 0);
              update supplier_bills set journal_entry_id = compras_test.id('cabecera-incompleta')
              where purchase_order_id = compras_test.id('integridad-sin-guarda');""")
            check(session("""select count(*) = 1
              from supplier_bills b join journal_entries j on j.id = b.journal_entry_id
              join journal_lines l on l.entry_id = j.id
              where b.purchase_order_id = compras_test.id('integridad-sin-guarda')
                and j.memo = 'Cambio contable directo de laboratorio' and l.debit = 1""") == "t",
                  "el rol contable puede cambiar el asiento, sus líneas y el puntero antes de 0579")
        finally:
            session("ROLLBACK")
    print("ESCRITURA_DIRECTA_INCONSISTENTE_REPRODUCIDA_ANTES_DE_0579", flush=True)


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


def void_input(parameters):
    return {"p_id": parameters["p_bill_id"], "p_reason": REASON}


def snapshot_status(sql, parameters):
    return json.loads(sql(f"""select json_build_object('bill', b.status, 'entry', j.status, 'paid', b.paid_amount)
      from supplier_bills b left join journal_entries j on j.id = b.journal_entry_id
      where b.id = '{parameters['p_bill_id']}'::uuid"""))


def wait_for_holder(sql, holder_pid, rpc, attempt):
    deadline = time.monotonic() + 6
    while sql(f"""select exists(select 1 from pg_stat_activity where datname = current_database()
      and usename = 'authenticator' and query like '%{rpc}%' and wait_event_type = 'Lock'
      and {holder_pid} = any(pg_blocking_pids(pid)))""") != "t":
        check(time.monotonic() < deadline and not attempt.done(), f"{rpc} espera el bloqueo de CxP")
        time.sleep(0.02)


def run_review_regressions(port, jwt, commercial, other_tenant, sql, open_session, create_order_payable):
    sql("""select compras_test.ready_order('guarda-alta', 'CA9051');
      select compras_test.ready_order('guarda-archivo', 'CA9052');
      select compras_test.ready_order('guarda-cuentas', 'CA9053');
      select compras_test.ready_order('guarda-diario', 'CA9054');
      select compras_test.ready_order('guarda-archivo-primero', 'CA9056');
      select compras_test.manual_bill('manual-diario', next_bill_code(compras_test.id('tenant')), 'CA9055');
      insert into accounts (id, tenant_id, code, name, type, is_postable) values
        (compras_test.id('gasto-regresion'), compras_test.id('tenant'), '5.91', 'Gasto ficticio', 'G', true);
      insert into journal_entries (id, tenant_id, entry_code, status, source, bill_id, posted_at) values
        (compras_test.id('manual-diario-cxp'), compras_test.id('tenant'), 'A-2026-0901',
          'asentado', 'supplier_bill', compras_test.id('manual-diario'), now()),
        (compras_test.id('manual-diario-cerrado'), compras_test.id('tenant'), 'A-2026-0902',
          'asentado', 'manual', null, now());""")
    with open_session() as accounting:
        accounting("SET ROLE authenticated; SELECT compras_test.as_user('contabilidad'); BEGIN;")
        try:
            accounting("""insert into supplier_bills (id, tenant_id, bill_code, supplier_id, supplier_name,
              expense_account_id, total_amount, currency, issue_date, due_date, purchase_order_id, journal_entry_id)
              select compras_test.id('guarda-inicial-cxp'), o.tenant_id, next_bill_code(o.tenant_id),
                compras_test.id('prv'), 'Proveedor ficticio', compras_test.id('costo'), 42, 'USD', current_date,
                current_date, o.id, compras_test.id('manual-diario-cxp')
              from purchase_orders o where o.id = compras_test.id('guarda-alta');
              update purchase_orders set status = 'facturada', bill_id = compras_test.id('guarda-inicial-cxp')
              where id = compras_test.id('guarda-alta');""")
        except RuntimeError as error:
            check("PO_BILL_INITIAL_STATE" in str(error), "el alta rechaza el puntero inicial")
        else:
            raise RuntimeError("El INSERT dejó pasar un puntero hacia otra CxP")
        finally:
            accounting("ROLLBACK")
    check(sql("""select o.bill_id is null and not exists (
      select 1 from supplier_bills where purchase_order_id = o.id)
      from purchase_orders o where o.id = compras_test.id('guarda-alta')""") == "t", "alta incompatible sin efectos")

    archived = create_order_payable("guarda-archivo")
    status, posted = request(port, "POST", POST, jwt, archived)
    check(status == 200 and posted["outcome"] == "posted", "posteo previo al intento de archivo")
    error_is(request(port, "PATCH", f"/supplier_bills?id=eq.{archived['p_bill_id']}", jwt,
                     {"deleted_at": sql("select now()")}),
             400, "23514", "ARCHIVO_CON_ASIENTO", "PO_BILL_ARCHIVE_WITH_JOURNAL")
    check(sql(f"select deleted_at is null from supplier_bills where id = '{archived['p_bill_id']}'::uuid") == "t",
          "CxP con asiento vivo sigue visible")
    one_posting(sql, archived, posted["entry_id"])
    archived_first = create_order_payable("guarda-archivo-primero")
    archived_id = archived_first["p_bill_id"]
    with ThreadPoolExecutor(max_workers=1) as pool, open_session() as accounting:
        accounting("SET ROLE authenticated; SELECT compras_test.as_user('contabilidad'); BEGIN;")
        pid = int(accounting("select pg_backend_pid()"))
        accounting(f"update supplier_bills set deleted_at = now() where id = '{archived_id}'::uuid")
        waiting = pool.submit(request, port, "POST", POST, jwt, archived_first)
        try:
            wait_for_holder(sql, pid, "post_purchase_order_bill", waiting)
        finally:
            accounting("COMMIT")
        status, response = waiting.result(timeout=12)
    check(status == 200 and response["reason"] == "bill_not_postable"
          and snapshot(sql, archived_first) == {"bills": 1, "headers": 0, "lines": 0, "pointer": None},
          "si el archivo gana, el posteo que esperaba conserva la CxP sin asiento")
    error_is(request(port, "POST", "/journal_entries", jwt, {
        "tenant_id": fixture_id("tenant"), "bill_id": archived_id, "entry_code": "A-2026-9078",
        "entry_date": sql(f"select issue_date from supplier_bills where id = '{archived_id}'::uuid"),
        "status": "asentado", "source": "supplier_bill", "posted_at": sql("select now()"),
    }), 400, "23514", "CABECERA_DIRECTA_SOBRE_ARCHIVADA", "PO_BILL_JOURNAL_ORIGIN_CONFLICT")
    print("REGRESION_ALTA_Y_ARCHIVO_OK", flush=True)

    invalid = create_order_payable("guarda-cuentas", expense_label="gasto-regresion")
    bill_id = invalid["p_bill_id"]
    for label, code, cost_postable, ap_postable in (
        ("CLASIFICACION", "8.91", "true", "true"),
        ("GASTO_INACTIVO", "5.91", "false", "true"),
        ("CONTROL_INACTIVO", "5.91", "true", "false"),
    ):
        sql(f"""update accounts set code = '{code}', qbo_type = null, is_postable = {cost_postable}
          where id = compras_test.id('gasto-regresion');
          update accounts set is_postable = {ap_postable} where id = compras_test.id('control-posteo');""")
        status, pending = request(port, "POST", POST, jwt, invalid)
        check(status == 200 and pending["reason"] == "missing_accounts", f"RPC rechaza {label}")
        error_is(request(port, "POST", "/journal_entries", jwt, {
            "tenant_id": fixture_id("tenant"), "bill_id": bill_id, "entry_code": "A-2026-9079",
            "entry_date": sql(f"select issue_date from supplier_bills where id = '{bill_id}'::uuid"),
            "status": "asentado", "source": "supplier_bill", "posted_at": sql("select now()"),
        }), 400, "23514", "CUENTA_DIRECTA_" + label, "PO_BILL_POST_ACCOUNTS_INVALID")
        check(snapshot(sql, invalid) == {"bills": 1, "headers": 0, "lines": 0, "pointer": None},
              "ambas entradas conservan solo la obligación")
    sql("""update accounts set is_postable = true where id = compras_test.id('control-posteo');""")
    with open_session() as accounting:
        accounting("SET ROLE authenticated; SELECT compras_test.as_user('contabilidad'); BEGIN;")
        accounting(f"""insert into journal_entries (id, tenant_id, bill_id, entry_code, entry_date, status, source, posted_at)
          select compras_test.id('guarda-cuentas-asiento'), tenant_id, id, next_entry_code(tenant_id),
            issue_date, 'asentado', 'supplier_bill', now() from supplier_bills where id = '{bill_id}'::uuid;
          insert into journal_lines (entry_id, account_id, debit, credit) values
            (compras_test.id('guarda-cuentas-asiento'), compras_test.id('gasto-regresion'), 42, 0),
            (compras_test.id('guarda-cuentas-asiento'), compras_test.id('control-posteo'), 0, 42);
          update supplier_bills set journal_entry_id = compras_test.id('guarda-cuentas-asiento') where id = '{bill_id}'::uuid;""")
        accounting("COMMIT")
    sql("""update accounts set code = '8.91', is_postable = false where id = compras_test.id('gasto-regresion');
      update accounts set is_postable = false where id = compras_test.id('control-posteo');""")
    status, associated = request(port, "POST", POST, jwt, invalid)
    check(status == 200 and associated["outcome"] == "already_posted"
          and associated["entry_id"] == fixture_id("guarda-cuentas-asiento"), "conserva el histórico tras reclasificar")
    check(request(port, "GET", f"/supplier_bills?id=eq.{bill_id}&select=purchase_bill_posting_state", jwt)
          == (200, [{"purchase_bill_posting_state": "linked"}]), "lector conserva el vínculo histórico")
    sql("update accounts set is_postable = true where id = compras_test.id('control-posteo')")
    print("REGRESION_CUENTAS_COMPARTIDAS_E_HISTORICO_OK", flush=True)

    diary_bill = create_order_payable("guarda-diario")
    status, entry = request(port, "POST", POST, jwt, diary_bill)
    check(status == 200 and entry["outcome"] == "posted", "asiento para competencia con Diario")
    entry_id = entry["entry_id"]
    ordinary = "/rpc/void_journal_entry_with_audit_reason"
    closing = "/rpc/anular_asiento_en_cierre"
    reason = {"p_id": entry_id, "p_reason": REASON}
    exception = {"p_entry_id": entry_id, "p_clave": None, "p_motivo": REASON}
    with ThreadPoolExecutor(max_workers=2) as pool, open_session() as holder:
        holder("BEGIN")
        pid = int(holder("select pg_backend_pid()"))
        holder(f"select id from journal_entries where id = '{entry_id}'::uuid for update")
        recovery = pool.submit(request, port, "POST", POST, jwt, diary_bill)
        try:
            wait_for_holder(sql, pid, "post_purchase_order_bill", recovery)
            for route, body, label in ((ordinary, reason, "DIARIO"), (closing, exception, "DIARIO_CERRADO")):
                attempt = pool.submit(request, port, "POST", route, jwt, body)
                error_is(attempt.result(timeout=3), 400, "23514", label + "_SIN_ESPERAR_CABECERA",
                         "PO_BILL_VOID_FROM_TREASURY")
        finally:
            holder("COMMIT")
        check(recovery.result(timeout=12) == (200, {**entry, "outcome": "already_posted"}),
              "recuperación confirma tras liberar la cabecera sin interbloqueo")
    error_is(request(port, "PATCH", f"/journal_entries?id=eq.{entry_id}", jwt, {"status": "anulado"}),
             400, "23514", "DIARIO_DML_DIRECTO", "PO_BILL_VOID_FROM_TREASURY")
    check(request(port, "POST", ordinary, commercial, reason) == (200, False), "Diario no revela al rol comercial")
    check(request(port, "POST", ordinary, other_tenant, reason) == (200, False), "Diario no revela a otro tenant")
    check(request(port, "POST", ordinary, jwt, {**reason, "p_id": fixture_id("manual-diario-cxp")}) == (200, True),
          "el asiento de CxP manual conserva Diario ordinario")
    sql("""update accounting_settings set closing_date = current_date, closing_mode = 'advertencia'
      where tenant_id = compras_test.id('tenant')""")
    try:
        status, manual = request(port, "POST", closing, jwt, {**exception, "p_entry_id": fixture_id("manual-diario-cerrado")})
        check(status == 200 and manual.get("ok") is True, "Diario manual conserva la excepción de período cerrado")
        error_is(request(port, "POST", closing, jwt, exception),
                 400, "23514", "DIARIO_COMPRA_CON_CIERRE", "PO_BILL_VOID_FROM_TREASURY")
    finally:
        sql("""update accounting_settings set closing_date = null, closing_mode = 'superclave'
          where tenant_id = compras_test.id('tenant')""")
    check(request(port, "POST", VOID, jwt, void_input(diary_bill)) == (200, True),
          "Tesorería anula la CxP de Compras con su asiento")
    check(snapshot_status(sql, diary_bill) == {"bill": "anulada", "entry": "anulado", "paid": 0},
          "Tesorería confirma el estado consistente")
    print("REGRESION_DIARIO_SIN_INTERBLOQUEO_Y_CARRIL_MANUAL_OK", flush=True)


def run_void_contract(port, jwt, commercial, other_tenant, sql, open_session, create_order_payable):
    check(sql("""select bool_and(not p.prosecdef
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
      and not has_function_privilege('anon', p.oid, 'EXECUTE')
      and not has_function_privilege('service_role', p.oid, 'EXECUTE'))
      from pg_proc p where p.oid in ('public.void_purchase_order_bill_with_audit_reason(uuid,text)'::regprocedure,
        'public.purchase_bill_posting_state(public.supplier_bills)'::regprocedure)""") == "t",
          "ACL de lectura verificada y anulación por invocador")
    sql("""select compras_test.ready_order('void-post-primero', 'CA9044');
      select compras_test.ready_order('void-primero', 'CA9045');
      select compras_test.ready_order('void-fallo', 'CA9046');
      select compras_test.ready_order('pago-sin-causar', 'CA9047');
      select compras_test.ready_order('integridad-directa', 'CA9049');
      insert into accounts (id, tenant_id, code, name, type, is_postable)
        values (compras_test.id('caja-pago-causacion'), compras_test.id('tenant'), '1.1.197', 'Caja ficticia', 'A', true);
      select compras_test.manual_bill('manual-void', next_bill_code(compras_test.id('tenant')), 'CA9048');""")
    post_first = create_order_payable("void-post-primero")
    void_first = create_order_payable("void-primero")
    with ThreadPoolExecutor(max_workers=1) as pool:
        with open_session() as blocker:
            blocker("SET ROLE authenticated; SELECT compras_test.as_user('contabilidad'); BEGIN;")
            pid = int(blocker("SELECT pg_backend_pid()"))
            posted = json.loads(blocker(f"""select post_purchase_order_bill('{post_first['p_order_id']}'::uuid,
              '{post_first['p_bill_id']}'::uuid)"""))
            check(posted["outcome"] == "posted" and snapshot(sql, post_first)["pointer"] is None,
                  "la lectura previa del escritor anterior observa un puntero vacío")
            attempt = pool.submit(request, port, "POST", LEGACY_VOID, jwt, void_input(post_first))
            try:
                wait_for_holder(sql, pid, "void_supplier_bill_with_audit_reason", attempt)
            finally:
                blocker("COMMIT")
            check(attempt.result(timeout=12) == (200, True), "la RPC vigente anula tras el posteo")
        check(snapshot(sql, post_first) == {"bills": 1, "headers": 1, "lines": 2, "pointer": posted["entry_id"]},
              "anular conserva el mismo puntero y las dos líneas, sin reverso nuevo")
        check(snapshot_status(sql, post_first) == {"bill": "anulada", "entry": "anulado", "paid": 0},
              "la CxP y el asiento quedaron anulados")
        check(sql(f"select count(*) = 0 from journal_entries where reverses_entry_id = '{posted['entry_id']}'::uuid") == "t",
              "la anulación de CxP conserva su efecto vigente sin asiento de contrapartida")
        check(sql(f"""select count(*) = 2 and count(distinct correlation_id) = 2
          from entity_audit_log where reason = '{REASON}' and
          ((entity_id = '{post_first['p_bill_id']}'::uuid and event_type = 'bill_voided') or
           (entity_id = '{posted['entry_id']}'::uuid and event_type = 'journal_entry_voided'))""") == "t",
              "D2 conservó el mismo motivo de anulación en ambos eventos")
        with open_session() as blocker:
            blocker("SET ROLE authenticated; SELECT compras_test.as_user('contabilidad'); BEGIN;")
            pid = int(blocker("SELECT pg_backend_pid()"))
            check(blocker(f"""select void_purchase_order_bill_with_audit_reason(
              '{void_first['p_bill_id']}'::uuid, '{REASON}')""") == "t", "anulación primero")
            attempt = pool.submit(request, port, "POST", POST, jwt, void_first)
            try:
                wait_for_holder(sql, pid, "post_purchase_order_bill", attempt)
            finally:
                blocker("COMMIT")
            check(attempt.result(timeout=12) == (200, {"bill_id": void_first["p_bill_id"],
                  "purchase_order_id": void_first["p_order_id"], "outcome": "pending", "reason": "bill_not_postable"}),
                  "el posteo que esperaba ve la obligación anulada")
        check(snapshot(sql, void_first) == {"bills": 1, "headers": 0, "lines": 0, "pointer": None},
              "la anulación primero no genera asiento")
    print("POSTEO_PRIMERO_Y_ANULACION_PRIMERO_DOS_BACKENDS_OK", flush=True)

    failure = create_order_payable("void-fallo")
    status, posted = request(port, "POST", POST, jwt, failure)
    check(status == 200 and posted["outcome"] == "posted", "la obligación del fallo tiene asiento")
    body = void_input(failure)
    error_is(request(port, "POST", VOID, commercial, body), 403, "42501", "ANULACION_ROL_COMERCIAL")
    error_is(request(port, "POST", VOID, None, body), 401, "42501", "ANULACION_ANON")
    check(request(port, "POST", VOID, other_tenant, body) == (200, False),
          "CxP de otro tenant sin visibilidad")
    error_is(request(port, "POST", VOID, jwt, {**body, "p_reason": "no"}), 400, "22023", "ANULACION_CAUSAL_CORTA")
    sql("""insert into accounting_settings (tenant_id, closing_date) values (compras_test.id('tenant'), current_date)
       on conflict (tenant_id) do update set closing_date = excluded.closing_date;""")
    try:
        error_is(request(port, "POST", VOID, jwt, body), 400, "23514", "ANULACION_CIERRE_CONTABLE")
        one_posting(sql, failure, posted["entry_id"])
        check(snapshot_status(sql, failure) == {"bill": "pendiente", "entry": "asentado", "paid": 0},
              "fallo en el asiento revierte el cambio de CxP")
        check(sql(f"""select count(*) = 0 from entity_audit_log where
          entity_id = '{failure['p_bill_id']}'::uuid and event_type = 'bill_voided'""") == "t",
              "el rollback también revierte auditoría de anulación")
    finally:
        sql("update accounting_settings set closing_date = null where tenant_id = compras_test.id('tenant')")

    from recepcion_studio import gateway
    events = []
    with gateway(port, {"contabilidad": jwt}, [], void_events=events, lose_void_response=True) as proxy:
        try:
            request(proxy, "POST", "/rest/v1" + VOID, jwt, body)
        except (RemoteDisconnected, ConnectionResetError):
            pass
        else:
            raise RuntimeError("Se esperaba una respuesta de anulación perdida tras el commit")
        check(events == [(200, True)], "PostgREST confirma la anulación antes de perder respuesta")
        check(request(proxy, "POST", "/rest/v1" + VOID, jwt, body) == (200, False), "repetición de anulación")
    check(snapshot_status(sql, failure) == {"bill": "anulada", "entry": "anulado", "paid": 0}
          and snapshot(sql, failure)["pointer"] == posted["entry_id"], "la relectura conserva la anulación confirmada")
    print("ANULACION_HTTP_CIERRE_ROLLBACK_Y_RESPUESTA_PERDIDA_OK", flush=True)

    paid = create_order_payable("pago-sin-causar")
    sql("update accounting_settings set closing_date = current_date where tenant_id = compras_test.id('tenant')")
    with ThreadPoolExecutor(max_workers=1) as pool, open_session() as blocker:
        blocker("SET ROLE authenticated; SELECT compras_test.as_user('contabilidad'); BEGIN;")
        pid = int(blocker("SELECT pg_backend_pid()"))
        payment = json.loads(blocker(f"""select register_supplier_payment_order('{paid['p_bill_id']}'::uuid, 1,
          compras_test.id('caja-pago-causacion'), 'transferencia', null, null, null)"""))
        check(payment["payment_id"], "0468 registra el pago sobre una CxP persistida")
        attempt = pool.submit(request, port, "POST", POST, jwt, paid)
        try:
            wait_for_holder(sql, pid, "post_purchase_order_bill", attempt)
        finally:
            blocker("COMMIT")
        status, pending = attempt.result(timeout=12)
    check(status == 200 and pending["reason"] == "period_closed" and snapshot(sql, paid)["pointer"] is None,
          "un pago previo no permite forzar el asiento en el período cerrado")
    check(snapshot_status(sql, paid) == {"bill": "parcial", "entry": None, "paid": 1}, "pago previo a la causación")
    check(request(port, "POST", VOID, jwt, void_input(paid)) == (200, False), "la CxP pagada parcialmente no se anula")
    sql("update accounting_settings set closing_date = null where tenant_id = compras_test.id('tenant')")
    status, posted = request(port, "POST", POST, jwt, paid)
    check(status == 200 and posted["outcome"] == "posted", "causa al reabrir con el mismo bill_id")
    one_posting(sql, paid, posted["entry_id"])
    check(snapshot_status(sql, paid) == {"bill": "parcial", "entry": "asentado", "paid": 1},
          "retomar no altera el pago ni el saldo")
    print("PAGO_VIGENTE_PREVIO_Y_RETOMA_TRAS_REAPERTURA_OK", flush=True)

    manual = {"p_id": fixture_id("manual-void"), "p_reason": REASON}
    check(request(port, "POST", VOID, jwt, manual) == (200, False), "la nueva RPC no consume CxP manuales")
    check(request(port, "POST", LEGACY_VOID, jwt, manual) == (200, True), "la RPC manual conserva su comportamiento")

    direct = create_order_payable("integridad-directa")
    bill_route = f"/supplier_bills?id=eq.{direct['p_bill_id']}"
    state_route = bill_route + "&select=purchase_bill_posting_state"
    check(request(port, "GET", state_route, jwt) == (200, [{"purchase_bill_posting_state": "pending"}]),
          "PostgREST reconoce la columna computada con la caché recargada")
    check(request(port, "GET", state_route, other_tenant) == (200, []), "RLS conserva la lectura por tenant")
    error_is(request(port, "POST", "/journal_entries", jwt, {
        "tenant_id": fixture_id("tenant"), "bill_id": direct["p_bill_id"], "entry_code": "A-2026-9079",
        "entry_date": sql("select current_date"), "status": "asentado", "source": "supplier_bill",
        "posted_at": sql("select now()"),
    }), 400, "23514", "ASIENTO_CABECERA_DIRECTA", "PO_BILL_JOURNAL_INCOMPLETE")
    status, posted = request(port, "POST", POST, jwt, direct)
    check(status == 200 and posted["outcome"] == "posted", "asiento de prueba de integridad")
    error_is(request(port, "PATCH", f"/journal_entries?id=eq.{posted['entry_id']}", jwt, {"memo": "Cambio directo"}),
             400, "23514", "ASIENTO_EDICION_DIRECTA", "PO_BILL_JOURNAL_ORIGIN_IMMUTABLE")
    error_is(request(port, "POST", "/journal_lines", jwt, {
        "entry_id": posted["entry_id"], "account_id": fixture_id("costo"), "debit": 1, "credit": 0,
    }), 400, "23514", "ASIENTO_LINEA_DIRECTA", "PO_BILL_JOURNAL_LINES_IMMUTABLE")
    error_is(request(port, "PATCH", bill_route, jwt, {"journal_entry_id": None}),
             400, "23514", "ASIENTO_PUNTERO_DIRECTO", "PO_BILL_JOURNAL_INCOMPLETE")
    check(request(port, "GET", state_route, jwt) == (200, [{"purchase_bill_posting_state": "linked"}]),
          "lector verifica cabecera y líneas después de intentos rechazados")
    sql(f"""begin; alter table supplier_bills disable trigger check_purchase_bill_pointer;
      update supplier_bills set journal_entry_id = null where id = '{direct['p_bill_id']}'::uuid;
      alter table supplier_bills enable trigger check_purchase_bill_pointer; commit;""")
    check(request(port, "GET", state_route, jwt) == (200, [{"purchase_bill_posting_state": "review"}]),
          "el lector distingue el estado incoherente inyectado por el dueño del laboratorio")
    check(request(port, "POST", POST, jwt, direct) == (200, {**posted, "outcome": "already_posted"}),
          "recuperar el puntero solo admite el asiento previo completo")
    one_posting(sql, direct, posted["entry_id"])
    print("INTEGRIDAD_DE_ESCRITURAS_Y_LECTURA_HTTP_OK", flush=True)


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

    def create_order_payable(label, expense_label=None):
        body = payload(label)
        if expense_label:
            body["p_expense_account_id"] = fixture_id(expense_label)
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
    run_void_contract(port, jwt, commercial, other_tenant, sql, open_session, create_order_payable)
    run_review_regressions(port, jwt, commercial, other_tenant, sql, open_session, create_order_payable)
