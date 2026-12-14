"""Replay local de DTD Cargo y contrato de Compras con PostgreSQL 17/libpq de Windows."""

import argparse
from contextlib import contextmanager
import ctypes as C
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import zipfile


FIXTURES = Path(__file__).resolve().parent
ROOT = FIXTURES.parents[4]
MIGRATION = ROOT / "supabase/migrations/0577_recepcion_compra_cxp_atomica.sql"
POSTING_MIGRATION = ROOT / "supabase/migrations/0579_causacion_anulacion_compra_cxp.sql"


def run(*args, timeout=50):
    return subprocess.run(
        [str(arg) for arg in args],
        cwd=ROOT,
        check=True,
        capture_output=True,
        text=True,
        encoding="utf-8",
        creationflags=subprocess.CREATE_NO_WINDOW,
        timeout=timeout,
    ).stdout


def load_libpq(bin_dir):
    with os.add_dll_directory(str(bin_dir)):
        lib = C.CDLL(str(bin_dir / "libpq.dll"))
    pointer, string, integer = C.c_void_p, C.c_char_p, C.c_int
    signatures = {
        "PQconnectdb": (pointer, [string]),
        "PQstatus": (integer, [pointer]),
        "PQerrorMessage": (string, [pointer]),
        "PQexec": (pointer, [pointer, string]),
        "PQresultStatus": (integer, [pointer]),
        "PQresultErrorMessage": (string, [pointer]),
        "PQntuples": (integer, [pointer]),
        "PQgetvalue": (string, [pointer, integer, integer]),
        "PQclear": (None, [pointer]),
        "PQfinish": (None, [pointer]),
    }
    for name, (result, arguments) in signatures.items():
        function = getattr(lib, name)
        function.restype, function.argtypes = result, arguments
    return lib


def connect(lib, port, dbname):
    connection = lib.PQconnectdb(
        f"hostaddr=127.0.0.1 port={port} dbname={dbname} user=postgres "
        "connect_timeout=2 sslmode=disable gssencmode=disable".encode()
    )
    if lib.PQstatus(connection):
        message = lib.PQerrorMessage(connection).decode(errors="replace")
        lib.PQfinish(connection)
        raise RuntimeError(message)
    return connection


def query(lib, connection, sql):
    result = lib.PQexec(connection, sql.encode("utf-8"))
    try:
        if lib.PQresultStatus(result) not in (1, 2):
            raise RuntimeError(lib.PQresultErrorMessage(result).decode(errors="replace"))
        if lib.PQntuples(result):
            return lib.PQgetvalue(result, 0, 0).decode("utf-8")
    finally:
        lib.PQclear(result)


