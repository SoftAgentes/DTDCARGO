/**
 * Tesorería muestra solo dólares (decisión de Sam del 2026-12-01: «Quitar el
 * signo de dólares de los bolívares: solamente tenemos que dejar los dólares»).
 *
 * El servidor calcula el equivalente en USD de cada CxP y orden de pago con el
 * conversor canónico y la tasa GUARDADA en el documento. Lo que se fija aquí:
 *  - una CxP o una orden en VES da su monto en USD, no los bolívares;
 *  - los totales en USD nunca suman bolívares como si fueran dólares;
 *  - sin tasa no hay equivalente: null y se cuenta aparte, nunca 0 ni el monto
 *    en bolívares tal cual.
 */
import { describe, expect, it } from "vitest";
import {
  buildPayable,
  computeTreasuryKpis,
  paymentTotalsUsd,
  paymentWithUsd,
} from "../bill-queries";
import type { SupplierBill, SupplierPayment } from "../types";

const TODAY = "2026-12-01";

function bill(partial: Partial<SupplierBill> & { id: string }): SupplierBill {
  return {
    tenant_id: "t1",
    bill_code: "CXP-2026-0001",
    supplier_id: "s1",
    supplier_name: "Proveedor Demo",
    concept: "Flete",
    expense_account_id: "acc-exp",
    currency: "USD",
    fx_rate: null,
    total_amount: 1000,
    paid_amount: 0,
    status: "pendiente",
    bill_kind: "full",
    issue_date: "2026-11-01",
    due_date: "2026-11-15",
    reference: null,
    shipment_id: null,
    journal_entry_id: null,
    notes: null,
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
    deleted_at: null,
    ...partial,
  };
}

function pago(partial: Partial<SupplierPayment> & { id: string }): SupplierPayment {
  return {
    tenant_id: "t1",
    payment_code: "OP-2026-0001",
    bill_id: "b1",
    supplier_id: "s1",
    supplier_name: "Proveedor Demo",
    amount: 100,
    currency: "USD",
    fx_rate: null,
    method: "transferencia",
    cash_account_id: "c1",
    reference: null,
    paid_at: "2026-12-01",
    journal_entry_id: null,
    notes: null,
    created_at: "2026-12-01T00:00:00Z",
    deleted_at: null,
    ...partial,
  };
}

/** CxP en bolívares: 36.500 a 36,5 Bs/USD = 1.000 USD; pagado 3.650 = 100 USD. */
const CXP_VES = bill({
  id: "b-ves",
  currency: "VES",
  fx_rate: 36.5,
  total_amount: 36500,
  paid_amount: 3650,
  status: "parcial",
});

/** CxP vieja en bolívares sin tasa guardada: no tiene equivalente en USD. */
const CXP_VES_SIN_TASA = bill({
  id: "b-sin-tasa",
  currency: "VES",
  fx_rate: null,
  total_amount: 5000,
});

describe("buildPayable · la CxP en VES lleva sus montos en USD", () => {
  it("saldo, total y pagado salen en dólares con la tasa de la CxP", () => {
    const p = buildPayable(CXP_VES, TODAY);
    expect(p.balance).toBe(32850); // la moneda de operación no cambia
    expect(p.balanceUsd).toBe(900);
    expect(p.totalUsd).toBe(1000);
    expect(p.paidUsd).toBe(100);
  });

  it("en USD el equivalente es el mismo monto", () => {
    const p = buildPayable(bill({ id: "b-usd", total_amount: 250, paid_amount: 50 }), TODAY);
    expect(p.totalUsd).toBe(250);
    expect(p.paidUsd).toBe(50);
    expect(p.balanceUsd).toBe(200);
  });

  it("sin tasa no inventa: null, nunca los bolívares tal cual", () => {
    const p = buildPayable(CXP_VES_SIN_TASA, TODAY);
    expect(p.totalUsd).toBeNull();
    expect(p.paidUsd).toBeNull();
    expect(p.balanceUsd).toBeNull();
  });
});

describe("computeTreasuryKpis · los KPI en USD no suman bolívares", () => {
  const queue = [buildPayable(CXP_VES, TODAY), buildPayable(CXP_VES_SIN_TASA, TODAY)];
  const payments = [
    pago({ id: "p1", amount: 3650, currency: "VES", fx_rate: 36.5 }), // 100 USD
    pago({ id: "p2", amount: 40, currency: "USD" }),
    pago({ id: "p3", amount: 730, currency: "VES", fx_rate: null }), // sin tasa
    pago({ id: "p4", amount: 999, paid_at: "2026-11-30" }), // otro mes
  ];
  const kpis = computeTreasuryKpis(queue, payments, TODAY);

  it("por pagar y vencido en USD: solo la CxP con tasa, en dólares", () => {
    expect(kpis.porPagarUsd).toBe(900);
    expect(kpis.vencidoUsd).toBe(900);
    expect(kpis.cxpSinTasa).toBe(1);
  });

  it("la CxP vencida sin tasa se cuenta aparte en `vencidasSinTasa`", () => {
    expect(kpis.vencidasSinTasa).toBe(1);
    const soloSinTasa = computeTreasuryKpis([buildPayable(CXP_VES_SIN_TASA, TODAY)], [], TODAY);
    expect(soloSinTasa.vencidoUsd).toBe(0);
    expect(soloSinTasa.vencidasSinTasa).toBe(1);
  });

  it("pagado en el mes en USD: 100 + 40, sin los 730 Bs sin tasa", () => {
    expect(kpis.pagadoMesUsd).toBe(140);
    expect(kpis.pagosMesSinTasa).toBe(1);
  });
});

describe("paymentWithUsd y paymentTotalsUsd · las órdenes de pago en USD", () => {
  it("la orden en VES lleva su monto en USD", () => {
    expect(paymentWithUsd(pago({ id: "p1", amount: 3650, currency: "VES", fx_rate: 36.5 })).amount_usd).toBe(100);
    expect(paymentWithUsd(pago({ id: "p2", amount: 730, currency: "VES", fx_rate: null })).amount_usd).toBeNull();
  });

  it("histórico y remesas suman en USD y cuentan aparte lo que no tiene tasa", () => {
    const totals = paymentTotalsUsd([
      pago({ id: "p1", amount: 3650, currency: "VES", fx_rate: 36.5 }),
      pago({ id: "p2", amount: 40, currency: "USD" }),
      pago({ id: "p3", amount: 730, currency: "VES", fx_rate: null }),
      pago({ id: "p4", amount: 700, currency: "CNY", fx_rate: 7, method: "remesa_china" }),
      pago({ id: "p5", amount: 60, currency: "USDT", method: "usdt" }),
    ]);
    expect(totals).toEqual({
      pagadoUsd: 300, // 100 + 40 + 100 + 60
      pagadoSinTasa: 1,
      remesasUsd: 160, // 100 (CNY) + 60 (USDT)
      remesasSinTasa: 0,
    });
  });
});
