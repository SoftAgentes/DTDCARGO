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
import { Icon } from "@/app/studio/_components/icons";
import {
  useT,
  useLocale,
  useRegion,
  formatCurrency,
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
  type ExpenseActionState,
  type ExpenseCategory,
  type ExpenseCurrency,
  type ExpenseMethod,
  type ExpenseScope,
} from "@/lib/studio/expense-types";
import type { ExpenseContainerPicker, ShipmentPick } from "@/lib/studio/expense-queries";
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
    return true;
  }, [amount, scope, shipmentId, keepHistoricalShipment, visibleShipments, keepHistoricalContainer, visibleContainers, containerId, needsFx, fxRate]);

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
            <input
              type="hidden"
              name="billable"
              value={scope !== "container" && billable ? "true" : "false"}
            />
            {scope === "shipment" && (
              <>
                <input type="hidden" name="shipment_id" value={shipmentId} />
                <input type="hidden" name="expense_container_id" value={containerId} />
              </>
            )}

            {scope === "container" && (
              <>
                <input type="hidden" name="expense_consolidation_id" value={containerId} />
                <input type="hidden" name="expense_client_id" value={clientId} />
              </>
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
                      onChange={(event) => setClientId(event.target.value)}
                    >
                      <option value="">{t("expenses.field.expense_client_none")}</option>
                      {keepHistoricalClient && (
                        <option value={expense?.expense_client_id ?? ""}>{t("expenses.field.expense_client_retained")}</option>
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

            {/* Método de pago */}
            <div>
              <label htmlFor="ex-method" className="studio-label">
                {t("expenses.field.method")}
              </label>
              <select
                id="ex-method"
                className="studio-input"
                value={method}
                onChange={(e) => setMethod(e.target.value as ExpenseMethod)}
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {t(METHOD_LABEL_KEYS[m])}
                  </option>
                ))}
              </select>
            </div>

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
