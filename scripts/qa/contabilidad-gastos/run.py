"""Recorrido local de Gastos sobre PostgreSQL 17 nativo y PostgREST 14.17."""

import argparse
import base64
from contextlib import closing, contextmanager
import ctypes
import hashlib
import hmac
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
from threading import Thread
import time
from urllib.parse import parse_qs, urlencode, urlsplit
from uuid import UUID
import zipfile


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
BASE = "884b55288534cfc45f7fbaeafab848bc19821bff"
COOKIE = "sb-gastos-lab-auth-token"
EVIDENCE = ROOT / "outputs/gastos-contabilidad-local"


def require(condition, label):
    if not condition:
        raise RuntimeError(label)


def run(*args, env=None, timeout=90, input_text=None, hide_values=()):
    def without_params(output):
        for value in hide_values:
            for representation in {value, json.dumps(value, ensure_ascii=False)[1:-1]}:
                output = output.replace(representation, "[parámetro local]")
        return output

    try:
        return without_params(subprocess.run(
            list(map(str, args)), cwd=ROOT, env=env, check=True, capture_output=True, input=input_text,
            encoding="utf-8", errors="replace", creationflags=subprocess.CREATE_NO_WINDOW, timeout=timeout,
        ).stdout.strip())
    except subprocess.CalledProcessError as error:
        diagnostics = without_params((error.stdout or "") + (error.stderr or ""))
        if diagnostics:
            print(diagnostics[-5000:], flush=True)
        raise


def child_env():
    allowed = {
        "PATH", "PATHEXT", "SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "COMSPEC", "TEMP", "TMP",
        "USERPROFILE", "LOCALAPPDATA", "APPDATA", "PROGRAMFILES", "PROGRAMFILES(X86)",
        "PLAYWRIGHT_BROWSERS_PATH",
    }
    return {key: value for key, value in os.environ.items() if key.upper() in allowed}


def free_port():
    with socket.socket() as reservation:
        reservation.bind(("127.0.0.1", 0))
        return reservation.getsockname()[1]


@contextmanager
def service(name, argv, lab, env):
    log = lab / (name + ".log")
    with log.open("wb") as output:
        proc = subprocess.Popen(
            list(map(str, argv)), cwd=ROOT, env=env, stdin=subprocess.DEVNULL,
            stdout=output, stderr=subprocess.STDOUT, creationflags=subprocess.CREATE_NO_WINDOW,
        )
        try:
            yield proc
        except Exception:
            print(log.read_bytes().decode("utf-8", errors="replace")[-5000:], flush=True)
            raise
        finally:
            if proc.poll() is None:
                run("taskkill.exe", "/PID", proc.pid, "/T", "/F", timeout=20)
            proc.wait(timeout=20)


def await_port(process, port, label):
    deadline = time.monotonic() + 45
    while process.poll() is None and time.monotonic() < deadline:
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=1):
                return
        except OSError:
            time.sleep(0.15)
    raise RuntimeError(f"{label} no quedó disponible en loopback")


def libpq(bin_dir):
    with os.add_dll_directory(str(bin_dir)):
        dll = ctypes.CDLL(str(bin_dir / "libpq.dll"))
    pointer, string, integer = ctypes.c_void_p, ctypes.c_char_p, ctypes.c_int
    for name, (output, inputs) in {
        "PQconnectdb": (pointer, [string]), "PQstatus": (integer, [pointer]),
        "PQerrorMessage": (string, [pointer]), "PQexec": (pointer, [pointer, string]),
        "PQresultStatus": (integer, [pointer]), "PQresultErrorMessage": (string, [pointer]),
        "PQntuples": (integer, [pointer]), "PQgetvalue": (string, [pointer, integer, integer]),
        "PQclear": (None, [pointer]), "PQfinish": (None, [pointer]),
    }.items():
        function = getattr(dll, name)
        function.restype, function.argtypes = output, inputs
    return dll


@contextmanager
def session(dll, port, database):
    connection = dll.PQconnectdb(
        f"hostaddr=127.0.0.1 port={port} dbname={database} user=postgres "
        "sslmode=disable gssencmode=disable connect_timeout=2".encode()
    )

    def query(sql):
        result = dll.PQexec(connection, sql.encode("utf-8"))
        try:
            if dll.PQresultStatus(result) not in (1, 2):
                raise RuntimeError(dll.PQresultErrorMessage(result).decode(errors="replace"))
            if dll.PQntuples(result):
                return dll.PQgetvalue(result, 0, 0).decode("utf-8")
        finally:
            dll.PQclear(result)

    try:
        require(dll.PQstatus(connection) == 0, dll.PQerrorMessage(connection).decode(errors="replace"))
        yield query
    finally:
        dll.PQfinish(connection)


