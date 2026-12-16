"""Verifica el candidato HTTP. Recibe sqlDeFixture() por stdin y crea su propia base."""

import argparse
import base64
from ctypes import CDLL, c_char_p, c_int, c_void_p
import hashlib
import hmac
import http.client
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
import time
from urllib.parse import urlencode
from uuid import UUID, uuid4
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[5]
MIGRACION = ROOT / "supabase/migrations/0578_cobro_manual_idempotente.sql"
PLATAFORMA = "supabase/tests/_supabase-platform-stubs.sql"
GATE = "scripts/check-schema-rebuild.mjs"


def id_ficticio(etiqueta):
    return str(UUID(bytes=hashlib.md5(f"0467-synthetic-{etiqueta}".encode()).digest()))


def puerto_libre():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def firmar(clave, sujeto):
    def b64(datos):
        return base64.urlsafe_b64encode(datos).rstrip(b"=")
    datos = json.dumps({"role": "authenticated", "sub": id_ficticio(sujeto), "exp": int(time.time()) + 300}).encode()
    mensaje = b64(b'{"alg":"HS256","typ":"JWT"}') + b"." + b64(datos)
    return (mensaje + b"." + b64(hmac.digest(clave.encode(), mensaje, "sha256"))).decode()


def peticion(puerto, metodo, rpc, jwt, dato):
    ruta = "/rpc/" + rpc
    cuerpo = None
    headers = {"Authorization": f"Bearer {jwt}"}
    if metodo == "GET":
        ruta += "?" + urlencode(dato)
    else:
        headers["Content-Type"] = "application/json"
        cuerpo = json.dumps(dato)
    cliente = http.client.HTTPConnection("127.0.0.1", puerto, timeout=8)
    try:
        cliente.request(metodo, ruta, cuerpo, headers)
        respuesta = cliente.getresponse()
        return respuesta.status, json.loads(respuesta.read())
    finally:
        cliente.close()


def preparar_libpq(binario):
    pq = CDLL(str(binario / "libpq.dll"))
    for nombre, argumentos, regreso in (
        ("PQconnectdb", [c_char_p], c_void_p), ("PQstatus", [c_void_p], c_int),
        ("PQexec", [c_void_p, c_char_p], c_void_p), ("PQresultStatus", [c_void_p], c_int),
        ("PQgetvalue", [c_void_p, c_int, c_int], c_char_p), ("PQntuples", [c_void_p], c_int),
        ("PQresultErrorMessage", [c_void_p], c_char_p), ("PQclear", [c_void_p], None),
        ("PQfinish", [c_void_p], None),
    ):
        funcion = getattr(pq, nombre)
        funcion.argtypes, funcion.restype = argumentos, regreso
    return pq


def consulta(pq, conexion, sentencia):
    resultado = pq.PQexec(conexion, sentencia.encode())
    try:
        if pq.PQresultStatus(resultado) not in (1, 2):
            raise RuntimeError(pq.PQresultErrorMessage(resultado).decode(errors="replace"))
        return pq.PQgetvalue(resultado, 0, 0).decode() if pq.PQntuples(resultado) else None
    finally:
        pq.PQclear(resultado)


def exigir(resultado, etiqueta):
    if not resultado:
        raise AssertionError(etiqueta)
    print(etiqueta)