def replay(lib, connection, source):
    rules = (source / "scripts/check-schema-rebuild.mjs").read_text(encoding="utf-8")
    ledger_list = rules.split("const LEDGER_ONLY = new Set([", 1)[1].split("]);", 1)[0]
    ledger_only = set(re.findall(r'"([^"]+\.sql)"', ledger_list))
    platform = source / "supabase/tests/_supabase-platform-stubs.sql"
    stubs = platform.read_text(encoding="utf-8").replace("\\set ON_ERROR_STOP on\n", "")
    query(lib, connection, "SET client_min_messages = warning; " + stubs)
    files = sorted((source / "supabase/migrations").glob("*.sql"))
    count = 0
    for file in files:
        if file.name in ledger_only:
            continue
        try:
            query(lib, connection, "DISCARD ALL")
            query(lib, connection, 'SET client_min_messages = warning; SET search_path TO "$user", public, extensions')
            query(lib, connection, "BEGIN;\n" + file.read_text(encoding="utf-8-sig") + "\nCOMMIT;")
        except RuntimeError as error:
            raise RuntimeError(f"Replay interrumpido en {file.name}, tras {count} archivos: {error}") from None
        count += 1
    print(f"REPLAY_OK {count} archivos y {len(ledger_only)} excepciones de ledger canónicas")
    query(lib, connection, "DISCARD ALL")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--pg-root", type=Path, required=True, help="Distribución local con bin, lib y share")
    cli.add_argument("--ref", default="origin/main", help="Ref Git local que se va a reconstruir")
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--solo-reconstruccion", action="store_true")
    mode.add_argument("--postgrest-bin", type=Path, help="Ejecutable de PostgREST para el contrato HTTP")
    mode.add_argument("--volumen-ordenes", type=int, help="Cantidad de órdenes ficticias para medir el DDL")
    cli.add_argument("--postgrest-libpq-bin", type=Path, help="Directorio de DLL para PostgREST; por defecto usa pg-root/bin")
    cli.add_argument("--studio", choices=("build", "dev", "corte"), help="Navegador local o corte entre versiones de Studio")
    cli.add_argument("--causacion", action="store_true", help="Instala la 0579 solo en la base ficticia del ensayo HTTP")
    args = cli.parse_args()
    if (args.postgrest_libpq_bin or args.studio or args.causacion) and not args.postgrest_bin:
        cli.error("--postgrest-libpq-bin, --studio y --causacion requieren --postgrest-bin")
    if args.causacion and args.studio == "corte":
        cli.error("El corte previo ensaya la recepción sin el candidato de causación")
    if args.volumen_ordenes is not None and not 1000 <= args.volumen_ordenes <= 250000:
        cli.error("--volumen-ordenes admite entre 1000 y 250000 órdenes por corrida")
    sha = run("git", "rev-parse", "--verify", "--end-of-options", args.ref + "^{commit}").strip()
    print(f"FUENTE {sha}")

    temp = Path(tempfile.gettempdir()).resolve()
    lab = Path(tempfile.mkdtemp(prefix="dtd-compras-real-", dir=temp)).resolve()
    if lab.parent != temp or not lab.name.startswith("dtd-compras-real-"):
        raise RuntimeError("El directorio del laboratorio no está bajo el temporal previsto")
    data, log = lab / "data", lab / "postgres.log"
    server = None
    try:
        archive = lab / "fuente.zip"
        run("git", "archive", "--format=zip", "--output", archive, sha, "supabase/migrations",
            "supabase/tests/_supabase-platform-stubs.sql", "scripts/check-schema-rebuild.mjs")
        with zipfile.ZipFile(archive) as sources:
            sources.extractall(lab / "fuente")
        # Misma adaptación postgres:17 del gate, solo sobre una copia desechable.
        pg = lab / "pg"
        for directory in ("bin", "lib", "share"):
            shutil.copytree(args.pg_root / directory, pg / directory)
        for name in ("supabase_vault", "pg_net", "pgsodium", "pg_cron", "http"):
            extension = pg / "share/extension"
            if not (extension / f"{name}.control").exists():
                (extension / f"{name}.control").write_text(
                    "default_version = '1.0'\ncomment = 'stub'\nrelocatable = true\n", encoding="ascii")
                (extension / f"{name}--1.0.sql").write_text("-- stub de plataforma\n", encoding="utf-8")

        for name in list(os.environ):
            if name.upper().startswith("PG"):
                del os.environ[name]
        (lab / "empty-pgpass").touch()
        os.environ["PGPASSFILE"] = str(lab / "empty-pgpass")
        # Cargar la DLL original permite retirar sin locks la copia desechable.
        lib = load_libpq(args.pg_root / "bin")
        with socket.socket() as reservation:
            reservation.bind(("127.0.0.1", 0))
            port = reservation.getsockname()[1]
        run(pg / "bin/initdb.exe", "-D", data, "-U", "postgres", "-A", "trust", "--no-locale", "-E", "UTF8",
            timeout=120)
        if args.postgrest_bin:
            hba = data / "pg_hba.conf"
            hba.write_text(
                "host dtd_compras_lab authenticator 127.0.0.1/32 scram-sha-256\n"
                + hba.read_text(encoding="utf-8"),
                encoding="utf-8",
            )
        with log.open("wb") as output:
            server = subprocess.Popen(
                [str(pg / "bin/postgres.exe"), "-D", str(data), "-h", "127.0.0.1", "-p", str(port),
                 "-c", "fsync=off", "-c", "wal_level=logical"],
                stdin=subprocess.DEVNULL, stdout=output, stderr=subprocess.STDOUT,
                creationflags=subprocess.CREATE_NO_WINDOW,
            )
        deadline = time.monotonic() + 15
        while True:
            try:
                connection = connect(lib, port, "postgres")
                break
            except RuntimeError:
                if server.poll() is not None or time.monotonic() >= deadline:
                    raise
                time.sleep(0.15)
        try:
            if Path(query(lib, connection, "SHOW data_directory")).resolve() != data.resolve():
                raise RuntimeError("La conexión no llegó al clúster efímero recién iniciado")
            print(query(lib, connection, "SELECT version()"))
            query(lib, connection, "CREATE DATABASE dtd_compras_lab")
        finally:
            lib.PQfinish(connection)
        connection = connect(lib, port, "dtd_compras_lab")
        try:
            replay(lib, connection, lab / "fuente")
            fixtures = [
                "recepcion-real-compatibilidad.sql",
                "recepcion-real-carreras.sql",
            ]

            def sql(statement):
                return query(lib, connection, statement)

            @contextmanager
            def open_session():
                separate = connect(lib, port, "dtd_compras_lab")
                try:
                    yield lambda statement: query(lib, separate, statement)
                finally:
                    lib.PQfinish(separate)

            def install_fixtures():
                sql((FIXTURES / "recepcion-real-preinstalacion.sql").read_text(encoding="utf-8"))
                ddl = MIGRATION.read_text(encoding="utf-8")
                migration = "BEGIN;\n" + ddl + "\nCOMMIT;"
                snapshot = """select json_build_array(c.relacl, c.relfilenode,
                  to_regprocedure('public.receive_purchase_order_and_create_bill(uuid,uuid,uuid,date)'))
                  from pg_class c where c.oid = 'public.purchase_orders'::regclass"""
                original = sql(snapshot)

                def rejects_installation(statement, reason):
                    try:
                        sql(statement)
                    except RuntimeError as error:
                        sql("ROLLBACK")
                        if reason not in str(error):
                            raise
                    else:
                        raise RuntimeError(f"La instalación debía abortar con {reason}")
                    if sql(snapshot) != original:
                        raise RuntimeError("La instalación fallida dejó cambios parciales")

                with open_session() as blocker:
                    blocker("BEGIN; LOCK public.purchase_orders IN ACCESS SHARE MODE;")
                    try:
                        rejects_installation(migration, "lock timeout")
                    finally:
                        blocker("ROLLBACK")
                print("LOCK_TIMEOUT_Y_ROLLBACK_DDL_OK")
                rejects_installation("BEGIN; GRANT UPDATE ON public.purchase_orders TO PUBLIC;\n"
                                     + ddl + "\nCOMMIT;", "PO_BILL_INSTALL_UNEXPECTED_ACL")
                print("ACL_HEREDADA_Y_ROLLBACK_DDL_OK")
                print(f"MIGRACION {MIGRATION.name}")
                sql(migration)
                for name in fixtures:
                    print(f"FIXTURE {name}")
                    sql((FIXTURES / name).read_text(encoding="utf-8"))
                if args.causacion:
                    from causacion_compra_http import prove_unprotected_before_0579

                    prove_unprotected_before_0579(open_session)
                    acl_probe = """select jsonb_build_object(
                      'tables', (select jsonb_agg(jsonb_build_array(c.relname, c.relacl) order by c.relname)
                        from pg_class c where c.oid in ('public.supplier_bills'::regclass,
                          'public.journal_entries'::regclass, 'public.journal_lines'::regclass, 'public.accounts'::regclass)),
                      'legacy_rpc', (select jsonb_agg(jsonb_build_array(p.proname, p.proowner, p.proacl,
                        p.prosecdef, p.provolatile, p.proconfig) order by p.proname)
                        from pg_proc p where p.oid in ('public.void_journal_entry_with_audit_reason(uuid,text)'::regprocedure,
                          'public.anular_asiento_en_cierre(uuid,text,text)'::regprocedure,
                          'public.void_supplier_bill_with_audit_reason(uuid,text)'::regprocedure)))"""
                    before = sql(acl_probe)
                    print(f"MIGRACION {POSTING_MIGRATION.name}")
                    sql("BEGIN;\n" + POSTING_MIGRATION.read_text(encoding="utf-8") + "\nCOMMIT;")
                    if sql(acl_probe) != before:
                        raise RuntimeError("0579 cambió ACL o configuración de las entradas vigentes")
                    print("0579_ACL_DE_TABLAS_Y_RPC_VIGENTES_INTACTAS")

            if args.volumen_ordenes is not None:
                sys.dont_write_bytecode = True
                from recepcion_volumen import measure

                sql((FIXTURES / "recepcion-real-preinstalacion.sql").read_text(encoding="utf-8"))
                migration = "BEGIN;\n" + MIGRATION.read_text(encoding="utf-8") + "\nCOMMIT;"
                measure(args.volumen_ordenes, sql, open_session, migration)
            elif args.postgrest_bin:
                sys.dont_write_bytecode = True
                from recepcion_postgrest import run_contract

                fixtures.append("recepcion-real-http.sql")
                dll_bin = args.postgrest_libpq_bin or args.pg_root / "bin"
                run_contract(args.postgrest_bin.resolve(strict=True), dll_bin.resolve(strict=True),
                             port, lab, sql, open_session, install_fixtures, args.studio, args.causacion)
            elif not args.solo_reconstruccion:
                install_fixtures()
        finally:
            lib.PQfinish(connection)
    finally:
        if server is not None and server.poll() is None:
            pidfile = data / "postmaster.pid"
            if pidfile.exists() and int(pidfile.read_text().splitlines()[0]) == server.pid:
                run(pg / "bin/pg_ctl.exe", "-D", data, "-m", "fast", "-w", "-t", "15", "stop")
            else:
                server.terminate()
            server.wait(timeout=10)
        if lab.resolve() != lab or lab.parent != temp or not lab.name.startswith("dtd-compras-real-"):
            raise RuntimeError("El directorio del laboratorio cambió antes de retirarlo")
        shutil.rmtree(lab)
        print("CLUSTER_RETIRADO")


if __name__ == "__main__":
    main()
