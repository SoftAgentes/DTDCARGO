/**
 * Tipos del módulo Expenses · gastos del Mobile ERP + módulo web /studio/gastos.
 * Matchea migraciones 0047_expenses + 0073_expense_categories_op +
 * 0074_expenses_scope_fx.
 *
 * SDD-0039 (Gastos CN): scope shipment/external + moneda dual CNY/USD con
 * normalización a USD (amount_usd + fx_rate) + categorías op_* operativas.
 */

import { fmtNumero } from "@/lib/shared/cifras";
import { isCalendarDate } from "@/lib/shared/fechas-caracas";
import { usdOrNull } from "@/lib/shared/fx";
import { t, type I18nKey, type Locale } from "@/lib/i18n";

export type ExpenseCurrency = "USD" | "VES" | "CNY";

/** shipment=gasto de un contenedor/embarque · external=overhead oficina/bodega CN. */
/** Valor del filtro web cuando el embarque no está en una consolidación vigente. */
export const EXPENSE_WITHOUT_CONTAINER = "sin-contenedor";

export type ExpenseScope = "shipment" | "container" | "external";

export type ExpenseCategory =
  // shipment-bound · gastos de viaje del personal
  | "taxi"
  | "comida"
  | "hotel"
  | "vuelo"
  | "peaje"
  | "combustible"
  | "aduana"
  | "cliente"
  | "otro"
  // external · overhead operativo de oficina/bodega CN (0073)
  | "op_rent"
  | "op_utilities"
  | "op_salaries"
  | "op_supplies"
  | "op_equipment"
  | "op_local_transport"
  | "op_customs_local";

export type ExpenseMethod = "cash" | "card" | "transfer" | "usdt";

/** SDD-0739: cómo se liquida el gasto (un costo = un solo documento contable). */
export type ExpenseBillingMode = "paid" | "bill_created" | "bill_linked";

export type ExpenseAccountOption = { id: string; code: string; name: string };

export type Expense = {
  id: string;
  tenant_id: string;
  user_id: string;
  expense_code: string;
  amount: number;
  currency: ExpenseCurrency;
  /** Monto normalizado a USD (amount / fx_rate). Reportes consolidan por acá. */
  amount_usd: number;
  /** Tipo de cambio moneda_origen/USD usado al cargar. 1.0 para USD. */
  fx_rate: number;
  category: ExpenseCategory;
  scope: ExpenseScope;
  method: ExpenseMethod;
  shipment_id: string | null;
  expense_consolidation_id?: string | null;
  expense_client_id?: string | null;
  note: string | null;
  location: string | null;
  billable: boolean;
  /** Path en bucket expense-receipts · NULL si no se cargó. */
  receipt_path: string | null;
  /** Documento canónico SDD-0224; el path legado se conserva durante el piloto. */
  receipt_document_id: string | null;
  /** Cuenta del plan a la que se imputa (calculada de la categoría). Nullable. */
  account_id: string | null;
  /** SDD-0739: liquidación, proveedor y cuenta de salida (columnas aditivas). */
  supplier_id?: string | null;
  supplier_bill_id?: string | null;
  billing_mode?: ExpenseBillingMode;
  bank_account_id?: string | null;
  /** Etiqueta de solo lectura para el drawer al editar. */
  supplier_name?: string | null;
  supplier_code?: string | null;
  occurred_at: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

// ─────────────────────────────────────────────────────────────
// Categorías por scope · la UI muestra solo las del scope activo
// ─────────────────────────────────────────────────────────────

export const SHIPMENT_CATEGORIES: ExpenseCategory[] = [
  "taxi",
  "comida",
  "hotel",
  "vuelo",
  "peaje",
  "combustible",
  "aduana",
  "cliente",
  "otro",
];

export const EXTERNAL_CATEGORIES: ExpenseCategory[] = [
  "op_rent",
  "op_utilities",
  "op_salaries",
  "op_supplies",
  "op_equipment",
  "op_local_transport",
  "op_customs_local",
  "otro",
];

export const CATEGORIES_BY_SCOPE: Record<ExpenseScope, ExpenseCategory[]> = {
  shipment: SHIPMENT_CATEGORIES,
  container: ["op_local_transport", "aduana", "op_customs_local", "otro"],
  external: EXTERNAL_CATEGORIES,
};

// ─────────────────────────────────────────────────────────────
// Imputación contable · categoría → cuenta del plan (SDD-0077)
// ─────────────────────────────────────────────────────────────

/**
 * Mapeo categoría de gasto → code de cuenta del plan (seed 0078, tipo CGS/G).
 * Al cargar un gasto se imputa a esta cuenta (resolveExpenseAccountId lo resuelve
 * a id por tenant); editable después. DEBE coincidir con el backfill de la
 * migración 0131 (si cambia uno, cambia el otro).
 */
export const EXPENSE_CATEGORY_ACCOUNT_CODE: Record<ExpenseCategory, string> = {
  // shipment · viáticos del personal en viaje
  taxi: "6.14",
  comida: "6.14",
  hotel: "6.14",
  vuelo: "6.14",
  peaje: "6.14",
  combustible: "6.1",
  aduana: "5.5",
  cliente: "6.99",
  otro: "6.99",
  // external · overhead de oficina/bodega CN
  op_rent: "6.7",
  op_utilities: "6.8",
  op_salaries: "6.5.1",
  op_supplies: "6.13",
  op_equipment: "6.2",
  op_local_transport: "5.2",
  op_customs_local: "5.5",
};

// ─────────────────────────────────────────────────────────────
// Display labels + tonos
// ─────────────────────────────────────────────────────────────

/**
 * @deprecated Usar `categoryLabel(cat, locale)` para texto localizable.
 * Este record es solo es-VE (fallback / mobile m/erp).
 */
export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  taxi: "Taxi/Transfer",
  comida: "Comida",
  hotel: "Hotel",
  vuelo: "Vuelo",
  peaje: "Peaje",
  combustible: "Combustible",
  aduana: "Aduana",
  cliente: "Visita cliente",
  otro: "Otro",
  op_rent: "Alquiler bodega",
  op_utilities: "Servicios (luz/agua/internet)",
  op_salaries: "Sueldos locales",
  op_supplies: "Suministros / packing",
  op_equipment: "Equipamiento",
  op_local_transport: "Transporte local",
  op_customs_local: "Aduana local CN",
};