def escenarios(aplicar, puerto, palabra, candidato):
    contable = firmar(palabra, "accounting-A")
    otro_actor = firmar(palabra, "admin-A")
    otro_tenant = firmar(palabra, "accounting-B")
    writer = "registrar_cobro_manual_idempotente"
    reader = "constancia_cobro_manual"
    base = {"p_module": "collections", "p_request_id": str(uuid4()), "p_invoice_id": id_ficticio("inv-open")}
    payload = {**base, "p_amount": 1000, "p_amount_unit": "USD", "p_cash_account_id": id_ficticio("cash-A"),
               "p_method": "transferencia", "p_received_at": "2026-12-12", "p_reference": "SINTETICA",
               "p_notes": None, "p_payer_kind": "cliente", "p_payer_name": None, "p_payer_relation": None,
               "p_licit_declared": False}

    def escribir(dato=payload, jwt=contable):
        return peticion(puerto, "POST", writer, jwt, dato)

    def leer(dato=base, jwt=contable):
        return peticion(puerto, "GET", reader, jwt, dato)

    limite = time.monotonic() + 15
    while time.monotonic() < limite:
        try:
            antes = escribir()
            if antes[0] != 503:
                break
        except OSError:
            pass
        time.sleep(0.1)
    else:
        raise RuntimeError("PostgREST no respondió en loopback")
    exigir(antes[0] == 404 and antes[1]["code"] == "PGRST202", "Antes del SQL · HTTP 404 PGRST202")
    aplicar("begin; " + candidato)
    exigir(escribir() == antes, "Catálogo desactualizado · HTTP 404 PGRST202")
    aplicar("notify pgrst, 'reload schema'")
    limite = time.monotonic() + 15
    while time.monotonic() < limite:
        status, primero = escribir()
        if status != 404:
            break
        time.sleep(0.1)
    exigir(status == 200 and primero["replayed"] is False and primero["fully_paid"], "Cobro total · HTTP 200")
    status, replay = escribir({**payload, "p_module": "invoices"})
    exigir(status == 200 and replay["replayed"] and replay["receipt_id"] == primero["receipt_id"]
           and replay["receipt_code"] == primero["receipt_code"], "Replay desde Facturación · mismo recibo")
    status, constancia = leer({**base, "p_module": "invoices"})
    exigir(status == 200 and set(constancia) == {
        "request_id", "invoice_id", "invoice_code", "receipt_id", "receipt_code", "receipt_state",
    } and all(constancia[campo] == primero[campo] for campo in constancia), "Constancia GET · proyección exacta")
    afecta = """select json_build_array(
      (select count(*) from public.payment_receipts where invoice_id=pg_temp.fixture_id('inv-open')),
      (select count(*) from cobros_privado.intentos),
      (select paid_amount from public.invoices where id=pg_temp.fixture_id('inv-open')))"""
    saldo = aplicar(afecta)
    status, conflicto = escribir({**payload, "p_amount": 399})
    exigir(status == 409 and conflicto["code"] == "23505" and conflicto["message"] == "PAYMENT_REQUEST_CONFLICT",
           "Conflicto de huella · HTTP 409/23505")
    denegado = leer({**base, "p_request_id": str(uuid4())})
    exigir(denegado[0] == 403 and denegado[1]["message"] == "PAYMENT_CONSTANCIA_UNAVAILABLE"
           and leer(base, otro_actor) == denegado and leer(base, otro_tenant) == denegado,
           "Constancia ausente, actor y tenant distintos · misma denegación")
    # Los módulos sensibles ignoran overrides por rol. Se retira solamente
    # el default de Facturación y se conserva el mismo usuario contable.
    aplicar("""create or replace function public.studio_module_default_roles(p_module_id text)
      returns text[] language sql immutable security invoker set search_path = '' as $$
        select case when p_module_id = 'invoices' then array[]::text[] else array['accounting']::text[] end
      $$""")
    status, sin_modulo = escribir({**payload, "p_module": "invoices"})
    exigir(status == 403 and sin_modulo["message"] == "PAYMENT_FORBIDDEN"
           and leer({**base, "p_module": "invoices"}) == denegado and leer()[0] == 200,
           "Permiso efectivo directo · Facturación denegada, Cobranzas permitida")
    exigir(aplicar(afecta) == saldo and json.loads(saldo) == [1, 1, 1000],
           "Lecturas y rechazos conservaron un recibo, una clave y una aplicación de saldo")
    aplicar(f"""select pg_temp.as_actor('admin-A', format(
      'select public.void_collection_receipt(%L::uuid, %L)', '{primero["receipt_id"]}', 'Reversión sintética'))""")
    status, revertido = leer()
    exigir(status == 200 and revertido == {**constancia, "receipt_state": "voided"} and json.loads(aplicar(afecta)) == [1, 1, 0],
           "Constancia después de la reversión · mismo recibo y saldo restituido")
    pagos = [escribir({**payload, "p_amount": 100, "p_request_id": str(uuid4())}) for _ in range(2)]
    exigir(all(status == 200 and not resultado["replayed"] for status, resultado in pagos)
           and pagos[0][1]["receipt_id"] != pagos[1][1]["receipt_id"]
           and json.loads(aplicar(afecta)) == [3, 3, 200],
           "Dos pagos legítimos iguales · dos claves y dos recibos distintos")


def adaptar_postgres(origen, destino):
    for subdir in ("bin", "lib", "share"):
        shutil.copytree(origen / subdir, destino / subdir)
    extensiones = destino / "share/extension"
    for nombre in ("supabase_vault", "pg_net", "pgsodium", "pg_cron", "http"):
        control = extensiones / f"{nombre}.control"
        if not control.exists():
            control.write_text("default_version = '1.0'\nrelocatable = true\n", encoding="ascii")
            (extensiones / f"{nombre}--1.0.sql").write_text("-- stub de plataforma\n", encoding="ascii")


