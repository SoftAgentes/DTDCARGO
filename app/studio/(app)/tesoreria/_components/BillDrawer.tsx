"use client";

import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { fmtTasa } from "@/lib/money";
import { tasaPersistible } from "@/lib/shared/fx";

/**
 * Drawer de la CxP (SDD-0044): datos de la cuenta por pagar + proveedor +
 * Registrar pago (orden OP-) + historial de pagos + anular CxP/orden.
 * SDD-0631: «Costo de contenedor» liga la CxP a un contenedor y, opcional, a
 * un embarque; ese costo entra al margen en Costing & Margen.
 *
 * NewBillDrawer: alta de CxP (proveedor + cuenta de gasto + monto + venc.).
 *
 * El pago y las anulaciones usan las server actions del módulo. El historial
 * se carga al abrir vía getBillHistory.
 */

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/app/studio/_components/icons";
import { ActionButton } from "@/app/studio/_components/ui/ActionButton";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { ConfirmDialog } from "@/app/studio/_components/ui/ConfirmDialog";
import { DateField } from "@/app/studio/_components/ui/DateField";
import { NumericInput } from "@/app/studio/_components/ui/NumericInput";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import {
  DrawerShell,
  DrawerFooter,
} from "@/app/studio/_components/ui/drawer/DrawerShell";
import {
  BILL_COST_CATEGORY_OPTIONS,
  costCategoryLabel,
  billStatusLabel,
  billStatusTone,
  paymentMethodLabel,
  PAYMENT_METHOD_OPTIONS,
  supplierTypeLabel,
  type BillCostLink,
  type PaymentMethod,
  type Supplier,
  errorPagoSinTasa,
} from "@/lib/studio/treasury/types";
import {
  currencyLabel,
  INVOICE_CURRENCY_OPTIONS,
  type InvoiceCurrency,
} from "@/lib/studio/invoice-types";
import type { Payable, SupplierPaymentView } from "@/lib/studio/treasury/bill-queries";
import {
  cifraTesoreria,
  equivalenteUsd,
  errorDeTasa,
  ETIQUETA_SIN_TASA,
  monedaDelCampo,
  montoEnUsd,
  quedanTexto,
  TASA_LA_FIJA_EL_SERVIDOR,
  tasaVigenteEn,
  textoTasaVigente,
  unidadDeTasa,
  type TasasRecientes,
} from "./monto-en-usd";
import { EtiquetaSinTasa } from "./EtiquetaSinTasa";
import type { CostLinkData } from "@/lib/studio/treasury/cost-link-queries";
import type { CostCategoryKey } from "@/lib/studio/costing/types";
import {
  createBill,
  getBillHistory,
  linkBillCost,
  registerPayment,
  voidBill,
  voidPayment,
} from "../actions";

import { consultarPagoPrevio, contextoPagoPrevio, solicitarPagoPrevio } from "../pagos-previos-actions";
import {
  textoRequerido, type ContextoPrevio, type PedidoPrevio,
} from "@/lib/studio/treasury/pagos-previos";

/** Cuenta (subset para los selects). */
export type AccountOption = { id: string; code: string; name: string };

type VoidIntent =
  | { kind: "bill" }
  | { kind: "payment"; id: string; code: string };

// ── Drawer de la CxP ───────────────────────────────────────────