/** Mapping categoría → I18nKey (dict expenses). Fuente única para módulo web. */
export const CATEGORY_LABEL_KEYS: Record<ExpenseCategory, I18nKey> = {
  taxi: "expenses.category.taxi",
  comida: "expenses.category.comida",
  hotel: "expenses.category.hotel",
  vuelo: "expenses.category.vuelo",
  peaje: "expenses.category.peaje",
  combustible: "expenses.category.combustible",
  aduana: "expenses.category.aduana",
  cliente: "expenses.category.cliente",
  otro: "expenses.category.otro",
  op_rent: "expenses.category.op_rent",
  op_utilities: "expenses.category.op_utilities",
  op_salaries: "expenses.category.op_salaries",
  op_supplies: "expenses.category.op_supplies",
  op_equipment: "expenses.category.op_equipment",
  op_local_transport: "expenses.category.op_local_transport",
  op_customs_local: "expenses.category.op_customs_local",
};

export function categoryLabel(cat: ExpenseCategory, locale: Locale): string {
  return t(locale, CATEGORY_LABEL_KEYS[cat]);
}

export const CATEGORY_ICONS: Record<ExpenseCategory, string> = {
  taxi: "🚕",
  comida: "🍽",
  hotel: "🏨",
  vuelo: "✈",
  peaje: "🛣",
  combustible: "⛽",
  aduana: "📋",
  cliente: "🤝",
  otro: "•",
  op_rent: "🏢",
  op_utilities: "💡",
  op_salaries: "👥",
  op_supplies: "📦",
  op_equipment: "🔧",
  op_local_transport: "🚚",
  op_customs_local: "🛃",
};

export const METHOD_LABELS: Record<ExpenseMethod, string> = {
  cash: "Efectivo",
  card: "Tarjeta",
  transfer: "Transferencia",
  usdt: "USDT",
};

/** Mapping método → I18nKey (dict expenses). Fuente única para el módulo web. */
export const METHOD_LABEL_KEYS: Record<ExpenseMethod, I18nKey> = {
  cash: "expenses.method.cash",
  card: "expenses.method.card",
  transfer: "expenses.method.transfer",
  usdt: "expenses.method.usdt",
};

export const CURRENCY_SYMBOL: Record<ExpenseCurrency, string> = {
  USD: "$",
  VES: "Bs.",
  CNY: "¥",
};

export const CATEGORY_OPTIONS: { value: ExpenseCategory; label: string; icon: string }[] = [
  { value: "taxi", label: "Taxi", icon: "🚕" },
  { value: "comida", label: "Comida", icon: "🍽" },
  { value: "hotel", label: "Hotel", icon: "🏨" },
  { value: "vuelo", label: "Vuelo", icon: "✈" },
  { value: "peaje", label: "Peaje", icon: "🛣" },
  { value: "combustible", label: "Combustible", icon: "⛽" },
  { value: "aduana", label: "Aduana", icon: "📋" },
  { value: "cliente", label: "Visita cliente", icon: "🤝" },
  { value: "otro", label: "Otro", icon: "•" },
];

