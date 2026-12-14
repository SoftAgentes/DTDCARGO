"""Replay 0582 y Compras en PostgreSQL portátil por libpq, con tres backends locales."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack, contextmanager
import importlib.util
import json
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


BASE = "6e79fdcfee36b803540efa0d3d21a8fa36ababf5"
COMPOSICION = "03268238cba8c7bb06050f639c6a95ba18a767c0"
FIXTURES = "lib/studio/purchase-orders/__tests__/fixtures"
ENTRADAS = {
    "compras_preinstalacion": f"{FIXTURES}/recepcion-real-preinstalacion.sql",
    "compras_compatibilidad": f"{FIXTURES}/recepcion-real-compatibilidad.sql",
    "compras_0577": "supabase/migrations/0577_recepcion_compra_cxp_atomica.sql",
    "compras_0579": "supabase/migrations/0579_causacion_anulacion_compra_cxp.sql",
    "pago_0582": "supabase/migrations/0582_cuenta_pagadora_orden_proveedor.sql",
}
DATABASE = "dtd_pago_0582_lab"


def git_extraer(repo, sha, destino, rutas):
    archivo = destino.with_suffix(".zip")
    subprocess.run(["git", "-C", str(repo), "archive", "--format=zip", "--output", str(archivo),
                    sha, "--", *rutas], check=True, timeout=120)
    with zipfile.ZipFile(archivo) as zip_git:
        zip_git.extractall(destino)


def cargar_replay(origen):
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location("replay_compras", origen / FIXTURES / "recepcion-esquema-real.py")
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


def exigir(ok, etiqueta):
    if not ok:
        raise RuntimeError(etiqueta)
    print(etiqueta, flush=True)


def literal_sql(texto):
    return "'" + str(texto).replace("'", "''") + "'"


def ejecutar_fase(sql, texto, valores, fuentes):
    """Ejecuta las fases compartidas, con los dos `gset` declarados del fixture."""
    cola = []

    def ejecutar(consulta):
        interpolada = re.sub(r":'([a-z_]+)'", lambda m: literal_sql(valores[m[1]]), consulta)
        return sql(interpolada)

    def vaciar():
        if cola:
            ejecutar("\n".join(cola))
            cola.clear()

    for linea in texto.splitlines():
        if linea.startswith(r"\i "):
            vaciar()
            nombre = linea.removeprefix(r"\i :")
            sql(fuentes[nombre].read_text(encoding="utf-8"))
        elif linea.endswith(r"\gset"):
            vaciar()
            seleccion = re.fullmatch(r"(select .+ as (bill_id|posteo)) \\gset", linea)
            if seleccion is None:
                raise RuntimeError("Variable psql fuera de las fases compartidas")
            valores[seleccion[2]] = ejecutar(seleccion[1])
            if not valores[seleccion[2]]:
                raise RuntimeError(f"El fixture no devolvió {seleccion[2]}")
        elif linea in (r"\set ON_ERROR_STOP on", r"\echo REPLAY_0582_OK"):
            continue
        elif linea.startswith("\\"):
            raise RuntimeError("Directiva psql fuera de las fases compartidas")
        else:
            cola.append(linea)
    vaciar()


def esperar(sql, espera, bloquea, intento, caso):
    limite = time.monotonic() + 5
    while sql(f"select {bloquea} = any(pg_blocking_pids({espera}))") != "t":
        if intento.done() or time.monotonic() >= limite:
            raise RuntimeError("0582: no se observó la espera entre los dos backends")
        time.sleep(0.02)
    print(f"0582_ESPERA {caso} backend={espera} bloqueador={bloquea}", flush=True)


def carreras(sql, abrir, bill_id):
    cuenta = "compras_test.id('cuenta-0582-banco')"
    pagar = f"select compras_test.pagar_0582({literal_sql(bill_id)}, 'cuenta-0582-banco')"
    reclasificar = f"update public.accounts set is_postable = false where id = {cuenta} returning id"
    rechazo = {"code": "22023", "message": "PAYMENT_CASH_ACCOUNT"}

    with abrir() as admin, abrir() as conta, ThreadPoolExecutor(max_workers=1) as pool:
        for conexion, usuario in ((admin, "admin"), (conta, "contabilidad")):
            conexion(f"set role authenticated; select compras_test.as_user('{usuario}'); set statement_timeout = '15s'")
        admin_pid = int(admin("select pg_backend_pid()"))
        conta_pid = int(conta("select pg_backend_pid()"))
        cuenta_id = sql(f"select {cuenta}")

        admin("begin")
        exigir(admin(reclasificar) == cuenta_id, "0582_ADMIN_RECLASIFICA")
        intento = pool.submit(conta, pagar)
        try:
            esperar(sql, conta_pid, admin_pid, intento, "clasificacion_primero")
        except Exception:
            admin("rollback")
            raise
        admin("commit")
        exigir(json.loads(intento.result(timeout=12)) == rechazo, "0582_PAGO_RELEE_CLASIFICACION")
        exigir(sql(f"select paid_amount = 0 and not exists (select from supplier_payments where bill_id = b.id)"
                   f" from supplier_bills b where id = {literal_sql(bill_id)}") == "t", "0582_RECHAZO_CONSERVA_SALDO")

        sql(f"update public.accounts set is_postable = true where id = {cuenta}")
        conta("begin")
        payment_id = json.loads(conta(pagar)).get("payment_id")
        exigir(payment_id, "0582_CONTABILIDAD_PAGA_BANCO")
        intento = pool.submit(admin, reclasificar)
        try:
            esperar(sql, admin_pid, conta_pid, intento, "pago_primero")
        except Exception:
            conta("rollback")
            raise
        conta("commit")
        exigir(intento.result(timeout=12) == cuenta_id, "0582_RECLASIFICA_TRAS_PAGO")
    return payment_id


def iniciar_portatil(soporte, origen, temporal, stack):
    copia = temporal / "pg"
    for nombre in ("bin", "lib", "share"):
        shutil.copytree(origen / nombre, copia / nombre)
    for nombre in ("supabase_vault", "pg_net", "pgsodium", "pg_cron", "http"):
        extension = copia / "share" / "extension"
        control = extension / f"{nombre}.control"
        if not control.exists():
            control.write_text("default_version = '1.0'\nrelocatable = true\n", encoding="ascii")
            (extension / f"{nombre}--1.0.sql").write_text("-- stub de laboratorio\n", encoding="utf-8")
    for nombre in tuple(os.environ):
        if nombre.upper().startswith("PG"):
            del os.environ[nombre]
    archivo_pass = temporal / "pgpass-vacio"
    archivo_pass.touch()
    os.environ["PGPASSFILE"] = str(archivo_pass)

    datos, binario = temporal / "data", copia / "bin"
    soporte.run(binario / "initdb.exe", "-D", datos, "-U", "postgres", "-A", "trust", "--no-locale", "-E", "UTF8", timeout=120)
    with socket.socket() as reservacion:
        reservacion.bind(("127.0.0.1", 0))
        puerto = reservacion.getsockname()[1]
    salida = stack.enter_context((temporal / "postgres.log").open("wb"))
    proceso = subprocess.Popen([str(binario / "postgres.exe"), "-D", str(datos), "-h", "127.0.0.1", "-p", str(puerto),
                                "-c", "fsync=off", "-c", "wal_level=logical"], stdin=subprocess.DEVNULL,
                               stdout=salida, stderr=subprocess.STDOUT, creationflags=subprocess.CREATE_NO_WINDOW)
    print(f"CLUSTER_0582 pid={proceso.pid} puerto={puerto} datos={datos}", flush=True)

    def cerrar():
        if proceso.poll() is None:
            try:
                soporte.run(binario / "pg_ctl.exe", "-D", datos, "-m", "fast", "-w", "stop", timeout=25)
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
                soporte.run(binario / "pg_ctl.exe", "-D", datos, "-m", "immediate", "-w", "stop", timeout=25)
        proceso.wait(timeout=10)
        print(f"CLUSTER_0582_DETENIDO pid={proceso.pid} puerto={puerto}", flush=True)

    stack.callback(cerrar)
    lib = soporte.load_libpq(origen / "bin")
    limite = time.monotonic() + 15
    while True:
        try:
            conn = soporte.connect(lib, puerto, "postgres")
            break
        except RuntimeError:
            if proceso.poll() is not None or time.monotonic() >= limite:
                raise
            time.sleep(0.15)
    try:
        registrado = soporte.query(lib, conn, "show data_directory")
        if Path(registrado).resolve() != datos.resolve():
            raise RuntimeError("La conexión no llegó al directorio del clúster efímero")
        soporte.query(lib, conn, "create database " + DATABASE)
    finally:
        lib.PQfinish(conn)
    return lib, puerto, registrado


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compras", required=True, type=Path, help="Repositorio que contiene el SHA de composición")
    parser.add_argument("--pg-root", required=True, type=Path, help="Distribución portátil PostgreSQL 17 con bin, lib y share")
    parser.add_argument("--preflight", action="store_true", help="Lee versiones y blobs sin iniciar el clúster")
    args = parser.parse_args()
    origen = args.pg_root.resolve()
    for nombre in ("postgres.exe", "initdb.exe", "pg_ctl.exe", "libpq.dll"):
        if not (origen / "bin" / nombre).is_file():
            parser.error(f"Falta bin/{nombre} en PostgreSQL portátil")
    for extension in ("pgcrypto", "uuid-ossp"):
        for nombre in (f"share/extension/{extension}.control", f"lib/{extension}.dll"):
            if not (origen / nombre).is_file():
                parser.error(f"Falta {nombre} en PostgreSQL portátil")
    version = subprocess.check_output([str(origen / "bin/postgres.exe"), "--version"], text=True).strip()
    if not version.startswith("postgres (PostgreSQL) 17."):
        parser.error(f"Distribución PostgreSQL 17 esperada: {version}")

    with tempfile.TemporaryDirectory(prefix="dtd-pago-0582-") as ruta, ExitStack() as stack:
        temporal = Path(ruta).resolve()
        composicion = temporal / "composicion"
        git_extraer(args.compras, COMPOSICION, composicion, [*ENTRADAS.values(), f"{FIXTURES}/recepcion-esquema-real.py"])
        soporte = cargar_replay(composicion)
        fuentes = {etiqueta: composicion / ruta_sql for etiqueta, ruta_sql in ENTRADAS.items()}
        contrato = Path(__file__).with_name("replay.sql").read_text(encoding="utf-8")
        antes, carreras_psql = contrato.split("-- INICIO CARRERAS PSQL\n", 1)
        _, despues = carreras_psql.split("-- FIN CARRERAS PSQL\n", 1)
        print(f"ENTRADAS {COMPOSICION} · BASE {BASE} · {version}", flush=True)
        if args.preflight:
            print("PREFLIGHT_0582_OK", flush=True)
            return

        fuente_base = temporal / "base"
        git_extraer(args.compras, BASE, fuente_base, ["supabase/migrations", "supabase/tests/_supabase-platform-stubs.sql",
                                                   "scripts/check-schema-rebuild.mjs"])
        lib, puerto, data_dir = iniciar_portatil(soporte, origen, temporal, stack)

        @contextmanager
        def abrir():
            conn = soporte.connect(lib, puerto, DATABASE)
            try:
                yield conn
            finally:
                lib.PQfinish(conn)

        @contextmanager
        def abrir_sql():
            with abrir() as conn:
                yield lambda sentencia: soporte.query(lib, conn, sentencia)

        with abrir() as conn:
            soporte.replay(lib, conn, fuente_base)
            sql = lambda sentencia: soporte.query(lib, conn, sentencia)
            valores = {"data_dir": data_dir}
            ejecutar_fase(sql, antes, valores, fuentes)
            valores["payment_id"] = carreras(sql, abrir_sql, valores["bill_id"])
            ejecutar_fase(sql, despues, valores, fuentes)
        print("REPLAY_0582_OK", flush=True)
    print("CLUSTER_0582_RETIRADO", flush=True)


if __name__ == "__main__":
    main()
