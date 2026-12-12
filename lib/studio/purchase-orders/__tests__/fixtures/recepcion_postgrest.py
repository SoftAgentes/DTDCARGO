"""Contrato HTTP local para el runner de replay de Compras."""

import base64
from concurrent.futures import ThreadPoolExecutor
import hashlib
import hmac
import http.client
import json
import os
import re
import secrets
import socket
import subprocess
import time
from urllib.parse import urlencode
from uuid import UUID


RPC = "/rpc/receive_purchase_order_and_create_bill"
BILL_CODE = re.compile(r"CXP-\d{4}-\d{4,}")


def fixture_id(label):
    return str(UUID(bytes=hashlib.md5(f"oc-cxp-esquema-real:{label}".encode()).digest()))


def payload(order):
    return {
        "p_order_id": fixture_id(order),
        "p_supplier_id": fixture_id("prv"),
        "p_expense_account_id": fixture_id("costo"),
        "p_due_date": None,
    }


def token(secret, subject, lifetime=300, role="authenticated"):
    def encode(value):
        return base64.urlsafe_b64encode(value).rstrip(b"=")

    headers = encode(b'{"alg":"HS256","typ":"JWT"}')
    claims = encode(json.dumps({
        "role": role, "sub": fixture_id(subject), "exp": int(time.time()) + lifetime,
    }).encode())
    unsigned = headers + b"." + claims
    signature = hmac.new(secret.encode(), unsigned, "sha256").digest()
    return (unsigned + b"." + encode(signature)).decode("ascii")


def request(port, method, path, jwt=None, body=None):
    headers = {"Accept": "application/json"}
    if jwt is not None:
        headers["Authorization"] = f"Bearer {jwt}"
    if body is not None:
        body = json.dumps(body).encode("utf-8")
        headers["Content-Type"] = "application/json"
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=12)
    try:
        connection.request(method, path, body=body, headers=headers)
        response = connection.getresponse()
        encoded = response.read()
        return response.status, json.loads(encoded) if encoded else None
    finally:
        connection.close()


def check(condition, label):
    if not condition:
        raise RuntimeError(f"FALLÓ {label}")


def error_is(response, status, code, label, message=None):
    actual_status, body = response
    check(isinstance(body, dict), f"{label}: JSON de error")
    actual_code = body.get("code")
    check((actual_status, actual_code) == (status, code),
          f"{label}: esperado HTTP {status}/{code}, recibido {actual_status}/{actual_code}")
    if message is not None:
        check(body.get("message") == message, f"{label}: diagnóstico estable")
    print(f"{label} HTTP {status} {code}" + (f" {message}" if message else ""))


def receipt(response, request_body, result, label):
    status, body = response
    check(status == 200 and isinstance(body, dict), f"{label}: HTTP 200 y objeto JSON")
    check(set(body) == {"bill_id", "bill_code", "purchase_order_id", "result"}, f"{label}: forma exacta")
    bill_id = body["bill_id"]
    check(isinstance(bill_id, str) and str(UUID(bill_id)) == bill_id, f"{label}: UUID CxP")
    check(isinstance(body["bill_code"], str) and BILL_CODE.fullmatch(body["bill_code"]),
          f"{label}: correlativo CXP")
    check(body["purchase_order_id"] == request_body["p_order_id"] and body["result"] == result,
          f"{label}: orden correlacionada y resultado")
    print(f"{label} HTTP 200 {result}")
    return body


def rows(port, relation, select, filters, jwt):
    query = urlencode({"select": select, **{key: f"eq.{value}" for key, value in filters.items()}})
    response, value = request(port, "GET", f"/{relation}?{query}", jwt)
    check(response == 200 and isinstance(value, list), f"lectura HTTP {relation}")
    return value


def one_link(sql, order, value):
    # La etiqueta proviene de la semilla ficticia de este módulo.
    order_id = fixture_id(order)
    check(value["purchase_order_id"] == order_id, "orden de la verificación SQL")
    snapshot = json.loads(sql(f"""
      select json_build_object(
        'links', (select count(*) from public.supplier_bills b
          where b.tenant_id = compras_test.id('tenant') and b.purchase_order_id = '{order_id}'::uuid),
        'bill_id', o.bill_id, 'bill_code', b.bill_code, 'status', o.status
      ) from public.purchase_orders o
      left join public.supplier_bills b
        on b.id = o.bill_id and b.tenant_id = o.tenant_id and b.purchase_order_id = o.id
      where o.id = '{order_id}'::uuid
    """))
    check(snapshot == {
        "links": 1, "bill_id": value["bill_id"], "bill_code": value["bill_code"], "status": "facturada",
    }, "una obligación con vínculo recíproco")


