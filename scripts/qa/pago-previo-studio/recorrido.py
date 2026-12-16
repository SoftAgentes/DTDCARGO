"""Aceptación local de Tesorería y 0584 en PostgreSQL 17, PostgREST y Chromium."""

import argparse
from contextlib import ExitStack, contextmanager
import json
import os
from pathlib import Path
import secrets
import shutil
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.dont_write_bytecode = True
sys.path[:0] = [
    str(ROOT / "lib/studio/purchase-orders/__tests__/fixtures"),
    str(HERE.parent / "tesoreria-cuenta-pagadora"),
    str(HERE.parent / "contabilidad-gastos"),
]
from recepcion_postgrest import check, fixture_id, token
from recepcion_studio import COOKIE, gateway, restore_generated_types, studio_env
from replay_native import DATABASE, cargar_replay, iniciar_portatil
from run import await_port, child_env, free_port, run, service


@contextmanager
def restaurar_aviso_next():
    # Next 16.4 puede añadir su aviso de actualización incluso con agentRules
    # desactivado. Si aparece algún otro cambio, conservarlo y señalar el caso.
    archivo = ROOT / "AGENTS.md"
    original = archivo.read_bytes()
    try:
        yield
    finally:
        actual = archivo.read_bytes()
        if actual != original:
            aviso = actual.removeprefix(original).strip().splitlines()
            check(actual.startswith(original) and len(aviso) == 7
                  and aviso[0] == b"<!-- BEGIN:nextjs-agent-upgrade -->"
                  and aviso[2] == b"## Next.js upgrade reminders"
                  and aviso[4].startswith(b"Upgrade reminders emitted by this project's installed Next.js CLI")
                  and aviso[6] == b"<!-- END:nextjs-agent-upgrade -->"
                  and not any(aviso[1::2]), "AGENTS.md contiene cambios adicionales")
            archivo.write_bytes(original)


def comprobar(sql, fase):
    # Se revisa la base con el clúster propio ya identificado, sin inferir
    # éxito de la persistencia a partir del mensaje de la interfaz.
    result = sql("""
        select json_build_object(
          'estado', b.status, 'pagado', b.paid_amount,
          'solicitudes', (select count(*) from pago_previo.requests r where r.bill_id = b.id),
          'eventos', (select json_agg(e.action order by e.event_id)
                      from pago_previo.requests r join pago_previo.events e using (tenant_id,attempt_id)
                      where r.bill_id = b.id),
          'separacion', (select r.requested_by = pg_temp.ficticio('solicita')
                          and r.decided_by = pg_temp.ficticio('aprueba')
                          and r.executed_by = pg_temp.ficticio('solicita')
                          from pago_previo.requests r where r.bill_id = b.id),
          'obligacion', public.purchase_bill_posting_state(b),
          'pagos', (select count(*) from public.supplier_payments p where p.bill_id = b.id),
          'asientos', (select count(*) from public.journal_entries j
               where j.status = 'asentado' and j.deleted_at is null and
                 (j.bill_id = b.id or j.supplier_payment_id in
                   (select p.id from public.supplier_payments p where p.bill_id = b.id)))
        )::text
        from public.supplier_bills b where b.purchase_order_id = pg_temp.ficticio('compra')
    """)
    estado = json.loads(result)
    check(estado["solicitudes"] == 1, "una única solicitud")
    eventos = ["requested"]
    if fase in ("pago", "cierre"):
        eventos.extend(("approved", "paid", "payment_posted"))
    if fase == "cierre":
        eventos.append("bill_posted")
    check(estado["eventos"] == eventos, "correlación y orden de la auditoría")
    if fase == "solicitud":
        check(estado["pagos"] == estado["pagado"] == estado["asientos"] == 0, "sin pago al solicitar")
    else:
        check(estado["separacion"] is True, "el mismo administrador no aprobó su solicitud")
        check(estado["estado"] == "pagada" and estado["pagos"] == 1 and estado["pagado"] == 42,
              "una OP por la deuda completa incluso con saldo cero")
        check(estado["asientos"] == (2 if fase == "cierre" else 1), "asientos de pago y obligación")
    check(estado["obligacion"] == ("linked" if fase == "cierre" else "pending"), "estado de la causación")
    print(f"FASE_OK {fase}", flush=True)


