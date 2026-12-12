"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ActionButton } from "@/app/studio/_components/ui/ActionButton";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { DateField } from "@/app/studio/_components/ui/DateField";
import { Icon } from "@/app/studio/_components/icons";
import { fmtUsd } from "@/lib/money";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
import {
  unconfirmedPurchaseOrderReceipt,
  type PurchaseOrder,
  type PurchaseOrderReceipt,
  type PurchaseOrderReceiptFailure,
} from "@/lib/studio/purchase-orders/types";
import type { Supplier } from "@/lib/studio/treasury/types";
import { receivePurchaseOrder } from "../actions";

export type AccountOption = { id: string; code: string; name: string };
export type FinancialSupplierOption = Pick<Supplier, "id" | "supplier_code" | "name">;

export function ReceiveForm({
  po,
  expenseAccounts,
  financialSuppliers,
  pending,
  onPendingChange,
  onCancel,
  onDone,
}: {
  po: PurchaseOrder;
  expenseAccounts: AccountOption[];
  financialSuppliers: FinancialSupplierOption[] | null;
  pending: boolean;
  onPendingChange: (pending: boolean) => void;
  onCancel: () => void;
  onDone: (receipt: PurchaseOrderReceipt) => void;
}) {
  // Default a la 1ª cuenta COGS (code 5.*); si no hay, la 1ª disponible.
  const defaultAccount =
    expenseAccounts.find((a) => a.code.startsWith("5."))?.id ??
    expenseAccounts[0]?.id ??
    "";
  const [expenseAccountId, setExpenseAccountId] = useState<string>(defaultAccount);
  const [supplierId, setSupplierId] = useState("");
  const [dueDate, setDueDate] = useState(() => fechaCaracas());
  const [dueDateValid, setDueDateValid] = useState(true);
  const [feedback, setFeedback] = useState<PurchaseOrderReceiptFailure | null>(null);
  const supplierRef = useRef<HTMLSelectElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  useEffect(() => { supplierRef.current?.focus(); }, []);
  useEffect(() => { if (feedback) feedbackRef.current?.focus(); }, [feedback]);

  const noAccounts = expenseAccounts.length === 0;
  const legacy = feedback?.reason === "legacy";
  const unconfirmed = feedback?.reason === "unconfirmed";
  const fieldsLocked = pending || legacy || unconfirmed;
  const valid = !!expenseAccountId && !!supplierId && !noAccounts && !!financialSuppliers?.length && dueDateValid;
  const feedbackTitle = legacy ? "Revisión de legado" : unconfirmed ? "Recepción sin confirmar" : undefined;

  return (
    <div
      style={{
        padding: "16px 16px 14px",
        borderRadius: "var(--r-md)",
        border: "1px solid var(--border)",
        background: "var(--bg-elevated)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--s-3)",
      }}
    >
      <div className="studio-eyebrow">
        Recibir mercancía · cuenta por pagar
      </div>
      <p
        style={{
          font: "500 11.5px/1.5 var(--f-sans)",
          color: "var(--ink-soft)",
          margin: 0,
        }}
      >
        Registra una cuenta por pagar de {fmtUsd(po.total_cost_usd)} a favor del proveedor financiero que elijas.
      </p>

      {financialSuppliers?.length ? (
        <div>
          <label className="studio-label" htmlFor="po-rec-supplier">
            Proveedor financiero
          </label>
          <select
            ref={supplierRef}
            id="po-rec-supplier"
            className="studio-input"
            required
            disabled={fieldsLocked}
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
          >
            <option value="">Elige un proveedor de Tesorería</option>
            {financialSuppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.supplier_code} · {supplier.name}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <Aviso tono="atencion" compacto>
          {financialSuppliers === null
            ? "No pudimos cargar los proveedores financieros. Actualiza la página."
            : "Hace falta un proveedor activo en Tesorería para generar la cuenta por pagar."}
        </Aviso>
      )}

      <div>
        <label className="studio-label" htmlFor="po-rec-account">
          Cuenta de costo / gasto a imputar
        </label>
        {noAccounts ? (
          <Aviso tono="atencion" compacto>
            Hace falta una cuenta de costo o gasto en Contabilidad.
          </Aviso>
        ) : (
          <select
            id="po-rec-account"
            className="studio-input"
            disabled={fieldsLocked}
            required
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
        <label className="studio-label" htmlFor="po-rec-due">
          Vencimiento de la cuenta por pagar (opcional)
        </label>
        <DateField
          id="po-rec-due"
          disabled={fieldsLocked}
          value={dueDate}
          onChange={setDueDate}
          onValidityChange={setDueDateValid}
        />
      </div>

      {feedback && (
        <Aviso ref={feedbackRef} tabIndex={-1} compacto titulo={feedbackTitle}
          tono={feedbackTitle ? "atencion" : "error"} urgente={!!feedbackTitle}>
          {feedback.error}
        </Aviso>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
        <button
          type="button"
          className="studio-btn studio-btn-ghost studio-btn-sm"
          disabled={pending}
          onClick={onCancel}
        >
          Volver
        </button>
        <ActionButton
          variant="primary"
          size="sm"
          idleLabel={unconfirmed ? "Reintentar recepción" : "Recibir y generar cuenta por pagar"}
          loadingLabel="Generando…"
          idleIcon={Icon.check(13)}
          disabled={!valid || legacy || pending}
          onAction={async () => {
            // ActionButton ejecuta en una transición. El candado del cajón
            // tiene que verse antes de esperar la acción de servidor.
            flushSync(() => {
              setFeedback(null);
              onPendingChange(true);
            });
            try {
              const receipt = await receivePurchaseOrder(po.id, {
                supplierId,
                expenseAccountId,
                dueDate: dueDate || null,
              }).catch(unconfirmedPurchaseOrderReceipt);
              if (!receipt.ok) {
                setFeedback(receipt);
                return { error: receipt.error };
              }
              onDone(receipt);
              return undefined;
            } finally {
              onPendingChange(false);
            }
          }}
        />
      </div>
    </div>
  );
}