def comprobar_replay(carpeta, ref, aplicar):
    def git(*args):
        return subprocess.check_output(["git", *map(str, args)], cwd=ROOT, timeout=90,
                                       creationflags=subprocess.CREATE_NO_WINDOW).decode().strip()

    sha = git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}")
    paquete = carpeta / "base.zip"
    git("archive", "--format=zip", "--output", paquete, sha, "supabase/migrations", PLATAFORMA, GATE)
    fuente = carpeta / "base"
    with ZipFile(paquete) as comprimido:
        comprimido.extractall(fuente)
    ddl = (fuente / GATE).read_text(encoding="utf-8")
    lista = ddl.split("const LEDGER_ONLY = new Set([", 1)[1].split("]);", 1)[0]
    ledger = set(re.findall(r'"([^"]+\.sql)"', lista))
    plataforma = (fuente / PLATAFORMA).read_text(encoding="utf-8").replace("\\set ON_ERROR_STOP on\n", "")
    aplicar("set client_min_messages = warning; " + plataforma)
    migraciones = sorted(f for f in (fuente / "supabase/migrations").glob("*.sql") if f.name not in ledger)
    for archivo in migraciones:
        try:
            aplicar("discard all")
            aplicar('set client_min_messages = warning; set search_path to "$user", public, extensions')
            aplicar("begin;\n" + archivo.read_text(encoding="utf-8-sig") + "\ncommit;")
        except RuntimeError as error:
            raise RuntimeError(f"Replay interrumpido en {archivo.name}: {error}") from None

    catalogo = """select jsonb_build_object(
      'funciones', (select jsonb_agg(jsonb_build_array(p.oid, pg_get_functiondef(p.oid), p.proacl, p.proowner)
        order by p.oid) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
          ('register_collection_receipt','identify_collection_receipt','void_collection_receipt',
           'confirm_payment_report_with_receipt','user_has_module')),
      'tablas', (select jsonb_agg(jsonb_build_array(c.oid,c.relfilenode,c.relacl,c.relrowsecurity) order by c.oid)
        from pg_class c where c.oid in ('public.invoices'::regclass,'public.payment_receipts'::regclass)),
      'politicas', (select jsonb_agg(to_jsonb(p) order by p.tablename,p.policyname)
        from pg_policies p where p.schemaname='public' and p.tablename in ('invoices','payment_receipts')),
      'triggers', (select jsonb_agg(pg_get_triggerdef(t.oid) order by t.oid)
        from pg_trigger t where t.tgrelid in ('public.invoices'::regclass,'public.payment_receipts'::regclass)))"""
    anterior = aplicar(catalogo)
    exigir(len(json.loads(anterior)["funciones"]) >= 5, f"Replay real {sha[:9]} · {len(migraciones)} archivos y {len(ledger)} exclusiones de ledger")
    exigir(aplicar("select to_regnamespace('cobros_privado') is null") == "t", "Contrato candidato ausente antes de instalar")
    aplicar("begin;\n" + MIGRACION.read_text(encoding="utf-8") + "\ncommit;")
    exigir(aplicar(catalogo) == anterior, "Instalación aditiva · 0467, 0537, permisos, RLS y triggers existentes intactos")
    exige_acl = """select pg_catalog.count(*) = 2 and pg_catalog.bool_and(
        p.prosecdef and has_function_privilege('authenticated', p.oid, 'EXECUTE')
        and not has_function_privilege('anon', p.oid, 'EXECUTE')
        and not has_function_privilege('service_role', p.oid, 'EXECUTE'))
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and p.proname in ('registrar_cobro_manual_idempotente','constancia_cobro_manual')"""
    exigir(aplicar(exige_acl) == "t" and aplicar("select count(*) from cobros_privado.intentos") == "0",
           "Contrato y ACL instalados antes de la transición, con registro privado vacío")


