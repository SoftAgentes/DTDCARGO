import type { TarifaVolumen } from "./tarifa-volumen";
import { fechaCaracas } from "@/lib/shared/fechas-caracas";
/**
 * Tipos TypeScript del módulo Facturación (SDD-0021).
 * Matchea schema de supabase/migrations/0077_invoices.sql.
 *
 * IVA — dos modelos coexisten (SDD-0073 §8):
 *  - Módulo fiscal OFF (default, DTD hoy): toggle de tenant (`tenants.iva_enabled`).
 *    Con OFF, `iva_rate=0` y `base_amount = total_amount`. Con ON, `iva_rate=16`.
 *  - Módulo fiscal ON: IVA POR FACTURA (`iva_mode`): con_iva → grava a la alícuota
 *    general de la config; sin_iva/exento/tasa_cero → IVA 0. Ver `resolveInvoiceIva`.
 */

import type { InvoiceIvaMode } from "@/lib/studio/fiscal/config-types";
import { tasaPersistible } from "@/lib/shared/fx";

export type { InvoiceIvaMode };

export type InvoiceStatus =
  | "borrador"
  | "emitida"
  | "parcial"
  | "pagada"
  | "vencida"
  | "anulada";

export type InvoiceCurrency = "USD" | "VES" | "USDT" | "CNY";

/** Una línea de la factura. `desc` + cantidad × precio unitario. */
export type Descuento = { tipo: "porcentaje" | "fijo"; valor: number };
export type Cierre = Descuento | { tipo: "subtotal" };

export type InvoiceLine = {
  /** El subtotal interno marca el fin del grupo sin generar un cargo. */
  subtotal?: true;
  /** Solo en la fila negativa calculada a partir del grupo anterior. */
  descuento?: Descuento;
  itemId?: string;
  unit?: string;
  desc: string;
  qty: number;
  unitPrice: number;
  /** SDD-0726 · el precio se ajustó por esta carga y no se recalcula con la tarifa. */
  precioManual?: boolean;
  /**
   * SDD-0543 · código del envío al que corresponde la línea, cuando la factura
   * junta varios (una por cliente y contenedor). Opcional: las facturas hechas a
   * mano no lo traen y `shipment_code` sigue enlazando el primero.
   */
  shipmentCode?: string;
};

