"use client";

import { AvisoCobroEnDolares } from "@/app/studio/_components/AvisoCobroEnDolares";
import { saldoParaCobroEnDolares } from "@/lib/shared/cobro-en-dolares";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import { fmtAmount } from "@/lib/money";
import { fmtMontoEnMoneda } from "@/lib/studio/montos-por-moneda";
import { fmtDocEnDolares } from "@/lib/shared/montos-en-dolares";

/**
 * Drawer del receivable (SDD-0041): datos de la factura + acciones de gestión
 * (contacto/promesa/nota) + registrar cobro + historial de recibos y gestiones.
 *
 * El cobro y la gestión usan las server actions del módulo
 * (registerCollection / logActivity / voidReceipt). El historial se carga al
 * abrir vía getReceivableHistory.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PendingReportsNotice } from "./PendingReportsNotice";
import { Icon } from "@/app/studio/_components/icons";
import { ActionButton } from "@/app/studio/_components/ui/ActionButton";
import { ConfirmDialog } from "@/app/studio/_components/ui/ConfirmDialog";
import { NumericInput } from "@/app/studio/_components/ui/NumericInput";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { DrawerShell } from "@/app/studio/_components/ui/drawer/DrawerShell";
import {
  applicationStatusLabel,
  applicationStatusTone,
  collectionKindLabel,
  fundClassLabel,
  fundClassTone,
  paymentMethodLabel,
  PAYMENT_METHOD_OPTIONS,
  PAYER_RELATION_OPTIONS,
  stageLabel,
  stageTone,
  type CollectionActivity,
  type PayerKind,
  type PayerRelation,
  type PaymentMethod,
  type PaymentReceipt,
} from "@/lib/studio/payment-types";
import type { Receivable } from "@/lib/studio/payment-queries";
import { EquivalenteBs } from "@/app/studio/_components/EquivalenteBs";
import { equivalenteEnBs, type TasaReferencial } from "@/lib/shared/equivalente-bs";
import { Badge } from "@/app/studio/_components/ui/Badge";
import { CobroManualRecovery, useCobroManual, type AccionesCobroManual } from "@/lib/studio/collections/CobroManualRecovery";
import {
  getManualCollectionBalance,
  getManualCollectionIdentity,
  getManualCollectionReceipt,
  recoverManualCollectionEntry,
  getReceivableHistory,
  logActivity,
  registerCollection,
  voidReceipt,
} from "../actions";

export const accionesCobroCobranzas: AccionesCobroManual = {
  modulo: "collections", identidad: getManualCollectionIdentity, enviar: registerCollection,
  consultar: getManualCollectionReceipt, saldo: getManualCollectionBalance,
  recuperarAsiento: recoverManualCollectionEntry,
};

/** Cuenta de caja/banco (subset para el select del cobro). */
export type CashAccountOption = { id: string; code: string; name: string };

type HistoryItems = { receipts: PaymentReceipt[]; activities: CollectionActivity[] };
type ReceivableHistory = HistoryItems | { message: string; canRetry: boolean };

/**
 * Pista de un campo de monto en la forma que el campo acepta: coma decimal y
 * sin puntos de miles (`1234,50`). `NumericInput` rechaza la agrupación
 * (SDD-0687 §2), así que la pista no debe invitar a escribirla. Sale del
 * formateador único y solo quita los puntos de miles: el decimal es la coma.
 */
export function pistaMonto(n: number): string {
  return fmtAmount(n).replaceAll(".", "");
}