// ─────────────────────────────────────────────────────────────
// FX · tipos de cambio + sanity ranges
// ─────────────────────────────────────────────────────────────

/**
 * Rango histórico razonable de cada par moneda/USD. Fuera de rango → la UI
 * muestra warning ("¿tipeaste 0.72 en vez de 7.24?") sin bloquear.
 */
export const FX_RATE_SANITY_RANGE: Record<string, [min: number, max: number]> = {
  "CNY/USD": [5.0, 9.0],
  "VES/USD": [30, 80],
};

/** Par de moneda para tenant_fx_history. USD no aplica (siempre fx=1). */
export function currencyPair(currency: ExpenseCurrency): string | null {
  if (currency === "USD") return null;
  return `${currency}/USD`;
}

/**
 * amount → USD con fx. USD: identidad. CNY/VES: amount / fx_rate.
 * SDD-0572: el conversor canónico (centavos exactos); sin tasa, null (antes 0).
 */
export function toAmountUsd(
  amount: number,
  currency: ExpenseCurrency,
  fxRate: number,
): number | null {
  return usdOrNull(amount, currency, fxRate);
}

// ─────────────────────────────────────────────────────────────
// Action state + validator
// ─────────────────────────────────────────────────────────────

export type ExpenseActionState = {
  ok?: boolean;
  error?: string;
  errorCode?: import("@/lib/i18n").ErrorCode;
  fieldErrors?: Record<string, string>;
  expenseCode?: string;
  billCode?: string;
};

export type CreateExpenseInput = {
  amount: number;
  currency: ExpenseCurrency;
  /** Normalizado a USD · calculado por el server con fx_rate. */
  amount_usd: number;
  fx_rate: number;
  category: ExpenseCategory;
  scope: ExpenseScope;
  method: ExpenseMethod;
  shipment_id: string | null;
  expense_consolidation_id?: string | null;
  expense_client_id?: string | null;
  note: string | null;
  location: string | null;
  billable: boolean;
  /** SDD-0739 */
  billing_mode?: ExpenseBillingMode;
  supplier_id?: string | null;
  supplier_bill_id?: string | null;
  bank_account_id?: string | null;
  /** Fecha de vencimiento de la CxP creada (opcional). */
  bill_due_date?: string | null;
};

const VALID_CURRENCIES: ExpenseCurrency[] = ["USD", "VES", "CNY"];
const VALID_SCOPES: ExpenseScope[] = ["shipment", "container", "external"];
const ALL_CATEGORIES: ExpenseCategory[] = [
  ...SHIPMENT_CATEGORIES,
  "op_rent",
  "op_utilities",
  "op_salaries",
  "op_supplies",
  "op_equipment",
  "op_local_transport",
  "op_customs_local",
];
const VALID_METHODS: ExpenseMethod[] = ["cash", "card", "transfer", "usdt"];

/**
 * Valida el input de un gasto. fieldErrors en es-VE (compat mobile m/erp).
 * El módulo web /studio/gastos valida también client-side con i18n + el
 * action devuelve errorCode para errores de servidor.
 */