export function BillDrawer({
  canPay = true,
  onPrevios,
  payable,
  supplier,
  cashAccounts,
  costLinks,
  onClose,
}: {
  canPay?: boolean;
  onPrevios?: (id: string) => void;
  payable: Payable;
  supplier: Supplier | null;
  cashAccounts: AccountOption[];
  costLinks?: CostLinkData;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const bill = payable.bill;

  const [error, setError] = useState<string | null>(null);
  const [showPay, setShowPay] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [voidIntent, setVoidIntent] = useState<VoidIntent | null>(null);
  const [voidPending, setVoidPending] = useState(false);
  const [history, setHistory] = useState<{ payments: SupplierPaymentView[] } | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    getBillHistory(bill.id)
      .then((h) => {
        if (active) setHistory(h);
      })
      .catch(() => {
        if (active) setHistory({ payments: [] });
      });
    return () => {
      active = false;
    };
  }, [bill.id]);

  const refresh = () => router.refresh();
  const reloadHistory = () =>
    getBillHistory(bill.id).then(setHistory).catch(() => {});

  return (
    <>
    <DrawerShell
      title={bill.bill_code}
      subtitle={`${bill.supplier_name} · saldo ${montoEnUsd(payable.balanceUsd, payable.balance, bill.currency)}`}
      onClose={onClose}
      pending={requesting}
      width={640}
    >
      <div
        style={{
          flex: 1,
          overflow: "auto",
          padding: "20px 22px",
          display: "flex",
          flexDirection: "column",
          gap: 18,
        }}
      >
        {error && (
          <Aviso tono="error" compacto>
            {error}
          </Aviso>
        )}

        {/* Estado + saldo */}
        <div
          style={{
            padding: "14px 16px",
            borderRadius: "var(--r-md)",
            background: `var(--${billStatusTone(bill.status)}-bg)`,
            borderLeft: `4px solid var(--${billStatusTone(bill.status)})`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div>
            <Badge tone={billStatusTone(bill.status)}>
              {billStatusLabel(bill.status)}
            </Badge>
            <div
              style={{
                font: "600 12px/1.4 var(--f-sans)",
                color:
                  (payable.daysOverdue ?? 0) > 0
                    ? "var(--danger)"
                    : "var(--ink-soft)",
                marginTop: 8,
              }}
            >
              {payable.daysOverdue == null
                ? "Sin fecha de vencimiento"
                : payable.daysOverdue > 0
                  ? `Vencida hace ${payable.daysOverdue} días`
                  : payable.daysOverdue === 0
                    ? "Vence hoy"
                    : `Vence en ${Math.abs(payable.daysOverdue)} días`}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                font: "700 9.5px/1 var(--f-sans)",
                color: "var(--ink-soft)",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                marginBottom: 4,
              }}
            >
              Saldo a pagar
            </div>
            <div style={{ font: "900 24px/1 var(--f-display)", color: "var(--ink)" }}>
              {cifraTesoreria(payable.balanceUsd, payable.balance, bill.currency).texto}
              {payable.balanceUsd === null && <EtiquetaSinTasa />}
            </div>
          </div>
        </div>

        {/* Registrar pago */}
        {!showPay ? (
          canPay && payable.balance > 0 &&
          bill.status !== "anulada" && (
            <button
              type="button"
              className="studio-btn studio-btn-primary"
              onClick={() => setShowPay(true)}
              style={{ alignSelf: "flex-start" }}
            >
              <span style={{ display: "inline-flex" }}>{Icon.invoice(14)}</span>
              Registrar pago
            </button>
          )
        ) : (
          <PayForm
            payable={payable}
            onRequesting={setRequesting}
            onRequested={(id) => {
              toast.success("Solicitud enviada. El pago queda pendiente de aprobación.");
              setShowPay(false);
              onPrevios?.(id);
            }}
            cashAccounts={cashAccounts}
            onCancel={() => setShowPay(false)}
            onError={setError}
            onDone={(paymentCode, fullyPaid) => {
              toast.success(
                `Pago ${fullyPaid ? "total" : "parcial"} registrado en ${bill.bill_code}${paymentCode ? ` · orden ${paymentCode}` : ""}`,
              );
              setShowPay(false);
              refresh();
              reloadHistory();
            }}
          />
        )}

        {/* Datos de la CxP + proveedor */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <Field label="Proveedor" value={bill.supplier_name} />
          <Field
            label="Tipo"
            value={supplier ? supplierTypeLabel(supplier.type, supplier.country) : "—"}
          />
          <Field
            label="Concepto"
            value={bill.concept ?? "—"}
          />
          <Field
            label="Referencia"
            value={bill.reference ?? "—"}
            mono
          />
          <Field
            label="Emitida / vence"
            value={`${bill.issue_date} → ${bill.due_date}`}
            mono
          />
          <Field
            label="Total / pagado"
            value={`${cifraTesoreria(payable.totalUsd, bill.total_amount, bill.currency).texto} / ${cifraTesoreria(payable.paidUsd, bill.paid_amount, bill.currency).texto}${payable.totalUsd === null || payable.paidUsd === null ? ` · ${ETIQUETA_SIN_TASA}` : ""}`}
            mono
          />
          <Field
            label="Moneda"
            value={
              bill.currency === "USD"
                ? "USD"
                : `${bill.currency}${bill.fx_rate ? ` @ ${fmtTasa(bill.fx_rate)}` : ""}`
            }
            mono
          />
          <Field
            label="Asiento causación"
            value={bill.journal_entry_id ? "Asentado" : "—"}
          />
        </div>

        <BillCostLinkSection
          billId={bill.id}
          voided={!canPay || bill.status === "anulada"}
          costLinks={costLinks}
          current={
            costLinks?.links[bill.id] ?? {
              consolidationId: null,
              shipmentId: bill.shipment_id,
              costCategory: null,
            }
          }
          onSaved={(msg) => {
            toast.success(msg);
            refresh();
          }}
          onError={setError}
        />

        {/* Historial de pagos */}
        <PaymentHistory
          history={history}
          canPay={canPay}
          onRequestVoid={(paymentId, code) => {
            setError(null);
            setVoidIntent({ kind: "payment", id: paymentId, code });
          }}
        />

        {/* Anular CxP (solo sin pagos) */}
        {canPay && bill.status !== "anulada" && bill.paid_amount === 0 && (
          <div
            style={{
              borderTop: "1px solid var(--border)",
              paddingTop: 14,
              display: "flex",
              justifyContent: "flex-end",
            }}
          >
            <button
              type="button"
              className="studio-btn studio-btn-danger studio-btn-sm"
              onClick={() => {
                setError(null);
                setVoidIntent({ kind: "bill" });
              }}
            >
              Anular CxP
            </button>
          </div>
        )}
      </div>
    </DrawerShell>
    <ConfirmDialog
      open={voidIntent !== null}
      danger
      reason
      reasonRequired
      initialFocus="reason"
      title={
        voidIntent?.kind === "payment"
          ? "Anular orden de pago"
          : "Anular cuenta por pagar"
      }
      message={
        voidIntent?.kind === "payment"
          ? `La orden ${voidIntent.code} se anulará y se revertirá su saldo. Indica el motivo.`
          : `La CxP ${bill.bill_code} quedará anulada en el historial. Indica el motivo.`
      }
      confirmLabel="Confirmar anulación"
      pending={voidPending}
      error={error ?? undefined}
      onCancel={() => {
        if (!voidPending) setVoidIntent(null);
      }}
      onConfirm={async (reason) => {
        if (!voidIntent) return;
        setVoidPending(true);
        setError(null);

        if (voidIntent.kind === "payment") {
          const result = await voidPayment(voidIntent.id, reason);
          if (result.error) {
            setError(result.error);
            setVoidPending(false);
            return;
          }
          toast.info(`Orden ${voidIntent.code} anulada · se revirtió el saldo`);
          reloadHistory();
        } else {
          const result = await voidBill(bill.id, reason);
          if (result.error) {
            setError(result.error);
            setVoidPending(false);
            return;
          }
          toast.info(`CxP ${bill.bill_code} anulada`);
          onClose();
        }

        setVoidIntent(null);
        setVoidPending(false);
        refresh();
      }}
    />
    </>
  );
}

