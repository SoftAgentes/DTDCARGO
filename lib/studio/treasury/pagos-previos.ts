/** SDD-0071 §15. Se conserva un intento por pago, incluso con saldo cero. */
import { PAYMENT_METHODS, type SupplierPaymentInput, validatePaymentInput } from "./types";

export type DecisionPrevia = "approved" | "rejected" | "revoked";
export type EstadoAsiento = "linked" | "pending" | "review" | "period_closed" | "void";
export type ContextoPrevio = {
  state: "ordinary" | "pending" | "review" | "period_closed";
  order_id: string | null;
  can_request: boolean;
};
export const accionesPrevias = {
  requested: "Solicitud creada", approved: "Aprobación", rejected: "Rechazo", revoked: "Revocación",
  paid: "Pago registrado", payment_posted: "Asiento del pago registrado", bill_posted: "Asiento de la deuda registrado",
  bill_void: "Deuda anulada", payment_void: "Pago anulado",
} as const;

type EventoPrevio = {
  action: keyof typeof accionesPrevias;
  created_at: string;
  actor_name: string | null;
  reason: string | null;
};
type ConstanciaPrevia = { paid_amount: number; total_amount: number; fully_paid: boolean };

export type SolicitudPrevia = {
  attempt_id: string;
  bill_id: string;
  bill_code: string;
  order_id: string;
  order_code: string;
  supplier_name: string;
  cash_account_name: string;
  amount: number;
  balance: number;
  current_balance: number;
  paid_at: string;
  method: string;
  reference: string | null;
  reason: string;
  support: string;
  status: "requested" | DecisionPrevia | "paid";
  created_at: string;
  requested_by_name: string | null;
  decided_by_name: string | null;
  decided_at: string | null;
  decision_reason: string | null;
  payment_code: string | null;
  payment_id: string | null;
  payment_status: "active" | "void" | null;
  executed_at: string | null;
  executed_by_name: string | null;
  payment_state: EstadoAsiento | null;
  bill_state: EstadoAsiento;
  receipt?: ConstanciaPrevia | null;
  events?: EventoPrevio[] | null;
  can_decide: boolean;
  can_reject: boolean;
  can_execute: boolean;
  can_revoke: boolean;
  can_post: boolean;
};

export type PedidoPrevio = SupplierPaymentInput & {
  attemptId: string;
  billId: string;
  reason: string;
  support: string;
};

export type RespuestaPrevia<T> =
  | { ok: true; data: T; aviso?: string }
  | { ok: false; error: string; incierto?: boolean };

export function esId(id: unknown): id is string {
  return typeof id === "string" && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id);
}
export function textoRequerido(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= 500;
}
export function parametrosSolicitud(p: PedidoPrevio) {
  if (!p || !esId(p.attemptId) || !esId(p.billId) || !esId(p.cashAccountId) ||
    !textoRequerido(p.reason) || !textoRequerido(p.support) || !PAYMENT_METHODS.includes(p.method) ||
    (p.reference !== null && typeof p.reference !== "string") ||
    (p.notes !== null && typeof p.notes !== "string") || typeof p.paidAt !== "string" ||
    typeof p.amount !== "number" || !Number.isFinite(p.amount) || p.amount !== Number(p.amount.toFixed(2))) return null;

  // La base comprueba el saldo vigente bajo bloqueo. No se rechaza un reintento
  // de la misma clave por haber cambiado el saldo desde el envío original.
  const { input } = validatePaymentInput(p, p.amount);
  return input && {
    p_attempt_id: p.attemptId, p_bill_id: p.billId, p_amount: input.amount,
    p_cash_account_id: input.cashAccountId, p_method: input.method,
    p_paid_at: input.paidAt, p_reference: input.reference, p_notes: input.notes,
    p_reason: p.reason.trim(), p_support: p.support.trim(),
  };
}

