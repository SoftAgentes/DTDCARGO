"""Sirve Auth ficticio y deja REST/RPC y RLS en el PostgREST efímero del replay."""

from contextlib import contextmanager
import hmac
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
from threading import Thread
import time

from recepcion_postgrest import check, fixture_id, one_link, rows


ROOT = Path(__file__).resolve().parents[5]
SCRIPT = Path(__file__).with_name("recepcion_studio.mjs")
COOKIE = "sb-compras-lab-auth-token"
RPC_PATH = "/rest/v1/rpc/receive_purchase_order_and_create_bill"
POSTING_PATH = "/rest/v1/rpc/post_purchase_order_bill"
VOID_PATH = "/rest/v1/rpc/void_purchase_order_bill_with_audit_reason"


@contextmanager
def gateway(postgrest_port, identities, seen, before_write=None, drop_created=None, *,
            post_events=None, lose_post_response=False, defer_first_post=False, void_events=None,
            lose_void_response=False):
    posting_deferred = False

    class Gateway(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def respond(self, status, body, headers=()):
            self.send_response(status)
            for name, value in headers:
                self.send_header(name, value)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def dispatch(self):
            nonlocal posting_deferred
            auth = self.headers.get("Authorization", "")
            if self.path == "/auth/v1/user" and self.command == "GET":
                for subject, jwt in identities.items():
                    if hmac.compare_digest(auth, f"Bearer {jwt}"):
                        self.respond(200, json.dumps({
                            "id": fixture_id(subject), "aud": "authenticated", "role": "authenticated",
                            "email": f"{subject}@fixture.invalid", "app_metadata": {}, "user_metadata": {},
                            "created_at": "2026-01-01T00:00:00Z",
                        }).encode(), [("Content-Type", "application/json")])
                        return
                self.respond(401, b'{"message":"No hay sesion de laboratorio"}',
                             [("Content-Type", "application/json")])
                return
            if not self.path.startswith("/rest/v1/"):
                self.respond(404, b"")
                return
            body = self.rfile.read(int(self.headers.get("Content-Length", "0")))
            posting = self.path == POSTING_PATH and self.command == "POST"
            if posting and defer_first_post and not posting_deferred:
                posting_deferred = True
                self.respond(503, b'{"code":"PGRST000","message":"Transporte ficticio sin conexion"}',
                             [("Content-Type", "application/json")])
                return
            headers = {k: v for k, v in self.headers.items() if k.lower() in {
                "authorization", "accept", "accept-profile", "content-profile", "content-type", "prefer", "range",
            }}
            db = http.client.HTTPConnection("127.0.0.1", postgrest_port, timeout=15)
            try:
                if before_write and body and self.command in ("POST", "PATCH"):
                    before_write(self.path, json.loads(body))
                db.request(self.command, self.path.removeprefix("/rest/v1"), body or None, headers)
                response = db.getresponse()
                data = response.read()
                if posting and post_events is not None:
                    result = json.loads(data)
                    post_events.append((response.status, result))
                    if lose_post_response and response.status == 200 and result.get("outcome") == "posted":
                        self.connection.shutdown(socket.SHUT_RDWR)
                        return
                if self.path == VOID_PATH and self.command == "POST" and void_events is not None:
                    void_events.append((response.status, json.loads(data)))
                    if lose_void_response and void_events[-1] == (200, True):
                        self.connection.shutdown(socket.SHUT_RDWR)
                        return
                if self.path == RPC_PATH and self.command == "POST":
                    order = json.loads(body)["p_order_id"]
                    receipt = json.loads(data)
                    seen.append((order, response.status, receipt))
                    # PostgREST ya confirmó la transacción. Se pierde solamente su respuesta.
                    if (response.status == 200 and receipt.get("result") == "created"
                            and (order == fixture_id("navegador-reintento") or (drop_created and drop_created()))):
                        self.connection.shutdown(socket.SHUT_RDWR)
                        return
                self.respond(response.status, data, [(k, v) for k, v in response.getheaders()
                    if k.lower() in {"content-type", "content-range", "content-profile", "preference-applied", "range-unit"}])
            finally:
                db.close()

        do_GET = do_HEAD = do_POST = do_PATCH = do_DELETE = dispatch

    with ThreadingHTTPServer(("127.0.0.1", 0), Gateway) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            yield server.server_port
        finally:
            server.shutdown()
            worker.join(timeout=5)


def stop_tree(process):
    if process.poll() is None:
        subprocess.run(["taskkill.exe", "/PID", str(process.pid), "/T", "/F"],
                       capture_output=True, timeout=15, creationflags=subprocess.CREATE_NO_WINDOW)
        process.wait(timeout=15)


@contextmanager
def restore_generated_types(dist):
    config = ROOT / "tsconfig.json"
    original = config.read_bytes()
    try:
        yield
    finally:
        current = config.read_bytes()
        if current != original:
            value = json.loads(current)
            generated = {f"{dist}/types/**/*.ts", f"{dist}/dev/types/**/*.ts"}
            value["include"] = [item for item in value["include"] if item not in generated]
            check(value == json.loads(original), "tsconfig: solo cambios esperados de Next")
            config.write_bytes(original)


def studio_env(port, dist):
    env = {name: value for name, value in os.environ.items() if name.upper() in {
        "PATH", "PATHEXT", "SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "COMSPEC", "TEMP", "TMP", "USERPROFILE",
        "LOCALAPPDATA", "APPDATA", "PROGRAMFILES", "PROGRAMFILES(X86)", "PLAYWRIGHT_BROWSERS_PATH",
    }}
    return {**env, "NEXT_TELEMETRY_DISABLED": "1", "VERIFY_DIST_DIR": dist,
            "NEXT_PUBLIC_SUPABASE_URL": f"http://127.0.0.1:{port}",
            "NEXT_PUBLIC_SUPABASE_ANON_KEY": "clave-publica-ficticia", "NEXT_PUBLIC_SUPABASE_AUTH_COOKIE": COOKIE}


def run_studio(postgrest_port, lab, sql, identities, mode, posting=False):
    check(not any(f.name != ".env.example" for f in ROOT.glob(".env*")), "worktree sin archivos de entorno")
    node = shutil.which("node")
    check(node is not None, "ejecutable node local")
    cli = ROOT / "node_modules/next/dist/bin/next"
    check(cli.is_file(), "Next instalado en el worktree")
    seen = []
    posting_events = [] if posting else None
    void_events = [] if posting else None
    if posting:
        sql("""insert into journal_entries (id, tenant_id, entry_code, status, source, posted_at) values
          (compras_test.id('navegador-diario-manual'), compras_test.id('tenant'), 'A-2026-0950',
            'asentado', 'manual', now());
          insert into journal_lines (entry_id, account_id, debit, credit) values
          (compras_test.id('navegador-diario-manual'), compras_test.id('costo'), 42, 0),
          (compras_test.id('navegador-diario-manual'), compras_test.id('control-posteo'), 0, 42);""")
    dist = f".next/compras-lab-{mode}"
    with restore_generated_types(dist), gateway(postgrest_port, identities, seen,
                                                post_events=posting_events, defer_first_post=posting,
                                                void_events=void_events) as port:
        with socket.socket() as reservation:
            reservation.bind(("127.0.0.1", 0))
            next_port = reservation.getsockname()[1]
        env = studio_env(port, dist)

        def launch(args, output, child_env=env):
            return subprocess.Popen([node, *map(str, args)], cwd=ROOT, env=child_env,
                                    stdin=subprocess.DEVNULL, stdout=output, stderr=subprocess.STDOUT,
                                    creationflags=subprocess.CREATE_NO_WINDOW)

        def await_exit(process, seconds):
            try:
                return process.wait(timeout=seconds)
            finally:
                stop_tree(process)

        if mode == "build":
            print("BUILD_STUDIO_INICIADO", flush=True)
            with (lab / "studio-build.log").open("w+b") as output:
                result = await_exit(launch([cli, "build"], output), 720)
                output.seek(0)
                print(output.read().decode("utf-8", errors="replace")[-4500:], flush=True)
            check(result == 0, "build aislado de Next")
            print("BUILD_STUDIO_OK", flush=True)

        with (lab / "studio.log").open("w+b") as output:
            server = launch([cli, "start" if mode == "build" else "dev", "-H", "127.0.0.1", "-p", next_port], output)
            try:
                deadline = time.monotonic() + 30
                while True:
                    try:
                        with socket.create_connection(("127.0.0.1", next_port), timeout=1):
                            break
                    except OSError:
                        check(server.poll() is None and time.monotonic() < deadline, "Next escuchando en loopback")
                        time.sleep(0.1)
                child_env = {**env, "E2E_COMPRAS_LAB_URL": f"http://127.0.0.1:{next_port}",
                             "E2E_COMPRAS_LAB_AUTH": json.dumps({key: {"jwt": value, "id": fixture_id(key)}
                                                                for key, value in identities.items()})}
                if posting:
                    child_env["E2E_COMPRAS_LAB_PHASE"] = "causacion"
                check(await_exit(launch([SCRIPT], None, child_env), 250) == 0, "flujo de Studio en Chromium")
            except Exception:
                output.seek(0)
                print(output.read().decode("utf-8", errors="replace")[-4500:])
                raise
            finally:
                stop_tree(server)
                print("NEXT_RETIRADO")

        if posting:
            from causacion_compra_http import snapshot, snapshot_status
            check(len(seen) == len(posting_events) == 1, "Studio recibió una vez y solo reintentó el asiento")
            order, status, result = seen[0]
            check(status == 200 and result["result"] == "created", "Studio confirmó la obligación")
            status, entry = posting_events[0]
            check(status == 200 and entry["outcome"] == "posted" and entry["bill_id"] == result["bill_id"],
                  "recuperación del asiento de la misma CxP")
            parameters = {"p_order_id": order, "p_bill_id": entry["bill_id"]}
            check(void_events == [(200, True)], "Tesorería anula por la RPC de Compras una sola vez")
            check(sql(f"select due_date = issue_date from supplier_bills where id = '{parameters['p_bill_id']}'::uuid") == "t",
                  "el vencimiento omitido en el navegador usa la fecha de emisión")
            check(snapshot(sql, parameters) == {"bills": 1, "headers": 1, "lines": 2, "pointer": entry["entry_id"]}
                  and snapshot_status(sql, parameters) == {"bill": "anulada", "entry": "anulado", "paid": 0},
                  "un asiento original anulado y dos líneas persistidas")
            check(sql("select status from journal_entries where id = compras_test.id('navegador-diario-manual')") == "anulado",
                  "Diario anuló el asiento manual por su contrato vigente")
            print("STUDIO_CAUSACION_DIARIO_Y_ANULACION_EN_TESORERIA_OK", flush=True)
            return

        created, lost, retried, legacy = seen
        check(created[:2] == (fixture_id("navegador"), 200) and created[2]["result"] == "created",
              "la acción de navegador creó por RPC")
        check(lost[:2] == retried[:2] == (fixture_id("navegador-reintento"), 200)
              and lost[2]["result"] == "created" and retried[2] == {**lost[2], "result": "already_linked"},
              "la respuesta perdida recuperó exactamente el mismo recibo")
        check(legacy[:2] == (fixture_id("legada"), 400) and legacy[2]["message"] == "PO_BILL_LEGACY_REVIEW",
              "el navegador mostró el rechazo de legado emitido por la base")
        for order, result in (("navegador", created[2]), ("navegador-reintento", lost[2])):
            one_link(sql, order, result)
            value = rows(postgrest_port, "supplier_bills", "supplier_id", {"id": result["bill_id"]}, identities["contabilidad"])
            check(value == [{"supplier_id": fixture_id("homonimo")}], "vínculo usa el PRV elegido por ID")
        print("STUDIO_NAVEGADOR_Y_VINCULO_UNICO_OK")