export function validateExpenseInput(
  input: Partial<CreateExpenseInput>,
): { input?: CreateExpenseInput; fieldErrors?: Record<string, string> } {
  const errors: Record<string, string> = {};

  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    errors.amount = "Monto debe ser > 0.";
  }

  if (!input.currency || !VALID_CURRENCIES.includes(input.currency)) {
    errors.currency = "Moneda inválida.";
  }

  // scope: si no viene explícito, se infiere del shipment_id. Compat mobile:
  // un gasto sin contenedor es 'external'; el módulo web siempre manda scope.
  const scope: ExpenseScope =
    input.scope ?? (input.shipment_id ? "shipment" : "external");
  if (!VALID_SCOPES.includes(scope)) {
    errors.scope = "Tipo de gasto inválido.";
  }

  // Categoría: solo validamos que sea un valor conocido. El match
  // categoría↔scope es un filtro de UI (el web muestra solo las del scope
  // activo), no una restricción de BD — no lo forzamos acá para no romper
  // el flujo mobile de gastos de viaje sin contenedor.
  if (!input.category || !ALL_CATEGORIES.includes(input.category)) {
    errors.category = "Categoría inválida.";
  }

  // scope=shipment requiere shipment_id (matchea el CHECK de la DB).
  if (scope === "shipment" && !input.shipment_id) {
    errors.shipment_id = "Elige el embarque del gasto.";
  }

  if (scope === "container") {
    if (!input.expense_consolidation_id) errors.expense_consolidation_id = "Elige el contenedor del gasto.";
    if (input.shipment_id) errors.shipment_id = "Un gasto general del contenedor no lleva embarque.";
    if (input.billable) errors.billable = "La atribución del gasto no registra un cobro.";
  } else if (input.expense_client_id) {
    errors.scope = "La atribución a un cliente solo aplica al gasto general del contenedor.";
  }

  const billingMode: ExpenseBillingMode = input.billing_mode ?? "paid";
  if (billingMode !== "paid" && billingMode !== "bill_created" && billingMode !== "bill_linked") {
    errors.billing_mode = "Modo de liquidación inválido.";
  }
  const supplierId = input.supplier_id?.trim() || null;
  const supplierBillId = input.supplier_bill_id?.trim() || null;
  const bankAccountId = input.bank_account_id?.trim() || null;
  const billDueDate = input.bill_due_date?.trim() || null;

  if (billingMode === "paid") {
    if (supplierBillId) errors.supplier_bill_id = "Un gasto pagado no lleva CxP vinculada.";
  } else if (billingMode === "bill_created") {
    if (!supplierId) errors.supplier_id = "Elige el proveedor para crear la CxP.";
    if (supplierBillId) errors.supplier_bill_id = "La CxP del gasto se crea al guardar.";
    if (bankAccountId) errors.bank_account_id = "La CxP no usa cuenta de salida del gasto.";
  } else if (billingMode === "bill_linked") {
    if (!supplierId) errors.supplier_id = "Elige el proveedor de la CxP.";
    if (!supplierBillId) errors.supplier_bill_id = "Elige la CxP abierta a vincular.";
    if (bankAccountId) errors.bank_account_id = "La CxP no usa cuenta de salida del gasto.";
  }
  if (billingMode === "bill_created" && billDueDate !== null && !isCalendarDate(billDueDate)) {
    errors.bill_due_date = "Fecha de vencimiento inválida (YYYY-MM-DD).";
  }

  if (!input.method || !VALID_METHODS.includes(input.method)) {
    errors.method = "Método inválido.";
  }

  // fx_rate: requerido y > 0 si la moneda no es USD.
  const fxRate = Number(input.fx_rate);
  if (input.currency && input.currency !== "USD") {
    if (!Number.isFinite(fxRate) || fxRate <= 0) {
      errors.fx_rate = "Indica el tipo de cambio.";
    }
  }

  if (input.note && input.note.length > 500) {
    errors.note = "Nota demasiado larga (máx 500).";
  }

  if (Object.keys(errors).length > 0) return { fieldErrors: errors };

  const currency = input.currency!;
  const effectiveFx = currency === "USD" ? 1 : fxRate;
  // SDD-0572: falla cerrado. El validador ya exige la tasa; esto cubre el resto.
  const amountUsd = toAmountUsd(amount, currency, effectiveFx);
  if (amountUsd === null) {
    return { fieldErrors: { fx_rate: "Indica una tasa válida para convertir el gasto a USD." } };
  }

  return {
    input: {
      amount,
      currency,
      fx_rate: effectiveFx,
      amount_usd: amountUsd,
      category: input.category!,
      scope,
      method: input.method!,
      shipment_id: scope === "shipment" ? input.shipment_id || null : null,
      ...(scope === "container" ? {
        expense_consolidation_id: input.expense_consolidation_id!,
        expense_client_id: input.expense_client_id || null,
      } : {}),
      note: input.note?.trim() || null,
      location: input.location?.trim() || null,
      billable: !!input.billable,
      billing_mode: billingMode,
      supplier_id: supplierId,
      supplier_bill_id: supplierBillId,
      bank_account_id: billingMode === "paid" ? bankAccountId : null,
      bill_due_date: billDueDate,
      ...(scope !== "container" && input.expense_consolidation_id?.trim()
        ? { expense_consolidation_id: input.expense_consolidation_id.trim() }
        : {}),
    },
  };
}

// ─────────────────────────────────────────────────────────────
// Helpers de display
// ─────────────────────────────────────────────────────────────

export function formatExpenseAmount(e: Pick<Expense, "amount" | "currency">): string {
  const sym = CURRENCY_SYMBOL[e.currency];
  // SDD-0687: el formateador único, sin decimales como antes.
  return `${sym} ${fmtNumero(e.amount, { min: 0, max: 0 })}`;
}
