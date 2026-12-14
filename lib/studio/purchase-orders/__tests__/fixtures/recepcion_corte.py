"""Ensayo local de convivencia, cierre de ingreso, drenaje y activación de Compras."""

from contextlib import contextmanager
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import select
import shutil
import socket
import subprocess
from threading import Condition, Event, Thread
import time
import zipfile

from recepcion_postgrest import RPC, check, fixture_id, request
from recepcion_studio import ROOT, SCRIPT, gateway, restore_generated_types, stop_tree, studio_env


BASE = "884b55288534cfc45f7fbaeafab848bc19821bff"
FIXTURES = Path(__file__).resolve().parent
ROUTE = "/studio/ordenes-compra"


@contextmanager
def old_ingress(upstream):
    gate = Condition()
    state = {"paused": False, "active": 0, "request": None}

    class Ingress(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def relay_hmr(self):
            # Solo el canal de Next dev. Las acciones de negocio siguen en relay().
            self.close_connection = True
            headers = "".join(f"{name}: {value}\r\n" for name, value in self.headers.items())
            upgrade = f"{self.requestline}\r\n{headers}\r\n".encode("iso-8859-1")
            try:
                with socket.create_connection(("127.0.0.1", upstream), timeout=5) as target:
                    target.sendall(upgrade)
                    deadline = time.monotonic() + 150
                    peers = {self.connection: target, target: self.connection}
                    while time.monotonic() < deadline:
                        readable, _, _ = select.select(peers, [], [], 1)
                        for peer in readable:
                            data = peer.recv(64 * 1024)
                            if not data:
                                return
                            peers[peer].sendall(data)
            except (ConnectionError, TimeoutError):
                return

        def relay(self):
            if self.path.partition("?")[0] == "/_next/hmr" and self.headers.get("Upgrade", "").lower() == "websocket":
                self.relay_hmr()
                return
            write = self.command == "POST"
            body = self.rfile.read(int(self.headers.get("Content-Length", "0")))
            headers = {k: v for k, v in self.headers.items()
                       if k.lower() not in ("connection", "accept-encoding", "transfer-encoding")}
            if write:
                with gate:
                    if state["paused"]:
                        self.send_response(503)
                        self.send_header("Content-Length", "0")
                        self.end_headers()
                        return
                    state["active"] += 1
                    state["request"] = (self.path, headers, body)
            destination = http.client.HTTPConnection("127.0.0.1", upstream, timeout=120)
            try:
                destination.request(self.command, self.path, body if write else None, headers)
                response = destination.getresponse()
                data = response.read()
                self.send_response(response.status)
                for key, value in response.getheaders():
                    if key.lower() not in ("content-length", "transfer-encoding", "connection"):
                        self.send_header(key, value)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            finally:
                destination.close()
                if write:
                    with gate:
                        state["active"] -= 1
                        gate.notify_all()

        do_GET = do_HEAD = do_POST = relay

    with ThreadingHTTPServer(("127.0.0.1", 0), Ingress) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()

        def fence():
            with gate:
                check(state["active"] == 1 and state["request"] is not None, "una acción anterior admitida")
                state["paused"] = True

        def reject_replay():
            path, headers, body = state["request"]
            check(path.startswith(ROUTE) and any(key.lower() == "next-action" for key in headers),
                  "el reintento usa la solicitud de Server Action anterior")
            probe = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=5)
            try:
                probe.request("POST", path, body, headers)
                response = probe.getresponse()
                response.read()
                check(response.status == 503, "el ingreso no vuelve a admitir la acción anterior")
            finally:
                probe.close()

        def drain():
            with gate:
                check(gate.wait_for(lambda: state["active"] == 0, timeout=35), "drenaje de solicitudes admitidas")

        try:
            yield server.server_port, fence, reject_replay, drain
        finally:
            server.shutdown()
            worker.join(timeout=5)


