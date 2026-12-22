// @vitest-environment node
/**
 * Tests del módulo Órdenes de compra (SDD-0071) — capa pura.
 *
 * Cubre los criterios de aceptación de la sección 6 del spec:
 *  - validatePurchaseOrderInput: exige proveedor (ficha o libre) + ≥1 ítem válido;
 *    rechaza qty≤0 / costo<0; descarta filas vacías.
 *  - computeTotalCost / itemLineTotal: suma de ítems = total_cost_usd.
 *  - status lifecycle: canTransition (grafo), isTerminalStatus, canReceive.
 *  - Contrato estricto de recepción con CxP por RPC.
 *  - formato del código OC-YYYY-NNNN.
 */

import { describe, it, expect } from "vitest";
import {
  canReceive,
  canTransition,
  computeTotalCost,
  formatPurchaseOrderCode,
  isPurchaseOrderStatus,
  isTerminalStatus,
  itemLineTotal,
  PURCHASE_ORDER_CODE_RE,
  PURCHASE_ORDER_STATUSES,
  purchaseOrderStatusLabel,
  purchaseOrderStatusTone,
  validatePurchaseOrderInput,
  validateReceivePurchaseOrder,
  parsePurchaseOrderReceipt,
} from "../types";

// ── validatePurchaseOrderInput ─────────────────────────────────

describe("validatePurchaseOrderInput", () => {
  const validItem = { description: "Cajas de zapatos", qty: 10, unitCostUsd: 5 };

  it("acepta una OC con proveedor de ficha + 1 ítem válido", () => {
    const { input, fieldErrors } = validatePurchaseOrderInput({
      supplierId: "sc-1",
      items: [validItem],
    });
    expect(fieldErrors).toBeUndefined();
    expect(input?.supplierId).toBe("sc-1");
    expect(input?.supplierName).toBeNull();
    expect(input?.items).toHaveLength(1);
  });

  it("acepta proveedor por nombre libre", () => {
    const { input, fieldErrors } = validatePurchaseOrderInput({
      supplierName: "  Yiwu Trading Co.  ",
      items: [validItem],
    });
    expect(fieldErrors).toBeUndefined();
    expect(input?.supplierName).toBe("Yiwu Trading Co.");
    expect(input?.supplierId).toBeNull();
  });

  it("rechaza si no hay proveedor (ni ficha ni nombre)", () => {
    const { input, fieldErrors } = validatePurchaseOrderInput({
      items: [validItem],
    });
    expect(input).toBeUndefined();
    expect(fieldErrors?.supplierName).toBeTruthy();
  });

  it("rechaza si no hay ningún ítem con descripción", () => {
    const { fieldErrors } = validatePurchaseOrderInput({
      supplierName: "X",
      items: [{ description: "", qty: 1, unitCostUsd: 0 }],
    });
    expect(fieldErrors?.items).toBeTruthy();
  });

  it("descarta filas vacías pero conserva las válidas", () => {
    const { input } = validatePurchaseOrderInput({
      supplierName: "X",
      items: [
        { description: "", qty: 1, unitCostUsd: 1 },
        validItem,
        { description: "  ", qty: 2, unitCostUsd: 2 },
      ],
    });
    expect(input?.items).toHaveLength(1);
    expect(input?.items[0].description).toBe("Cajas de zapatos");
  });

  it("rechaza qty ≤ 0 y costo < 0", () => {
    const r1 = validatePurchaseOrderInput({
      supplierName: "X",
      items: [{ description: "A", qty: 0, unitCostUsd: 1 }],
    });
    expect(r1.fieldErrors?.items).toBeTruthy();

    const r2 = validatePurchaseOrderInput({
      supplierName: "X",
      items: [{ description: "A", qty: 1, unitCostUsd: -5 }],
    });
    expect(r2.fieldErrors?.items).toBeTruthy();
  });

  it("acepta costo unitario 0 (mercancía sin precio aún)", () => {
    const { input, fieldErrors } = validatePurchaseOrderInput({
      supplierName: "X",
      items: [{ description: "A", qty: 3, unitCostUsd: 0 }],
    });
    expect(fieldErrors).toBeUndefined();
    expect(input?.items[0].unitCostUsd).toBe(0);
  });

  it("normaliza campos opcionales a null", () => {
    const { input } = validatePurchaseOrderInput({
      supplierName: "X",
      clientMarkbox: "  ",
      salesOrderId: "",
      notes: "   ",
      items: [validItem],
    });
    expect(input?.clientMarkbox).toBeNull();
    expect(input?.salesOrderId).toBeNull();
    expect(input?.notes).toBeNull();
  });
});

// ── cálculo de total ───────────────────────────────────────────

describe("itemLineTotal / computeTotalCost", () => {
  it("línea = qty * unit_cost_usd, no negativa, redondeada", () => {
    expect(itemLineTotal({ qty: 10, unit_cost_usd: 5 })).toBe(50);
    expect(itemLineTotal({ qty: 3, unit_cost_usd: 2.555 })).toBe(7.67);
    expect(itemLineTotal({ qty: -1, unit_cost_usd: 5 })).toBe(0);
  });

  it("total = suma de ítems redondeada a 2", () => {
    const total = computeTotalCost([
      { qty: 10, unit_cost_usd: 5 }, // 50
      { qty: 2, unit_cost_usd: 12.5 }, // 25
      { qty: 1, unit_cost_usd: 0 }, // 0
    ]);
    expect(total).toBe(75);
  });

  it("total de OC vacía = 0", () => {
    expect(computeTotalCost([])).toBe(0);
  });
});

// ── status lifecycle ───────────────────────────────────────────

