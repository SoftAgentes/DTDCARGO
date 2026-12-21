import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentReportInput } from "./payment-report-types";

/** Prototipo apagado por defecto. La clave nunca viaja al cliente. */
export function paymentPreparationConfig() {
  const enabled = process.env.PORTAL_PAYMENT_PREPARATION_ENABLED === "1";
  const value = process.env.PORTAL_PAYMENT_PREPARATION_KEY;
  const key = value && /^[a-f0-9]{64}$/i.test(value) ? Buffer.from(value, "hex") : null;
  return { enabled, key };
}

export type PreparationScope = {
  actor: string; tenant: string; client: string; invoice: string; code: string;
  request: string; report: string;
};
export type PreparationInvoice = { currency: string; fxRate: number | null; total: number; paid: number };
export type PaymentPreparation = {
  version: 1; issued: number; expires: number;
  scope: PreparationScope; invoice: PreparationInvoice;
  input: PaymentReportInput; amountOriginal: number; proofDigest: string;
};
export async function paymentProofDigest(file: File): Promise<string> {
  // Tipo y bytes; nunca nombre/ruta local ni metadatos del dispositivo.
  return createHash("sha256").update(file.type).update("\0")
    .update(Buffer.from(await file.arrayBuffer())).digest("hex");
}
const DOMAIN = "dtd:portal:payment-preparation:v1:";
/** Mismo contrato monetario de validCreate en payment-report-commands.ts. */
export function isPaymentPreparationAmount(amount: number): boolean {
  return Number.isFinite(amount) && amount > 0 && amount <= 9_999_999.99
    && Number(amount.toFixed(2)) === amount;
}
export function signPaymentPreparation(
  payload: Omit<PaymentPreparation, "version" | "issued" | "expires">,
  now = Date.now(),
): string {
  const { enabled, key } = paymentPreparationConfig();
  if (!enabled || !key || !isPaymentPreparationAmount(payload.amountOriginal)) throw new Error("Preparación no disponible");
  const body = Buffer.from(JSON.stringify({ ...payload, version: 1, issued: now, expires: now + 15 * 60_000 })).toString("base64url");
  return body + "." + createHmac("sha256", key).update(DOMAIN + body).digest("base64url");
}

/** Expirado sólo es candidato si YA existe el reporte: SQL debe probar replay. */
export function verifyPaymentPreparation(token: string, scope: PreparationScope,
  input: PaymentReportInput, digest: string, recovery: boolean, now = Date.now()): PaymentPreparation | null {
  try {
    const { key } = paymentPreparationConfig();
    if (!key || token.length > 12_000 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return null;
    const [body, signature] = token.split(".");
    const expected = createHmac("sha256", key).update(DOMAIN + body).digest();
    const received = Buffer.from(signature, "base64url");
    if (received.length !== expected.length || !timingSafeEqual(received, expected)
      || received.toString("base64url") !== signature) return null;
    const parsed: PaymentPreparation = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (parsed.version !== 1 || !Number.isSafeInteger(parsed.issued) || !Number.isSafeInteger(parsed.expires)
      || parsed.issued > now || parsed.expires !== parsed.issued + 15 * 60_000
      || (!recovery && now >= parsed.expires) || !isPaymentPreparationAmount(parsed.amountOriginal)
      || JSON.stringify(parsed.scope) !== JSON.stringify(scope)
      || JSON.stringify(parsed.input) !== JSON.stringify(input) || parsed.proofDigest !== digest) return null;
    return parsed;
  } catch { return null; }
}