function esObjeto(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
function esEstado(v: unknown): v is EstadoAsiento {
  return v === "linked" || v === "pending" || v === "review" || v === "period_closed" || v === "void";
}
function textoOpcional(v: unknown) {
  return typeof v === "string" ? v : null;
}

export function leerContexto(r: unknown): ContextoPrevio | null {
  if (!esObjeto(r) || (r.state !== "ordinary" && r.state !== "review" &&
    r.state !== "pending" && r.state !== "period_closed")) return null;
  if (r.state === "pending" && !esId(r.order_id)) return null;
  return { state: r.state, order_id: textoOpcional(r.order_id), can_request: r.can_request === true };
}

function constancia(r: unknown): ConstanciaPrevia | null {
  if (!esObjeto(r) || typeof r.paid_amount !== "number" || !Number.isFinite(r.paid_amount) ||
      typeof r.total_amount !== "number" || !Number.isFinite(r.total_amount) ||
      r.paid_amount <= 0 || r.total_amount < r.paid_amount ||
      r.fully_paid !== (r.paid_amount === r.total_amount)) return null;
  return { paid_amount: r.paid_amount, total_amount: r.total_amount, fully_paid: r.fully_paid };
}

function historial(datos: unknown): EventoPrevio[] | null {
  if (!Array.isArray(datos)) return null;
  const events: EventoPrevio[] = [];
  // Conservar el orden del registro, incluso si dos eventos ocurrieron al mismo segundo.
  for (const e of datos) {
    if (!esObjeto(e) || typeof e.action !== "string" || !Object.hasOwn(accionesPrevias, e.action) ||
        typeof e.created_at !== "string" || !Number.isFinite(Date.parse(e.created_at))) return null;
    events.push({ action: e.action as EventoPrevio["action"], created_at: e.created_at,
      actor_name: textoOpcional(e.actor_name), reason: textoOpcional(e.reason) });
  }
  return events;
}

/** La lista omite la cronología y la constancia. El detalle proyecta solo
 * los campos visibles, sin identificadores personales ni datos del banco. */
export function leerSolicitud(r: unknown, detalle = true): SolicitudPrevia | null {
  if (!esObjeto(r) || !esId(r.attempt_id) || !esId(r.bill_id) || !esId(r.order_id) ||
      typeof r.order_code !== "string" || typeof r.bill_code !== "string" ||
      typeof r.supplier_name !== "string" ||
      typeof r.method !== "string" || typeof r.paid_at !== "string" ||
      typeof r.created_at !== "string" || !Number.isFinite(Date.parse(r.created_at)) ||
      (r.decided_at != null && (typeof r.decided_at !== "string" || !Number.isFinite(Date.parse(r.decided_at)))) ||
      (r.executed_at != null && (typeof r.executed_at !== "string" || !Number.isFinite(Date.parse(r.executed_at)))) ||
      typeof r.reason !== "string" || typeof r.support !== "string" ||
      typeof r.amount !== "number" || !Number.isFinite(r.amount) || r.amount <= 0 ||
      typeof r.balance !== "number" || !Number.isFinite(r.balance) ||
      typeof r.current_balance !== "number" || !Number.isFinite(r.current_balance) ||
      r.currency !== "USD" || !esEstado(r.bill_state) ||
      (r.status !== "requested" && r.status !== "approved" && r.status !== "revoked" &&
       r.status !== "rejected" && r.status !== "paid")) return null;

  if (r.status === "paid" && (!esId(r.payment_id) || !textoRequerido(r.payment_code) ||
    !esEstado(r.payment_state) || (r.payment_status !== "active" && r.payment_status !== "void"))) return null;
  return {
    attempt_id: r.attempt_id, bill_id: r.bill_id, bill_code: r.bill_code,
    order_id: r.order_id, order_code: r.order_code, supplier_name: r.supplier_name,
    cash_account_name: textoOpcional(r.cash_account_name)?.trim() || "Cuenta no disponible", amount: r.amount, balance: r.balance,
    current_balance: r.current_balance, paid_at: r.paid_at, method: r.method,
    reference: textoOpcional(r.reference), reason: r.reason, support: r.support,
    status: r.status, created_at: r.created_at, requested_by_name: textoOpcional(r.requested_by_name),
    decided_by_name: textoOpcional(r.decided_by_name), decided_at: textoOpcional(r.decided_at),
    decision_reason: textoOpcional(r.decision_reason), payment_code: textoOpcional(r.payment_code),
    payment_id: textoOpcional(r.payment_id), executed_at: textoOpcional(r.executed_at),
    executed_by_name: textoOpcional(r.executed_by_name),
    payment_status: r.payment_status === "active" || r.payment_status === "void" ? r.payment_status : null,
    payment_state: esEstado(r.payment_state) ? r.payment_state : null, bill_state: r.bill_state,
    ...(detalle ? { receipt: r.status === "paid" ? constancia(r.receipt) : null, events: historial(r.events) } : {}),
    can_reject: r.can_reject === true,
    can_decide: !!textoOpcional(r.cash_account_name)?.trim() && r.can_decide === true,
    can_execute: !!textoOpcional(r.cash_account_name)?.trim() && r.can_execute === true,
    can_revoke: r.can_revoke === true, can_post: r.can_post === true,
  };
}

const errores: Record<string, string> = {
  PAYMENT_BILL_NOT_FOUND: "No se encontró la cuenta por pagar en la empresa activa.",
  PAYMENT_INPUT: "Revisa los datos del pago y las referencias internas.",
  PAYMENT_REQUEST_STALE: "Cambió la cuenta por pagar. Consulta la solicitud antes de iniciar otro pago.",
  PAYMENT_REQUEST_STATE: "La solicitud cambió de estado. Actualiza la lista.",
  PAYMENT_REQUEST_CONFLICT: "El intento ya tiene otros datos. Consulta el original en Pagos previos.",
  PAYMENT_REQUEST_NOT_FOUND: "No se encontró la solicitud en esta empresa.",
  PAYMENT_PERIOD_CLOSED: "El período está cerrado. Solicita la revisión de Contabilidad.",
  PAYMENT_REVIEW: "Contabilidad debe revisar el vínculo de esta compra antes de continuar.",
  PAYMENT_APPROVAL_REQUIRED: "Falta una aprobación vigente para este pago.",
  PAYMENT_SELF_APPROVAL: "Otra persona debe revisar tu solicitud.",
  PAYMENT_CASH_ACCOUNT: "Revisa la cuenta de caja o banco de la empresa.",
  PAYMENT_FORBIDDEN: "Tu acceso no permite realizar esta acción.",
  PAYMENT_EXCEEDS_BALANCE: "El importe supera el saldo vigente.",
};

export function errorPagoPrevio(error: { message?: string; code?: string } | null) {
  if (error?.message === "PAYMENT_SELF_APPROVAL") return errores.PAYMENT_SELF_APPROVAL;
  if (error?.code === "42501") return errores.PAYMENT_FORBIDDEN;
  return error?.message && Object.hasOwn(errores, error.message) ? errores[error.message] : null;
}