def collision_case(port, jwt, sql, open_session):
    request_body = payload("http-colision")
    with ThreadPoolExecutor(max_workers=1) as executor:
        with open_session() as manual:
            manual("SET ROLE authenticated")
            manual("SELECT compras_test.as_user('contabilidad')")
            code = manual("SELECT next_bill_code(compras_test.id('tenant'))")
            check(BILL_CODE.fullmatch(code), "siguiente correlativo manual")
            manual_pid = int(manual("SELECT pg_backend_pid()"))
            manual("BEGIN")
            manual(f"SELECT compras_test.manual_bill('http-manual', '{code}', 'CA9022')")
            pending = executor.submit(request, port, "POST", RPC, jwt, request_body)
            deadline = time.monotonic() + 6
            # Verificar el bloqueo efectivo antes del COMMIT, sin carrera por sleeps.
            while sql(f"""
              select exists (
                select 1 from pg_stat_activity a
                where a.datname = current_database() and a.usename = 'authenticator'
                  and {manual_pid} = any(pg_blocking_pids(a.pid))
              )
            """) != "t":
                check(not pending.done() and time.monotonic() < deadline,
                      "la RPC HTTP esperó el correlativo manual")
                time.sleep(0.02)
            manual("COMMIT")
            response = pending.result(timeout=12)

    error_is(response, 409, "23505", "COLISION_HTTP", "PO_BILL_CODE_COLLISION")
    check(set(response[1]) == {"code", "details", "hint", "message"}, "JSON exacto de colisión")
    check(sql("""
      select (select status = 'recibida' and bill_id is null
              from purchase_orders where id = compras_test.id('http-colision'))
        and not exists (select 1 from supplier_bills where purchase_order_id = compras_test.id('http-colision'))
        and exists (select 1 from supplier_bills where id = compras_test.id('http-manual') and purchase_order_id is null)
    """) == "t", "rollback de la RPC con alta manual intacta")
    retry = receipt(request(port, "POST", RPC, jwt, request_body), request_body, "created", "REINTENTO_HTTP")
    check(retry["bill_code"] != code, "el reintento tomó otro correlativo")
    one_link(sql, "http-colision", retry)