export function CobranzaDrawer({
  receivable,
  cashAccounts,
  hoy,
  tasaHoy = null,
  onClose,
}: {
  receivable: Receivable;
  cashAccounts: CashAccountOption[];
  /** SDD-0629 · «hoy» en Caracas y su tasa VES, para el equivalente en Bs. */
  hoy?: string;
  tasaHoy?: TasaReferencial | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const inv = receivable.invoice;
  const cobro = useCobroManual({ id: inv.id, codigo: inv.invoice_code }, accionesCobroCobranzas);
  const hayIntento = cobro.estado !== null && cobro.estado.fase !== "nueva";

  const [error, setError] = useState<string | null>(null);
  const [showCobro, setShowCobro] = useState(false);
  const [showPromise, setShowPromise] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [voidTarget, setVoidTarget] = useState<{
    id: string;
    code: string;
  } | null>(null);
  const [voidPending, setVoidPending] = useState(false);
  const [history, setHistory] = useState<{ invoiceId: string; result: ReceivableHistory } | null>(null);
  const [historyRevision, setHistoryRevision] = useState(0);

  useEffect(() => {
    let active = true;
    getReceivableHistory(inv.id)
      .then(({ error, receipts, activities }) => {
        if (!active) return;
        const result = error ? { message: error, canRetry: false } : { receipts, activities };
        setHistory({ invoiceId: inv.id, result });
      })
      .catch(() => {
        if (!active) return;
        setHistory({
          invoiceId: inv.id,
          result: { message: "No se pudo consultar el historial de cobros y gestiones.", canRetry: true },
        });
      });
    return () => {
      active = false;
    };
  }, [inv.id, historyRevision]);

  const reloadHistory = () => setHistoryRevision((revision) => revision + 1);
  const retryHistory = () => {
    setHistory(null);
    reloadHistory();
  };
  const refresh = () => {
    router.refresh();
    reloadHistory();
  };
  const currentHistory = history?.invoiceId === inv.id ? history.result : null;
  const historyError = currentHistory && "message" in currentHistory ? currentHistory : null;

  const stageBadge = (
    <Badge tone={stageTone(receivable.stage)}>
      {stageLabel(receivable.stage)}
    </Badge>
  );

  return (
    <>
    <DrawerShell
      title={inv.invoice_code}
      subtitle={`${inv.client_name} · saldo ${fmtDocEnDolares(receivable.balance, inv)}`}
      onClose={onClose}
      pending={false}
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
        {(error || historyError) && (
          <Aviso
            tono="error"
            compacto
            accion={historyError?.canRetry ? { etiqueta: "Reintentar", onClick: retryHistory } : undefined}
          >
            {error && <div>{error}</div>}
            {historyError && <div>{historyError.message}</div>}
          </Aviso>
        )}

        {/* Estado + saldo */}
        <div
          style={{
            padding: "14px 16px",
            borderRadius: "var(--r-md)",
            // stageTone() solo devuelve success|danger|warning|info|neutral
            // (payment-types.ts), nunca «wine», por lo que el -bg interpolado
            // siempre existe en tokens.css. No usar wine acá: --wine-bg no existe.
            background: `var(--${stageTone(receivable.stage)}-bg)`,
            borderLeft: `4px solid var(--${stageTone(receivable.stage)})`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div>
            {stageBadge}
            <div
              style={{
                font: "600 12px/1.4 var(--f-sans)",
                color:
                  (receivable.daysOverdue ?? 0) > 0
                    ? "var(--danger)"
                    : "var(--ink-soft)",
                marginTop: 8,
              }}
            >
              {receivable.daysOverdue == null
                ? "Sin fecha de vencimiento"
                : receivable.daysOverdue > 0
                  ? `Vencida hace ${receivable.daysOverdue} días`
                  : receivable.daysOverdue === 0
                    ? "Vence hoy"
                    : `Vence en ${Math.abs(receivable.daysOverdue)} días`}
              {receivable.promiseDate && (
                <span style={{ color: "var(--info)" }}>
                  {" · promesa de pago "}
                  {receivable.promiseDate}
                </span>
              )}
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
              Saldo a cobrar
            </div>
            <div
              style={{
                font: "900 24px/1 var(--f-display)",
                color: "var(--ink)",
              }}
            >
              {fmtDocEnDolares(receivable.balance, inv)}
            </div>
            {hoy && receivable.balance > 0 && (
              <EquivalenteBs
                eq={equivalenteEnBs({
                  amount: receivable.balance,
                  currency: inv.currency,
                  tasa: tasaHoy,
                  fechaPedida: hoy,
                })}
              />
            )}
          </div>
        </div>

        <PendingReportsNotice invoiceId={inv.id} invoiceCode={inv.invoice_code} currency={inv.currency} fxRate={inv.fx_rate} />

        {/* Cobro */}
        {!showCobro ? (
          (receivable.balance > 0 || hayIntento) && (
            <button
              type="button"
              className="studio-btn studio-btn-primary"
              onClick={() => setShowCobro(true)}
              style={{ alignSelf: "flex-start" }}
            >
              <span style={{ display: "inline-flex" }}>{Icon.invoice(14)}</span>
              {hayIntento ? "Revisar cobro" : "Registrar cobro"}
            </button>
          )
        ) : (
          <CobroForm
            cobro={cobro}
            receivable={receivable}
            cashAccounts={cashAccounts}
            onCancel={() => setShowCobro(false)}
            onError={setError}
            onDone={(receiptCode) => {
              toast.success(`Cobro registrado en ${inv.invoice_code} · recibo ${receiptCode}`);
              refresh();
            }}
          />
        )}

        {/* Gestión de cobranza */}
        <div>
          <div className="studio-eyebrow" style={{ marginBottom: 10 }}>
            Gestión de cobranza
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 8,
            }}
          >
            <ActionButton
              variant="ghost"
              size="sm"
              idleLabel="Registrar contacto"
              loadingLabel="Guardando…"
              successLabel="Contacto registrado"
              idleIcon={Icon.bell(13)}
              onAction={async () => {
                setError(null);
                const r = await logActivity(inv.id, {
                  kind: "contacto",
                  body: "Llamada / WhatsApp al cliente",
                });
                if (r.error) return { error: r.error };
                refresh();
                return undefined;
              }}
              onError={setError}
            />
            <button
              type="button"
              className="studio-btn studio-btn-ghost studio-btn-sm"
              onClick={() => setShowPromise((o) => !o)}
            >
              <span style={{ display: "inline-flex" }}>{Icon.clock(13)}</span>
              Promesa de pago
            </button>
            <ActionButton
              variant="ghost"
              size="sm"
              idleLabel="Enviar recordatorio"
              loadingLabel="Guardando…"
              successLabel="Recordatorio anotado"
              idleIcon={Icon.mail(13)}
              onAction={async () => {
                setError(null);
                const r = await logActivity(inv.id, {
                  kind: "recordatorio",
                  body: "Recordatorio enviado al cliente",
                });
                if (r.error) return { error: r.error };
                refresh();
                return undefined;
              }}
              onError={setError}
            />
            {/* SDD-0281 · la nota libre. Las otras tres gestiones anotan un
                texto fijo; ésta es la que sirve cuando lo que pasó no entra en
                ninguna categoría ("el cliente pidió refacturar a otro RIF"),
                que en cobranza es la mitad de los casos. El backend ya existía
                —`logActivity` acepta `kind: "nota"` desde que se construyó el
                módulo—; sólo faltaba el formulario. */}
            <button
              type="button"
              className="studio-btn studio-btn-ghost studio-btn-sm"
              aria-expanded={showNote}
              onClick={() => {
                setShowNote((o) => !o);
                setShowPromise(false);
              }}
            >
              <span style={{ display: "inline-flex" }}>{Icon.edit(13)}</span>
              Nota
            </button>
          </div>

          {showNote && (
            <NoteForm
              onCancel={() => setShowNote(false)}
              onSubmit={async (body) => {
                setError(null);
                const r = await logActivity(inv.id, { kind: "nota", body });
                if (r.error) {
                  setError(r.error);
                  return false;
                }
                setShowNote(false);
                refresh();
                return true;
              }}
            />
          )}

          {showPromise && (
            <PromiseForm
              balance={receivable.balance}
              currency={inv.currency}
              onCancel={() => setShowPromise(false)}
              onError={setError}
              onSubmit={async (promisedDate, promisedAmount) => {
                setError(null);
                const r = await logActivity(inv.id, {
                  kind: "promesa",
                  promisedDate,
                  promisedAmount,
                  body: `Cliente promete pagar el ${promisedDate}`,
                });
                if (r.error) {
                  setError(r.error);
                  return false;
                }
                setShowPromise(false);
                refresh();
                return true;
              }}
            />
          )}
        </div>

        {/* Datos de la factura */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 14,
          }}
        >
          <Field label="Factura" value={inv.invoice_code} mono />
          <Field
            label="Emitida / vence"
            value={`${inv.issued_at ?? "—"} → ${inv.due_date ?? "—"}`}
            mono
          />
          <Field
            label="Total / pagado"
            value={`${fmtDocEnDolares(inv.total_amount, inv)} / ${fmtDocEnDolares(inv.paid_amount, inv)}`}
            mono
          />
          <Field label="Embarque" value={inv.shipment_code ?? "—"} mono />
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link
            href={`/studio/facturacion/${inv.invoice_code}`}
            className="studio-btn studio-btn-ghost studio-btn-sm"
          >
            Ver factura
            <span style={{ display: "inline-flex" }}>{Icon.arrowR(12)}</span>
          </Link>
          <Link
            href={`/studio/clientes/${inv.client_markbox}`}
            className="studio-btn studio-btn-ghost studio-btn-sm"
          >
            Ver cliente
            <span style={{ display: "inline-flex" }}>{Icon.arrowR(12)}</span>
          </Link>
        </div>

        {/* Historial */}
        {(currentHistory === null || "receipts" in currentHistory) && (
          <HistorySection
            history={currentHistory}
            onRequestVoid={(receiptId, code) => {
              setError(null);
              setVoidTarget({ id: receiptId, code });
            }}
          />
        )}
      </div>
    </DrawerShell>
    <ConfirmDialog
      open={voidTarget !== null}
      danger
      reason
      reasonRequired
      initialFocus="reason"
      title="Anular recibo"
      message={`El recibo ${voidTarget?.code ?? ""} se anulará y se revertirá su saldo. Indica el motivo.`}
      confirmLabel="Anular recibo"
      pending={voidPending}
      error={error ?? undefined}
      onCancel={() => {
        if (!voidPending) setVoidTarget(null);
      }}
      onConfirm={async (reason) => {
        if (!voidTarget) return;
        setVoidPending(true);
        setError(null);
        const result = await voidReceipt(voidTarget.id, reason);
        if (result.error) {
          setError(result.error);
          setVoidPending(false);
          return;
        }
        toast.info(`Recibo ${voidTarget.code} anulado · se revirtió el saldo`);
        setVoidTarget(null);
        setVoidPending(false);
        refresh();
      }}
    />
    </>
  );
}

