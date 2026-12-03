// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { isPaymentPreparationAmount, paymentPreparationConfig, paymentProofDigest, signPaymentPreparation, verifyPaymentPreparation } from "../payment-report-preparation";

const scope = { actor: "actor-sintetico", tenant: "tenant-sintetico", client: "cliente-sintetico",
  invoice: "factura-sintetica", code: "F-SYNTH", request: "intento-sintetico", report: "reporte-sintetico" };
const input = { amount: 27.4, method: "transferencia" as const, paidAt: "2026-12-03", note: null };
const payload = { scope, input, invoice: { currency: "VES", total: 1000, paid: 0, fxRate: 36.5 },
  amountOriginal: 1000, proofDigest: "digest-sintetico" };
beforeEach(() => {
  vi.stubEnv("PORTAL_PAYMENT_PREPARATION_ENABLED", "1");
  vi.stubEnv("PORTAL_PAYMENT_PREPARATION_KEY", "ab".repeat(32));
});
afterEach(() => vi.unstubAllEnvs());

it.each([0, -0.01, 0.001, 10_000_000, NaN, Infinity])("P2: no firma monto original fuera del contrato: %s", (amountOriginal) => {
  expect(isPaymentPreparationAmount(amountOriginal)).toBe(false);
  expect(() => signPaymentPreparation({ ...payload, amountOriginal })).toThrow("Preparación no disponible");
});
it("P2: máximo original conserva firma verificable", () => {
  const amountOriginal = 9_999_999.99;
  const token = signPaymentPreparation({ ...payload, amountOriginal });
  expect(verifyPaymentPreparation(token, scope, input, payload.proofDigest, false)?.amountOriginal).toBe(amountOriginal);
});

it("apagado sin configuración y no firma si falta una clave dedicada válida", () => {
  vi.stubEnv("PORTAL_PAYMENT_PREPARATION_ENABLED", "");
  vi.stubEnv("PORTAL_PAYMENT_PREPARATION_KEY", "");
  expect(paymentPreparationConfig()).toEqual({ enabled: false, key: null });
  expect(() => signPaymentPreparation(payload)).toThrow();
  expect(verifyPaymentPreparation("a.b", scope, input, payload.proofDigest, false)).toBeNull();
});
it("conserva monto sellado y expira altas, conservando candidato a replay comprobado", () => {
  const token = signPaymentPreparation(payload, 1000);
  expect(verifyPaymentPreparation(token, scope, input, payload.proofDigest, false, 1001)?.amountOriginal).toBe(1000);
  expect(verifyPaymentPreparation(token, scope, input, payload.proofDigest, false, 901000)).toBeNull();
  expect(verifyPaymentPreparation(token, scope, input, payload.proofDigest, true, 901000)?.amountOriginal).toBe(1000);
  expect(verifyPaymentPreparation(token, scope, input, payload.proofDigest, true, 999)).toBeNull();
});
it.each(Object.keys(scope) as (keyof typeof scope)[])("rechaza cambio de %s", (key) => {
  const token = signPaymentPreparation(payload);
  expect(verifyPaymentPreparation(token, { ...scope, [key]: "otra-identidad" }, input, payload.proofDigest, true)).toBeNull();
});
it.each([ { amount: 28 }, { method: "otro" as const }, { paidAt: "2026-12-02" }, { note: "otra nota" } ])("rechaza cambio de payload %j", (change) => {
  expect(verifyPaymentPreparation(signPaymentPreparation(payload), scope, { ...input, ...change }, payload.proofDigest, true)).toBeNull();
});
it("rechaza edición del cuerpo, firma, clave y digest sin revelar payload en errores", () => {
  const token = signPaymentPreparation(payload);
  const [body, mac] = token.split(".");
  const edited = Buffer.from(JSON.stringify({ ...payload, amountOriginal: 1 })).toString("base64url");
  for (const bad of [edited + "." + mac, body + ".x" + mac, token + ".otro", "", "x".repeat(12001)]) {
    expect(verifyPaymentPreparation(bad, scope, input, payload.proofDigest, true)).toBeNull();
  }
  expect(verifyPaymentPreparation(token, scope, input, "otro-digest", true)).toBeNull();
  vi.stubEnv("PORTAL_PAYMENT_PREPARATION_KEY", "cd".repeat(32));
  expect(verifyPaymentPreparation(token, scope, input, payload.proofDigest, true)).toBeNull();
});
it("digest liga bytes y tipo, sin depender del nombre local", async () => {
  const a = new File(["sintetico"], "a.pdf", { type: "application/pdf" });
  expect(await paymentProofDigest(a)).toBe(await paymentProofDigest(new File(["sintetico"], "b.pdf", { type: a.type })));
  expect(await paymentProofDigest(a)).not.toBe(await paymentProofDigest(new File(["otro"], "a.pdf", { type: a.type })));
  expect(await paymentProofDigest(a)).not.toBe(await paymentProofDigest(new File(["sintetico"], "a.pdf", { type: "image/png" })));
});
