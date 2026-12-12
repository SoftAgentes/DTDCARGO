"""Prueba dos conexiones reales. Recibe por stdin el SQL de sqlDeFixture()."""

from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from ctypes import CDLL, c_char_p, c_int, c_void_p
import json
from pathlib import Path
import re
import sys
from time import monotonic, sleep
from uuid import uuid4


ROOT = Path(sys.argv[1]).resolve()
SOCKET = ROOT / "socket"
if (ROOT.parent != Path("/tmp") or not re.fullmatch(r"dtd-cobro-manual-[A-Za-z0-9]+", ROOT.name)
        or not (SOCKET / ".s.PGSQL.5432").is_socket()):
    raise RuntimeError("Se exige un socket del PostgreSQL sintético privado")

pq = CDLL(str(ROOT / "native/lib/libpq.so.5"))
for name, args, result in (
    ("PQconnectdb", [c_char_p], c_void_p), ("PQstatus", [c_void_p], c_int),
    ("PQerrorMessage", [c_void_p], c_char_p), ("PQfinish", [c_void_p], None),
    ("PQexec", [c_void_p, c_char_p], c_void_p), ("PQresultStatus", [c_void_p], c_int),
    ("PQresultErrorMessage", [c_void_p], c_char_p), ("PQclear", [c_void_p], None),
    ("PQgetvalue", [c_void_p, c_int, c_int], c_char_p), ("PQntuples", [c_void_p], c_int),
    ("PQbackendPID", [c_void_p], c_int),
):
    function = getattr(pq, name)
    function.argtypes, function.restype = args, result


@contextmanager
def conexion(nombre):
    datos = f"host={SOCKET} port=5432 user=postgres dbname=postgres connect_timeout=5 application_name={nombre}"
    sesion = pq.PQconnectdb(datos.encode())
    try:
        if pq.PQstatus(sesion) != 0:
            raise RuntimeError(pq.PQerrorMessage(sesion).decode())
        ejecutar(sesion, "set statement_timeout = '15s'")
        yield sesion
    finally:
        pq.PQfinish(sesion)


def ejecutar(sesion, sql):
    resultado = pq.PQexec(sesion, sql.encode())
    if not resultado:
        raise RuntimeError(pq.PQerrorMessage(sesion).decode())
    try:
        if pq.PQresultStatus(resultado) not in (1, 2):  # PGRES_COMMAND_OK, PGRES_TUPLES_OK
            raise RuntimeError(pq.PQresultErrorMessage(resultado).decode())
        return pq.PQgetvalue(resultado, 0, 0).decode() if pq.PQntuples(resultado) else None
    finally:
        pq.PQclear(resultado)


def iniciar(sesion):
    ejecutar(sesion, """begin isolation level read committed;
        select set_config('request.jwt.claim.sub', md5('0467-synthetic-accounting-A')::uuid::text, true);
        set local role authenticated;""")


def cobrar(sesion, factura, clave):
    # Los únicos valores interpolados son nombres fijos de la fixture y UUID sintéticos.
    return json.loads(ejecutar(sesion, f"""select public.registrar_cobro_manual_idempotente(
        'collections', '{clave}'::uuid, md5('0467-synthetic-{factura}')::uuid, 100, 'USD',
        md5('0467-synthetic-cash-A')::uuid, 'transferencia', date '2026-06-01',
        'REF-SINTETICA', null, 'cliente', null, null, false)"""))


def esperar_bloqueo(observador, bloqueante, bloqueada, futuro):
    assert bloqueante != bloqueada
    hasta = monotonic() + 5
    while monotonic() < hasta:
        if futuro.done():
            futuro.result()
            raise AssertionError("La segunda sesión terminó antes del COMMIT o ROLLBACK de la primera")
        espera = ejecutar(observador, f"""select wait_event from pg_stat_activity
            where pid = {bloqueada} and wait_event_type = 'Lock'
              and {bloqueante} = any(pg_blocking_pids({bloqueada}))""")
        if espera:
            return espera
        sleep(0.05)
    raise AssertionError("No se observó el bloqueo entre las dos sesiones")


def ensayar(observador, factura, misma_clave=True, revierte=False):
    clave = uuid4()
    otra = clave if misma_clave else uuid4()
    with conexion("cobro_primera") as s1, conexion("cobro_segunda") as s2, ThreadPoolExecutor(1) as cola:
        iniciar(s1)
        iniciar(s2)
        primero = cobrar(s1, factura, clave)
        pid_primera, pid_segunda = pq.PQbackendPID(s1), pq.PQbackendPID(s2)
        futuro = cola.submit(cobrar, s2, factura, otra)
        try:
            bloqueo = esperar_bloqueo(observador, pid_primera, pid_segunda, futuro)
            assert bloqueo in ({"advisory"} if misma_clave else {"tuple", "transactionid"}), bloqueo
        finally:
            ejecutar(s1, "rollback" if revierte else "commit")
        segundo = futuro.result(timeout=5)
        ejecutar(s2, "commit")
    espera_replay = misma_clave and not revierte
    assert segundo["replayed"] == espera_replay, segundo
    assert (primero["receipt_id"] == segundo["receipt_id"]) == espera_replay, (primero, segundo)
    esperado = 1 if misma_clave else 2
    estado = json.loads(ejecutar(observador, f"""select json_build_object(
        'pagado', i.paid_amount,
        'recibos', (select count(*) from public.payment_receipts where invoice_id = i.id),
        'intentos', (select count(*) from cobros_privado.intentos where invoice_id = i.id))
        from public.invoices i where i.id = md5('0467-synthetic-{factura}')::uuid"""))
    assert estado == {"pagado": esperado * 100, "recibos": esperado, "intentos": esperado}, estado
    print(json.dumps({"misma_clave": misma_clave, "rollback_primera": revierte,
                      "bloqueo_observado": bloqueo, "replay_segunda": espera_replay, **estado}), flush=True)


with conexion("cobro_observador") as observador:
    entorno = json.loads(ejecutar(observador, """select json_build_object(
        'data_dir', current_setting('data_directory'), 'listen', current_setting('listen_addresses'),
        'vacio', to_regclass('public.invoices') is null and to_regnamespace('cobros_privado') is null)"""))
    if entorno != {"data_dir": str(ROOT / "data"), "listen": "", "vacio": True}:
        raise RuntimeError("La base debe ser el PostgreSQL desechable vacío y sin escucha TCP")
    print("PostgreSQL", ejecutar(observador, "show server_version"), flush=True)
    ejecutar(observador, sys.stdin.read())
    ensayar(observador, "inv-open")
    ensayar(observador, "inv-local", revierte=True)
    ensayar(observador, "inv-overdue", misma_clave=False)