def ejecutar(pg, postgrest, semilla, candidato, replay_ref):
    for nombre in tuple(os.environ):
        if nombre.upper().startswith(("PG", "PGRST_")):
            del os.environ[nombre]
    ambiente = {k: v for k, v in os.environ.items() if not k.upper().startswith(("PG", "PGRST_"))}
    with tempfile.TemporaryDirectory(prefix="dtd-cobro-http-") as temporal, os.add_dll_directory(str(pg / "bin")):
        carpeta = Path(temporal)
        binarios = pg
        if replay_ref:
            binarios = carpeta / "pg"
            adaptar_postgres(pg, binarios)
        pg_datos = carpeta / "datos"
        pwfile = carpeta / "initpw"
        password = secrets.token_hex(24)
        firma = secrets.token_hex(32)
        pwfile.write_text(password + "\n", encoding="ascii")

        def comando(binario, *args):
            return subprocess.run([str(binario), *map(str, args)], check=True, stdout=subprocess.DEVNULL,
                                  env=ambiente, timeout=50, creationflags=subprocess.CREATE_NO_WINDOW)

        init, control = (binarios / "bin" / f"{nombre}.exe" for nombre in ("initdb", "pg_ctl"))
        comando(init, "-D", pg_datos, "-U", "postgres", "--encoding=UTF8", "--locale=C", "--auth=scram-sha-256", "--pwfile", pwfile)
        pwfile.unlink()
        puerto_pg, puerto_http = puerto_libre(), puerto_libre()
        cliente = None
        api = None
        try:
            comando(control, "-D", pg_datos, "-l", carpeta / "pg.log", "-o", f"-h 127.0.0.1 -p {puerto_pg}", "-w", "start")
            pq = preparar_libpq(pg / "bin")
            cli = f"127.0.0.1:{puerto_pg}/postgres"
            cliente = pq.PQconnectdb(f"postgresql://postgres:{password}@{cli}?connect_timeout=5".encode())
            exigir(pq.PQstatus(cliente) == 0, "PostgreSQL desechable listo")
            aplicar = lambda sentencia: consulta(pq, cliente, sentencia)
            exigir(Path(aplicar("show data_directory")).resolve() == pg_datos.resolve(), "Directorio del clúster efímero comprobado")
            if replay_ref:
                aplicar("create database dtd_cobros_replay")
                repeticion = pq.PQconnectdb(
                    f"postgresql://postgres:{password}@127.0.0.1:{puerto_pg}/dtd_cobros_replay?connect_timeout=5".encode())
                try:
                    exigir(pq.PQstatus(repeticion) == 0, "Base separada para el replay")
                    comprobar_replay(carpeta, replay_ref, lambda sentencia: consulta(pq, repeticion, sentencia))
                finally:
                    pq.PQfinish(repeticion)
            api_pw = secrets.token_hex(24)
            aplicar(semilla + f"""
                create role autenticador login noinherit nosuperuser nobypassrls password '{api_pw}';
                grant anon, authenticated to autenticador;
                create or replace function auth.uid() returns uuid language sql stable set search_path = '' as $codigo$
                  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
                $codigo$; commit;""")
            options = {**ambiente, "PATH": str(pg / "bin") + os.pathsep + ambiente.get("PATH", ""),
                       "PGRST_DB_URI": f"postgresql://autenticador:{api_pw}@{cli}", "PGRST_DB_SCHEMAS": "public",
                       "PGRST_DB_ANON_ROLE": "anon", "PGRST_SERVER_HOST": "127.0.0.1",
                       "PGRST_SERVER_PORT": str(puerto_http), "PGRST_JWT_SECRET": firma, "PGRST_LOG_LEVEL": "warn"}
            with (carpeta / "api.log").open("wb") as log:
                api = subprocess.Popen([str(postgrest)], env=options, stdout=log, stderr=subprocess.STDOUT,
                                       creationflags=subprocess.CREATE_NO_WINDOW)
            version = subprocess.check_output([str(postgrest), "--version"], env=options, text=True).strip()
            exigir(version.startswith("PostgREST 14.17"), version)
            escenarios(aplicar, puerto_http, firma, candidato)
        finally:
            if api is not None:
                api.terminate()
                api.wait(timeout=12)
            if cliente is not None:
                pq.PQfinish(cliente)
            if (pg_datos / "postmaster.pid").exists():
                comando(control, "-D", pg_datos, "-m", "fast", "-w", "stop")
    print("Clúster y PostgREST retirados")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pg-root", required=True, type=Path)
    parser.add_argument("--postgrest-bin", required=True, type=Path)
    parser.add_argument("--replay-ref", help="Ref Git local del esquema anterior a la 0578")
    opciones = parser.parse_args()
    sql = sys.stdin.buffer.read().decode("utf-8-sig").replace("\r\n", "\n")
    seed, marker, candidate = sql.partition("-- 0578 · SDD-0488.")
    if not marker:
        raise ValueError("Falta la migración 0578 en el laboratorio de cobro manual")
    ddl = marker + candidate
    if ddl.rstrip().removesuffix("commit;").strip() != MIGRACION.read_text(encoding="utf-8").strip():
        raise ValueError("La fixture HTTP debe cargar los mismos bytes lógicos de la migración 0578")
    ejecutar(opciones.pg_root.resolve(strict=True), opciones.postgrest_bin.resolve(strict=True),
             seed, ddl, opciones.replay_ref)
