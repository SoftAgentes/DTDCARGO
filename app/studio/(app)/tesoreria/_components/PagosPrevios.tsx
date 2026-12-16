"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionButton } from "@/app/studio/_components/ui/ActionButton";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge, type BadgeTone } from "@/app/studio/_components/ui/Badge";
import { ConfirmDialog } from "@/app/studio/_components/ui/ConfirmDialog";
import { DrawerShell } from "@/app/studio/_components/ui/drawer/DrawerShell";
import { fmtMonto } from "@/lib/money";
import { CARACAS_TIME_ZONE, fechaCaracas } from "@/lib/shared/fechas-caracas";
import { paymentMethodLabel } from "@/lib/studio/treasury/types";
import {
  accionesPrevias, textoRequerido, type EstadoAsiento, type RespuestaPrevia, type SolicitudPrevia,
} from "@/lib/studio/treasury/pagos-previos";
import {
  consultarPagoPrevio, decidirPagoPrevio, ejecutarPagoPrevio, listarPagosPrevios,
  regularizarPagoPrevio,
} from "../pagos-previos-actions";

const fila: CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 };
const nota: CSSProperties = { color: "var(--ink-soft)", fontSize: 13, lineHeight: 1.5 };
const fecha = new Intl.DateTimeFormat("es-VE", {
  dateStyle: "short", timeStyle: "short", timeZone: CARACAS_TIME_ZONE,
});

function antiguedad(inicio: string) {
  const dias = Math.max(0, Math.round((Date.parse(fechaCaracas()) - Date.parse(fechaCaracas(new Date(inicio)))) / 86400000));
  return dias === 0 ? "Hoy" : dias === 1 ? "Hace 1 día" : `Hace ${dias} días`;
}

const asientos: Record<EstadoAsiento, string> = {
  linked: "Asentado", pending: "Pendiente", review: "En revisión",
  period_closed: "Período cerrado", void: "Anulado",
};

function seguimiento(s: SolicitudPrevia): [BadgeTone, string, string] {
  if (s.status === "rejected") return ["neutral", "Rechazada", "Revisa la decisión antes de solicitar otro pago."];
  if (s.status === "revoked") return ["neutral", "Revocada", "La aprobación dejó de estar vigente."];
  if (s.bill_state === "period_closed" || s.payment_state === "period_closed") {
    return ["warning", "Período cerrado", "Contabilidad debe revisar el período. Conserva la fecha original."];
  }
  if (s.bill_state === "review" || s.payment_state === "review") {
    return ["danger", "En revisión", "Contabilidad debe verificar los vínculos antes de continuar."];
  }
  if (s.status === "paid") {
    if (s.bill_state === "pending") return ["warning", "Falta asiento de la deuda", "Compras debe registrar la obligación pendiente."];
    if (s.payment_status === "void" && s.payment_state === "void") {
      return ["neutral", "Pago anulado", "La orden conserva su historial. La aprobación ya fue utilizada."];
    }
    if (s.payment_state === "pending") return ["warning", "Falta asiento del pago", "Reintenta el asiento de la orden de pago."];
    if (s.payment_status === "active" && s.payment_state === "linked" && s.bill_state === "linked") {
      return ["success", "Regularizada", "Ambos asientos están vinculados. Verifica la conciliación bancaria."];
    }
    return ["warning", "En revisión", "Verifica la orden de pago, sus asientos y las anulaciones."];
  }
  if (s.current_balance !== s.balance || s.bill_state !== "pending") {
    return ["warning", "Cambió la deuda", "Revisa la cuenta por pagar antes de continuar."];
  }
  return s.status === "requested"
    ? ["info", "Por aprobar", "Otra persona autorizada debe decidir la solicitud."]
    : ["success", "Aprobada", "Tesorería debe comprobar los datos y registrar el pago."];
}

function Estado({ solicitud }: { solicitud: SolicitudPrevia }) {
  const [tono, nombre] = seguimiento(solicitud);
  return <Badge tone={tono}>{nombre}</Badge>;
}

type Pagina = Awaited<ReturnType<typeof listarPagosPrevios>>;