function CobroForm({
  cobro,
  receivable,
  cashAccounts,
  onCancel,
  onError,
  onDone,
}: {
  cobro: ReturnType<typeof useCobroManual>;
  receivable: Receivable;
  cashAccounts: CashAccountOption[];
  onCancel: () => void;
  onError: (m: string) => void;
  onDone: (receiptCode: string) => void;
}) {
  const saldo = saldoParaCobroEnDolares({ currency: receivable.invoice.currency, fxRate: receivable.invoice.fx_rate, total: receivable.invoice.total_amount, paid: receivable.invoice.paid_amount });
  const original = !saldo.ok && (saldo.motivo === "sin-tasa" || saldo.motivo === "saldo-redondea-a-cero");
  const balance = saldo.ok ? saldo.usdSaldo : original ? saldo.saldoFactura : 0;
  const cobroCurrency = original ? saldo.moneda : "USD";
  const today = fechaCaracas();
  const [amount, setAmount] = useState<string>(String(balance));
  const [cashAccountId, setCashAccountId] = useState<string>(
    cashAccounts[0]?.id ?? "",
  );
  const [method, setMethod] = useState<PaymentMethod>("transferencia");
  const [receivedAt, setReceivedAt] = useState<string>(today);
  const [reference, setReference] = useState<string>("");
  // Pagador (SDD-0068 · decisión #7 + COPY §3).
  const [payerKind, setPayerKind] = useState<PayerKind>("cliente");
  const [payerName, setPayerName] = useState<string>("");
  const [payerRelation, setPayerRelation] = useState<PayerRelation | "">("");
  const [licitDeclared, setLicitDeclared] = useState(false);

  const amt = Number(amount) || 0;
  const noCashAccounts = cashAccounts.length === 0;
  const payerValid =
    payerKind === "cliente" ||
    (!!payerName.trim() && !!payerRelation && licitDeclared);
  const valid =
    cobro.estado?.fase === "nueva" &&
    amt > 0 &&
    amt <= balance + 1e-6 &&
    !!cashAccountId &&
    !noCashAccounts &&
    payerValid;

  return (
    <>
    <CobroManualRecovery control={cobro} permiteNuevo={balance > 0} />
    {(!cobro.estado || cobro.estado.fase === "nueva") && (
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
      <div className="studio-eyebrow">Registrar cobro</div>
      <AvisoCobroEnDolares mensajeOriginal={original ? saldo.mensaje : null} sinSaldo={balance <= 0} />

      <div>
        <label className="studio-label" htmlFor="cob-amount">
          Monto a cobrar ({cobroCurrency})
        </label>
        <NumericInput
          id="cob-amount"
          type="currency"
          currency={cobroCurrency}
          min={0}
          max={balance}
          placeholder="0.00"
          value={amount === "" ? null : Number(amount)}
          onChange={(v) => setAmount(v != null ? String(v) : "")}
        />
        {amt > 0 && amt <= balance + 1e-6 && (
          <p
            style={{
              font: "500 11px/1.3 var(--f-sans)",
              color: amt >= balance - 1e-6 ? "var(--ink-soft)" : "var(--warning)",
              margin: "var(--s-1) 0 0",
            }}
          >
            {amt >= balance - 1e-6
              ? "Cobro total · salda la factura."
              : `Abono parcial · quedan ${fmtMontoEnMoneda(balance - amt, cobroCurrency)} pendientes.`}
          </p>
        )}
      </div>

      <div>
        <label className="studio-label" htmlFor="cob-cash-account">
          Cuenta de caja / banco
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
            en Contabilidad para registrar cobros con asiento.
          </p>
        ) : (
          <select
            id="cob-cash-account"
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
          <label className="studio-label" htmlFor="cob-method">
            Método
          </label>
          <select
            id="cob-method"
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
          <label className="studio-label" htmlFor="cob-date">
            Fecha
          </label>
          <input
            id="cob-date"
            type="date"
            className="studio-input studio-input-mono"
            value={receivedAt}
            onChange={(e) => setReceivedAt(e.target.value)}
          />
        </div>
      </div>

      <div>
        <label className="studio-label" htmlFor="cob-ref">
          Referencia <span style={{ color: "var(--ink-soft)" }}>(opcional)</span>
        </label>
        <input
          id="cob-ref"
          type="text"
          className="studio-input"
          placeholder="Nro de transferencia, captura, nota…"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />
      </div>

      {/* Pagador (SDD-0068 · decisión #7 — COPY §3). "Yo mismo" = el cliente. */}
      <div>
        <span className="studio-label" id="cob-payer-label">
          ¿Quién realizó el pago?
        </span>
        <div
          role="radiogroup"
          aria-labelledby="cob-payer-label"
          style={{ display: "flex", gap: 14, marginTop: 4, flexWrap: "wrap" }}
        >
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              font: "500 12.5px/1.3 var(--f-sans)",
              color: "var(--ink)",
              cursor: "pointer",
            }}
          >
            <input
              type="radio"
              name="cob-payer-kind"
              checked={payerKind === "cliente"}
              onChange={() => setPayerKind("cliente")}
            />
            Yo mismo (el cliente)
          </label>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              font: "500 12.5px/1.3 var(--f-sans)",
              color: "var(--ink)",
              cursor: "pointer",
            }}
          >
            <input
              type="radio"
              name="cob-payer-kind"
              checked={payerKind === "tercero"}
              onChange={() => setPayerKind("tercero")}
            />
            Un tercero
          </label>
        </div>

        {payerKind === "tercero" && (
          <div
            style={{
              marginTop: 10,
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div
              style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}
            >
              <div>
                <label className="studio-label" htmlFor="cob-payer-name">
                  Nombre del pagador
                </label>
                <input
                  id="cob-payer-name"
                  type="text"
                  className="studio-input"
                  placeholder="Nombre y apellido"
                  value={payerName}
                  onChange={(e) => setPayerName(e.target.value)}
                />
              </div>
              <div>
                <label className="studio-label" htmlFor="cob-payer-relation">
                  Relación con el cliente
                </label>
                <select
                  id="cob-payer-relation"
                  className="studio-input"
                  value={payerRelation}
                  onChange={(e) =>
                    setPayerRelation(e.target.value as PayerRelation | "")
                  }
                >
                  <option value="">Elegir…</option>
                  {PAYER_RELATION_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <label
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                font: "500 11.5px/1.5 var(--f-sans)",
                color: "var(--ink)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={licitDeclared}
                onChange={(e) => setLicitDeclared(e.target.checked)}
                style={{ marginTop: 2 }}
              />
              <span>
                El pagador declaró que los fondos corresponden a la operación y
                son de origen lícito.
                {!licitDeclared && (
                  <span style={{ color: "var(--ink)", fontWeight: 600 }}>
                    {" "}
                    · requerido para registrar un pago de tercero
                  </span>
                )}
              </span>
            </label>
          </div>
        )}
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
        <button
          type="button"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          onClick={onCancel}
        >
          Cancelar
        </button>
        <ActionButton
          variant="primary"
          size="sm"
          idleLabel="Confirmar cobro"
          loadingLabel="Registrando…"
          idleIcon={Icon.check(13)}
          disabled={!valid}
          onAction={async () => {
            onError("");
            const r = await cobro.confirmar({
              monto: String(amt), unidad: original ? "original" : "USD", cuenta: cashAccountId,
              metodo: method, fecha: receivedAt, referencia: reference.trim() || null, notas: null,
              pagador: payerKind, nombre: payerKind === "tercero" ? payerName.trim() : null,
              relacion: payerKind === "tercero" && payerRelation ? payerRelation : null,
              licitud: payerKind === "tercero" && licitDeclared,
            });
            if (r?.fase === "constancia") onDone(r.recibo.codigo);
            return undefined;
          }}
          onError={onError}
        />
      </div>
    </div>
    )}
    </>
  );
}