def recorrido(sql, lab, node, rest_port, identities, evidencia):
    dist = ".next/pago-previo-qa"
    next_port = free_port()
    next_cli = ROOT / "node_modules/next/dist/bin/next"
    cuenta = sql("select id from public.supplier_bills where purchase_order_id = pg_temp.ficticio('compra')")
    with gateway(rest_port, identities, []) as port, restore_generated_types(dist), restaurar_aviso_next():
        env = studio_env(port, dist)
        with service("next", [node, next_cli, "dev", "--webpack", "-H", "127.0.0.1", "-p", next_port],
                     lab, env) as server:
            await_port(server, next_port, "Next")
            for fase in ("solicitud", "pago", "cierre"):
                params = {
                    "fase": fase, "cuenta": cuenta, "directorio": str(evidencia), "studio": f"http://127.0.0.1:{next_port}",
                    "api": env["NEXT_PUBLIC_SUPABASE_URL"], "cookie": COOKIE,
                    "identidades": {key: {"jwt": value, "id": fixture_id(key)} for key, value in identities.items()},
                }
                print(run(node, HERE / "browser.mjs", env=child_env(), input_text=json.dumps(params),
                          hide_values=tuple(identities.values()), timeout=360), flush=True)
                comprobar(sql, fase)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pg-root", type=Path, required=True)
    parser.add_argument("--postgrest-bin", type=Path, required=True)
    parser.add_argument("--preflight", action="store_true", help="Comprobar binarios sin iniciar servicios")
    args = parser.parse_args()
    pg = args.pg_root.resolve(strict=True)
    rest = args.postgrest_bin.resolve(strict=True)
    env = child_env()
    env["PATH"] = str(pg / "bin") + os.pathsep + env["PATH"]
    node = shutil.which("node")
    check(node and (ROOT / "node_modules/next/dist/bin/next").is_file(), "dependencias locales")
    check(all(f.name == ".env.example" for f in ROOT.glob(".env*")), "árbol sin configuración de servicios")
    check("PostgreSQL) 17." in run(pg / "bin/postgres.exe", "--version", env=env), "PostgreSQL 17")
    check(run(rest, "--version", env=env).startswith("PostgREST 14."), "PostgREST 14")
    for extension in ("pgcrypto", "uuid-ossp"):
        check((pg / f"share/extension/{extension}.control").is_file(), "extensión " + extension)
    if args.preflight:
        print("PREFLIGHT_PAGO_PREVIO_OK")
        return

    evidencia = Path(tempfile.mkdtemp(prefix="dtd-pago-previo-evidencia-")).resolve()
    check(not evidencia.is_relative_to(ROOT), "capturas fuera del repositorio")
    print(f"CAPTURAS_LOCALES {evidencia}", flush=True)
    with tempfile.TemporaryDirectory(prefix="dtd-pago-previo-") as ruta, ExitStack() as stack:
        lab = Path(ruta).resolve()
        soporte = cargar_replay(ROOT)
        lib, pg_port, data_dir = iniciar_portatil(soporte, pg, lab, stack)
        conn = soporte.connect(lib, pg_port, DATABASE)
        stack.callback(lib.PQfinish, conn)

        def sql(text):
            return soporte.query(lib, conn, text)

        check(Path(sql("show data_directory")).resolve() == Path(data_dir).resolve(), "directorio PostgreSQL")
        soporte.replay(lib, conn, ROOT)
        check(sql("select to_regprocedure('public.execute_purchase_payment(uuid)') is not null") == "t", "0584")
        sql("select set_config('dtd.qa_data_dir', current_setting('data_directory'), false)")
        sql((HERE / "fixture.sql").read_text(encoding="utf-8"))
        password, secret = secrets.token_hex(32), secrets.token_urlsafe(48)
        sql(f"ALTER ROLE authenticator LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS PASSWORD '{password}'; "
            "GRANT anon, authenticated TO authenticator")
        port = free_port()
        rest_env = {
            **env, "PGRST_SERVER_HOST": "127.0.0.1", "PGRST_SERVER_PORT": str(port),
            "PGRST_DB_URI": f"postgresql://authenticator:{password}@127.0.0.1:{pg_port}/{DATABASE}?sslmode=disable",
            "PGRST_DB_SCHEMAS": "public", "PGRST_DB_ANON_ROLE": "anon",
            "PGRST_JWT_SECRET": secret, "PGRST_LOG_LEVEL": "warn",
        }
        identities = {actor: token(secret, actor, 900) for actor in ("solicita", "aprueba", "supervisa")}
        with service("postgrest", [rest], lab, rest_env) as api:
            await_port(api, port, "PostgREST")
            recorrido(sql, lab, node, port, identities, evidencia)
    print("PAGO_PREVIO_STUDIO_OK_LABORATORIO_RETIRADO", flush=True)


if __name__ == "__main__":
    main()