describe("status lifecycle", () => {
  it("el enum tiene los 6 estados del spec", () => {
    expect(PURCHASE_ORDER_STATUSES).toEqual([
      "borrador",
      "confirmada",
      "recibida",
      "facturada",
      "cerrada",
      "cancelada",
    ]);
  });

  it("isPurchaseOrderStatus discrimina", () => {
    expect(isPurchaseOrderStatus("borrador")).toBe(true);
    expect(isPurchaseOrderStatus("inventado")).toBe(false);
    expect(isPurchaseOrderStatus(42)).toBe(false);
  });

  it("transiciones manuales permitidas", () => {
    expect(canTransition("borrador", "confirmada")).toBe(true);
    expect(canTransition("borrador", "cancelada")).toBe(true);
    expect(canTransition("confirmada", "recibida")).toBe(true);
    expect(canTransition("recibida", "cerrada")).toBe(true);
    expect(canTransition("facturada", "cerrada")).toBe(true);
  });

  it("transiciones prohibidas (saltos / hacia atrás / desde terminal)", () => {
    expect(canTransition("borrador", "recibida")).toBe(false); // salto
    expect(canTransition("borrador", "facturada")).toBe(false); // facturada la pone el motor
    expect(canTransition("recibida", "facturada")).toBe(false); // idem
    expect(canTransition("confirmada", "borrador")).toBe(false); // hacia atrás
    expect(canTransition("cerrada", "confirmada")).toBe(false); // desde terminal
    expect(canTransition("cancelada", "confirmada")).toBe(false);
  });

  it("estados terminales", () => {
    expect(isTerminalStatus("cerrada")).toBe(true);
    expect(isTerminalStatus("cancelada")).toBe(true);
    expect(isTerminalStatus("borrador")).toBe(false);
  });

  it("canReceive: confirmada/recibida sin Bill", () => {
    expect(canReceive({ status: "confirmada", bill_id: null })).toBe(true);
    expect(canReceive({ status: "recibida", bill_id: null })).toBe(true);
    expect(canReceive({ status: "borrador", bill_id: null })).toBe(false);
    expect(canReceive({ status: "confirmada", bill_id: "b-1" })).toBe(false); // ya tiene Bill
    expect(canReceive({ status: "facturada", bill_id: "b-1" })).toBe(false);
  });

  it("labels y tones existen para cada estado", () => {
    for (const s of PURCHASE_ORDER_STATUSES) {
      expect(purchaseOrderStatusLabel(s)).toBeTruthy();
      expect(purchaseOrderStatusTone(s)).toBeTruthy();
    }
  });
});

// ── mapeo OC → Bill ────────────────────────────────────────────

describe("contrato de recepción", () => {
  const orderId = "c043ba79-1d64-4a19-a374-4aeb66ef09e8";
  const supplierId = "653b965e-0374-4ba1-8527-71ec499ca277";
  const expenseAccountId = "2141f874-65a3-46bd-96d4-21c6ca14bb26";
  const options = { supplierId, expenseAccountId };
  const response = { purchase_order_id: orderId, bill_id: supplierId, bill_code: "CXP-2026-0042", result: "created" };

  it("el payload conserva el PRV explícito y delega la fecha omitida al servidor", () => {
    expect(validateReceivePurchaseOrder(orderId.toUpperCase(), options)).toEqual({
      p_order_id: orderId, p_supplier_id: supplierId, p_expense_account_id: expenseAccountId, p_due_date: null,
    });
  });

  it("rechaza IDs ausentes o inválidos, y una fecha que no existe", () => {
    expect(validateReceivePurchaseOrder("orden", options)).toBeNull();
    expect(validateReceivePurchaseOrder(orderId, { ...options, supplierId: "" })).toBeNull();
    expect(validateReceivePurchaseOrder(orderId, { ...options, dueDate: "2026-02-30" })).toBeNull();
  });

  it("traduce el recibo de la orden solicitada", () => {
    expect(parsePurchaseOrderReceipt(response, orderId)).toEqual({
      ok: true, orderId, billId: supplierId, billCode: "CXP-2026-0042", result: "created",
    });
  });

  it("rechaza un recibo de otra orden o con correlativo fuera del contrato", () => {
    expect(parsePurchaseOrderReceipt(response, expenseAccountId)).toBeNull();
    expect(parsePurchaseOrderReceipt({ ...response, bill_code: "OP-2026-0042" }, orderId)).toBeNull();
    expect(parsePurchaseOrderReceipt({ ...response, bill_id: null }, orderId)).toBeNull();
  });
});

describe("formatPurchaseOrderCode", () => {
  it("formato OC-NNNN con padding 4 (SDD-0733)", () => {
    expect(formatPurchaseOrderCode(1)).toBe("OC-0001");
    expect(formatPurchaseOrderCode(42)).toBe("OC-0042");
    expect(formatPurchaseOrderCode(12345)).toBe("OC-12345");
  });

  it("respeta sigla y relleno configurados", () => {
    expect(formatPurchaseOrderCode(7, { prefix: "OCX", padding: 2 })).toBe("OCX-07");
  });

  it("matchea el patrón PURCHASE_ORDER_CODE_RE con cualquier sigla configurable y los históricos", () => {
    expect(PURCHASE_ORDER_CODE_RE.test("OC-0001")).toBe(true);
    expect(PURCHASE_ORDER_CODE_RE.test("COMP-0007")).toBe(true); // sigla configurable
    expect(PURCHASE_ORDER_CODE_RE.test("CA0001")).toBe(true); // histórico 0208
    expect(PURCHASE_ORDER_CODE_RE.test("OC-2026-0001")).toBe(true); // histórico 0124
    expect(PURCHASE_ORDER_CODE_RE.test("CA1")).toBe(false); // sin padding
    expect(PURCHASE_ORDER_CODE_RE.test("EST-2026-0001")).toBe(false);
  });
});