export type Invoice = {
  id: string;
  tenant_id: string;
  invoice_code: string;
  client_markbox: string;
  client_name: string;
  /**
   * Documento fiscal del cliente CONGELADO al emitir (SDD-0298). No se lee en
   * vivo de `clients`: una factura emitida es un comprobante y no puede
   * cambiar si el cliente corrige su RIF después. NULL = no se capturó.
   */
  client_rif: string | null;
  /** `empresa` (RIF) o `persona` (cédula) — decide la etiqueta del PDF. */
  client_doc_kind: string | null;
  shipment_id: string | null;
  shipment_code: string | null;
  currency: InvoiceCurrency;
  fx_rate: number | null;
  /** SDD-0569: fuente de la tasa (bcv, manual, operacion). null = factura anterior a la columna. */
  fx_rate_source?: string | null;
  /** 0495: `YYYY-MM-DD`, día de valor de la tasa guardada. null = no se guardó. */
  fx_rate_valid_on?: string | null;
  iva_rate: number;
  /** SDD-0073 §8: modo de IVA de la factura. null = hereda el default del tenant. */
  iva_mode: InvoiceIvaMode | null;
  base_amount: number;
  iva_amount: number;
  total_amount: number;
  status: InvoiceStatus;
  issued_at: string | null; // YYYY-MM-DD
  due_date: string | null; // YYYY-MM-DD
  paid_amount: number;
  last_payment_at: string | null;
  lines: InvoiceLine[];
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

/** Lo que el operador edita (sin code, status, timestamps, montos calculados). */
export type InvoiceInput = {
  client_markbox: string;
  client_name: string;
  shipment_id: string | null;
  shipment_code: string | null;
  currency: InvoiceCurrency;
  fx_rate: number | null;
  due_date: string | null;
  lines: InvoiceLine[];
  notes: string | null;
  /** SDD-0073 §8: modo de IVA elegido por factura (solo aplica con módulo ON). */
  iva_mode?: InvoiceIvaMode | null;
};

export const INVOICE_CURRENCY_OPTIONS: {
  value: InvoiceCurrency;
  label: string;
}[] = [
  { value: "USD", label: "USD · Dólar" },
  { value: "VES", label: "VES · Bolívar" },
  { value: "USDT", label: "USDT · Tether" },
  { value: "CNY", label: "CNY · Yuan" },
];

export const INVOICE_STATUS_OPTIONS: {
  value: InvoiceStatus;
  label: string;
}[] = [
  { value: "borrador", label: "Borrador" },
  { value: "emitida", label: "Emitida" },
  { value: "parcial", label: "Parcial" },
  { value: "pagada", label: "Pagada" },
  { value: "vencida", label: "Vencida" },
  { value: "anulada", label: "Anulada" },
];

/**
 * SDD-0281 · ¿Es un status conocido de factura?
 *
 * Lo necesita el PDF, que recibe el status como `string` porque su entrada es
 * el contrato entre dos formas distintas (la del Studio y la del portal). Sin
 * el guard, el papel tendría que llevar su propio mapa de etiquetas y las dos
 * traducciones del mismo enum se desincronizarían.
 */
export function isInvoiceStatus(v: unknown): v is InvoiceStatus {
  return (
    typeof v === "string" &&
    INVOICE_STATUS_OPTIONS.some((o) => o.value === v)
  );
}

/** Tasa de IVA estándar venezolano cuando el toggle está ON. */
export const IVA_RATE_DEFAULT = 16;

const INVOICE_IVA_MODE_VALUES: InvoiceIvaMode[] = [
  "sin_iva",
  "con_iva",
  "exento",
  "tasa_cero",
];

export function isInvoiceIvaMode(v: unknown): v is InvoiceIvaMode {
  return typeof v === "string" && (INVOICE_IVA_MODE_VALUES as string[]).includes(v);
}

/**
 * Resuelve si una factura lleva IVA y a qué tasa (SDD-0073 §8). PURA — la usan
 * el server (al persistir) y el drawer (preview en vivo), para que UI y BD coincidan.
 *
 *  - Módulo fiscal **OFF** (default, DTD hoy): comportamiento ACTUAL intacto — el
 *    IVA lo decide el toggle de tenant (`tenants.iva_enabled`); `iva_mode` se ignora
 *    y se persiste null. CERO cambio para quien no activó el módulo.
 *  - Módulo fiscal **ON**: el IVA lo decide el `iva_mode` de la factura (o el default
 *    del tenant si no se eligió): `con_iva` → grava a la alícuota general; el resto
 *    (`sin_iva`/`exento`/`tasa_cero`) → IVA 0.
 */
export function resolveInvoiceIva(args: {
  fiscalModuleEnabled: boolean;
  ivaMode: InvoiceIvaMode | null | undefined;
  defaultMode: InvoiceIvaMode;
  ivaRateGeneral: number;
  tenantIvaOn: boolean;
}): { ivaOn: boolean; ivaRate: number; ivaMode: InvoiceIvaMode | null } {
  if (!args.fiscalModuleEnabled) {
    return {
      ivaOn: args.tenantIvaOn,
      ivaRate: args.tenantIvaOn ? IVA_RATE_DEFAULT : 0,
      ivaMode: null, // con módulo OFF no marcamos modo por factura
    };
  }
  const mode = args.ivaMode ?? args.defaultMode;
  const ivaOn = mode === "con_iva";
  const rate = Number(args.ivaRateGeneral);
  return {
    ivaOn,
    ivaRate: ivaOn ? (Number.isFinite(rate) ? rate : IVA_RATE_DEFAULT) : 0,
    ivaMode: mode,
  };
}

export function statusLabel(status: InvoiceStatus): string {
  switch (status) {
    case "borrador":
      return "Borrador";
    case "emitida":
      return "Emitida";
    case "parcial":
      return "Parcial";
    case "pagada":
      return "Pagada";
    case "vencida":
      return "Vencida";
    case "anulada":
      return "Anulada";
  }
}

export function statusBadgeTone(
  status: InvoiceStatus,
): "neutral" | "info" | "success" | "danger" | "warning" {
  switch (status) {
    case "pagada":
      return "success";
    case "emitida":
      return "info";
    case "parcial":
      return "info";
    case "vencida":
      return "danger";
    case "borrador":
    case "anulada":
      return "neutral";
  }
}

export function currencyLabel(c: InvoiceCurrency): string {
  return INVOICE_CURRENCY_OPTIONS.find((o) => o.value === c)?.label ?? c;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Calcula base / IVA / total de una factura a partir de sus líneas.
 * Función PURA — se usa client-side (total en vivo mientras el operador
 * tipea) y server-side (recálculo defensivo al persistir). UI y BD muestran
 * el mismo número.
 *
 * - base = Σ (qty * unitPrice) de las líneas
 * - si ivaOn: iva = base * ivaRate/100, total = base + iva
 * - si !ivaOn: iva = 0, total = base
 */
export function calcInvoiceTotals(input: {
  lines: { qty: number; unitPrice: number }[];
  ivaRate: number;
  ivaOn: boolean;
}): { base: number; iva: number; total: number } {
  const base = round2(
    (input.lines ?? []).reduce((sum, l) => {
      const qty = Number(l.qty) || 0;
      const price = Number(l.unitPrice) || 0;
      return sum + qty * price;
    }, 0),
  );

  if (!input.ivaOn) {
    return { base, iva: 0, total: base };
  }

  const rate = Number(input.ivaRate) || 0;
  const iva = round2(base * (rate / 100));
  const total = round2(base + iva);
  return { base, iva, total };
}

/** Saldo pendiente de una factura. */
export function computeBalance(
  inv: Pick<Invoice, "total_amount" | "paid_amount">,
): number {
  return round2(Number(inv.total_amount) - Number(inv.paid_amount));
}

/**
 * ¿La factura está vencida? Derivado visual (no se persiste):
 * `due_date < today` y status no es pagada ni anulada.
 */
export function isOverdue(
  inv: Pick<Invoice, "due_date" | "status">,
  today: string = fechaCaracas(),
): boolean {
  if (!inv.due_date) return false;
  if (inv.status === "pagada" || inv.status === "anulada") return false;
  return inv.due_date < today;
}

/** El status efectivo para mostrar (deriva `vencida` visualmente). */
export function displayStatus(
  inv: Pick<Invoice, "due_date" | "status">,
  today?: string,
): InvoiceStatus {
  return isOverdue(inv, today) ? "vencida" : inv.status;
}

/** ¿El status permite "Editar"? Solo borrador. */
export function isEditable(status: InvoiceStatus): boolean {
  return status === "borrador";
}

/** ¿El status permite "Registrar pago"? */
export function canRegisterPayment(inv: Pick<Invoice, "status">): boolean {
  return (
    inv.status === "emitida" ||
    inv.status === "parcial" ||
    inv.status === "vencida"
  );
}

/** ¿El status permite "Emitir"? Solo borrador. */
export function canEmit(status: InvoiceStatus): boolean {
  return status === "borrador";
}

/** ¿El status permite "Anular"? Cualquiera menos pagada/anulada. */
export function canVoid(status: InvoiceStatus): boolean {
  return status !== "pagada" && status !== "anulada";
}

export type InvoiceActionState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Partial<Record<keyof InvoiceInput | "lines", string>>;
  /** En createInvoice el server devuelve el code generado para redirect. */
  createdCode?: string;
};

const VALID_CURRENCIES: InvoiceCurrency[] = ["USD", "VES", "USDT", "CNY"];

/**
 * SDD-0555 · El código de embarque de una línea cruda, recortado; `undefined`
 * si no hay (o no es texto). Lo comparten la lectura (`coerce`), el drawer y
 * la escritura (`normalizeLines`): si uno lo suelta, editar un borrador de
 * varios embarques le borra al Portal la lista y la medida sumada (SDD-0543).
 */
export function lineShipmentCode(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const code = raw.trim();
  return code ? code : undefined;
}

/**
 * Línea editable del drawer: cantidad y precio como texto del input. El
 * `shipmentCode` no se muestra ni se edita; viaja oculto para que guardar el
 * borrador no lo borre (SDD-0555).
 */
export type DraftInvoiceLine = {
  /** Solo se utiliza al editar. El documento recibe el precio aplicado. */
  tarifaVolumen?: TarifaVolumen;
  cierre?: Cierre;
  /** Origen solo para el editor, nunca se envía al cliente. */
  carga?: string;
  itemId?: string;
  unit?: string;
  desc: string;
  qty: string;
  unitPrice: string;
  /** SDD-0726 · precio ajustado por carga; viaja con la línea al guardar. */
  precioManual?: boolean;
  shipmentCode?: string;
};

/** Líneas de la factura → líneas del drawer (una vacía si no hay ninguna). */
export function linesToDraft(lines: InvoiceLine[]): DraftInvoiceLine[] {
  if (!lines.length) return [{ desc: "", qty: "1", unitPrice: "" }];
  const draft: DraftInvoiceLine[] = [];
  for (const l of lines) {
    if (l.descuento) {
      const ultima = draft.at(-1);
      if (ultima) ultima.cierre = l.descuento;
      continue;
    }
    const shipmentCode = lineShipmentCode(l.shipmentCode);
    draft.push({
      ...(l.itemId ? { itemId: l.itemId, unit: l.unit } : {}),
      ...(l.subtotal ? { cierre: { tipo: "subtotal" as const } } : {}),
      ...(l.precioManual ? { precioManual: true as const } : {}),
      ...(shipmentCode ? { shipmentCode } : {}),
      desc: l.desc, qty: String(l.qty), unitPrice: String(l.unitPrice),
    });
  }
  return draft;
}

/** Cálculo en centavos. Cada descuento termina el grupo y se aplica antes del IVA. */
export function descuentoDeGrupo(bruto: number, ajuste: Descuento): number {
  const base = Math.round(round2(bruto) * 100);
  const valor = ajuste.valor;
  if (!Number.isSafeInteger(base) || base <= 0 || !Number.isFinite(valor) ||
      valor <= 0 || round2(valor) !== valor) return 0;
  const centimos = Math.round(valor * 100);
  if (!Number.isSafeInteger(centimos)) return 0;
  const descuento = ajuste.tipo === "porcentaje" && valor <= 100
    ? Number((BigInt(base) * BigInt(centimos) + 5000n) / 10000n)
    : ajuste.tipo === "fijo" ? centimos : 0;
  return descuento > 0 && descuento <= base ? descuento / 100 : 0;
}

function filaDescuento(bruto: number, ajuste: Descuento): InvoiceLine {
  const tipo = ajuste?.tipo;
  const valor = ajuste?.valor;
  const descuento = { tipo, valor };
  const importe = descuentoDeGrupo(bruto, descuento);
  return {
    desc: tipo === "porcentaje" ? `Descuento ${String(valor).replace(".", ",")} %` : "Descuento",
    qty: 1, unitPrice: -importe, descuento,
  };
}

export function errorDeDescuentos(lines: InvoiceLine[]) {
  if (!lines.some(l => l.descuento)) return null;
  if (lines.some(l => l.descuento && !(l.unitPrice < 0)))
    return "Revisa el descuento. Debe ser positivo, no superar su subtotal y tener hasta dos decimales.";
  if (!(round2(lines.reduce((s, l) => s + l.qty * l.unitPrice, 0)) > 0))
    return "La nota debe conservar un importe positivo después de los descuentos.";
  return null;
}

/** No se persiste la cantidad de un subtotal. Se recalcula al cambiar cualquier línea del grupo. */
export function draftToLines(draft: DraftInvoiceLine[]): InvoiceLine[] {
  const out: InvoiceLine[] = [];
  let bruto = 0;
  for (const d of draft) {
    const desc = d.desc.trim();
    if (!desc) continue;
    const shipmentCode = lineShipmentCode(d.shipmentCode);
    const qty = Number(d.qty) || 0;
    const unitPrice = Number(d.unitPrice) || 0;
    out.push({
      desc, qty, unitPrice,
      ...(d.itemId ? { itemId: d.itemId, unit: d.unit } : {}),
      ...(d.precioManual ? { precioManual: true as const } : {}),
      ...(shipmentCode ? { shipmentCode } : {}),
      ...(d.cierre?.tipo === "subtotal" ? { subtotal: true as const } : {}),
    });
    bruto += qty * unitPrice;
    if (d.cierre) {
      if (d.cierre.tipo !== "subtotal") out.push(filaDescuento(bruto, d.cierre));
      bruto = 0;
    }
  }
  return out;
}

/**
 * Normaliza líneas crudas (del client o del JSON) a InvoiceLine[] válidas.
 * Descarta líneas sin descripción. qty/unitPrice negativos → 0. Conserva el
 * `shipmentCode` de la línea (SDD-0555).
 */
export function normalizeLines(raw: unknown): InvoiceLine[] {
  if (!Array.isArray(raw)) return [];
  const out: InvoiceLine[] = [];
  let bruto = 0;
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    if (r.descuento != null) {
      // Ignorar precio, cantidad y descripción que vengan del navegador para el descuento.
      out.push(filaDescuento(bruto, r.descuento as Descuento));
      bruto = 0;
      continue;
    }
    const desc = String(r.desc ?? "").trim();
    if (!desc) continue;
    const qty = Math.max(0, Number(r.qty) || 0);
    const unitPrice = Math.max(0, Number(r.unitPrice) || 0);
    const shipmentCode = lineShipmentCode(r.shipmentCode);
    const line: InvoiceLine = { desc, qty, unitPrice };
    bruto += qty * unitPrice;
    if (r.subtotal === true) {
      line.subtotal = true;
      bruto = 0;
    }
    if (shipmentCode) line.shipmentCode = shipmentCode;
    if (typeof r.itemId === "string" && r.itemId) {
      line.itemId = r.itemId;
      line.unit = typeof r.unit === "string" ? r.unit : "";
    }
    if (r.precioManual === true) line.precioManual = true;
    out.push(line);
  }
  return out;
}