@contextmanager
def next_dev(root, lab, env, name):
    with socket.socket() as reservation:
        reservation.bind(("127.0.0.1", 0))
        port = reservation.getsockname()[1]
    args = [shutil.which("node"), str(root / "node_modules/next/dist/bin/next"), "dev",
            "-H", "127.0.0.1", "-p", str(port)]
    with (lab / f"studio-{name}.log").open("w+b") as output:
        server = subprocess.Popen(args, cwd=root, env=env, stdin=subprocess.DEVNULL,
                                  stdout=output, stderr=subprocess.STDOUT, creationflags=subprocess.CREATE_NO_WINDOW)
        try:
            deadline = time.monotonic() + 30
            while True:
                try:
                    with socket.create_connection(("127.0.0.1", port), timeout=1):
                        break
                except OSError:
                    check(server.poll() is None and time.monotonic() < deadline, "Next dev disponible")
                    time.sleep(0.1)
            yield port
        except Exception:
            output.seek(0)
            print(output.read().decode("utf-8", errors="replace")[-3500:])
            raise
        finally:
            stop_tree(server)


def browser(env, jwt, port, phase):
    session = {"contabilidad": {"jwt": jwt, "id": fixture_id("contabilidad")}}
    return subprocess.Popen([shutil.which("node"), str(SCRIPT)], cwd=ROOT, env={
        **env, "E2E_COMPRAS_LAB_URL": f"http://127.0.0.1:{port}", "E2E_COMPRAS_LAB_AUTH": json.dumps(session),
        "E2E_COMPRAS_LAB_PHASE": phase,
    }, stdin=subprocess.DEVNULL, creationflags=subprocess.CREATE_NO_WINDOW)


def read_state(sql):
    return json.loads(sql("""select json_build_object(
      'default', (select pg_get_expr(d.adbin, d.adrelid) from pg_attrdef d join pg_attribute a
        on a.attrelid = d.adrelid and a.attnum = d.adnum
        where d.adrelid = 'public.purchase_orders'::regclass and a.attname = 'bill_origin_ready'),
      'rpc', has_function_privilege('authenticated',
        'public.receive_purchase_order_and_create_bill(uuid,uuid,uuid,date)', 'EXECUTE'))"""))


def expect_owner_rejection(sql, command, reason):
    try:
        sql(command)
    except RuntimeError as error:
        sql("ROLLBACK; RESET ROLE")
        check(reason in str(error), "rechazo exacto de transición")
    else:
        raise RuntimeError("Se aceptó una transición que estaba prohibida")


