"""SDD-0071 §15. Prueba efímera con el esquema completo y procesos PostgreSQL independientes."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack, contextmanager
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[3]
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location(
    "tesoreria", ROOT / "scripts/qa/tesoreria-cuenta-pagadora/replay_native.py"
)
tesoreria = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tesoreria)


def check(ok, label):
    if not ok:
        raise RuntimeError(label)
    print(label, flush=True)


def usuario(quien):
    return f"set role authenticated; select compras_test.as_user('{quien}');"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--pg-root", required=True, type=Path, help="Directorio de PostgreSQL portátil 17 para Windows")
    pg = parser.parse_args().pg_root.resolve()
    version = subprocess.check_output([str(pg / "bin/postgres.exe"), "--version"], text=True).strip()
    check(version.startswith("postgres (PostgreSQL) 17."), version)
    soporte = tesoreria.cargar_replay(ROOT)
    with tempfile.TemporaryDirectory(prefix="previo-0584-") as tmp, ExitStack() as stack:
        lib, port, data = tesoreria.iniciar_portatil(soporte, pg, Path(tmp), stack)

        @contextmanager
        def abrir():
            conn = soporte.connect(lib, port, tesoreria.DATABASE)
            try:
                def sql(text):
                    return soporte.query(lib, conn, text)
                if Path(sql("show data_directory")).resolve() != Path(data).resolve():
                    raise RuntimeError("La conexión no llegó al clúster de prueba")
                sql("set statement_timeout='20s'; set lock_timeout='10s'")
                yield conn, sql
            finally:
                lib.PQfinish(conn)

        with abrir() as (conn, sql):
            test = ROOT / "supabase/tests/0584_pago_previo_compra.test.sql"
            contract = test.read_text(encoding="utf-8").replace("\\set ON_ERROR_STOP on", "")
            for migration in ("0582_cuenta_pagadora_orden_proveedor", "0584_pago_previo_compra"):
                contract = contract.replace(f"\\ir ../migrations/{migration}.sql",
                                            (ROOT / f"supabase/migrations/{migration}.sql").read_text(encoding="utf-8"))
            sql(contract)
            print("0584_CONTRATO_OK", flush=True)
            soporte.replay(lib, conn, ROOT)
            sql("discard all")
            sql("set statement_timeout='20s'; set lock_timeout='10s'")
            base = ROOT / tesoreria.FIXTURES
            for src in (base / "recepcion-real-preinstalacion.sql", base / "recepcion-real-compatibilidad.sql",
                        Path(__file__).with_name("fixture.sql")):
                sql(src.read_text(encoding="utf-8"))
            secuencial(sql)
            print("0584_SECUENCIAL_OK", flush=True)
            carreras(sql, abrir)
    print("0584_CLUSTER_RETIRADO", flush=True)


def expect(sql, statement, error):
    try:
        sql(statement)
    except RuntimeError as failure:
        if error not in str(failure):
            raise
        print("RECHAZO", error, flush=True)
        return
    raise RuntimeError(f"No se observó {error}")


def crear(sql, i):
    sql("reset role")
    order = f"previo{i}"
    sql(f"select compras_test.ready_order('{order}', 'CA{9600+i}')")
    sql(usuario('contabilidad'))
    bill = sql(f"select compras_test.receive('{order}')->>'bill_id'")
    return f"'{bill}'::uuid"


def pedir(sql, key, bill, amount=12):
    return json.loads(sql(f"select compras_test.pedir('{key}',{bill},{amount})"))


def decidir(key, state="approved"):
    return f"select public.decide_purchase_payment(compras_test.id('{key}'),'{state}','Decisión documentada')"


def pagar(key):
    return f"select public.execute_purchase_payment(compras_test.id('{key}'))"


def postear(key):
    return f"select public.post_purchase_payment(compras_test.id('{key}'))"


def consultar(sql, key):
    return json.loads(sql(f"select public.list_purchase_payment_requests(p_attempt_id=>compras_test.id('{key}'))"))


def verificar_archivo(sql, bill, etiqueta):
    # Cambio aislado de deleted_at, sin modificar saldo, estado ni cabecera.
    expect(sql, f"update supplier_bills set deleted_at=clock_timestamp() where id={bill}",
           "PAYMENT_BILL_HAS_ACTIVE_PAYMENTS")
    check(sql(f"select deleted_at is null from supplier_bills where id={bill}") == "t", etiqueta)


def secuencial(sql):
    bill = crear(sql, 1)
    check(json.loads(sql(f"select public.purchase_payment_context({bill})"))["can_request"], "PENDIENTE")
    expect(sql, f"select compras_test.pago_ordinario({bill})", "PAYMENT_APPROVAL_REQUIRED")
    check(pedir(sql, "abono", bill)["status"] == "requested", "SOLICITUD")
    check(pedir(sql, "abono", bill)["status"] == "requested", "REENVIO")
    expect(sql, f"select compras_test.pedir('abono',{bill},13)", "PAYMENT_REQUEST_CONFLICT")
    expect(sql, decidir("abono"), "PAYMENT_FORBIDDEN")
    expect(sql, pagar("abono"), "PAYMENT_APPROVAL_REQUIRED")
    sql(usuario("admin-otro"))
    check(not consultar(sql, "abono"), "OTRO_TENANT_SIN_VISIBILIDAD")
    expect(sql, decidir("abono"), "PAYMENT_REQUEST_NOT_FOUND")
    sql(usuario("plataforma"))
    check(consultar(sql,"abono")[0]["status"] == "requested", "PLATAFORMA_LECTURA")
    expect(sql, decidir("abono"), "PAYMENT_FORBIDDEN")
    sql(usuario("admin"))
    pedir(sql,"propio",bill)
    expect(sql, decidir("propio"), "PAYMENT_SELF_APPROVAL")
    check(json.loads(sql(decidir("abono")))["can_execute"], "APROBADO")
    sql(usuario("contabilidad"))
    abono = json.loads(sql(pagar("abono")))
    check(abono["amount"] == 12 and abono["current_balance"] == 30, "ABONO")
    check(consultar(sql,"propio")[0]["status"] == "revoked", "SALDO_CAMBIADO_REVOCA")
    verificar_archivo(sql, bill, "ABONO_SIN_ASIENTO_PROTEGIDO")
    original = json.loads(sql(postear("abono")))
    verificar_archivo(sql, bill, "ABONO_ASENTADO_PROTEGIDO")
    check(original["payment_state"] == "linked" and original["bill_state"] == "pending", "DOS_ASIENTOS_DISTINTOS")
    check(json.loads(sql(postear("abono")))["payment_state"] == "linked", "POSTEO_REPETIDO")
    pedir(sql, "saldo", bill, 30)
    sql(usuario("admin"))
    sql(decidir("saldo"))
    pago = json.loads(sql(pagar("saldo")))
    check(pago["current_balance"] == 0 and pago["bill_state"] == "pending", "PAGO_TOTAL_SIGUE_VISIBLE")
    check(json.loads(sql(pagar("abono")))["payment_id"] == abono["payment_id"], "REGRESA_RECIBO_ORIGINAL")
    verificar_archivo(sql, bill, "TOTAL_SIN_ASIENTO_PROTEGIDO")
    check(json.loads(sql(postear("saldo")))["payment_state"] == "linked", "OP_TOTAL")
    verificar_archivo(sql, bill, "TOTAL_ASENTADO_PROTEGIDO")
    detalle = consultar(sql, "abono")[0]
    check(detalle["receipt"] == {"paid_amount": 12, "total_amount": 42, "fully_paid": False}
          and detalle["current_balance"] == 0 and pago["receipt"]["fully_paid"] is True,
          "CONSTANCIA_DE_ABONO_TRAS_LIQUIDAR")
    check([e["action"] for e in detalle["events"]] == ["requested", "approved", "paid", "payment_posted"]
          and all(set(e) == {"action", "actor_name", "reason", "created_at"} for e in detalle["events"]),
          "CRONOLOGIA_DE_UN_SOLO_INTENTO")
    pendientes = json.loads(sql(f"select public.list_purchase_payment_requests(p_bill_id=>{bill},p_pending_only=>true)"))
    check(len(pendientes) == 2 and all(d["events"] == [] for d in pendientes), "DOS_PAGOS_PENDIENTES_DE_CAUSACION")
    check(json.loads(sql(f"select public.post_purchase_order_bill(compras_test.id('previo1'),{bill})"))["outcome"] == "posted", "CAUSADA")
    check(consultar(sql,"abono")[0]["bill_state"] == "linked", "VINCULO_FINAL")
    sql(f"select public.void_supplier_payment_order('{pago['payment_id']}', 'Anulación de prueba')")
    check(consultar(sql,"saldo")[0]["payment_state"] == "void", "ANULADA")
    check(json.loads(sql(pagar("saldo")))["payment_id"] == pago["payment_id"], "MISMO_RECIBO_TRAS_ANULACION")
    check(json.loads(sql(f"select compras_test.pago_ordinario({bill})"))["paid_amount"] == 13, "PAGO_NORMAL_TRAS_CAUSACION")

    check(json.loads(sql(f"select public.list_purchase_payment_requests(p_bill_id=>{bill},p_pending_only=>true)"))==[],
          "NO_MUESTRA_CASOS_RESUELTOS")
    sql("reset role")
    sql("select compras_test.manual_bill('manual-584',next_bill_code(compras_test.id('tenant')),'manual-584')")
    sql(usuario("admin"))
    check(json.loads(sql("select compras_test.pago_ordinario(compras_test.id('manual-584'))"))["paid_amount"]==1,
          "CX_POR_PAGAR_MANUAL")
    bill = crear(sql, 3)
    pedir(sql, "liquida", bill, 42)
    sql(usuario("admin"))
    sql(decidir("liquida"))
    op = json.loads(sql(pagar("liquida")))
    sql(postear("liquida"))
    anular = f"select public.void_purchase_order_bill_with_audit_reason({bill},'Anulación de prueba')"
    check(sql(anular) == "f", "DEUDA_NO_ANULABLE_CON_PAGO")
    sql(f"select public.void_supplier_payment_order('{op['payment_id']}', 'Reverso de prueba')")
    check(sql(anular) == "t", "DEUDA_ANULABLE_TRAS_REVERSO")
    cierre = consultar(sql, "liquida")[0]
    check(cierre["payment_state"] == cierre["bill_state"] == "void"
          and cierre["receipt"]["fully_paid"] is True, "ANULACION_SIN_PERDER_CONSTANCIA")
    bill = crear(sql, 2)
    pedir(sql,"negado",bill)
    sql(usuario("admin"))
    sql(decidir("negado","rejected"))
    expect(sql,pagar("negado"),"PAYMENT_APPROVAL_REQUIRED")
    sql(usuario("contabilidad"))
    pedir(sql,"auditoria",bill)
    sql(usuario("admin"))
    sql(decidir("auditoria"))
    expect(sql,f"select compras_test.pago_ordinario({bill})","PAYMENT_APPROVAL_REQUIRED")
    expect(sql, f"update supplier_bills set paid_amount=1,status='parcial' where id={bill}", "PAYMENT_BALANCE_MISMATCH")
    sql("reset role")
    sql("""create function compras_test.fallo_auditoria() returns trigger language plpgsql as $error$
        begin raise exception 'FALLO_AUDITORIA'; end;
        $error$;
        create trigger fallo before insert on pago_previo.events for each row
          when (new.action='paid') execute function compras_test.fallo_auditoria();""")
    sql(usuario("contabilidad"))
    expect(sql,pagar("auditoria"),"FALLO_AUDITORIA")
    check(consultar(sql,"auditoria")[0]["status"]=="approved"
          and sql(f"select count(*) from supplier_payments where bill_id={bill}")=="0"
          and sql(f"select paid_amount=0 from supplier_bills where id={bill}")=="t", "ROLLBACK_AUDITORIA")
    sql("reset role;drop trigger fallo on pago_previo.events")
    sql(usuario("contabilidad"))
    op=json.loads(sql(pagar("auditoria")))
    check(op["current_balance"]==30 and "requested_by" not in op and set(op["receipt"]) ==
          {"paid_amount", "total_amount", "fully_paid"}, "REINTENTO_DATOS_MINIMOS")
    pid=op["payment_id"]
    expect(sql,f"update supplier_payments set amount=11 where id='{pid}'","PAYMENT_IMMUTABLE")
    expect(sql,f"select public.void_supplier_payment_with_audit_reason('{pid}','Reverso parcial')",
           "PAYMENT_BALANCE_MISMATCH")
    sql("reset role")
    check(sql(f"""select count(*)=1 from pago_previo.requests r
          join pago_previo.events e using (tenant_id,attempt_id)
          where r.payment_id='{pid}' and (r.receipt->>'payment_id')::uuid=r.payment_id
            and e.actor_id=r.executed_by and e.action='paid'""")=="t","EVENTO_CORRELACIONADO")
    sql("""create trigger fallo before insert on public.journal_lines
           for each row execute function compras_test.fallo_auditoria()""")
    sql(usuario("admin"))
    expect(sql,postear("auditoria"),"FALLO_AUDITORIA")
    check(sql(f"select count(*) from journal_entries where supplier_payment_id='{pid}'")=="0",
          "ROLLBACK_LINEAS")
    sql("reset role; drop trigger fallo on public.journal_lines")
    sql("""insert into accounting_settings(tenant_id,closing_date)
           values(compras_test.id('tenant'),greatest(current_date,date '2026-12-31'))
           on conflict(tenant_id) do update set closing_date=excluded.closing_date""")
    sql(usuario("contabilidad"))
    check(json.loads(sql(postear("auditoria")))["payment_state"]=="period_closed","PERIODO_CERRADO")
    expect(sql,f"select compras_test.pedir('periodo',{bill},2)","PAYMENT_PERIOD_CLOSED")
    sql("reset role;update accounting_settings set closing_date=null where tenant_id=compras_test.id('tenant')")
    sql(usuario("contabilidad"))
    check(json.loads(sql(postear("auditoria")))["payment_state"]=="linked","RECUPERA_ASIENTO")
    check(json.loads(sql(pagar("auditoria")))["payment_id"]==pid, "RECUPERA_OP_UNICA")
    check(len(json.loads(sql(f"select public.list_purchase_payment_requests(p_bill_id=>{bill},p_pending_only=>true)")))==1,
          "SOLO_PENDIENTES")


def carreras(sql, abrir):
    def preparar(i, segundo=False):
        key = f"previo{i}"
        bill = crear(sql,i)
        pedir(sql,key,bill)
        if segundo:
            pedir(sql,key+"b",bill)
        sql(usuario("admin"))
        sql(decidir(key))
        if segundo:
            sql(decidir(key+"b"))
        return bill, key

    with abrir() as (_, uno), abrir() as (_, dos), ThreadPoolExecutor(max_workers=1) as pool:
        uno(usuario("admin"))
        dos(usuario("admin2"))
        p1, p2 = uno("select pg_backend_pid()"), dos("select pg_backend_pid()")

        def cruzar(caso, a, b, error=None):
            uno("begin")
            try:
                first = uno(a)
                other = pool.submit(dos, b)
                limite = time.monotonic() + 5
                while sql(f"select {p1}=any(pg_blocking_pids({p2}))") != "t":
                    if other.done() or time.monotonic() >= limite:
                        raise RuntimeError("No se pudo confirmar la espera de " + caso)
                    time.sleep(0.02)
                print("0584_ESPERA", caso, p1, p2, flush=True)
                uno("commit")
            except Exception:
                uno("rollback")
                raise
            try:
                last = other.result(timeout=12)
            except RuntimeError as exc:
                if error and error in str(exc):
                    return first, None
                raise
            if error:
                raise RuntimeError("Faltó la negativa " + error)
            return first, last

        bill, k = preparar(10)
        a,b = cruzar("pago_repetido",pagar(k),pagar(k))
        check(json.loads(a)["payment_id"] == json.loads(b)["payment_id"],"PAGO_UNICO")
        cruzar("asiento_repetido",postear(k),postear(k))
        check(sql(f"select count(*) from public.journal_entries where supplier_payment_id='{json.loads(a)['payment_id']}'")
              == "1","ASIENTO_UNICO")
        for i in (11,12):
            bill,k = preparar(i,True)
            primero, segundo = (k,k+"b") if i == 11 else (k+"b",k)
            cruzar("dos_abonos",pagar(primero),pagar(segundo),"PAYMENT_APPROVAL_REQUIRED")
            check(sql(f"select paid_amount=12 from supplier_bills where id={bill}")=="t","SALDO_PROTEGIDO")
        bill,k = preparar(13)
        cruzar("pago_antes_de_revocar",pagar(k),decidir(k,"revoked"),"PAYMENT_REQUEST_STATE")
        bill,k = preparar(14)
        cruzar("revocar_antes_de_pagar",decidir(k,"revoked"),pagar(k),"PAYMENT_APPROVAL_REQUIRED")
        cronologia = consultar(sql, k)[0]["events"]
        check([e["action"] for e in cronologia] == ["requested", "approved", "revoked"]
              and cronologia[1]["reason"] == "Decisión documentada", "REVOCA_SIN_PERDER_EL_MOTIVO")
        for i in (15,16):
            bill,k = preparar(i)
            causar = f"select public.post_purchase_order_bill(compras_test.id('{k}'),{bill})"
            if i == 15:
                cruzar("causacion_primero",causar,pagar(k),"PAYMENT_APPROVAL_REQUIRED")
                check(consultar(sql,k)[0]["status"]=="revoked","PASA_A_PAGO_ORDINARIO")
            else:
                cruzar("pago_primero",pagar(k),causar)
                check(consultar(sql,k)[0]["bill_state"]=="linked","ASIENTO_DEUDA_TRAS_PAGO")
        for i in (17,18):
            bill,k = preparar(i)
            anular = f"select public.void_purchase_order_bill_with_audit_reason({bill},'Anulación de prueba')"
            if i == 17:
                cruzar("anulacion_primero",anular,pagar(k),"PAYMENT_APPROVAL_REQUIRED")
                check(consultar(sql,k)[0]["bill_state"]=="void","CX_POR_PAGAR_ANULADA")
            else:
                _, negativo = cruzar("pago_antes_de_anular",pagar(k),anular)
                check(negativo=="f","ANULACION_DE_CXP_PAGADA_RECHAZADA")
                check(consultar(sql,k)[0]["payment_status"]=="active","PAGO_ACTIVO")
    print("0584_CARRERAS_OK",flush=True)


if __name__ == "__main__":
    main()