def run_contract(binary, pg_bin, pg_port, lab, sql, open_session, install_fixtures, studio=None, posting=False):
    with socket.socket() as reservation:
        reservation.bind(("127.0.0.1", 0))
        port = reservation.getsockname()[1]
    password = secrets.token_hex(32)
    signing_secret = secrets.token_urlsafe(48)
    try:
        sql(f"ALTER ROLE authenticator LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS PASSWORD '{password}'")
        sql("ALTER ROLE authenticator SET statement_timeout = '10s'; GRANT anon, authenticated TO authenticator")
    except RuntimeError:
        raise RuntimeError("No se pudo preparar el rol authenticator del laboratorio") from None
    env = {
        **os.environ,
        "PATH": str(pg_bin) + os.pathsep + os.environ.get("PATH", ""),
        "PGRST_DB_URI": f"postgresql://authenticator:{password}@127.0.0.1:{pg_port}/dtd_compras_lab?sslmode=disable",
        "PGRST_DB_SCHEMAS": "public",
        "PGRST_DB_ANON_ROLE": "anon",
        "PGRST_DB_CHANNEL_ENABLED": "true",
        "PGRST_SERVER_HOST": "127.0.0.1",
        "PGRST_SERVER_PORT": str(port),
        "PGRST_JWT_SECRET": signing_secret,
        "PGRST_LOG_LEVEL": "warn",
    }
    version = subprocess.run(
        [str(binary), "--version"], env=env, capture_output=True, text=True,
        creationflags=subprocess.CREATE_NO_WINDOW, timeout=10, check=True,
    ).stdout.strip()
    check(version.startswith("PostgREST "), "versión de PostgREST")
    print(version)
    with (lab / "postgrest.log").open("wb") as output:
        server = subprocess.Popen(
            [str(binary)], env=env, stdin=subprocess.DEVNULL, stdout=output, stderr=subprocess.STDOUT,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
    try:
        accounting = token(signing_secret, "contabilidad")
        commercial = token(signing_secret, "comercial")
        other_tenant = token(signing_secret, "http-otro-tenant")
        request_body = payload("http-vinculo")
        deadline = time.monotonic() + 12
        while True:
            check(server.poll() is None, "PostgREST siguió en ejecución")
            try:
                before = request(port, "POST", RPC, accounting, request_body)
            except OSError:
                before = None
            if before and before[0] != 503:
                break
            check(time.monotonic() < deadline, "PostgREST disponible en loopback")
            time.sleep(0.1)
        error_is(before, 404, "PGRST202", "SIN_RPC_INSTALADA")

        install_fixtures()
        error_is(request(port, "POST", RPC, accounting, request_body), 404, "PGRST202", "CACHE_SIN_RECARGA")
        if posting:
            from causacion_compra_http import POST, VOID, run_posting_contract
            absent = fixture_id("cxp-no-existe")
            error_is(request(port, "POST", POST, accounting,
                     {"p_order_id": request_body["p_order_id"], "p_bill_id": absent}),
                     404, "PGRST202", "CAUSACION_CACHE_SIN_RECARGA")
            error_is(request(port, "POST", VOID, accounting, {"p_id": absent, "p_reason": "Motivo ficticio"}),
                     404, "PGRST202", "ANULACION_CACHE_SIN_RECARGA")
        sql("NOTIFY pgrst, 'reload schema'")
        deadline = time.monotonic() + 12
        while True:
            after = request(port, "POST", RPC, accounting, request_body)
            if after[0] != 404 or not isinstance(after[1], dict) or after[1].get("code") != "PGRST202":
                break
            check(time.monotonic() < deadline, "PostgREST recargó el esquema")
            time.sleep(0.1)
        first = receipt(after, request_body, "created", "RPC_TRAS_RECARGA")
        second = receipt(request(port, "POST", RPC, accounting, request_body),
                         request_body, "already_linked", "MISMO_RECIBO")
        check(second == {**first, "result": "already_linked"}, "el reintento recuperó el mismo ID y código")
        one_link(sql, "http-vinculo", first)

        error_is(request(port, "POST", RPC, commercial, payload("http-colision")), 403, "42501",
                 "ROL_COMERCIAL", "PO_BILL_FORBIDDEN")
        error_is(request(port, "POST", RPC, None, payload("http-colision")), 401, "42501", "ROL_ANON")
        # Las dos órdenes se consultan con la misma identidad autorizada para
        # comprar dentro de su tenant. La respuesta no delata la existencia.
        denials_snapshot = """
          select json_build_array(
            (select count(*) from supplier_bills), (select count(*) from purchase_orders),
            (select json_build_array(status, bill_id) from purchase_orders where id = compras_test.id('http-colision')),
            (select json_build_array(status, bill_id) from purchase_orders where id = compras_test.id('http-vinculo'))
          )
        """
        before_denials = sql(denials_snapshot)
        hidden = request(port, "POST", RPC, other_tenant, payload("http-colision"))
        missing = request(port, "POST", RPC, other_tenant, payload("http-inexistente"))
        error_is(hidden, 404, "PT404", "OTRO_TENANT", "PO_BILL_ORDER_NOT_FOUND")
        check(missing == hidden, "orden inexistente y orden ajena tienen el mismo cuerpo y estado HTTP")
        check(before_denials == sql(denials_snapshot), "rechazos HTTP sin efectos")
        print("NO_ENCONTRADA_Y_AJENA_IDENTICAS_SIN_EFECTOS")
        error_is(request(port, "POST", RPC, accounting, payload("legada")), 400, "23514",
                 "LEGADO", "PO_BILL_LEGACY_REVIEW")

        filters = {"id": request_body["p_order_id"]}
        bill_filter = {"id": first["bill_id"]}
        order_view = [{"id": request_body["p_order_id"], "status": "facturada", "bill_id": first["bill_id"]}]
        check(rows(port, "purchase_orders", "id,status,bill_id", filters, accounting) == order_view,
              "lectura de orden con vínculo")
        bill_view = [{
            "id": first["bill_id"], "bill_code": first["bill_code"],
            "purchase_order_id": request_body["p_order_id"],
            "concept": "Compra asistida · CA9021", "reference": "CA9021",
        }]
        check(rows(port, "supplier_bills", "id,bill_code,purchase_order_id,concept,reference", bill_filter, accounting) == bill_view,
              "lectura de CxP bajo el rol invocador")
        check(rows(port, "purchase_orders", "id,status,bill_id", filters, commercial) == order_view
              and rows(port, "supplier_bills", "id", bill_filter, commercial) == [],
              "Comercial ve la orden y RLS oculta la CxP")
        check(rows(port, "purchase_orders", "id", filters, other_tenant) == []
              and rows(port, "supplier_bills", "id", bill_filter, other_tenant) == [],
              "RLS oculta orden y CxP a otro tenant")
        print("LECTURA_HTTP_Y_RLS_OK")

        collision_case(port, accounting, sql, open_session)
        print("CONTRATO_POSTGREST_OK")
        if posting:
            run_posting_contract(port, accounting, commercial, other_tenant, sql, open_session)
        if studio == "corte":
            from recepcion_corte import run_transition
            sql("GRANT service_role TO authenticator")
            run_transition(port, lab, sql, token(signing_secret, "contabilidad", lifetime=1500),
                           token(signing_secret, "servicio-ficticio", lifetime=1500, role="service_role"))
        elif studio:
            from recepcion_studio import run_studio
            run_studio(port, lab, sql, {
                subject: token(signing_secret, subject, lifetime=1500)
                for subject in ("contabilidad", "comercial", "http-otro-tenant")
            }, studio, posting=posting)
    finally:
        if server.poll() is None:
            server.terminate()
            try:
                server.wait(timeout=10)
            except subprocess.TimeoutExpired:
                server.kill()
                server.wait(timeout=10)
        check(server.poll() is not None, "proceso PostgREST cerrado")
        print("POSTGREST_RETIRADO")