def replay(query, source):
    rules = (source / "scripts/check-schema-rebuild.mjs").read_text(encoding="utf-8")
    section = rules.split("const LEDGER_ONLY = new Set([", 1)[1].split("]);", 1)[0]
    ledger_only = set(re.findall(r'"([^"]+\.sql)"', section))
    stubs = (source / "supabase/tests/_supabase-platform-stubs.sql").read_text(encoding="utf-8")
    query("SET client_min_messages = warning;\n" + stubs.replace("\\set ON_ERROR_STOP on\n", ""))
    applied = skipped = 0
    for migration in sorted((source / "supabase/migrations").glob("*.sql")):
        if migration.name in ledger_only:
            skipped += 1
            continue
        try:
            query("DISCARD ALL")
            query('SET client_min_messages = warning; SET search_path TO "$user", public, extensions')
            query("BEGIN;\n" + migration.read_text(encoding="utf-8-sig") + "\nCOMMIT;")
        except RuntimeError as error:
            raise RuntimeError(f"Replay interrumpido en {migration.name}: {error}") from None
        applied += 1
    query("DISCARD ALL")
    print(f"REPLAY_OK {applied} migraciones, {skipped} excepciones de solo ledger", flush=True)
    return {"applied": applied, "ledgerOnly": skipped}


def subject_id(subject):
    return str(UUID(bytes=hashlib.md5(("gastos-lab:" + subject).encode()).digest()))


def token(secret, subject):
    def encode(data):
        return base64.urlsafe_b64encode(data).rstrip(b"=")

    claims = {"sub": subject_id(subject), "role": "authenticated", "aud": "authenticated",
              "exp": int(time.time()) + 1200}
    unsigned = encode(b'{"alg":"HS256","typ":"JWT"}') + b"." + encode(json.dumps(claims).encode())
    return (unsigned + b"." + encode(hmac.digest(secret.encode(), unsigned, "sha256"))).decode()


def rest(port, path, jwt):
    with closing(http.client.HTTPConnection("127.0.0.1", port, timeout=12)) as connection:
        connection.request("GET", path, headers={"Authorization": "Bearer " + jwt})
        response = connection.getresponse()
        return response.status, json.loads(response.read())


@contextmanager
def gateway(rest_port, identities, trace):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def response(self, status, body, headers=()):
            self.send_response(status)
            for key, value in headers:
                if key.lower() in {"content-type", "content-range", "range-unit", "content-profile", "preference-applied"}:
                    self.send_header(key, value)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)

        def dispatch(self):
            bearer = self.headers.get("Authorization", "")
            if self.command == "GET" and self.path == "/auth/v1/user":
                for subject, jwt in identities.items():
                    if hmac.compare_digest(bearer, "Bearer " + jwt):
                        user = {"id": subject_id(subject), "aud": "authenticated", "role": "authenticated",
                                "email": subject + "@fixture.invalid", "app_metadata": {}, "user_metadata": {},
                                "created_at": "2026-01-01T00:00:00Z"}
                        trace["auth"][subject] = trace["auth"].get(subject, 0) + 1
                        self.response(200, json.dumps(user).encode(), [("Content-Type", "application/json")])
                        return
                self.response(401, b'{"message":"Sesion ficticia desconocida"}', [("Content-Type", "application/json")])
                return
            if not self.path.startswith("/rest/v1/") or (
                self.command == "POST" and not self.path.startswith("/rest/v1/rpc/")
            ):
                self.response(404, b"")
                return
            conn = http.client.HTTPConnection("127.0.0.1", rest_port, timeout=15)
            headers = {key: value for key, value in self.headers.items() if key.lower() in {
                "authorization", "accept", "accept-profile", "content-profile", "content-type", "range", "range-unit",
                "prefer",
            }}
            # No permitir que una preferencia cambie el rollback local.
            headers = {key: value for key, value in headers.items()
                       if key.lower() != "prefer" or "tx=" not in value.lower()}
            try:
                body = self.rfile.read(int(self.headers.get("Content-Length", "0")))
                conn.request(self.command, self.path.removeprefix("/rest/v1"), body or None, headers)
                response = conn.getresponse()
                data = response.read()
                relation = self.path.split("?", 1)[0].rsplit("/", 1)[1]
                if relation in {"expenses", "journal_entries", "journal_lines", "accounts"}:
                    selection = parse_qs(urlsplit(self.path).query).get("select", [""])[0]
                    trace["rest"].append({"relation": relation, "status": response.status,
                                          "revalidacion_gasto": relation == "expenses" and
                                          "journal_entries!journal_entries_expense_id_fkey(" in selection})
                self.response(response.status, data, response.getheaders())
            finally:
                conn.close()

        do_GET = do_HEAD = do_POST = dispatch

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield server.server_port
        finally:
            server.shutdown()
            thread.join(timeout=5)