export function PagosPrevios({ canPay, canPostBill, intento, billId = null }: {
  billId?: string | null; canPay: boolean; canPostBill: boolean; intento: string | null;
}) {
  const [pendientes, setPendientes] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [version, setVersion] = useState(0);
  const [resultado, setResultado] = useState<Pagina | null>(null);
  const [abierto, setAbierto] = useState<string | null>(intento);

  const consultar = (destino: number) => {
    setResultado(null);
    setPagina(destino);
    setVersion((v) => v + 1);
  };

  useEffect(() => {
    let activo = true;
    listarPagosPrevios(pagina, pendientes, billId).then((r) => {
      if (activo) setResultado(r);
    }).catch(() => {
      if (activo) setResultado({ ok: false, error: "No se pudo cargar la página. Vuelve a consultar." });
    });
    return () => { activo = false; };
  }, [pagina, version, pendientes, billId]);

  return (
    <section aria-label="Pagos previos al asiento de la deuda">
      <div style={{ ...fila, justifyContent: "space-between", marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>Pagos previos al asiento de la deuda</h2>
          {billId ? <>
            <p style={{ ...nota, margin: "4px 0" }}>Solo solicitudes de la cuenta por pagar vinculada a esta compra.</p>
            <Link className="studio-btn studio-btn-ghost studio-btn-sm" href="/studio/tesoreria?tab=previos">
              Ver historial completo
            </Link>
          </> : <p style={{ ...nota, margin: "4px 0" }}>Solicitudes y pagos de compras, incluidos los que ya saldaron la cuenta.</p>}
        </div>
        <label style={{ ...fila, gap: 6, marginLeft: "auto" }}>
          <input type="checkbox" checked={pendientes}
            onChange={(e) => { setPendientes(e.target.checked); consultar(0); }} />
          Solo pendientes
        </label>
        <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm"
          disabled={!resultado} onClick={() => consultar(0)}>Actualizar</button>
      </div>
      {!resultado ? <p role="status">Consultando solicitudes…</p>
        : !resultado.ok ? <Aviso tono="error">{resultado.error}</Aviso>
        : <>
          {resultado.data.rows.length === 0 && <p role="status">No hay solicitudes en esta página.</p>}
          {resultado.data.rows.map((s) => (
            <article key={s.attempt_id} style={{ ...fila, padding: "14px 0", borderTop: "1px solid var(--border)" }}>
              <div style={{ flex: "2 1 220px", overflowWrap: "anywhere" }}>
                <strong>{s.supplier_name}</strong>
                <div style={nota}>{s.order_code} · {s.bill_code}{s.payment_code && ` · ${s.payment_code}`}</div>
              </div>
              <div style={{ flex: "1 1 115px" }}>
                <strong style={{ fontFamily: "var(--f-mono)" }}>{fmtMonto(s.amount)}</strong>
                <div style={nota}>Saldo {fmtMonto(s.current_balance)}</div>
              </div>
              <div style={{ flex: "2 1 200px" }}>
                <Estado solicitud={s} />
                <div style={nota}>{antiguedad(s.created_at)} · {s.requested_by_name || "Solicitante registrado"}</div>
              </div>
              <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm"
                onClick={() => setAbierto(s.attempt_id)}>Revisar solicitud</button>
            </article>
          ))}
          {(pagina > 0 || resultado.data.siguiente) && (
            <nav aria-label="Páginas de pagos previos" style={{ ...fila, justifyContent: "flex-end", marginTop: 16 }}>
              <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm"
                disabled={!pagina} onClick={() => consultar(pagina - 1)}>Anterior</button>
              <span style={nota}>Página {pagina + 1}</span>
              <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm"
                disabled={!resultado.data.siguiente} onClick={() => consultar(pagina + 1)}>Siguiente</button>
            </nav>
          )}
        </>}
      {abierto && <Detalle key={abierto} intento={abierto} canPay={canPay} canPostBill={canPostBill}
        cerrar={() => { setAbierto(null); consultar(pagina); }} />}
    </section>
  );
}

type Respuesta = RespuestaPrevia<SolicitudPrevia>;

function Detalle({ intento, canPay, canPostBill, cerrar }: {
  intento: string; canPay: boolean; canPostBill: boolean; cerrar: () => void;
}) {
  const router = useRouter();
  const [s, setSolicitud] = useState<SolicitudPrevia | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [motivo, setMotivo] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [incierto, setIncierto] = useState(false);
  const bloqueo = useRef(false);

  useEffect(() => {
    let activo = true;
    consultarPagoPrevio(intento).then((r) => {
      if (!activo) return;
      if (r.ok) setSolicitud(r.data); else setError(r.error);
    }).catch(() => {
      if (activo) setError("No pudimos abrir la solicitud. Vuelve a consultar.");
    });
    return () => { activo = false; };
  }, [intento]);

  async function actuar(operacion: () => Promise<Respuesta>) {
    if (bloqueo.current) return;
    bloqueo.current = true;
    setOcupado(true);
    setError("");
    setAviso("");
    try {
      const r = await operacion();
      if (!r.ok) {
        setIncierto(true);
        setError(r.error);
        return { error: r.error };
      }
      setSolicitud(r.data);
      setMotivo("");
      setIncierto(false);
      setAviso(r.aviso ?? "");
      router.refresh();
    } catch {
      setIncierto(true);
      const message = "No pudimos confirmar el resultado. Consulta la solicitud antes de repetir la operación.";
      setError(message);
      return { error: message };
    } finally {
      setConfirmar(false);
      setOcupado(false);
      bloqueo.current = false;
    }
  }

  const editar = canPay && !incierto;
  const vigente = s?.bill_state === "pending" && s.current_balance === s.balance;
  const decidir = s?.status === "requested" && s.can_decide && editar && vigente;
  const rechazar = s?.status === "requested" && s.can_reject && editar;
  const revocar = s?.status === "approved" && s.can_revoke && editar;
  return <DrawerShell title="Seguimiento del pago" subtitle={s && `${s.order_code} · ${s.bill_code}`}
    onClose={cerrar} pending={ocupado} width={600}>
    <div style={{ padding: 20, overflow: "auto", overflowWrap: "anywhere", display: "grid", gap: 14 }}>
      {aviso && <Aviso tono="atencion">{aviso}</Aviso>}
      {error && <Aviso tono="error">{error}</Aviso>}
      {!s && !error && <p role="status">Consultando el estado actual…</p>}
      {s && <>
        <div style={{ ...fila, justifyContent: "space-between" }}>
          <strong style={{ fontFamily: "var(--f-mono)", fontSize: 22 }}>{fmtMonto(s.amount)}</strong>
          <Estado solicitud={s} />
        </div>
        <div>{seguimiento(s)[2]}</div>
        <dl style={{ margin: 0, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(min(210px,100%),1fr))" }}>
          <Dato nombre="Proveedor" valor={s.supplier_name} />
          <Dato nombre="Saldo al solicitar" valor={fmtMonto(s.balance)} />
          <Dato nombre="Saldo vigente" valor={fmtMonto(s.current_balance)} />
          <Dato nombre="Cuenta pagadora" valor={s.cash_account_name} />
          <Dato nombre="Método y fecha" valor={`${paymentMethodLabel(s.method)} · ${s.paid_at}`} />
          <Dato nombre="Referencia" valor={s.reference} />
          <Dato nombre="Referencia del soporte" valor={s.support} />
          <Dato nombre="Motivo de la excepción" valor={s.reason} />
          <Dato nombre="Solicitante" valor={s.requested_by_name || "Solicitante sin nombre"} />
          <Dato nombre="Solicitud" valor={`${fecha.format(new Date(s.created_at))} · ${antiguedad(s.created_at)}`} />
          {s.decided_at && <>
            <Dato nombre="Decisión registrada por" valor={s.decided_by_name || "Decisión automática o sin nombre"} />
            <Dato nombre="Fecha de decisión" valor={fecha.format(new Date(s.decided_at))} />
            <Dato nombre="Motivo de la decisión" valor={motivoDecision(s.decision_reason)} />
          </>}
          {s.payment_code && <Dato nombre="Orden de pago" valor={s.payment_code} />}
          {s.executed_at && <>
            <Dato nombre="Pago registrado" valor={fecha.format(new Date(s.executed_at))} />
            <Dato nombre="Registrado por" valor={s.executed_by_name || "Usuario sin nombre"} />
          </>}
          <Dato nombre="Asiento de la deuda" valor={asientos[s.bill_state]} />
          <Dato nombre="Asiento del pago" valor={s.payment_state ? asientos[s.payment_state] : "Sin pago"} />
        </dl>

        {s.status === "paid" && <section aria-label="Constancia original">
          <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Constancia original</h3>
          {s.receipt ? <dl style={{ margin: 0, display: "grid", gap: 10, gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
            <Dato nombre="Total de la deuda" valor={fmtMonto(s.receipt.total_amount)} />
            <Dato nombre="Pagado acumulado" valor={fmtMonto(s.receipt.paid_amount)} />
            <Dato nombre="Saldo al pagar" valor={fmtMonto(s.receipt.total_amount - s.receipt.paid_amount)} />
            <Dato nombre="Resultado al pagar" valor={s.receipt.fully_paid ? "Deuda saldada" : "Abono parcial"} />
          </dl> : <p style={nota}>La constancia original no está disponible. Consulta el resultado de nuevo.</p>}
        </section>}

        {(decidir || rechazar || revocar) && <>
          <div>
            <label className="studio-label" htmlFor="tes-decision">Motivo de la decisión</label>
            <textarea id="tes-decision" className="studio-input" value={motivo} required maxLength={500}
              disabled={ocupado} rows={2} onChange={(e) => setMotivo(e.target.value)} />
            <small style={nota}>Usa referencias internas, sin datos bancarios ni personales.</small>
          </div>
          <div style={fila}>
            {decidir && <ActionButton idleLabel="Aprobar" successLabel={null} disabled={ocupado || !textoRequerido(motivo)}
              onAction={() => actuar(() => decidirPagoPrevio(intento, "approved", motivo))} />}
            {rechazar && <ActionButton idleLabel="Rechazar" variant="danger" successLabel={null} disabled={ocupado || !textoRequerido(motivo)}
              onAction={() => actuar(() => decidirPagoPrevio(intento, "rejected", motivo))} />}
            {revocar && <ActionButton idleLabel="Revocar" variant="danger" successLabel={null} disabled={ocupado || !textoRequerido(motivo)}
              onAction={() => actuar(() => decidirPagoPrevio(intento, "revoked", motivo))} />}
          </div>
        </>}

        {editar && s.status === "approved" && vigente && s.can_execute && <>
          <button className="studio-btn studio-btn-primary" type="button" disabled={ocupado} onClick={() => setConfirmar(true)}>
            Registrar pago aprobado
          </button>
          <ConfirmDialog open={confirmar} pending={ocupado} onCancel={() => setConfirmar(false)}
            title="Registrar pago aprobado"
            message={`Causación pendiente. Se descontarán ${fmtMonto(s.amount)} de ${s.bill_code} (${s.order_code}) para ${s.supplier_name} desde ${s.cash_account_name}. Saldo actual ${fmtMonto(s.current_balance)}. La transferencia bancaria se realiza por separado.`}
            confirmLabel="Confirmar registro"
            onConfirm={async () => { await actuar(() => ejecutarPagoPrevio(intento)); }} />
        </>}

        {editar && s.status === "paid" && <div style={fila}>
          {s.bill_state === "pending" && canPostBill &&
            <ActionButton idleLabel="Registrar asiento de la deuda" disabled={ocupado} successLabel={null}
              onAction={() => actuar(() => regularizarPagoPrevio(intento, "bill"))} />}
          {s.payment_state === "pending" && s.payment_status === "active" && s.can_post &&
            <ActionButton idleLabel="Reintentar asiento del pago" disabled={ocupado} successLabel={null}
              onAction={() => actuar(() => regularizarPagoPrevio(intento, "payment"))} />}
        </div>}
        <section aria-label="Historial de cambios">
          <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Historial de cambios</h3>
          {s.events?.length ? <ol style={{ paddingLeft: 22, margin: 0 }}>
            {s.events.map((evento, i) => (
              <li key={i} style={{ marginBottom: 8 }}>
                <strong>{accionesPrevias[evento.action]}</strong>
                <div style={nota}>
                  <time dateTime={evento.created_at}>{fecha.format(new Date(evento.created_at))}</time>
                  {" · "}{evento.actor_name || "Sin nombre registrado"}
                </div>
                {evento.reason && <div>{motivoDecision(evento.reason)}</div>}
              </li>
            ))}
          </ol> : <p style={nota}>El historial no está disponible. Consulta el resultado de nuevo.</p>}
        </section>
      </>}
      {(s || error) && <button className="studio-btn studio-btn-ghost studio-btn-sm" type="button" disabled={ocupado}
        onClick={() => void actuar(() => consultarPagoPrevio(intento))}>Consultar resultado</button>}
    </div>
  </DrawerShell>;
}

function motivoDecision(motivo: string | null) {
  if (motivo === "bill_posted") return "Se registró el asiento de la deuda.";
  if (motivo === "bill_void") return "Se anuló la cuenta por pagar.";
  if (motivo === "balance_changed") return "Cambió el saldo de la cuenta por pagar.";
  return motivo;
}

function Dato({ nombre, valor }: { nombre: string; valor: string | null }) {
  return <div><dt style={nota}>{nombre}</dt><dd style={{ margin: 0, fontWeight: 600 }}>{valor || "—"}</dd></div>;
}