def run_transition(postgrest_port, lab, sql, jwt, service_jwt):
    check(not any(f.name != ".env.example" for f in ROOT.glob(".env*")), "sin archivos de entorno privados")
    dist = ".next/compras-lab-corte"
    old = lab / "web-anterior"
    archive = lab / "web-anterior.zip"
    subprocess.run(["git", "archive", "--format=zip", "--output", str(archive), BASE], cwd=ROOT,
                   timeout=90, check=True, creationflags=subprocess.CREATE_NO_WINDOW)
    with zipfile.ZipFile(archive) as content:
        content.extractall(old)
    check(not any(f.name != ".env.example" for f in old.glob(".env*")), "archivo anterior sin secretos de entorno")
    pause = (FIXTURES / "recepcion-corte-pausar.sql").read_text(encoding="utf-8")
    activate = (FIXTURES / "recepcion-corte-activar.sql").read_text(encoding="utf-8")
    check(read_state(sql) == {"default": "false", "rpc": True}, "instalación compatible, default false")
    posting_catalog = json.loads(sql("""select json_build_object(
      'indices_unicos_bill_id', (select count(*) from pg_index i join pg_attribute a
        on a.attrelid = i.indrelid and a.attname = 'bill_id' and a.attnum = any(i.indkey)
        where i.indrelid = 'public.journal_entries'::regclass and i.indisunique),
      'fk_journal_entry_id', exists(select 1 from pg_constraint c join pg_attribute a
        on a.attrelid = c.conrelid and a.attname = 'journal_entry_id' and a.attnum = any(c.conkey)
        where c.conrelid = 'public.supplier_bills'::regclass
          and c.confrelid = 'public.journal_entries'::regclass and c.contype = 'f'))"""))
    check(posting_catalog == {"indices_unicos_bill_id": 0, "fk_journal_entry_id": True},
          "el catálogo tiene FK del puntero y carece de unicidad de asiento por bill_id")
    print("CATALOGO_CAUSACION_BASE " + json.dumps(posting_catalog), flush=True)
    expect_owner_rejection(sql, activate, "PO_BILL_ACTIVATION_REQUIRES_PAUSE")
    expect_owner_rejection(sql, "BEGIN; SET LOCAL ROLE authenticated; "
                           "ALTER TABLE public.purchase_orders ALTER COLUMN bill_origin_ready SET DEFAULT true; COMMIT;",
                           "must be owner of table purchase_orders")

    sql("""insert into public.accounts (id, tenant_id, code, name, type, is_postable)
      values (compras_test.id('control-cxp'), compras_test.id('tenant'), '2.1.1', 'Control CxP ficticio', 'P', true);
      insert into public.purchase_orders (id, tenant_id, purchase_order_code, supplier_name, status, total_cost_usd)
      values (compras_test.id('corte-anterior'), compras_test.id('tenant'), 'CA9031', 'Proveedor sintético', 'confirmada', 42),
             (compras_test.id('corte-backlog'), compras_test.id('tenant'), 'CA9032', 'Proveedor backlog ficticio', 'recibida', 42);""")

    admitted, release = Event(), Event()
    phase = {"lost": False}
    seen = []

    def before_write(path, data):
        items = data if isinstance(data, list) else [data]
        if path.startswith("/rest/v1/supplier_bills") and any(
            isinstance(item, dict) and item.get("reference") == "CA9031" for item in items
        ):
            admitted.set()
            check(release.wait(30), "liberar recepción anterior admitida")

    def lose_once():
        if phase["lost"]:
            return False
        phase["lost"] = True
        return True

    with restore_generated_types(dist), gateway(postgrest_port, {"contabilidad": jwt}, seen,
                                                before_write, lose_once) as port:
        env = studio_env(port, dist)
        ready = subprocess.run([shutil.which("pnpm"), "install", "--offline", "--frozen-lockfile"], cwd=old,
                               env=env, timeout=150, capture_output=True, creationflags=subprocess.CREATE_NO_WINDOW)
        if ready.returncode:
            print(ready.stderr.decode("utf-8", errors="replace")[-2200:])
        check(ready.returncode == 0, "dependencias de Studio anterior desde almacén local")
        old_env = {**env, "SUPABASE_SERVICE_ROLE_KEY": service_jwt}
        with next_dev(old, lab, old_env, "anterior") as old_port:
            with old_ingress(old_port) as (ingress, fence, reject_replay, drain):
                client = browser(env, jwt, ingress, "anterior")
                try:
                    deadline = time.monotonic() + 105
                    while not admitted.wait(0.2):
                        check(client.poll() is None and time.monotonic() < deadline,
                              "la acción anterior llegó al alta de CxP")
                    check(sql("""select status = 'recibida' and bill_id is null and not bill_origin_ready
                      from purchase_orders where id = compras_test.id('corte-anterior')""") == "t",
                          "la versión anterior marcó recibida antes de la CxP")
                    fence()
                    reject_replay()
                    sql(pause)
                    check(read_state(sql) == {"default": "false", "rpc": False}, "ventana en pausa")
                    release.set()
                    check(client.wait(timeout=40) == 0, "recepción anterior admitida terminó")
                    drain()
                    reject_replay()
                finally:
                    release.set()
                    stop_tree(client)
        try:
            socket.create_connection(("127.0.0.1", old_port), timeout=1).close()
        except OSError:
            pass
        else:
            raise RuntimeError("El origin web anterior sigue escuchando después del retiro")

        check(sql("""select count(*) = 1 from purchase_orders o
          join supplier_bills b on b.id = o.bill_id and b.tenant_id = o.tenant_id
          join journal_entries j on j.bill_id = b.id and b.journal_entry_id = j.id and j.tenant_id = b.tenant_id
          where o.id = compras_test.id('corte-anterior') and o.status = 'facturada' and not o.bill_origin_ready
            and b.purchase_order_id is null and j.status = 'asentado' and j.source = 'supplier_bill'
            and (select count(*) = 2 and sum(debit) = 42 and sum(credit) = 42 from journal_lines l where l.entry_id = j.id)
            and exists(select 1 from journal_lines l where l.entry_id = j.id and l.account_id = compras_test.id('costo') and debit = 42)
            and exists(select 1 from journal_lines l where l.entry_id = j.id and l.account_id = compras_test.id('control-cxp') and credit = 42)
            and (select count(*) = 1 from journal_entries j2 where j2.bill_id = b.id and j2.source = 'supplier_bill' and j2.deleted_at is null)
            and (select count(*) = 1 from supplier_bills b2 where b2.tenant_id = o.tenant_id and b2.reference = 'CA9031')
        """) == "t", "versión anterior creó CxP, posteó DR costo/CR control y enlazó una vez")
        print("ANTERIOR_POSTEO_Y_ENLACE_DRENADOS_INGRESO_503_ORIGIN_RETIRADO", flush=True)

        sql(activate)
        check(read_state(sql) == {"default": "true", "rpc": True}, "default true habilitado por dueño")
        sql("NOTIFY pgrst, 'reload schema'")
        backlog = {"p_order_id": fixture_id("corte-backlog"), "p_supplier_id": fixture_id("homonimo"),
                   "p_expense_account_id": fixture_id("costo"), "p_due_date": None}
        status, body = request(postgrest_port, "POST", RPC, jwt, backlog)
        check(status == 400 and body.get("message") == "PO_BILL_LEGACY_REVIEW", "backlog en revisión tras activar")
        with next_dev(ROOT, lab, env, "nuevo") as new_port:
            client = browser(env, jwt, new_port, "nuevo")
            try:
                check(client.wait(timeout=180) == 0, "Studio nuevo creó, confirmó y recibió por su ruta normal")
            finally:
                stop_tree(client)

        check(len(seen) == 2, "solo creación y repetición de la recepción nueva")
        order, status, first = seen[0]
        check(status == 200 and first["result"] == "created"
              and seen[1] == (order, 200, {**first, "result": "already_linked"}),
              "mismo recibo tras perder la respuesta confirmada")
        check(sql(f"""select count(*) = 1 from purchase_orders o join supplier_bills b
          on b.id = o.bill_id and b.tenant_id = o.tenant_id and b.purchase_order_id = o.id
          where o.id = '{order}'::uuid and o.bill_origin_ready and o.status = 'facturada'
          and o.supplier_name = 'Proveedor de corte ficticio' and b.supplier_id = compras_test.id('homonimo')
          and b.journal_entry_id is null
          and not exists(select 1 from journal_entries j where j.bill_id = b.id and j.source = 'supplier_bill')
          and (select count(*) = 1 from purchase_order_items i where i.purchase_order_id = o.id)
          and (select count(*) = 1 from supplier_bills x where x.purchase_order_id = o.id)""") == "t",
              "alta normal posterior elegible y una sola CxP")

        check(sql("""select not bill_origin_ready and bill_id is null from purchase_orders
          where id = compras_test.id('corte-backlog')""") == "t", "la activación no promovió el backlog")
        sql(pause)
        check(read_state(sql) == {"default": "false", "rpc": False}, "pausa posterior al fallo")
        params = {"p_order_id": order, "p_supplier_id": fixture_id("homonimo"),
                  "p_expense_account_id": fixture_id("costo"), "p_due_date": None}
        denied, _ = request(postgrest_port, "POST", RPC, jwt, params)
        check(denied in (403, 404), "pausa impide RPC incluso para orden elegible")
        sql(activate)
        check(request(postgrest_port, "POST", RPC, jwt, params) == (200, {**first, "result": "already_linked"}),
              "reanudación devuelve el mismo vínculo")
        sql(pause)
        check(read_state(sql) == {"default": "false", "rpc": False}, "el laboratorio cierra en pausa")
        print("ALTA_NORMAL_ELEGIBLE_CXP_UNICA_PAUSA_Y_REANUDACION_OK", flush=True)