def check_http(port, identities, secret):
    relation = "/expenses?" + urlencode({"select": "expense_code", "order": "expense_code"})
    deadline = time.monotonic() + 15
    while True:
        try:
            status, rows_a = rest(port, relation, identities["contabilidad-a"])
            if status != 503:
                break
        except OSError:
            pass
        require(time.monotonic() < deadline, "Caché de PostgREST no disponible")
        time.sleep(0.15)
    require(status == 200 and [r["expense_code"] for r in rows_a] == [
        "EXP-2026-4101", "EXP-2026-41010", "EXP-2026-4103", "EXP-2026-4104", "EXP-2026-4105",
        "EXP-2026-4201", "EXP-2026-42010",
    ], "RLS HTTP: tenant A")
    status, rows_b = rest(port, relation, identities["contabilidad-b"])
    require(status == 200 and rows_b == [{"expense_code": "EXP-2026-5101"}], "RLS HTTP: tenant B")
    journal = "/journal_entries?select=entry_code,status&order=entry_code"
    journal_a = rest(port, journal, identities["contabilidad-a"])
    journal_b = rest(port, journal, identities["contabilidad-b"])
    require(journal_a == (200, [
        {"entry_code": "A-2026-9001", "status": "asentado"},
        {"entry_code": "A-2026-9002", "status": "anulado"},
        {"entry_code": "A-2026-9003", "status": "asentado"},
    ]) and journal_b == (200, []), "RLS HTTP: asientos aislados por tenant")
    lines = "/journal_lines?select=entry_id,debit,credit&order=id"
    lines_a = rest(port, lines, identities["contabilidad-a"])
    lines_b = rest(port, lines, identities["contabilidad-b"])
    require(lines_a[0] == 200 and len(lines_a[1]) == 4 and
            {row["entry_id"] for row in lines_a[1]} ==
            {subject_id("asiento-activo"), subject_id("asiento-anulado")} and
            lines_b == (200, []), "RLS HTTP: líneas aisladas y cabecera incompleta sin líneas")
    wrong_secret = secrets.token_urlsafe(48)
    require(wrong_secret != secret, "Clave independiente para el control negativo")
    forged, _ = rest(port, relation, token(wrong_secret, "contabilidad-a"))
    require(forged == 401, "PostgREST debía rechazar el JWT con firma ajena")
    print("HTTP_RLS_OK A=7 B=1 asientos_A=3 asientos_B=0 lineas_A=4 lineas_B=0 JWT_invalido=401", flush=True)
    return {"expensesA": len(rows_a), "expensesB": len(rows_b),
            "journalA": len(journal_a[1]), "journalB": len(journal_b[1]),
            "linesA": len(lines_a[1]), "linesB": len(lines_b[1]), "incompleteEntry": "A-2026-9003",
            "invalidJwt": forged}


@contextmanager
def generated_types(dist):
    path = ROOT / "tsconfig.json"
    original = path.read_bytes()
    try:
        yield
    finally:
        if path.read_bytes() != original:
            config = json.loads(path.read_bytes())
            generated = {f"{dist}/types/**/*.ts", f"{dist}/dev/types/**/*.ts"}
            config["include"] = [value for value in config["include"] if value not in generated]
            require(config == json.loads(original), "Next modificó tsconfig fuera de las rutas esperadas")
            path.write_bytes(original)


