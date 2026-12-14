"""Ensaya la migración 0583 en un clúster PostgreSQL aislado por libpq."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack, contextmanager
import ctypes
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from uuid import UUID


BASE = "6e79fdcfee36b803540efa0d3d21a8fa36ababf5"
COMPRAS = "4b58883849867a973f62f01a5dcd6b894636cf71"
COBROS = "9d4b2463a1e6109e68f9bf5af6000f9c027dbd43"
SOPORTE = "bed03ef0c66224bfe929191706d83c5f7b9f63de"
RUTA_SOPORTE = "scripts/qa/tesoreria-cuenta-pagadora/replay_native.py"
RUTA_0583 = "supabase/migrations/0583_integridad_conciliacion_bancaria.sql"
RUTA_0577 = "supabase/migrations/0577_recepcion_compra_cxp_atomica.sql"
RUTA_0579 = "supabase/migrations/0579_causacion_anulacion_compra_cxp.sql"
RUTA_0581 = "supabase/migrations/0581_cobro_manual_posteo_recuperable.sql"
RAIZ = Path(__file__).resolve().parents[3]
DATOS = "dtd_conciliacion_lab"
VIGENCIA = ("23514", "Asiento no disponible para conciliar.")
CUENTA = ("23514", "El asiento no mueve la cuenta de este extracto.")
REVERTIR = ("23514", "Revierte primero la conciliación bancaria de este asiento.")
MOTIVO = "Prueba ficticia de aplicación de Conciliación"


def importar_soporte(temporal):
    archivo = temporal / "soporte.py"
    with archivo.open("wb") as salida:
        subprocess.run(["git", "-C", str(RAIZ), "show", f"{SOPORTE}:{RUTA_SOPORTE}"],
                       stdout=salida, check=True, timeout=30)
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location("soporte_postgresql", archivo)
    soporte = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(soporte)
    soporte.DATABASE = DATOS
    return soporte


def exigir(ok, mensaje):
    if not ok:
        raise RuntimeError(mensaje)


class ErrorSQL(RuntimeError):
    def __init__(self, codigo, mensaje):
        super().__init__(f"{codigo}: {mensaje}")
        self.diagnostico = (codigo, mensaje)


def ejecutar(lib, conn, consulta):
    resultado = lib.PQexec(conn, consulta.encode("utf-8"))
    if not resultado:
        raise RuntimeError(lib.PQerrorMessage(conn).decode("utf-8", errors="replace"))
    try:
        if lib.PQresultStatus(resultado) not in (1, 2):
            codigo = lib.PQresultErrorField(resultado, ord("C")) or b""
            mensaje = lib.PQresultErrorField(resultado, ord("M")) or b""
            raise ErrorSQL(codigo.decode("ascii"), mensaje.decode("utf-8"))
        if lib.PQntuples(resultado):
            return lib.PQgetvalue(resultado, 0, 0).decode("utf-8")
    finally:
        lib.PQclear(resultado)


def sql_uuid(id_ficticio):
    return f"'{UUID(id_ficticio)}'::uuid"


def resultado_de(sql, consulta):
    try:
        valor = sql(consulta)
    except ErrorSQL as error:
        return error.diagnostico
    return json.loads(valor) if valor and valor.startswith("{") else valor


def confirmar(sql, consulta, esperado, caso):
    obtenido = resultado_de(sql, consulta)
    if callable(esperado):
        coincide = esperado(obtenido)
    else:
        coincide = obtenido == esperado
    exigir(coincide, f"{caso}: resultado inesperado {obtenido}")


def estado_json(campo, esperado):
    return lambda valor: isinstance(valor, dict) and valor.get(campo) == esperado


def comprobar_borrador(sql, caso, esperado):
    asiento = sql_uuid(sql(f"select asiento from conciliacion_test.casos where nombre = '{caso}'"))
    confirmar(sql, f"select jsonb_build_object("
              f"'cabeceras',(select count(*) from public.journal_entries where id = {asiento}),"
              f"'lineas',(select count(*) from public.journal_lines where entry_id = {asiento}),"
              f"'auditoria',(select count(*) from public.entity_audit_log"
              f" where entity_id = {asiento} and event_type = 'journal_entry_deleted'),"
              f"'vinculos',(select count(*) from public.bank_statement_lines where matched_entry_id = {asiento}))",
              esperado, caso)
    return asiento


def borrar_borrador(asiento):
    return (f"with borrado as (delete from public.journal_entries where id = {asiento} returning id) "
            "select count(*) from borrado")


def probar_borradores(sql, conexion, instantanea):
    borrado = {"cabeceras": 0, "lineas": 0, "auditoria": 1, "vinculos": 0}
    intacto = {"cabeceras": 1, "lineas": 2, "auditoria": 0, "vinculos": 0}
    ligado = dict(intacto, vinculos=1)
    for caso, aislamiento in (("borrador-rc", "read committed"), ("borrador-rr", "repeatable read")):
        asiento = comprobar_borrador(sql, caso, intacto)
        with conexion() as (_, actor):
            actor(f"begin isolation level {aislamiento}")
            confirmar(actor, borrar_borrador(asiento), "1", f"{caso}/DELETE manual sin 25000")
            actor("commit")
        comprobar_borrador(sql, caso, borrado)

    asiento = comprobar_borrador(sql, "borrador-legado", ligado)
    with conexion() as (_, actor):
        actor("begin isolation level repeatable read")
        confirmar(actor, borrar_borrador(asiento), REVERTIR, "borrador histórico ligado")
        actor("rollback")
    comprobar_borrador(sql, "borrador-legado", ligado)

    asiento = comprobar_borrador(sql, "borrador-legado-tardio", ligado)
    comprobar_borrador(instantanea, "borrador-legado-tardio", intacto)
    confirmar(instantanea, borrar_borrador(asiento), lambda resultado:
              isinstance(resultado, tuple) and resultado[0] == "40001", "FK bajo snapshot anterior al vínculo")
    instantanea("rollback")
    comprobar_borrador(sql, "borrador-legado-tardio", ligado)
    print("CONCILIACION_BORRADORES_OK RC/RR con CASCADE y auditoría, dos vínculos históricos preservados", flush=True)


def carrera(sql, abrir, nombre, primera, segunda, final_primera="commit", espera_i3=False):
    with abrir() as a, abrir() as b, ThreadPoolExecutor(max_workers=1) as pool:
        pid_a = int(a("select pg_backend_pid()"))
        pid_b = int(b("select pg_backend_pid()"))
        a("begin")
        confirmar(a, *primera, f"{nombre}/primera")
        intento = pool.submit(confirmar, b, *segunda, f"{nombre}/segunda")
        limite = time.monotonic() + 5
        try:
            while True:
                evento = sql(f"select wait_event from pg_stat_activity where pid = {pid_b} "
                             f"and {pid_a} = any(pg_blocking_pids(pid))")
                if evento:
                    esperado = {"advisory"} if espera_i3 else {"transactionid", "tuple"}
                    exigir(evento in esperado, f"{nombre}: se esperaba {esperado}, llegó {evento}")
                    print(f"CONCILIACION_ESPERA {nombre} {evento} backend={pid_b} bloqueador={pid_a}", flush=True)
                    break
                exigir(not intento.done() and time.monotonic() < limite, f"{nombre}: no se observó espera")
                time.sleep(0.015)
        except Exception:
            a("rollback")
            raise
        a(final_primera)
        intento.result(timeout=18)


def probar(sql, abrir):
    def ids(nombre):
        casos = json.loads(sql("select json_build_object('asiento', asiento, 'movimiento', movimiento, 'documento', documento)"
                               f" from conciliacion_test.casos where nombre = '{nombre}'"))
        return {clave: sql_uuid(valor) for clave, valor in casos.items() if valor is not None}

    def consultas(nombre):
        caso = ids(nombre)
        asiento, linea = caso["asiento"], caso["movimiento"]
        ligar = f"""update public.bank_statement_lines l
          set status = 'matched', matched_entry_id = {asiento}, match_confidence = 'low', reconciled_at = now()
          where l.id = {linea} and l.status = 'pending' and l.matched_entry_id is null returning l.id::text"""
        desfijar = f"""update public.bank_statement_lines l
          set status = 'pending', matched_entry_id = null, match_confidence = null, reconciled_at = null
          where l.id = {linea} and l.status = 'matched' returning l.id::text"""
        if nombre.startswith("cobro-"):
            anular = f"select public.anular_cobro_manual_recuperable({caso['documento']}, '{MOTIVO}')"
        elif nombre.startswith("compra-"):
            anular = f"select public.void_purchase_order_bill_with_audit_reason({caso['documento']}, '{MOTIVO}')"
        elif nombre.startswith("cierre-"):
            anular = f"select public.anular_asiento_en_cierre({asiento}, 'Clave-Ficticia-805', '{MOTIVO}')"
        else:
            anular = f"select public.void_journal_entry_with_audit_reason({asiento}, '{MOTIVO}')"
        return caso, ligar, desfijar, anular

    def comprobar(nombre, estado, ligado, aud=None, pagado=None):
        caso = ids(nombre)
        asiento, linea = caso["asiento"], caso["movimiento"]
        exige_enlace = f"l.status = 'matched' and l.matched_entry_id = {asiento}" if ligado else (
            "l.status = 'pending' and l.matched_entry_id is null")
        confirmar(sql, f"select j.status = '{estado}' and {exige_enlace} from public.journal_entries j"
                       f" join public.bank_statement_lines l on l.id = {linea} where j.id = {asiento}", "t", nombre)
        if aud is not None:
            confirmar(sql, f"select count(*)::text from public.accounting_closing_exceptions where entry_id = {asiento}"
                           f" and operation = 'anular' and authorized_by = 'superclave' and reason = '{MOTIVO}'",
                      str(aud), f"{nombre}/excepcion")
        if pagado is not None:
            confirmar(sql, "select i.paid_amount::text from public.payment_receipts r join public.invoices i on i.id = r.invoice_id"
                           f" where r.id = {caso['documento']} and r.journal_entry_id = {asiento}"
                           f" and (r.deleted_at is not null) = {'true' if estado == 'anulado' else 'false'}",
                      f"{pagado:.2f}", f"{nombre}/saldo")
        if nombre.startswith("compra-"):
            estado_cxp = "anulada" if estado == "anulado" else "pendiente"
            confirmar(sql, f"select status = '{estado_cxp}' and paid_amount = 0 and journal_entry_id = {asiento}"
                           f" from public.supplier_bills where id = {caso['documento']}", "t", f"{nombre}/cxp")

    def ida(nombre, negativo, salida, revierte=False, i3=False, pagado=None, aud=None):
        caso, ligar, desfijar, anular = consultas(nombre)
        movimiento = caso["movimiento"][1:37]
        carrera(sql, abrir, nombre, (ligar, movimiento), (anular, salida if revierte else negativo),
                "rollback" if revierte else "commit", espera_i3=i3)
        comprobar(nombre, "anulado" if revierte else "asentado", not revierte, aud, pagado)
        if not revierte:
            with abrir() as actor:
                confirmar(actor, desfijar, movimiento, f"{nombre}/revertir")
                confirmar(actor, anular, salida, f"{nombre}/anular-tras-revertir")
            comprobar(nombre, "anulado", False, None if aud is None else 1, None if pagado is None else 0)

    def vuelta(nombre, salida, revierte=False, i3=False, pagado=None, aud=None):
        caso, ligar, _, anular = consultas(nombre)
        movimiento = caso["movimiento"][1:37]
        carrera(sql, abrir, nombre, (anular, salida), (ligar, movimiento if revierte else VIGENCIA),
                "rollback" if revierte else "commit", espera_i3=i3)
        comprobar(nombre, "asentado" if revierte else "anulado", revierte, aud, pagado)

    ida("diario-liga", REVERTIR, "t")
    vuelta("diario-anula", "t")
    ida("diario-revierte-liga", REVERTIR, "t", revierte=True)
    vuelta("diario-revierte-anula", "t", revierte=True)
    ida("cobro-liga", estado_json("estado", "asiento_conciliado_requiere_revision"),
        estado_json("estado", "anulado"), i3=True, pagado=40)
    vuelta("cobro-anula", estado_json("estado", "anulado"), i3=True, pagado=0)

    # Una causación válida por 0579 no tiene línea bancaria. El alta concurrente espera y falla.
    _, ligar, _, _ = consultas("compra-anula")
    with abrir() as actor:
        confirmar(actor, ligar, CUENTA, "compra-anula/causacion-sin-banco")
    vuelta("compra-anula", "t")
    _, _, desfijar, anular = consultas("compra-legado")
    with abrir() as actor:
        confirmar(actor, anular, REVERTIR, "compra-legado/guarda-inversa")
        comprobar("compra-legado", "asentado", True)
        caso = ids("compra-legado")
        confirmar(actor, desfijar, caso["movimiento"][1:37], "compra-legado/revertir")
        confirmar(actor, anular, "t", "compra-legado/anular-tras-revertir")
    comprobar("compra-legado", "anulado", False)

    sql("update public.accounting_settings set closing_date = date '2026-12-01' where tenant_id = compras_test.id('tenant')")
    ida("cierre-liga", REVERTIR, estado_json("ok", True), aud=0)
    vuelta("cierre-anula", estado_json("ok", True), aud=1)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--pg-root", required=True, type=Path, help="Distribución completa PostgreSQL 17 de Windows")
    cli.add_argument("--preflight", action="store_true", help="Valida archivos y composición local sin iniciar servicios")
    cli.add_argument("--migration-ref", help="Commit local con la 0583 exacta que se quiere ensayar")
    args = cli.parse_args()
    origen = args.pg_root.resolve()
    necesarios = ("bin/postgres.exe", "bin/initdb.exe", "bin/pg_ctl.exe", "bin/libpq.dll",
                  "share/extension/pgcrypto.control", "lib/pgcrypto.dll", "share/extension/uuid-ossp.control", "lib/uuid-ossp.dll")
    for nombre in necesarios:
        if not (origen / nombre).is_file():
            cli.error(f"Falta PostgreSQL 17 completo: {nombre}")
    version = subprocess.check_output([str(origen / "bin/postgres.exe"), "--version"], text=True).strip()
    if not version.startswith("postgres (PostgreSQL) 17."):
        cli.error(f"PostgreSQL 17 esperado: {version}")

    with tempfile.TemporaryDirectory(prefix="dtd-conciliacion-lab-") as ruta, ExitStack() as stack:
        temporal = Path(ruta).resolve()
        nativo = importar_soporte(temporal)
        compras = temporal / "compras"
        cobros = temporal / "cobros"
        preinstalacion = f"{nativo.FIXTURES}/recepcion-real-preinstalacion.sql"
        compatibilidad = f"{nativo.FIXTURES}/recepcion-real-compatibilidad.sql"
        nativo.git_extraer(RAIZ, COMPRAS, compras, [preinstalacion, compatibilidad, RUTA_0577, RUTA_0579,
                                                  f"{nativo.FIXTURES}/recepcion-esquema-real.py"])
        nativo.git_extraer(RAIZ, COBROS, cobros, [RUTA_0581])
        soporte = nativo.cargar_replay(compras)
        rutas = [compras / preinstalacion, compras / RUTA_0577, compras / compatibilidad, compras / RUTA_0579,
                 cobros / RUTA_0581]
        exigir(all(ruta.is_file() for ruta in rutas), "Faltan entradas de la composición")
        revision = "worktree"
        migracion_path = RAIZ / RUTA_0583
        if args.migration_ref:
            revision = subprocess.check_output(["git", "rev-parse", "--verify", "--end-of-options",
                                                args.migration_ref + "^{commit}"], cwd=RAIZ, text=True).strip()
            migracion = temporal / "migracion"
            nativo.git_extraer(RAIZ, revision, migracion, [RUTA_0583])
            migracion_path = migracion / RUTA_0583
        migracion_bytes = migracion_path.read_bytes()
        guardas_sql = f"begin;\n{migracion_bytes.decode('utf-8')}\ncommit;"
        print(f"CONCILIACION_ENTRADAS base={BASE} compras={COMPRAS} cobros={COBROS} {version}", flush=True)
        print(f"CONCILIACION_0583 {revision} SHA256={hashlib.sha256(migracion_bytes).hexdigest()}", flush=True)
        if args.preflight:
            print("CONCILIACION_PREFLIGHT_OK", flush=True)
            return

        base = temporal / "base"
        nativo.git_extraer(RAIZ, BASE, base, ["supabase/migrations", "supabase/tests/_supabase-platform-stubs.sql",
                                            "scripts/check-schema-rebuild.mjs"])
        lib, puerto, datos = nativo.iniciar_portatil(soporte, origen, temporal, stack)
        print(f"CONCILIACION_PUERTO {puerto}", flush=True)
        lib.PQresultErrorField.restype = ctypes.c_char_p
        lib.PQresultErrorField.argtypes = [ctypes.c_void_p, ctypes.c_int]

        @contextmanager
        def conexion(como_contabilidad=False):
            conn = soporte.connect(lib, puerto, DATOS)
            try:
                def sql(sentencia):
                    return ejecutar(lib, conn, sentencia)
                if como_contabilidad:
                    sql("set role authenticated; select compras_test.as_user('contabilidad'); set statement_timeout = '15s'")
                yield conn, sql
            finally:
                lib.PQfinish(conn)

        @contextmanager
        def como_contabilidad():
            with conexion(como_contabilidad=True) as (_, sql):
                yield sql

        with conexion() as (conn, sql):
            exigir(Path(sql("show data_directory")).resolve() == Path(datos).resolve(), "Clúster ajeno")
            soporte.replay(lib, conn, base)
            for indice, ruta_sql in enumerate(rutas):
                ddl = ruta_sql.read_text(encoding="utf-8")
                sql(f"begin;\n{ddl}\ncommit;" if indice in (1, 3, 4) else ddl)
            sql(Path(__file__).with_name("fixture.sql").read_text(encoding="utf-8"))
            with conexion() as (_, instantanea):
                instantanea("begin isolation level repeatable read")
                instantanea("select count(*) from public.accounts")
                sql("update public.bank_statement_lines l set matched_entry_id = c.asiento "
                    "from conciliacion_test.casos c where c.nombre = 'borrador-legado-tardio' and l.id = c.movimiento")
                sql(guardas_sql)
                probar_borradores(sql, conexion, instantanea)
            probar(sql, como_contabilidad)
        print("CONCILIACION_REPLAY_OK", flush=True)
    print("CONCILIACION_CLUSTER_RETIRADO", flush=True)


if __name__ == "__main__":
    main()
