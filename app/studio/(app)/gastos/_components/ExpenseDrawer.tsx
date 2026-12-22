"use client";

/**
 * ExpenseDrawer — alta/edición de un gasto (SDD-0039 · Parte B).
 *
 * Flujo 2 pasos (solo en alta):
 *   1. Elegir scope (gasto de embarque vs gasto operativo) con 2 cards.
 *   2. Form filtrado al scope elegido.
 *
 * Moneda dual: la contadora carga en CNY/USD/VES; si la moneda no es USD
 * aparece el campo "Tipo de cambio (X/USD)" con prefill del último usado +
 * sanity warning + preview "= US$…" en vivo. El server normaliza a USD.
 *
 * Submit via createExpenseAction / updateExpenseAction (errorCode contract).
 */

import { useActionState, useEffect, useMemo, useState } from "react";
import { DrawerShell, DrawerFooter } from "@/app/studio/_components/ui/drawer/DrawerShell";
import { NumericInput } from "@/app/studio/_components/ui/NumericInput";
import { ErrorAlert } from "@/app/studio/_components/ui/ErrorAlert";
import { DateField } from "@/app/studio/_components/ui/DateField";
import { PartyCombobox, type PartyHit } from "@/app/studio/_components/ui/PartyCombobox";
import { Icon } from "@/app/studio/_components/icons";
import {
  useT,
  useLocale,
  useRegion,
  formatCurrency,
  formatNumber,
  visibleCurrenciesFor,
  currencyDefaultForRegion,
} from "@/lib/i18n";
import {
  CATEGORIES_BY_SCOPE,
  CATEGORY_LABEL_KEYS,
  METHOD_LABEL_KEYS,
  CURRENCY_SYMBOL,
  FX_RATE_SANITY_RANGE,
  EXPENSE_WITHOUT_CONTAINER,
  currencyPair,
  toAmountUsd,
  type Expense,
  type ExpenseAccountOption,
  type ExpenseActionState,
  type ExpenseBillingMode,
  type ExpenseCategory,
  type ExpenseCurrency,
  type ExpenseMethod,
  type ExpenseScope,
} from "@/lib/studio/expense-types";
import type { ExpenseContainerPicker, ShipmentPick } from "@/lib/studio/expense-queries";
import {
  listOpenSupplierBillsAction,
  type OpenSupplierBillHit,
} from "@/lib/studio/expense-bill-actions";
import { createExpenseAction, updateExpenseAction } from "../actions";
import { AttachmentUploader } from "@/app/studio/_components/attachments/AttachmentUploader";

const METHODS: ExpenseMethod[] = ["cash", "card", "transfer", "usdt"];
const initialState: ExpenseActionState = {};

interface Props {
  onClose: () => void;
  /** Llamado tras guardar OK · el padre hace toast + highlight + refresh. */
  onSaved: (info: { code?: string; scope: ExpenseScope }) => void;
  shipments: ShipmentPick[];
  containerPicker: ExpenseContainerPicker | null;
  generalAvailable?: boolean;
  fxPrefill: Record<string, { rate: number; setAt: string }>;
  /** Scope sugerido al abrir (tab activa). */
  defaultScope: ExpenseScope;
  /** Fuerza el scope y abre directo al form (ej: desde alerta de contenedor). */
  forceScope?: ExpenseScope;
  /** Prefill del embarque (link desde Almacén CN / alerta). */
  defaultShipmentId?: string;
  /** Si viene, el drawer está en modo edición. */
  expense?: Expense;
  attachmentsPilotEnabled: boolean;
  attachmentOwnerKey?: string;
  /** SDD-0739: columnas de liquidación disponibles (migración 0604). */
  settlementAvailable?: boolean;
  bankAccounts?: ExpenseAccountOption[];
  cardAccounts?: ExpenseAccountOption[];
  canCreatePayables?: boolean;
  supplierLabels?: Record<string, string>;
}