def browser_run(lab, rest_port, identities, node, mode, evidence):
    trace = {"auth": {}, "rest": []}
    next_port = free_port()
    dist = f".next/gastos-contabilidad-{mode}"
    next_cli = ROOT / "node_modules/next/dist/bin/next"
    with generated_types(dist), gateway(rest_port, identities, trace) as port:
        env = {**child_env(), "NEXT_TELEMETRY_DISABLED": "1", "VERIFY_DIST_DIR": dist,
               "NEXT_PUBLIC_SUPABASE_URL": f"http://127.0.0.1:{port}",
               "NEXT_PUBLIC_SUPABASE_ANON_KEY": "anon-ficticia-del-laboratorio",
               "NEXT_PUBLIC_SUPABASE_AUTH_COOKIE": COOKIE}
        if mode == "build":
            print("NEXT_BUILD_INICIADO", flush=True)
            run(node, next_cli, "build", env=env, timeout=720)
            next_args = ["start"]
        else:
            next_args = ["dev", "--webpack"]
        with service("next", [node, next_cli, *next_args, "-H", "127.0.0.1", "-p", next_port], lab, env) as server:
            await_port(server, next_port, "Next")
            params = {
                "studioUrl": f"http://127.0.0.1:{next_port}",
                "apiUrl": env["NEXT_PUBLIC_SUPABASE_URL"],
                "directory": str(evidence),
                "cookieName": COOKIE,
                "identities": {subject: {"jwt": jwt, "id": subject_id(subject)}
                               for subject, jwt in identities.items()},
            }
            private_values = (params["studioUrl"], params["apiUrl"], params["directory"], params["cookieName"],
                              *(value for identity in params["identities"].values() for value in identity.values()))
            print(run(node, HERE / "browser.mjs", env=child_env(), input_text=json.dumps(params),
                      hide_values=private_values, timeout=300), flush=True)
    require(set(trace["auth"]) == set(identities), "Auth ficticio para los dos sujetos")
    require({row["relation"] for row in trace["rest"] if row["status"] in (200, 206)}
            >= {"expenses", "journal_entries", "journal_lines", "accounts"},
            "La interfaz leyó gastos, asientos, líneas y cuentas desde PostgREST")
    require(any(row["revalidacion_gasto"] and row["status"] in (200, 206) for row in trace["rest"]),
            "La interfaz releyó gasto y cabecera juntos desde PostgREST")
    return {**json.loads((evidence / "chromium.json").read_text(encoding="utf-8")), "gateway": trace}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--pg-root", type=Path, required=True)
    cli.add_argument("--postgrest-bin", type=Path, required=True)
    cli.add_argument("--studio", choices=("dev", "build"), default="dev")
    args = cli.parse_args()
    pg_root = args.pg_root.resolve(strict=True)
    postgrest = args.postgrest_bin.resolve(strict=True)
    node = shutil.which("node")
    require(node, "Next requiere Node y las dependencias del worktree")
    require((ROOT / "node_modules/next/dist/bin/next").exists(), "Instala las dependencias del worktree")
    require(all(p.name == ".env.example" for p in ROOT.glob(".env*")), "Worktree con entorno adicional")
    require(run("git", "merge-base", "HEAD", BASE) == BASE, "La base indicada no es ancestro")
    pg_version = run(pg_root / "bin/postgres.exe", "--version")
    require("PostgreSQL) 17." in pg_version, "El laboratorio requiere PostgreSQL 17 nativo")
    for extension in ("pgcrypto", "uuid-ossp"):
        require((pg_root / "share/extension" / f"{extension}.control").is_file(),
                f"La distribución de PostgreSQL no incluye {extension}")
    env = child_env()
    env["PATH"] = str(pg_root / "bin") + os.pathsep + env["PATH"]
    rest_version = run(postgrest, "--version", env=env)
    require(rest_version.split()[:2] == ["PostgREST", "14.17"], "El laboratorio requiere PostgREST 14.17")
    print(pg_version, rest_version, flush=True)
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    output = Path(tempfile.mkdtemp(prefix="corrida-", dir=EVIDENCE))

    # No heredar configuración libpq. Los parámetros se fijan al clúster recién iniciado.
    for key in list(os.environ):
        if key.upper().startswith("PG"):
            del os.environ[key]
    temp = Path(tempfile.gettempdir()).resolve()
    lab = Path(tempfile.mkdtemp(prefix="dtd-gastos-real-", dir=temp)).resolve()
    require(lab.parent == temp and lab.name.startswith("dtd-gastos-real-"), "Temporal inesperado")
    try:
        archive = lab / "schema.zip"
        run("git", "archive", "--format=zip", "--output", archive, BASE, "supabase/migrations",
            "supabase/tests/_supabase-platform-stubs.sql", "scripts/check-schema-rebuild.mjs")
        with zipfile.ZipFile(archive) as files:
            files.extractall(lab / "schema")
        pg = lab / "pg"
        for name in ("bin", "lib", "share"):
            shutil.copytree(pg_root / name, pg / name)
        extensions = pg / "share/extension"
        for name in ("supabase_vault", "pg_net", "pgsodium", "pg_cron", "http"):
            control = extensions / f"{name}.control"
            if not control.exists():
                control.write_text("default_version = '1.0'\nrelocatable = true\n", encoding="ascii")
                (extensions / f"{name}--1.0.sql").write_text("-- Stub de plataforma local\n", encoding="ascii")
        data = lab / "data"
        empty_pass = lab / "pgpass"
        empty_pass.touch()
        os.environ["PGPASSFILE"] = str(empty_pass)
        run(pg / "bin/initdb.exe", "-D", data, "-U", "postgres", "-A", "trust", "--no-locale", "-E", "UTF8",
            env=env, timeout=120)
        hba = data / "pg_hba.conf"
        hba.write_text("host gastos_lab authenticator 127.0.0.1/32 scram-sha-256\n"
                       + hba.read_text(encoding="utf-8"), encoding="utf-8")
        pg_port = free_port()
        dll = libpq(pg_root / "bin")
        with service("postgres", [pg / "bin/postgres.exe", "-D", data, "-h", "127.0.0.1", "-p", pg_port,
                                   "-c", "fsync=off", "-c", "wal_level=logical"], lab, env) as db:
            try:
                await_port(db, pg_port, "PostgreSQL")
                with session(dll, pg_port, "postgres") as query:
                    require(Path(query("SHOW data_directory")).resolve() == data, "No es el clúster del laboratorio")
                    query("CREATE DATABASE gastos_lab")
                password, secret = secrets.token_hex(32), secrets.token_urlsafe(48)
                with session(dll, pg_port, "gastos_lab") as query:
                    schema = replay(query, lab / "schema")
                    query((HERE / "fixture.sql").read_text(encoding="utf-8"))
                    query(f"ALTER ROLE authenticator LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS PASSWORD '{password}'; "
                          "GRANT anon, authenticated TO authenticator")
                rest_port = free_port()
                rest_env = {**env, "PGRST_SERVER_HOST": "127.0.0.1", "PGRST_SERVER_PORT": str(rest_port),
                            "PGRST_DB_URI": f"postgresql://authenticator:{password}@127.0.0.1:{pg_port}/gastos_lab?sslmode=disable",
                            "PGRST_DB_ANON_ROLE": "anon", "PGRST_DB_SCHEMAS": "public", "PGRST_DB_TX_END": "rollback",
                            "PGRST_JWT_SECRET": secret, "PGRST_LOG_LEVEL": "warn"}
                identities = {subject: token(secret, subject) for subject in ("contabilidad-a", "contabilidad-b")}
                with service("postgrest", [postgrest], lab, rest_env) as api:
                    await_port(api, rest_port, "PostgREST")
                    http = check_http(rest_port, identities, secret)
                    chromium = browser_run(lab, rest_port, identities, node, args.studio, output)
                evidence = {"source": BASE, "head": run("git", "rev-parse", "HEAD"), "schema": schema,
                            "postgres": pg_version, "postgrest": rest_version, "auth": "simulado GET /auth/v1/user",
                            "studioMode": args.studio, "http": http, "browser": chromium}
            finally:
                if db.poll() is None:
                    run(pg / "bin/pg_ctl.exe", "-D", data, "-m", "fast", "-w", "-t", 20, "stop", env=env)
                    db.wait(timeout=20)
        (output / "resultado.json").write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf-8")
        print("EVIDENCIA " + (output / "resultado.json").relative_to(ROOT).as_posix(), flush=True)
    finally:
        require(lab.resolve() == lab and lab.parent == temp and lab.name.startswith("dtd-gastos-real-"),
                "Se conserva un temporal cuya ruta cambió")
        shutil.rmtree(lab)
        print("CLUSTER_Y_PROCESOS_RETIRADOS", flush=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="backslashreplace")
    main()