/**
 * SDD-0281 · Nota libre de gestión.
 *
 * El botón se queda deshabilitado hasta que hay texto: una gestión vacía en el
 * historial es peor que ninguna — el que la lea mañana no sabrá si hubo
 * contacto o si alguien hizo clic sin querer.
 */
function NoteForm({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (body: string) => Promise<boolean>;
}) {
  const [body, setBody] = useState("");
  const limpio = body.trim();

  return (
    <div
      style={{
        marginTop: 8,
        padding: "12px 14px",
        background: "var(--info-bg)",
        borderRadius: "var(--r-md)",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div>
        <label className="studio-label" htmlFor="collection-note">
          Nota de gestión
        </label>
        <textarea
          id="collection-note"
          className="studio-input"
          rows={3}
          maxLength={1000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Qué pasó con esta cobranza…"
          style={{ resize: "vertical", minHeight: 68 }}
        />
      </div>
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button
          type="button"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          onClick={onCancel}
        >
          Cancelar
        </button>
        <ActionButton
          variant="primary"
          size="sm"
          idleLabel="Guardar nota"
          loadingLabel="Guardando…"
          successLabel={null}
          disabled={limpio.length === 0}
          onAction={async () => {
            await onSubmit(limpio);
            return undefined;
          }}
        />
      </div>
    </div>
  );
}

function PromiseForm({
  balance,
  currency,
  onCancel,
  onError,
  onSubmit,
}: {
  balance: number;
  /** Moneda de la factura: el adorno del campo no puede decir `$` en una VES. */
  currency: Receivable["invoice"]["currency"];
  onCancel: () => void;
  onError: (m: string) => void;
  onSubmit: (
    promisedDate: string,
    promisedAmount: number | null,
  ) => Promise<boolean>;
}) {
  const today = fechaCaracas();
  const [date, setDate] = useState<string>(today);
  const [amount, setAmount] = useState<string>("");

  return (
    <div
      style={{
        marginTop: 8,
        padding: "12px 14px",
        background: "var(--info-bg)",
        borderRadius: "var(--r-md)",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div>
          <label className="studio-label" htmlFor="promise-date">
            Fecha comprometida
          </label>
          <input
            id="promise-date"
            type="date"
            className="studio-input studio-input-mono"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div>
          <label className="studio-label" htmlFor="promise-amount">
            Monto <span style={{ color: "var(--ink-soft)" }}>(opcional)</span>
          </label>
          <NumericInput
            id="promise-amount"
            type="currency"
            currency={currency === "VES" ? "VES" : "USD"}
            min={0}
            max={balance}
            placeholder={pistaMonto(balance)}
            value={amount === "" ? null : Number(amount)}
            onChange={(v) => setAmount(v != null ? String(v) : "")}
          />
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
        <button
          type="button"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          onClick={onCancel}
        >
          Cancelar
        </button>
        <ActionButton
          variant="primary"
          size="sm"
          idleLabel="Confirmar promesa"
          loadingLabel="Guardando…"
          successLabel="Promesa registrada"
          idleIcon={Icon.check(13)}
          disabled={!date}
          onAction={async () => {
            onError("");
            const ok = await onSubmit(
              date,
              amount.trim() ? Number(amount) : null,
            );
            if (!ok) return { error: "No se pudo registrar la promesa." };
            return undefined;
          }}
          onError={onError}
        />
      </div>
    </div>
  );
}

function HistorySection({
  history,
  onRequestVoid,
}: {
  history: HistoryItems | null;
  onRequestVoid: (receiptId: string, code: string) => void;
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

  const { receipts, activities } = history;

  return (
    <>
      {/* Recibos */}
      <div>
        <div className="studio-eyebrow" style={{ marginBottom: 10 }}>
          Recibos · {receipts.length}
        </div>
        {receipts.length === 0 ? (
          <EmptyBox text="Sin cobros registrados todavía." />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
            {receipts.map((r, i) => (
              <div
                key={r.id}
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
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <span
                      style={{
                        font: "700 12px/1.2 var(--f-mono)",
                        color: "var(--ink)",
                      }}
                    >
                      {r.receipt_code}
                    </span>
                    <Badge tone={applicationStatusTone(r.application_status)} size="sm">
                      {applicationStatusLabel(r.application_status)}
                    </Badge>
                    <Badge tone={fundClassTone(r.fund_class)} size="sm">
                      {fundClassLabel(r.fund_class)}
                    </Badge>
                  </div>
                  <div
                    style={{
                      font: "500 10.5px/1.3 var(--f-sans)",
                      color: "var(--ink-soft)",
                      marginTop: 2,
                    }}
                  >
                    {paymentMethodLabel(r.method)} · {r.received_at}
                    {r.reference ? ` · ${r.reference}` : ""}
                    {r.journal_entry_id ? " · asentado" : ""}
                    {r.payer_kind === "tercero" && r.payer_name
                      ? ` · pagó ${r.payer_name} (tercero)`
                      : ""}
                  </div>
                </div>
                <div
                  style={{
                    font: "700 12.5px/1 var(--f-mono)",
                    color: "var(--ink)",
                  }}
                >
                  {fmtDocEnDolares(r.amount, r)}
                </div>
                <Link
                  href={`/studio/cobranzas/recibo/${encodeURIComponent(r.receipt_code)}`}
                  className="studio-btn studio-btn-ghost studio-btn-xs"
                >
                  Ver recibo
                </Link>
                <button
                  type="button"
                  className="studio-btn studio-btn-ghost studio-btn-xs"
                  style={{ color: "var(--danger)" }}
                  onClick={() => onRequestVoid(r.id, r.receipt_code)}
                >
                  Anular
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Gestiones */}
      <div>
        <div className="studio-eyebrow" style={{ marginBottom: 10 }}>
          Bitácora de gestión · {activities.length}
        </div>
        {activities.length === 0 ? (
          <EmptyBox text="Sin gestiones registradas. Usa los botones de arriba para registrar el seguimiento." />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
            {activities.map((a, i) => (
              <div
                key={a.id}
                style={{
                  display: "flex",
                  gap: 12,
                  padding: "10px 0",
                  borderTop: i > 0 ? "1px solid var(--border)" : 0,
                }}
              >
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: "50%",
                    background: "var(--bg-elevated)",
                    color: "var(--ink)",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  {Icon.flag(13)}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      font: "600 12px/1.2 var(--f-sans)",
                      color: "var(--ink)",
                    }}
                  >
                    {collectionKindLabel(a.kind)}
                    {a.promised_date && (
                      <span style={{ color: "var(--info)" }}>
                        {" · "}
                        {a.promised_date}
                      </span>
                    )}
                  </div>
                  {a.body && (
                    <div
                      style={{
                        font: "500 11px/1.3 var(--f-sans)",
                        color: "var(--ink-soft)",
                        marginTop: 2,
                      }}
                    >
                      {a.body}
                    </div>
                  )}
                </div>
                <span
                  style={{
                    font: "500 10px/1 var(--f-mono)",
                    color: "var(--ink-soft)",
                    flexShrink: 0,
                  }}
                >
                  {a.created_at.slice(0, 10)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function EmptyBox({ text }: { text: string }) {
  return (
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
      {text}
    </div>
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