export function ExpenseDrawer({
  onClose,
  onSaved,
  shipments,
  containerPicker,
  generalAvailable = false,
  fxPrefill,
  defaultScope,
  forceScope,
  defaultShipmentId,
  expense,
  attachmentsPilotEnabled,
  attachmentOwnerKey,
  settlementAvailable = false,
  bankAccounts = [],
  cardAccounts = [],
  canCreatePayables = false,
  supplierLabels = {},
}: Props) {
  const t = useT();
  const locale = useLocale();
  const region = useRegion() ?? "ve";
  const isEdit = !!expense;

  const action = isEdit
    ? updateExpenseAction.bind(null, expense!.id)
    : createExpenseAction;
  const [state, formAction, isPending] = useActionState(action, initialState);

  const initialScope: ExpenseScope = expense?.scope ?? forceScope ?? defaultScope;
  const [view, setView] = useState<"scope" | "form">(
    isEdit || forceScope ? "form" : "scope",
  );
  const [scope, setScope] = useState<ExpenseScope>(initialScope);
  const [category, setCategory] = useState<ExpenseCategory>(
    expense?.category ?? CATEGORIES_BY_SCOPE[initialScope][0],
  );
  const initialShipmentId = expense?.shipment_id ?? defaultShipmentId ?? "";
  const [shipmentId, setShipmentId] = useState(initialShipmentId);
  const applicablePicker = scope === "shipment" && containerPicker?.shipmentAssignmentsAvailable === false ? null : containerPicker;
  const [containerId, setContainerId] = useState(() => {
    if (initialScope === "container") return expense?.expense_consolidation_id ?? "";
    return applicablePicker && shipments.some((shipment) => shipment.id === initialShipmentId)
      ? applicablePicker.containerByShipment[initialShipmentId] ?? EXPENSE_WITHOUT_CONTAINER
      : "";
  });
  const [clientId, setClientId] = useState(expense?.expense_client_id ?? "");
  const visibleContainers = useMemo(() => {
    if (!applicablePicker) return [];
    if (scope === "container") return applicablePicker.containers;
    const assigned = new Set(Object.values(applicablePicker.containerByShipment));
    return applicablePicker.containers.filter(({ id }) => assigned.has(id));
  }, [applicablePicker, scope]);
  const visibleClients = containerPicker?.clientsByContainer?.[containerId] ?? [];
  const keepHistoricalContainer = !!expense?.expense_consolidation_id && expense.expense_consolidation_id === containerId
    && !visibleContainers.some(({ id }) => id === containerId);
  const keepHistoricalClient = !!expense?.expense_client_id && expense.expense_consolidation_id === containerId
    && !visibleClients.some(({ id }) => id === expense.expense_client_id);
  const visibleShipments = useMemo(
    () => containerId && applicablePicker ? shipments.filter(
      ({ id }) => (applicablePicker.containerByShipment[id] ?? EXPENSE_WITHOUT_CONTAINER) === containerId,
    ) : [],
    [containerId, applicablePicker, shipments],
  );
  const keepHistoricalShipment = !!expense?.shipment_id && expense.shipment_id === shipmentId && !containerId;
  const canChooseWithoutContainer = applicablePicker && shipments.some(
    ({ id }) => !applicablePicker.containerByShipment[id],
  );
  const chooseContainer = (id: string) => {
    setContainerId(id);
    setShipmentId("");
    setClientId("");
  };
  const [amount, setAmount] = useState<number | null>(expense?.amount ?? null);
  const initialCurrency: ExpenseCurrency =
    expense?.currency ?? currencyDefaultForRegion(region);
  const [currency, setCurrency] = useState<ExpenseCurrency>(initialCurrency);
  const [fxRate, setFxRate] = useState<number | null>(() => {
    if (expense) return expense.fx_rate;
    const p = currencyPair(initialCurrency);
    return p ? fxPrefill[p]?.rate ?? null : null;
  });
  const [method, setMethod] = useState<ExpenseMethod>(expense?.method ?? "cash");
  const [note, setNote] = useState(expense?.note ?? "");
  const [location, setLocation] = useState(expense?.location ?? "");
  const [billable, setBillable] = useState(expense?.billable ?? false);

  // SDD-0739 · Tercero, liquidación y cuenta de salida.
  const initialBillingMode: ExpenseBillingMode = expense?.billing_mode ?? "paid";
  const [billingMode, setBillingMode] = useState<ExpenseBillingMode>(initialBillingMode);
  const [supplierId, setSupplierId] = useState(expense?.supplier_id ?? "");
  const initialSupplierLabel = expense?.supplier_id
    ? supplierLabels[expense.supplier_id] ??
      (expense.supplier_name
        ? `${expense.supplier_code ? `${expense.supplier_code} · ` : ""}${expense.supplier_name}`
        : "Proveedor vinculado")
    : "";
  const [partyText, setPartyText] = useState(
    initialSupplierLabel || (expense?.expense_client_id ? "Cliente vinculado" : ""),
  );
  const [linkedBillId, setLinkedBillId] = useState(expense?.supplier_bill_id ?? "");
  const [bankAccountId, setBankAccountId] = useState(expense?.bank_account_id ?? "");
  const [billDueDate, setBillDueDate] = useState("");
  // SDD-0739: clave de idempotencia estable para el alta (doble submit/reintento).
  const [requestRef] = useState(() => {
    const c = globalThis.crypto;
    if (c && typeof c.randomUUID === "function") return c.randomUUID();
    return `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  });
  const [openBills, setOpenBills] = useState<OpenSupplierBillHit[]>([]);
  const [openBillsLoading, setOpenBillsLoading] = useState(false);
  const [openBillsError, setOpenBillsError] = useState<string | undefined>();
  const lockedByBill =
    isEdit && !!expense?.supplier_bill_id && (expense?.billing_mode ?? "paid") !== "paid";

  const loadOpenBills = (supplier: string) => {
    if (!supplier || !canCreatePayables) {
      setOpenBills([]);
      return;
    }
    setOpenBillsLoading(true);
    setOpenBillsError(undefined);
    void listOpenSupplierBillsAction(supplier)
      .then((res) => {
        setOpenBills(res.error ? [] : res.bills);
        setOpenBillsError(res.error);
        setOpenBillsLoading(false);
      })
      .catch(() => {
        setOpenBills([]);
        setOpenBillsError("open_bill_error");
        setOpenBillsLoading(false);
      });
  };

  // Al abrir una edición vinculada, cargar las CxP abiertas del proveedor.
  useEffect(() => {
    if (settlementAvailable && billingMode === "bill_linked" && supplierId && canCreatePayables) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadOpenBills(supplierId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settlementAvailable, billingMode, canCreatePayables]);

  const handlePartyText = (text: string) => {
    setPartyText(text);
    if (supplierId || clientId) {
      setSupplierId("");
      setClientId("");
      setLinkedBillId("");
      if (billingMode !== "paid") setBillingMode("paid");
    }
  };

  const handlePartySelect = (hit: PartyHit) => {
    if (hit.kind === "client") {
      setPartyText(`${hit.client.markbox} · ${hit.client.name}`);
      setClientId(hit.client.id);
      setSupplierId("");
      setLinkedBillId("");
      if (billingMode !== "paid") setBillingMode("paid");
      return;
    }
    setPartyText(`${hit.supplier.supplier_code} · ${hit.supplier.name}`);
    setSupplierId(hit.supplier.id);
    setClientId("");
    setLinkedBillId("");
    if (billingMode === "bill_linked") loadOpenBills(hit.supplier.id);
  };

  const handleBillingModeChange = (next: ExpenseBillingMode) => {
    setBillingMode(next);
    if (next !== "paid") setBankAccountId("");
    if (next === "bill_linked" && supplierId) loadOpenBills(supplierId);
  };

  const currencies = visibleCurrenciesFor(region);
  const cats = CATEGORIES_BY_SCOPE[scope];
  const pair = currencyPair(currency); // null si USD
  const needsFx = currency !== "USD";

  // Cerrar al guardar OK.
  useEffect(() => {
    if (state.ok) onSaved({ code: state.expenseCode ?? expense?.expense_code, scope });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.ok]);

  const chooseScope = (s: ExpenseScope) => {
    setScope(s);
    setCategory(CATEGORIES_BY_SCOPE[s][0]);
    if (s !== scope) chooseContainer("");
    setView("form");
  };

  // Preview USD en vivo + sanity warning.
  const effectiveFx = currency === "USD" ? 1 : fxRate ?? 0;
  const usdPreview =
    amount != null && amount > 0 && (currency === "USD" || effectiveFx > 0)
      ? toAmountUsd(amount, currency, effectiveFx)
      : null;
  const sanityRange = pair ? FX_RATE_SANITY_RANGE[pair] : undefined;
  const fxOutOfRange =
    !!sanityRange &&
    fxRate != null &&
    fxRate > 0 &&
    (fxRate < sanityRange[0] || fxRate > sanityRange[1]);

  const canSubmit = useMemo(() => {
    if (amount == null || amount <= 0) return false;
    if (scope === "shipment" && !keepHistoricalShipment && !visibleShipments.some(({ id }) => id === shipmentId)) {
      return false;
    }
    if (scope === "container" && !keepHistoricalContainer && !visibleContainers.some(({ id }) => id === containerId)) {
      return false;
    }
    if (needsFx && (fxRate == null || fxRate <= 0)) return false;
    if (settlementAvailable) {
      if (billingMode === "paid" && !bankAccountId) return false;
      if (billingMode === "bill_created" && !supplierId) return false;
      if (billingMode === "bill_linked" && (!supplierId || !linkedBillId)) return false;
    }
    return true;
  }, [amount, scope, shipmentId, keepHistoricalShipment, visibleShipments, keepHistoricalContainer, visibleContainers, containerId, needsFx, fxRate, settlementAvailable, billingMode, bankAccountId, supplierId, linkedBillId]);

  const lastFx = pair ? fxPrefill[pair] : undefined;

  const scopeLabel = t(`expenses.scope.${scope}`);

  return (
    <DrawerShell
      title={isEdit ? t("expenses.drawer.edit_title") : t("expenses.drawer.title")}
      subtitle={view === "form" ? scopeLabel : t("expenses.drawer.step1_legend")}
      onClose={onClose}
      pending={isPending}
      width={620}
    >
      {view === "scope" ? (
        // ── Paso 1 · elegir scope ─────────────────────────────
        <div
          style={{
            flex: 1,
            overflow: "auto",
            padding: "22px",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          {generalAvailable && (
            <ScopeCard
              icon={Icon.box(20)}
              title={t("expenses.scope.container")}
              desc={t("expenses.scope.container_desc")}
              onClick={() => chooseScope("container")}
            />
          )}
          <ScopeCard
            icon={Icon.box(20)}
            title={t("expenses.scope.shipment")}
            desc={t("expenses.scope.shipment_desc")}
            onClick={() => chooseScope("shipment")}
          />
          <ScopeCard
            icon={Icon.warehouse(20)}
            title={t("expenses.scope.external")}
            desc={t("expenses.scope.external_desc")}
            onClick={() => chooseScope("external")}
          />
        </div>
      ) : (
        // ── Paso 2 · form ─────────────────────────────────────
        <>
          <form
            id="expense-drawer-form"
            action={formAction}
            style={{
              flex: 1,
              overflow: "auto",
              padding: "20px 22px",
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            {/* Hidden · valores controlados */}
            <input type="hidden" name="scope" value={scope} />
            <input type="hidden" name="category" value={category} />
            <input type="hidden" name="currency" value={currency} />
            <input
              type="hidden"
              name="fx_rate"
              value={currency === "USD" ? 1 : fxRate ?? ""}
            />
            <input type="hidden" name="method" value={method} />
            <input type="hidden" name="expense_client_id" value={clientId} />
            <input type="hidden" name="request_ref" value={requestRef} />
            <input
              type="hidden"
              name="billable"
              value={scope !== "container" && billable ? "true" : "false"}
            />
            {settlementAvailable && (
              <>
                <input type="hidden" name="billing_mode" value={billingMode} />
                <input type="hidden" name="supplier_id" value={supplierId} />
                <input
                  type="hidden"
                  name="supplier_bill_id"
                  value={billingMode === "bill_linked" ? linkedBillId : ""}
                />
                <input
                  type="hidden"
                  name="bank_account_id"
                  value={billingMode === "paid" ? bankAccountId : ""}
                />
                <input
                  type="hidden"
                  name="bill_due_date"
                  value={billingMode === "bill_created" ? billDueDate : ""}
                />
              </>
            )}
            {scope === "shipment" && (
              <>
                <input type="hidden" name="shipment_id" value={shipmentId} />
                <input type="hidden" name="expense_container_id" value={containerId} />
              </>
            )}

            {scope === "container" && (
              <input type="hidden" name="expense_consolidation_id" value={containerId} />
            )}

            {/* Cambiar tipo de gasto (solo alta) */}
            {!attachmentsPilotEnabled && !isEdit && (
              <button
                type="button"
                onClick={() => setView("scope")}
                style={{
                  alignSelf: "flex-start",
                  font: "600 11.5px/1 var(--f-sans)",
                  color: "var(--ink-soft)",
                  background: "transparent",
                  border: 0,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: 0,
                }}
              >
                {Icon.arrowL(12)} {scopeLabel}
              </button>
            )}

            {attachmentsPilotEnabled && isEdit && attachmentOwnerKey && (
              <AttachmentUploader ownerKey={attachmentOwnerKey} entityId={expense.id} />
            )}

            {attachmentsPilotEnabled && !isEdit && (
              <p style={{ margin: 0, color: "var(--ink-soft)", font: "500 11px/1.4 var(--f-sans)" }}>
                Guarda el gasto y vuelve a abrirlo para adjuntar el comprobante con subida reanudable.
              </p>
            )}

            {scope !== "external" && (
              <>
                {applicablePicker ? (
                  <div>
                    <label htmlFor="ex-container" className="studio-label">
                      {t("expenses.field.container")}
                    </label>
                    <select
                      id="ex-container"
                      className="studio-input"
                      value={containerId === EXPENSE_WITHOUT_CONTAINER ? "" : containerId}
                      onChange={(e) => chooseContainer(e.target.value)}
                      disabled={lockedByBill}
                    >
                      <option value="">{t("expenses.field.container_ph")}</option>
                      {keepHistoricalContainer && (
                        <option value={containerId}>{t("expenses.field.container_retained")}</option>
                      )}
                      {visibleContainers.map(({ id, label }) => (
                        <option key={id} value={id}>{label}</option>
                      ))}
                    </select>
                    {scope === "shipment" && canChooseWithoutContainer && (
                      <button
                        type="button"
                        className="studio-btn studio-btn-ghost studio-btn-sm"
                        style={{ marginTop: "var(--s-2)" }}
                        aria-pressed={containerId === EXPENSE_WITHOUT_CONTAINER}
                        disabled={lockedByBill}
                        onClick={() => chooseContainer(EXPENSE_WITHOUT_CONTAINER)}
                      >
                        {t("expenses.field.without_container")}
                      </button>
                    )}
                  </div>
                ) : (
                  <p role="status">{t("expenses.field.container_unavailable")}</p>
                )}
                {scope === "shipment" && (containerId ? (
                  <div>
                    <label htmlFor="ex-shipment" className="studio-label">
                      {t("expenses.field.shipment")} *
                    </label>
                    <select
                      id="ex-shipment"
                      className="studio-input studio-input-mono"
                      value={shipmentId}
                      onChange={(e) => setShipmentId(e.target.value)}
                      disabled={lockedByBill}
                      required
                    >
                      <option value="">{t("expenses.field.shipment_ph")}</option>
                      {visibleShipments.map(({ id, code }) => (
                        <option key={id} value={id}>{code}</option>
                      ))}
                    </select>
                  </div>
                ) : keepHistoricalShipment ? (
                  <p role="status">{t("expenses.field.shipment_retained")}</p>
                ) : null)}
                {scope === "container" && containerId && (visibleClients.length > 0 || keepHistoricalClient) && (
                  <div>
                    <label htmlFor="ex-expense-client" className="studio-label">
                      {t("expenses.field.expense_client")}
                    </label>
                    <select
                      id="ex-expense-client"
                      className="studio-input"
                      value={clientId}
                      disabled={lockedByBill}
                      onChange={(event) => {
                        setClientId(event.target.value);
                        if (event.target.value) setSupplierId("");
                      }}
                    >
                      <option value="">{t("expenses.field.expense_client_none")}</option>
                      {keepHistoricalClient && (
                        <option value={expense?.expense_client_id ?? ""}>{t("expenses.field.expense_client_retained")}</option>
                      )}
                      {!!clientId && !visibleClients.some(({ id }) => id === clientId)
                        && clientId !== expense?.expense_client_id && (
                        <option value={clientId}>{partyText || "Cliente seleccionado"}</option>
                      )}
                      {visibleClients.map(({ id, markbox }) => <option key={id} value={id}>{markbox}</option>)}
                    </select>
                  </div>
                )}
              </>
            )}

            {/* Categoría */}
            <div>
              <label htmlFor="ex-category" className="studio-label">
                {t("expenses.field.category")}{" "}
                <span style={{ color: "var(--ink-soft)" }}>*</span>
              </label>
              <select
                id="ex-category"
                className="studio-input"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                disabled={lockedByBill}
              >
                {cats.map((c) => (
                  <option key={c} value={c}>
                    {t(CATEGORY_LABEL_KEYS[c])}
                  </option>
                ))}
              </select>
            </div>

            {/* Monto + Moneda */}
            <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 12 }}>
              <div>
                <label htmlFor="ex-amount" className="studio-label">
                  {t("expenses.field.amount")}{" "}
                  <span style={{ color: "var(--ink-soft)" }}>*</span>
                </label>
                <NumericInput
                  id="ex-amount"
                  name="amount"
                  type="decimal"
                  modo="dinero"
                  required
                  disabled={lockedByBill}
                  min={0}
                  precision={2}
                  placeholder="0.00"
                  value={amount}
                  onChange={setAmount}
                />
              </div>
              <div>
                <label htmlFor="ex-currency" className="studio-label">
                  {t("expenses.field.currency")}
                </label>
                <select
                  id="ex-currency"
                  className="studio-input"
                  value={currency}
                  disabled={lockedByBill}
                  onChange={(e) => {
                    const next = e.target.value as ExpenseCurrency;
                    setCurrency(next);
                    if (next === "USD") {
                      setFxRate(null);
                    } else if (fxRate == null) {
                      const p = currencyPair(next);
                      const last = p ? fxPrefill[p] : undefined;
                      if (last) setFxRate(last.rate);
                    }
                  }}
                >
                  {currencies.map((c) => (
                    <option key={c} value={c}>
                      {CURRENCY_SYMBOL[c]} {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tipo de cambio (solo non-USD) */}
            {needsFx && pair && (
              <div
                style={{
                  padding: "12px 14px",
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--r-md)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <label htmlFor="ex-fx" className="studio-label" style={{ margin: 0 }}>
                  {t("expenses.fx.label", { pair })}{" "}
                  <span style={{ color: "var(--ink-soft)" }}>*</span>
                </label>
                <NumericInput
                  id="ex-fx"
                  name="fx_rate_visible"
                  type="decimal"
                  modo="tasa"
                  min={0}
                  placeholder="7.24"
                  value={fxRate}
                  onChange={setFxRate}
                />
                <p
                  style={{
                    font: "500 11px/1.4 var(--f-sans)",
                    color: "var(--ink-soft)",
                    margin: 0,
                  }}
                >
                  {lastFx
                    ? t("expenses.fx.prefill_recent", {
                        date: formatDateShort(lastFx.setAt, locale),
                      })
                    : t("expenses.fx.no_history")}
                </p>
                {fxOutOfRange && sanityRange && (
                  <p
                    style={{
                      font: "600 11.5px/1.4 var(--f-sans)",
                      color: "var(--warning)",
                      margin: 0,
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    {Icon.warn(13)}
                    {t("expenses.fx.sanity_warning", {
                      min: sanityRange[0],
                      max: sanityRange[1],
                    })}
                  </p>
                )}
                {usdPreview != null && (
                  <p
                    style={{
                      font: "700 13px/1 var(--f-mono)",
                      color: "var(--ink)",
                      margin: 0,
                    }}
                  >
                    {t("expenses.fx.preview", {
                      usd: formatCurrency(usdPreview, "USD", locale),
                    })}
                  </p>
                )}
              </div>
            )}

            {settlementAvailable && (
              <>
                {lockedByBill && (
                  <p
                    role="status"
                    style={{
                      margin: 0,
                      padding: "10px 12px",
                      background: "var(--warning-bg)",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--r-md)",
                      font: "500 11.5px/1.4 var(--f-sans)",
                      color: "var(--ink)",
                    }}
                  >
                    {t("expenses.settlement.locked")}
                  </p>
                )}
                {/* SDD-0739 · Cliente o proveedor (PartyCombobox) */}
                <div>
                  <label htmlFor="ex-party" className="studio-label">
                    {t("expenses.party.label")}
                  </label>
                  <PartyCombobox
                    id="ex-party"
                    value={partyText}
                    onManualChange={handlePartyText}
                    onSelect={handlePartySelect}
                    placeholder={t("expenses.party.placeholder")}
                    disabled={lockedByBill}
                  />
                </div>

                {/* SDD-0739 · Bloque de liquidación */}
                <div
                  role="group"
                  aria-label={t("expenses.settlement.legend")}
                  style={{
                    padding: "12px 14px",
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--r-md)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 12,
                  }}
                >
                  <span className="studio-label" style={{ margin: 0 }}>
                    {t("expenses.settlement.legend")}
                  </span>
                  <div>
                    <label htmlFor="ex-billing-mode" className="studio-label">
                      {t("expenses.settlement.legend")}
                    </label>
                    <select
                      id="ex-billing-mode"
                      className="studio-input"
                      value={billingMode}
                      disabled={lockedByBill || !supplierId || !canCreatePayables}
                      onChange={(e) => handleBillingModeChange(e.target.value as ExpenseBillingMode)}
                    >
                      <option value="paid">{t("expenses.settlement.paid")}</option>
                      {supplierId && canCreatePayables && (
                        <>
                          <option value="bill_created">{t("expenses.settlement.bill_created")}</option>
                          <option value="bill_linked">{t("expenses.settlement.bill_linked")}</option>
                        </>
                      )}
                    </select>
                    {supplierId && !canCreatePayables && (
                      <p
                        style={{
                          margin: "var(--s-1) 0 0",
                          font: "500 11px/1.4 var(--f-sans)",
                          color: "var(--ink-soft)",
                        }}
                      >
                        {t("expenses.settlement.restricted")}
                      </p>
                    )}
                  </div>

                  {billingMode === "bill_created" && (
                    <div>
                      <label htmlFor="ex-bill-due" className="studio-label">
                        {t("expenses.settlement.due_date")}
                      </label>
                      <DateField
                        id="ex-bill-due"
                        mode="date"
                        value={billDueDate}
                        onChange={setBillDueDate}
                        disabled={lockedByBill}
                      />
                      <p
                        style={{
                          margin: "var(--s-1) 0 0",
                          font: "500 11px/1.4 var(--f-sans)",
                          color: "var(--ink-soft)",
                        }}
                      >
                        {t("expenses.settlement.due_date_hint")}
                      </p>
                    </div>
                  )}

                  {billingMode === "bill_linked" && (
                    <div>
                      <label htmlFor="ex-open-bill" className="studio-label">
                        {t("expenses.settlement.open_bill")}
                      </label>
                      <select
                        id="ex-open-bill"
                        className="studio-input"
                        value={linkedBillId}
                        disabled={lockedByBill || openBillsLoading}
                        onChange={(e) => setLinkedBillId(e.target.value)}
                      >
                        <option value="">{t("expenses.settlement.open_bill_ph")}</option>
                        {openBills.map((bill) => (
                          <option key={bill.id} value={bill.id}>
                            {bill.bill_code} · {t("expenses.settlement.balance")} {bill.currency}{" "}
                            {formatNumber(bill.balance, locale, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </option>
                        ))}
                      </select>
                      {openBillsLoading && (
                        <p role="status" style={{ margin: "var(--s-1) 0 0", font: "500 11px/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
                          {t("expenses.settlement.open_bill_loading")}
                        </p>
                      )}
                      {!openBillsLoading && !openBillsError && supplierId && openBills.length === 0 && (
                        <p role="status" style={{ margin: "var(--s-1) 0 0", font: "500 11px/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
                          {t("expenses.settlement.open_bill_empty")}
                        </p>
                      )}
                      {openBillsError && (
                        <p role="alert" style={{ margin: "var(--s-1) 0 0", font: "600 11px/1.4 var(--f-sans)", color: "var(--danger)" }}>
                          {t("expenses.settlement.open_bill_error")}
                        </p>
                      )}
                    </div>
                  )}

                  {billingMode === "paid" && (
                    <div>
                      <label htmlFor="ex-bank-account" className="studio-label">
                        {t("expenses.settlement.bank")}{" "}
                        <span style={{ color: "var(--ink-soft)" }}>*</span>
                      </label>
                      <select
                        id="ex-bank-account"
                        className="studio-input"
                        value={bankAccountId}
                        disabled={lockedByBill}
                        onChange={(e) => setBankAccountId(e.target.value)}
                      >
                        <option value="">{t("expenses.settlement.bank_ph")}</option>
                        {bankAccounts.length > 0 && (
                          <optgroup label={t("expenses.settlement.bank_group_bank")}>
                            {bankAccounts.map((acct) => (
                              <option key={acct.id} value={acct.id}>
                                {acct.code} · {acct.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {cardAccounts.length > 0 && (
                          <optgroup label={t("expenses.settlement.bank_group_card")}>
                            {cardAccounts.map((acct) => (
                              <option key={acct.id} value={acct.id}>
                                {acct.code} · {acct.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Método de pago · fallback o nota según liquidación */}
            {(!settlementAvailable || billingMode === "paid") && (
              <div>
                <label htmlFor="ex-method" className="studio-label">
                  {settlementAvailable
                    ? t("expenses.settlement.method_note")
                    : t("expenses.field.method")}
                </label>
                <select
                  id="ex-method"
                  className="studio-input"
                  value={method}
                  disabled={lockedByBill}
                  onChange={(e) => setMethod(e.target.value as ExpenseMethod)}
                >
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {t(METHOD_LABEL_KEYS[m])}
                    </option>
                  ))}
                </select>
                {settlementAvailable && (
                  <p
                    style={{
                      margin: "var(--s-1) 0 0",
                      font: "500 11px/1.4 var(--f-sans)",
                      color: "var(--ink-soft)",
                    }}
                  >
                    {t("expenses.settlement.method_hint")}
                  </p>
                )}
              </div>
            )}

            {/* Detalle */}
            <div>
              <label htmlFor="ex-note" className="studio-label">
                {t("expenses.field.note")}
              </label>
              <textarea
                id="ex-note"
                name="note"
                rows={2}
                className="studio-input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t("expenses.field.note_ph")}
                style={{ resize: "vertical" }}
              />
            </div>

            {/* Ubicación */}
            <div>
              <label htmlFor="ex-location" className="studio-label">
                {t("expenses.field.location")}
              </label>
              <input
                id="ex-location"
                name="location"
                type="text"
                className="studio-input"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={t("expenses.field.location_ph")}
              />
            </div>

            {/* Recibo (adjunto) · solo alta */}
            {!isEdit && (
              <div>
                <label htmlFor="ex-receipt" className="studio-label">
                  {t("expenses.field.receipt")}
                </label>
                <input
                  id="ex-receipt"
                  name="receipt"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                  className="studio-input"
                  style={{ padding: "8px 10px" }}
                />
                <p
                  style={{
                    font: "500 11px/1.4 var(--f-sans)",
                    color: "var(--ink-soft)",
                    margin: "var(--s-1) 0 0",
                  }}
                >
                  {t("expenses.field.receipt_hint")}
                </p>
              </div>
            )}

            {/* Cobrable al cliente */}
            {scope !== "container" && <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                cursor: "pointer",
                font: "600 12.5px/1 var(--f-sans)",
                color: "var(--ink)",
              }}
            >
              <input
                type="checkbox"
                checked={billable}
                onChange={(e) => setBillable(e.target.checked)}
                style={{ accentColor: "var(--accion)", width: 16, height: 16 }}
              />
              {t("expenses.field.billable")}
            </label>}

            <ErrorAlert state={state} />
            <div style={{ flex: 1, minHeight: 8 }} />
          </form>

          <DrawerFooter
            formId="expense-drawer-form"
            onClose={onClose}
            isPending={isPending}
            canSubmit={canSubmit}
            submitLabel={t("expenses.drawer.submit")}
            pendingLabel={t("expenses.drawer.saving")}
          />
        </>
      )}
    </DrawerShell>
  );
}

// ─────────────────────────────────────────────────────────────
// Card de scope (paso 1)
// ─────────────────────────────────────────────────────────────
function ScopeCard({
  icon,
  title,
  desc,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 14,
        textAlign: "left",
        padding: "18px 18px",
        background: "var(--bg-surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--r-lg)",
        cursor: "pointer",
        transition: "border-color var(--dur-fast) var(--ease), background var(--dur-fast) var(--ease)",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = "var(--accion)";
        e.currentTarget.style.background = "var(--accion-tint)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = "var(--border)";
        e.currentTarget.style.background = "var(--bg-surface)";
      }}
    >
      <span
        style={{
          flexShrink: 0,
          width: 40,
          height: 40,
          display: "grid",
          placeItems: "center",
          borderRadius: "var(--r-md)",
          background: "var(--bg-elevated)",
          color: "var(--ink)",
        }}
      >
        {icon}
      </span>
      <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <span
          className="studio-display"
          style={{ fontSize: 15, color: "var(--ink)" }}
        >
          {title}
        </span>
        <span
          style={{
            font: "500 12px/1.4 var(--f-sans)",
            color: "var(--ink-soft)",
          }}
        >
          {desc}
        </span>
      </span>
    </button>
  );
}

/**
 * Fecha corta locale-aware para el hint del fx (sin segundos). SDD-0569: la
 * precarga trae la fecha de valor (AAAA-MM-DD), un DÍA y no un instante; leída
 * como medianoche UTC, en Caracas salía el día anterior. Un día se formatea en
 * UTC; un instante, en la zona del navegador.
 */
export function formatDateShort(iso: string, locale: string): string {
  try {
    const soloDia = /^\d{4}-\d{2}-\d{2}$/.test(iso);
    return new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "short",
      ...(soloDia ? { timeZone: "UTC" } : {}),
    }).format(new Date(soloDia ? `${iso}T00:00:00Z` : iso));
  } catch {
    return iso.slice(0, 10);
  }
}