function PayForm({
  onRequested,
  onRequesting,
  payable,
  cashAccounts,
  onCancel,
  onError,
  onDone,
}: {
  payable: Payable;
  cashAccounts: AccountOption[];
  onCancel: () => void;
  onError: (m: string) => void;
  onRequested: (id: string) => void;
  onRequesting: (value: boolean) => void;
  onDone: (paymentCode: string | undefined, fullyPaid: boolean) => void;
}) {
  const balance = payable.balance;
  const bill = payable.bill;
  // Sam, 2026-12-01 («Solo dólares», modelo QuickBooks): el pago hereda la
  // moneda y la tasa de la CxP. Sin tasa guardada no se puede registrar.
  const pagoSinTasa = errorPagoSinTasa(bill);
  const [amountError, setAmountError] = useState<string | null>(null);
  const today = fechaCaracas();
  const [amount, setAmount] = useState<string>(String(balance));
  const [cashAccountId, setCashAccountId] = useState<string>(
    cashAccounts[0]?.id ?? "",
  );
  const [method, setMethod] = useState<PaymentMethod>("transferencia");
  const [paidAt, setPaidAt] = useState<string>(today);
  const [paidAtValid, setPaidAtValid] = useState(true);
  const [reference, setReference] = useState<string>("");

  const [context, setContext] = useState<ContextoPrevio | null>(null);
  const [reason, setReason] = useState("");
  const [support, setSupport] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const [sending, setSending] = useState(false);
  const attempt = useRef<PedidoPrevio | null>(null);

  useEffect(() => {
    if (!bill.purchase_order_id) return;
    let active = true;
    const review: ContextoPrevio = { state: "review", order_id: null, can_request: false };
    contextoPagoPrevio(bill.id)
      .then((r) => {
        if (!active) return;
        setContext(r.ok && r.data.order_id === bill.purchase_order_id ? r.data : review);
      })
      .catch(() => { if (active) setContext(review); });
    return () => { active = false; };
  }, [bill.id, bill.purchase_order_id]);

  if (bill.purchase_order_id && !context) {
    return <p role="status">Consultando el asiento de la obligación…</p>;
  }
  const previa = context?.state === "pending";
  if (context?.state === "review" || context?.state === "period_closed" || (previa && !context.can_request)) {
    return (
      <div>
        <Aviso tono="atencion">
          {context.state === "period_closed" ? "El período está cerrado. Solicita la revisión de Contabilidad."
            : "No podemos confirmar que esta compra admita el pago. Revisa su estado y tus permisos antes de intentarlo de nuevo."}
        </Aviso>
        <button type="button" className="studio-btn studio-btn-ghost" onClick={onCancel}>Volver</button>
      </div>
    );
  }

  async function solicitar() {
    if (!paidAt || !paidAtValid) return { error: "Revisa la fecha del pago." };
    onError("");
    setSending(true);
    onRequesting(true);
    try {
      if (!attempt.current) {
        attempt.current = {
          attemptId: crypto.randomUUID(), billId: bill.id, amount: amt, cashAccountId,
          method, paidAt, reference: reference.trim() || null, notes: null, reason, support,
        };
      }
      const pedido = attempt.current;
      const result = uncertain
        ? await consultarPagoPrevio(pedido.attemptId)
        : await solicitarPagoPrevio(pedido);
      if (result.ok && result.data.bill_id === bill.id && result.data.attempt_id === pedido.attemptId) {
        onRequested(pedido.attemptId);
        return;
      }
      if (!result.ok && !result.incierto && !uncertain) {
        attempt.current = null;
        return { error: result.error };
      }
    } catch {
      // Una respuesta perdida puede corresponder a una solicitud ya registrada.
    } finally {
      setSending(false);
      onRequesting(false);
    }
    setUncertain(true);
    return { error: "Consulta la solicitud antes de generar otra. También puedes revisar Pagos previos." };
  }

  const amt = Number(amount) || 0;
  const noCashAccounts = cashAccounts.length === 0;
  const valid =
    amt > 0 && amt <= balance + 1e-6 && !!cashAccountId && !noCashAccounts && !pagoSinTasa &&
    !!paidAt && paidAtValid;
  const equivalente = equivalenteUsd(amt, bill.currency, bill.fx_rate);
  const errorDelMonto = pagoSinTasa ?? amountError;

  return (
    <div
      style={{
        padding: "16px 16px 14px",
        borderRadius: "var(--r-md)",
        border: "1px solid var(--border)",
        background: "var(--bg-elevated)",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div className="studio-eyebrow">{previa ? "Pago previo · Causación pendiente" : "Registrar pago"}</div>
      {previa && <Aviso tono="atencion" compacto>Otra persona debe aprobar el pago antes de registrarlo. La solicitud no modifica el saldo.</Aviso>}
      <fieldset disabled={sending || uncertain} style={{ display: "contents", border: 0 }}>

      <div>
        <label className="studio-label" htmlFor="tes-pay-amount">
          Monto a pagar ({payable.bill.currency})
        </label>
        <NumericInput
          id="tes-pay-amount"
          type="currency"
          currency={monedaDelCampo(bill.currency)}
          min={0}
          max={balance}
          placeholder="0,00"
          value={amount === "" ? null : Number(amount)}
          onChange={(v) => {
            setAmountError(null);
            setAmount(v != null ? String(v) : "");
          }}
          aria-invalid={errorDelMonto ? true : undefined}
          aria-describedby={errorDelMonto ? "tes-pay-amount-error" : undefined}
        />
        {errorDelMonto && (
          <p
            id="tes-pay-amount-error"
            style={{
              font: "500 11px/1.3 var(--f-sans)",
              color: "var(--danger)",
              margin: "var(--s-1) 0 0",
            }}
          >
            {errorDelMonto}
          </p>
        )}
        {!pagoSinTasa && equivalente && (
          <p
            data-equivalente-usd
            style={{
              font: "600 11px/1.3 var(--f-mono)",
              color: "var(--ink)",
              margin: "var(--s-1) 0 0",
            }}
          >
            {equivalente}
          </p>
        )}
        {!pagoSinTasa && amt > 0 && amt <= balance + 1e-6 && (
          <p
            style={{
              font: "500 11px/1.3 var(--f-sans)",
              color: amt >= balance - 1e-6 ? "var(--ink-soft)" : "var(--warning)",
              margin: "var(--s-1) 0 0",
            }}
          >
            {amt >= balance - 1e-6
              ? "Pago total · salda la CxP."
              : `Abono parcial · quedan ${quedanTexto(balance - amt, bill.currency, bill.fx_rate)} pendientes.`}
          </p>
        )}
      </div>

      <div>
        <label className="studio-label" htmlFor="tes-pay-cash">
          Cuenta de caja / banco que paga
        </label>
        {noCashAccounts ? (
          <p
            style={{
              font: "500 11.5px/1.4 var(--f-sans)",
              color: "var(--warning)",
              margin: "var(--s-1) 0 0",
            }}
          >
            No hay cuentas de caja/banco en el plan de cuentas. Siembra el plan
            en Contabilidad para registrar pagos con asiento.
          </p>
        ) : (
          <select
            id="tes-pay-cash"
            className="studio-input"
            value={cashAccountId}
            onChange={(e) => setCashAccountId(e.target.value)}
          >
            {cashAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.code} · {a.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div>
          <label className="studio-label" htmlFor="tes-pay-method">
            Método
          </label>
          <select
            id="tes-pay-method"
            className="studio-input"
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
          >
            {PAYMENT_METHOD_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="studio-label" htmlFor="tes-pay-date">
            Fecha
          </label>
          <DateField
            id="tes-pay-date"
            value={paidAt}
            onChange={setPaidAt}
            onValidityChange={setPaidAtValid}
            required
          />
        </div>
      </div>

      <div>
        <label className="studio-label" htmlFor="tes-pay-ref">
          Referencia <span style={{ color: "var(--ink-soft)" }}>(opcional)</span>
        </label>
        <input
          id="tes-pay-ref"
          type="text"
          className="studio-input"
          placeholder={previa ? "Referencia interna" : "Nro de transferencia, hash USDT, captura…"}
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />
      </div>

      {previa && (
        <>
          <div>
            <label htmlFor="tes-previo-motivo" className="studio-label">Motivo de la excepción</label>
            <textarea id="tes-previo-motivo" className="studio-input" rows={2} required maxLength={500}
              value={reason} onChange={(e) => setReason(e.target.value)} aria-describedby="tes-previo-ayuda" />
          </div>
          <div>
            <label htmlFor="tes-previo-soporte" className="studio-label">Referencia del soporte</label>
            <input id="tes-previo-soporte" className="studio-input" value={support} required maxLength={500}
              onChange={(e) => setSupport(e.target.value)} aria-describedby="tes-previo-ayuda" />
            <small id="tes-previo-ayuda">Usa solo referencias internas, sin datos bancarios ni personales.</small>
          </div>
        </>
      )}
      </fieldset>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap" }}>
        <button
          type="button"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          onClick={onCancel}
          disabled={sending}
        >
          Cancelar
        </button>
        {previa ? (
          <ActionButton
            idleLabel={uncertain ? "Recuperar solicitud" : "Solicitar aprobación"}
            loadingLabel={uncertain ? "Consultando…" : "Enviando…"}
            successLabel={null}
            disabled={!valid || !paidAt || !textoRequerido(reason) || !textoRequerido(support)}
            onAction={solicitar}
            onError={onError}
          />
        ) : (
        <ActionButton
          variant="primary"
          size="sm"
          idleLabel="Confirmar pago"
          loadingLabel="Registrando…"
          successLabel="Pago registrado"
          idleIcon={Icon.check(13)}
          successIcon={Icon.check(13)}
          disabled={!valid}
          onAction={async () => {
            if (!paidAt || !paidAtValid) return { error: "Revisa la fecha del pago." };
            onError("");
            const r = await registerPayment(payable.bill.id, {
              amount: amt,
              cashAccountId,
              method,
              paidAt,
              reference: reference.trim() || null,
            });
            if (r.error) {
              // El detalle va en el campo y el foco a él; el error general solo
              // apunta al campo, para no repetir el mismo texto dos veces.
              if (r.fieldErrors?.amount) {
                setAmountError(r.fieldErrors.amount);
                setTimeout(() => document.getElementById("tes-pay-amount")?.focus(), 0);
                return { error: "No se registró el pago: revisa el monto." };
              }
              return { error: r.error };
            }
            onDone(r.paymentCode, r.fullyPaid ?? amt >= balance - 1e-6);
            return undefined;
          }}
          onError={onError}
        />
        )}
      </div>
    </div>
  );
}

function PaymentHistory({
  canPay,
  history,
  onRequestVoid,
}: {
  canPay: boolean;
  history: { payments: SupplierPaymentView[] } | null;
  onRequestVoid: (paymentId: string, code: string) => void;
}) {
  if (!history) {
    return (
      <p
        style={{
          font: "500 12px/1.4 var(--f-sans)",
          color: "var(--ink-soft)",
          margin: 0,
        }}
      >
        Cargando historial…
      </p>
    );
  }

  const { payments } = history;

  return (
    <div>
      <div className="studio-eyebrow" style={{ marginBottom: 10 }}>
        Órdenes de pago · {payments.length}
      </div>
      {payments.length === 0 ? (
        <div
          style={{
            padding: 16,
            textAlign: "center",
            border: "1px dashed var(--border-strong)",
            borderRadius: "var(--r-md)",
            font: "500 12px/1.5 var(--f-sans)",
            color: "var(--ink-soft)",
          }}
        >
          Sin pagos registrados todavía.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {payments.map((p, i) => (
            <div
              key={p.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "10px 0",
                borderTop: i > 0 ? "1px solid var(--border)" : 0,
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{ font: "700 12px/1.2 var(--f-mono)", color: "var(--ink)" }}
                >
                  {p.payment_code}
                </div>
                <div
                  style={{
                    font: "500 10.5px/1.3 var(--f-sans)",
                    color: "var(--ink-soft)",
                    marginTop: 2,
                  }}
                >
                  {paymentMethodLabel(p.method)} · {p.paid_at}
                  {p.reference ? ` · ${p.reference}` : ""}
                  {p.journal_entry_id ? " · asentado" : ""}
                </div>
              </div>
              <div style={{ font: "700 12.5px/1 var(--f-mono)", color: "var(--ink)" }}>
                {cifraTesoreria(p.amount_usd, p.amount, p.currency).texto}
                {p.amount_usd === null && <EtiquetaSinTasa />}
              </div>
              <button
                type="button"
                className="studio-btn studio-btn-ghost studio-btn-xs"
                style={{ color: "var(--danger)" }}
                disabled={!canPay}
                onClick={() => onRequestVoid(p.id, p.payment_code)}
              >
                Anular
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Drawer de nueva CxP ────────────────────────────────────────

export function NewBillDrawer({
  suppliers,
  expenseAccounts,
  costLinks,
  tasasRecientes = {},
  onClose,
}: {
  suppliers: Supplier[];
  expenseAccounts: AccountOption[];
  costLinks?: CostLinkData;
  /** Filas recientes del catálogo por moneda: de ellas sale la que congela el servidor si la tasa queda vacía (0569). */
  tasasRecientes?: TasasRecientes;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const today = fechaCaracas();

  const [supplierId, setSupplierId] = useState<string>(suppliers[0]?.id ?? "");
  const [concept, setConcept] = useState<string>("");
  const [expenseAccountId, setExpenseAccountId] = useState<string>(() => {
    // Estilo QBO: arranca con la cuenta por defecto del 1er proveedor, si la tiene.
    const def = suppliers[0]?.default_expense_account_id;
    if (def && expenseAccounts.some((a) => a.id === def)) return def;
    return expenseAccounts[0]?.id ?? "";
  });
  const [currency, setCurrency] = useState<InvoiceCurrency>(
    suppliers[0]?.default_currency ?? "USD",
  );
  const [fxRate, setFxRate] = useState<string>("");
  // Sam, 2026-12-01 («Solo dólares», modelo QuickBooks): fuera de USD/USDT la
  // CxP lleva tasa. Regla de la 0569, sin cambios: la escrita o, si queda vacía,
  // la vigente del catálogo (el servidor la congela con su fuente y fecha). Solo
  // se bloquea si no hay ninguna de las dos; el error va en el campo.
  const [fxError, setFxError] = useState<string | null>(null);
  const [totalAmount, setTotalAmount] = useState<string>("");
  const [issueDate, setIssueDate] = useState<string>(today);
  const [issueDateValid, setIssueDateValid] = useState(true);
  const [dueDate, setDueDate] = useState<string>("");
  const [dueDateValid, setDueDateValid] = useState(true);
  const [reference, setReference] = useState<string>("");
  const [costLink, setCostLink] = useState<BillCostLink>(EMPTY_LINK);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const total = Number(totalAmount) || 0;
  const needsFx = currency === "VES" || currency === "CNY";
  const tasaEscrita = fxRate.trim() ? Number(fxRate) : null;
  // La misma elección que `fx_rate_on(emisión)` en el servidor. Hay catálogo si
  // llegó alguna fila; si ninguna es <= emisión (o no sirve), no se muestra
  // cifra: la fija el servidor al guardar.
  const filasDelCatalogo = needsFx ? (tasasRecientes[currency as "VES" | "CNY"] ?? []) : [];
  const elegida = needsFx ? tasaVigenteEn(filasDelCatalogo, issueDate) : null;
  const vigente = elegida && tasaPersistible(elegida.rate) !== null ? elegida : null;
  const hayCatalogo = filasDelCatalogo.length > 0;
  const tasaParaVer = tasaEscrita ?? vigente?.rate ?? null;
  const equivalente = needsFx || currency === "USDT" ? equivalenteUsd(total, currency, tasaParaVer) : null;

  /** Marca el error de la tasa y lleva el foco al campo. */
  const marcarErrorDeTasa = (mensaje: string) => {
    setFxError(mensaje);
    // Después del render: el campo ya tiene aria-invalid y su descripción.
    setTimeout(() => document.getElementById("nb-fx")?.focus(), 0);
  };
  const canSubmit =
    !!supplierId &&
    !!expenseAccountId &&
    total > 0 &&
    !!issueDate && issueDateValid &&
    !!dueDate && dueDateValid &&
    expenseAccounts.length > 0;

  const onSupplierChange = (id: string) => {
    setSupplierId(id);
    const s = suppliers.find((x) => x.id === id);
    if (s) {
      setCurrency(s.default_currency);
      setFxError(null);
      // Autollenar la cuenta de gasto por defecto del proveedor (estilo QBO).
      if (
        s.default_expense_account_id &&
        expenseAccounts.some((a) => a.id === s.default_expense_account_id)
      ) {
        setExpenseAccountId(s.default_expense_account_id);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || pending) return;
    setError(null);
    // Sin tasa no se guarda: ni se llama al servidor. Vacía con tasa vigente
    // sí se guarda (va `fxRate: null` y el servidor congela la vigente).
    const faltaTasa = !needsFx
      ? null
      : tasaEscrita !== null
        ? tasaPersistible(tasaEscrita) === null
          ? "La tasa escrita no sirve: debe ser mayor que 0."
          : null
        : hayCatalogo
          ? null
          : errorDeTasa(currency, null);
    setFxError(null);
    if (faltaTasa) {
      marcarErrorDeTasa(faltaTasa);
      return;
    }
    setPending(true);
    const r = await createBill({
      supplierId,
      concept: concept.trim() || null,
      expenseAccountId,
      currency,
      fxRate: needsFx ? tasaEscrita : null,
      totalAmount: total,
      issueDate,
      dueDate,
      reference: reference.trim() || null,
      shipmentId: costLink.shipmentId,
      consolidationId: costLink.consolidationId,
      costCategory: costLink.costCategory,
      notes: null,
    });
    setPending(false);
    if (r.error) {
      // El error de la tasa va en su campo (y el aviso de abajo lo anuncia); no se repite arriba.
      if (r.fieldErrors?.fxRate) marcarErrorDeTasa(r.fieldErrors.fxRate);
      else setError(r.error);
      return;
    }
    toast.success(`CxP ${r.billCode ?? ""} creada · asiento de causación`);
    onClose();
    router.refresh();
  };

  return (
    <DrawerShell
      title="Nueva cuenta por pagar"
      subtitle="Causa el costo/gasto y la obligación con el proveedor"
      onClose={onClose}
      pending={pending}
      width={620}
    >
      <form
        id="new-bill-form"
        onSubmit={handleSubmit}
        style={{
          flex: 1,
          overflow: "auto",
          padding: "20px 22px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {error && (
          <Aviso tono="error" compacto>
            {error}
          </Aviso>
        )}

        <div>
          <label className="studio-label" htmlFor="nb-supplier">
            Proveedor
          </label>
          <select
            id="nb-supplier"
            className="studio-input"
            value={supplierId}
            onChange={(e) => onSupplierChange(e.target.value)}
          >
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.supplier_code} · {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="studio-label" htmlFor="nb-expense">
            Cuenta de costo / gasto a imputar
          </label>
          {expenseAccounts.length === 0 ? (
            <p
              style={{
                font: "500 11.5px/1.4 var(--f-sans)",
                color: "var(--warning)",
                margin: "var(--s-1) 0 0",
              }}
            >
              No hay cuentas de costo/gasto en el plan. Siembra el plan en
              Contabilidad.
            </p>
          ) : (
            <select
              id="nb-expense"
              className="studio-input"
              value={expenseAccountId}
              onChange={(e) => setExpenseAccountId(e.target.value)}
            >
              {expenseAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} · {a.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label className="studio-label" htmlFor="nb-concept">
            Concepto <span style={{ color: "var(--ink-soft)" }}>(opcional)</span>
          </label>
          <input
            id="nb-concept"
            type="text"
            className="studio-input"
            placeholder="Flete contenedor MSKU-..., comisión agente, etc."
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 10 }}>
          <div>
            <label className="studio-label" htmlFor="nb-total">
              Monto total
            </label>
            <NumericInput
              id="nb-total"
              type="currency"
              currency={monedaDelCampo(currency)}
              min={0}
              placeholder="0,00"
              value={totalAmount === "" ? null : Number(totalAmount)}
              onChange={(v) => setTotalAmount(v != null ? String(v) : "")}
            />
            {equivalente && (
              <p
                data-equivalente-usd
                style={{
                  font: "600 11px/1.3 var(--f-mono)",
                  color: "var(--ink)",
                  margin: "var(--s-1) 0 0",
                }}
              >
                {equivalente}
              </p>
            )}
          </div>
          <div>
            <label className="studio-label" htmlFor="nb-currency">
              Moneda
            </label>
            <select
              id="nb-currency"
              className="studio-input"
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value as InvoiceCurrency);
                setFxError(null);
              }}
            >
              {INVOICE_CURRENCY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {needsFx && (
          <div>
            <label className="studio-label" htmlFor="nb-fx">
              Tasa ({unidadDeTasa(currency)}){" "}
              <span style={{ color: "var(--ink-soft)" }}>
                pasa el monto a dólares · vacía, se usa la vigente
              </span>
            </label>
            <NumericInput
              id="nb-fx"
              type="decimal"
              modo="tasa"
              min={0}
              placeholder="ej. 36,50"
              value={fxRate === "" ? null : Number(fxRate)}
              onChange={(v) => {
                setFxError(null);
                setFxRate(v != null ? String(v) : "");
              }}
              aria-invalid={fxError ? true : undefined}
              aria-describedby={fxError ? "nb-fx-error" : undefined}
            />
            {fxError && (
              <p
                id="nb-fx-error"
                style={{
                  font: "500 11px/1.3 var(--f-sans)",
                  color: "var(--danger)",
                  margin: "var(--s-1) 0 0",
                }}
              >
                {fxError}
              </p>
            )}
            {!fxError && tasaEscrita === null && hayCatalogo && (
              <p
                data-tasa-vigente
                style={{
                  font: "600 11px/1.3 var(--f-sans)",
                  color: "var(--ink)",
                  margin: "var(--s-1) 0 0",
                }}
              >
                {vigente ? textoTasaVigente(vigente) : TASA_LA_FIJA_EL_SERVIDOR}
              </p>
            )}
            <p
              style={{
                font: "500 10.5px/1.4 var(--f-sans)",
                color: "var(--ink-soft)",
                margin: "var(--s-1) 0 0",
              }}
            >
              {currencyLabel(currency)} · el asiento se hace en USD funcional
              (monto / tasa).
            </p>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div>
            <label className="studio-label" htmlFor="nb-issue">
              Emisión
            </label>
            <DateField
              id="nb-issue"
              value={issueDate}
              onChange={setIssueDate}
              onValidityChange={setIssueDateValid}
              required
            />
          </div>
          <div>
            <label className="studio-label" htmlFor="nb-due">
              Vencimiento
            </label>
            <DateField
              id="nb-due"
              value={dueDate}
              onChange={setDueDate}
              onValidityChange={setDueDateValid}
              required
            />
          </div>
        </div>

        <div>
          <label className="studio-label" htmlFor="nb-ref">
            Referencia del proveedor{" "}
            <span style={{ color: "var(--ink-soft)" }}>(opcional)</span>
          </label>
          <input
            id="nb-ref"
            type="text"
            className="studio-input"
            placeholder="Nº de proforma / factura del proveedor"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>

        {costLinks?.available && (
          <fieldset
            style={{
              border: "1px solid var(--border)",
              borderRadius: "var(--r-md)",
              padding: "12px 14px",
              margin: 0,
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <legend
              style={{
                font: "600 12px/1.3 var(--f-sans)",
                color: "var(--ink)",
                padding: "0 6px",
              }}
            >
              Costo de contenedor{" "}
              <span style={{ color: "var(--ink-soft)", fontWeight: 500 }}>(opcional)</span>
            </legend>
            <CostLinkFields
              idPrefix="nb"
              containers={costLinks.containers}
              value={costLink}
              onChange={setCostLink}
            />
          </fieldset>
        )}

        {/* Junto al botón: Aviso de error, que se anuncia al lector, dice que no se guardó y dónde mirar. */}
        {fxError && (
          <Aviso tono="error" compacto>
            No se guardó la CxP: revisa la tasa ({unidadDeTasa(currency)}).
          </Aviso>
        )}
      </form>

      <DrawerFooter
        formId="new-bill-form"
        onClose={onClose}
        isPending={pending}
        canSubmit={canSubmit}
        submitLabel="Crear CxP"
        pendingLabel="Creando…"
      />
    </DrawerShell>
  );
}

// ── SDD-0631 · Costo de contenedor ─────────────────────────────

const EMPTY_LINK: BillCostLink = { consolidationId: null, shipmentId: null, costCategory: null };

/** Contenedor → embarque (de ese contenedor, opcional) → qué costo cubre. */
function CostLinkFields({
  idPrefix,
  containers,
  value,
  onChange,
}: {
  idPrefix: string;
  containers: CostLinkData["containers"];
  value: BillCostLink;
  onChange: (v: BillCostLink) => void;
}) {
  const container = containers.find((c) => c.id === value.consolidationId) ?? null;
  const linked = !!value.consolidationId || !!value.shipmentId;
  const hint = { font: "500 11px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: "var(--s-1) 0 0" };
  return (
    <>
      <div>
        <label className="studio-label" htmlFor={`${idPrefix}-container`}>
          Contenedor
        </label>
        <select
          id={`${idPrefix}-container`}
          className="studio-input"
          value={value.consolidationId ?? ""}
          onChange={(e) => {
            const id = e.target.value || null;
            onChange(
              id
                ? { consolidationId: id, shipmentId: null, costCategory: value.costCategory ?? "freight" }
                : EMPTY_LINK,
            );
          }}
        >
          <option value="">Sin contenedor</option>
          {containers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
              {c.containerType ? ` · ${c.containerType}` : ""} · {c.status}
            </option>
          ))}
        </select>
        {containers.length === 0 && <p style={hint}>No hay contenedores abiertos en Naviera.</p>}
      </div>
      {container && (
        <div>
          <label className="studio-label" htmlFor={`${idPrefix}-shipment`}>
            Embarque <span style={{ color: "var(--ink-soft)" }}>(opcional)</span>
          </label>
          <select
            id={`${idPrefix}-shipment`}
            className="studio-input"
            value={value.shipmentId ?? ""}
            onChange={(e) => onChange({ ...value, shipmentId: e.target.value || null })}
          >
            <option value="">Todo el contenedor · se reparte por CBM</option>
            {container.shipments.map((sh) => (
              <option key={sh.id} value={sh.id}>
                {sh.code ?? "Embarque sin código"}
              </option>
            ))}
          </select>
        </div>
      )}
      {linked && (
        <div>
          <label className="studio-label" htmlFor={`${idPrefix}-category`}>
            Qué costo cubre
          </label>
          <select
            id={`${idPrefix}-category`}
            className="studio-input"
            value={value.costCategory ?? "freight"}
            onChange={(e) => onChange({ ...value, costCategory: e.target.value as CostCategoryKey })}
          >
            {BILL_COST_CATEGORY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <p style={hint}>En Costing, esta CxP reemplaza lo cargado a mano en esa categoría.</p>
        </div>
      )}
    </>
  );
}

/** Vínculo de una CxP existente: lo muestra y deja ligarlo, cambiarlo o quitarlo. */
function BillCostLinkSection({
  billId,
  voided,
  costLinks,
  current,
  onSaved,
  onError,
}: {
  billId: string;
  voided: boolean;
  costLinks?: CostLinkData;
  current: BillCostLink;
  onSaved: (msg: string) => void;
  onError: (msg: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<BillCostLink>(current);
  const containers = costLinks?.containers ?? [];
  const container = containers.find((c) => c.id === current.consolidationId) ?? null;
  const shipmentCode = container?.shipments.find((s) => s.id === current.shipmentId)?.code ?? null;
  const linked = !!current.consolidationId || !!current.shipmentId;

  if (!costLinks?.available && !linked) return null;

  const summary = !linked
    ? "Sin contenedor: esta CxP no entra al margen de ningún embarque."
    : [
        current.consolidationId ? (container?.label ?? "Contenedor fuera de la lista") : null,
        current.shipmentId
          ? `embarque ${shipmentCode ?? "ligado"}`
          : current.consolidationId
            ? "repartido por CBM"
            : null,
        current.costCategory ? costCategoryLabel(current.costCategory) : null,
      ]
        .filter(Boolean)
        .join(" · ");

  return (
    <section
      aria-label="Costo de contenedor"
      style={{
        border: "1px solid var(--border)",
        borderRadius: "var(--r-md)",
        padding: "12px 14px",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <div style={{ font: "600 12px/1.3 var(--f-sans)", color: "var(--ink)" }}>Costo de contenedor</div>
          <div style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)", marginTop: 4 }}>
            {summary}
          </div>
        </div>
        {costLinks?.available && !voided && !editing && (
          <button
            type="button"
            className="studio-btn studio-btn-ghost studio-btn-sm"
            onClick={() => {
              onError(null);
              setDraft(current);
              setEditing(true);
            }}
          >
            {linked ? "Cambiar" : "Ligar a contenedor"}
          </button>
        )}
      </div>
      {editing && (
        <>
          <CostLinkFields idPrefix="bl" containers={containers} value={draft} onChange={setDraft} />
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button
              type="button"
              className="studio-btn studio-btn-ghost studio-btn-sm"
              onClick={() => setEditing(false)}
            >
              Cancelar
            </button>
            <ActionButton
              variant="primary"
              idleLabel="Guardar vínculo"
              loadingLabel="Guardando…"
              successLabel={null}
              onAction={() => linkBillCost(billId, draft)}
              onError={onError}
              onSuccess={() => {
                setEditing(false);
                onSaved(
                  draft.consolidationId || draft.shipmentId
                    ? "CxP ligada · el costo ya cuenta en Costing"
                    : "Vínculo de la CxP quitado",
                );
              }}
            />
          </div>
        </>
      )}
    </section>
  );
}

function Field({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <div
        style={{
          font: "600 10.5px/1.3 var(--f-sans)",
          color: "var(--ink-soft)",
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          marginBottom: 6,
        }}
      >
        {label}
      </div>
      <div
        style={{
          font: mono
            ? "600 12.5px/1.3 var(--f-mono)"
            : "500 12.5px/1.4 var(--f-sans)",
          color: "var(--ink)",
        }}
      >
        {value}
      </div>
    </div>
  );
}