/** Validación manual (sin zod, patrón del repo). */
export function validateInvoiceInput(input: Partial<InvoiceInput>): {
  input?: InvoiceInput;
  fieldErrors?: InvoiceActionState["fieldErrors"];
} {
  const errors: InvoiceActionState["fieldErrors"] = {};

  if (!input.client_markbox?.trim())
    errors.client_markbox = "Indica el Shipping Mark del cliente.";
  if (!input.client_name?.trim())
    errors.client_name = "Indica el nombre del cliente.";

  const currency =
    input.currency && VALID_CURRENCIES.includes(input.currency)
      ? input.currency
      : "USD";

  const lines = normalizeLines(input.lines);
  if (lines.length === 0) {
    errors.lines = "Agrega al menos una línea con descripción y monto.";
  } else if (
    lines.every((l) => l.qty * l.unitPrice <= 0)
  ) {
    errors.lines = "El total de las líneas debe ser mayor a cero.";
  }

  const falloDescuento = errorDeDescuentos(lines);
  if (falloDescuento) errors.lines = falloDescuento;

  if (input.due_date && !/^\d{4}-\d{2}-\d{2}$/.test(input.due_date)) {
    errors.due_date = "Fecha de vencimiento inválida (YYYY-MM-DD).";
  }

  // VES y CNY requieren tasa (SDD-0569): sin ella no se convierten a USD. La
  // acción la precarga con la vigente (fx_rates) si no se escribió.
  if (currency === "VES" || currency === "CNY") {
    if (tasaPersistible(input.fx_rate) === null) {
      errors.fx_rate =
        currency === "VES"
          ? "Indica la tasa BCV para facturar en bolívares."
          : "Indica la tasa para facturar en yuanes.";
    }
  }

  if (Object.keys(errors).length > 0) {
    return { fieldErrors: errors };
  }

  return {
    input: {
      client_markbox: input.client_markbox!.trim(),
      client_name: input.client_name!.trim(),
      shipment_id: input.shipment_id?.trim() || null,
      shipment_code: input.shipment_code?.trim() || null,
      currency,
      fx_rate:
        currency === "VES" || currency === "CNY"
          ? tasaPersistible(input.fx_rate)
          : input.fx_rate != null && Number.isFinite(Number(input.fx_rate))
            ? Number(input.fx_rate)
            : null,
      due_date: input.due_date?.trim() || null,
      lines,
      notes: input.notes?.trim() || null,
      // iva_mode: solo se respeta un valor válido; cualquier otra cosa → null
      // (= hereda el default del tenant). Solo tiene efecto con el módulo fiscal ON.
      iva_mode: isInvoiceIvaMode(input.iva_mode) ? input.iva_mode : null,
    },
  };
}
