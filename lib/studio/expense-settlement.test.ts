/**
 * SDD-0739 · Reglas puras de liquidación de gastos.
 */
import { describe, expect, it } from "vitest";
import {
  canLinkExpenseToBill,
  costCategoryForExpense,
  isBankOrCashAccount,
  isCreditCardAccount,
  isExpenseBankAccount,
  isSupplierBillLive,
  isSupplierBillOpen,
  shouldPostExpenseEntry,
  supplierBillBalance,
} from "./expense-settlement";

describe("costCategoryForExpense", () => {
  it("mapea aduana→customs, flete→freight, transporte local→transport y el resto→other", () => {
    expect(costCategoryForExpense("aduana")).toBe("customs");
    expect(costCategoryForExpense("op_customs_local")).toBe("customs");
    expect(costCategoryForExpense("flete")).toBe("freight");
    expect(costCategoryForExpense("op_local_transport")).toBe("transport");
    expect(costCategoryForExpense("transporte local")).toBe("transport");
    expect(costCategoryForExpense("comida")).toBe("other");
    expect(costCategoryForExpense("taxi")).toBe("other");
  });
});

describe("cuentas de salida", () => {
  const bank = { code: "1.1.1.2", qbo_type: "Bank", is_postable: true };
  const cashByCode = { code: "1.1.1.75", qbo_type: null, is_postable: true };
  const card = { code: "2.1.2", qbo_type: "Credit Card", is_postable: true };
  const cardByCode = { code: "2.1.2.10", qbo_type: null, is_postable: true };
  const expense = { code: "6.99", qbo_type: "Expense", is_postable: true };
  const nonPostable = { code: "1.1.1.2", qbo_type: "Bank", is_postable: false };

  it("banco/caja exige postable y (Bank o 1.1.1%)", () => {
    expect(isBankOrCashAccount(bank)).toBe(true);
    expect(isBankOrCashAccount(cashByCode)).toBe(true);
    expect(isBankOrCashAccount(card)).toBe(false);
    expect(isBankOrCashAccount(expense)).toBe(false);
    expect(isBankOrCashAccount(nonPostable)).toBe(false);
  });

  it("tarjeta de crédito exige postable y (Credit Card o 2.1.2%)", () => {
    expect(isCreditCardAccount(card)).toBe(true);
    expect(isCreditCardAccount(cardByCode)).toBe(true);
    expect(isCreditCardAccount(bank)).toBe(false);
    expect(isCreditCardAccount({ ...card, is_postable: false })).toBe(false);
  });

  it("isExpenseBankAccount acepta banco/caja o tarjeta, nunca una cuenta de gasto", () => {
    expect(isExpenseBankAccount(bank)).toBe(true);
    expect(isExpenseBankAccount(card)).toBe(true);
    expect(isExpenseBankAccount(expense)).toBe(false);
  });
});

describe("un costo = un solo documento contable", () => {
  it("solo paid sin CxP emite asiento de gasto", () => {
    expect(shouldPostExpenseEntry({ billing_mode: "paid", supplier_bill_id: null })).toBe(true);
    expect(shouldPostExpenseEntry({ billing_mode: "bill_created", supplier_bill_id: "b1" })).toBe(false);
    expect(shouldPostExpenseEntry({ billing_mode: "bill_linked", supplier_bill_id: "b1" })).toBe(false);
    expect(shouldPostExpenseEntry({ billing_mode: "paid", supplier_bill_id: "b1" })).toBe(false);
    expect(shouldPostExpenseEntry({})).toBe(true);
  });
});

describe("vínculo a CxP abierta", () => {
  const bill = {
    status: "parcial",
    deleted_at: null,
    supplier_id: "s1",
    currency: "USD",
    total_amount: 100,
    paid_amount: 40,
  };

  it("solo CxP viva pendiente/parcial y saldo suficiente, misma moneda/proveedor", () => {
    expect(isSupplierBillLive(bill)).toBe(true);
    expect(isSupplierBillOpen(bill)).toBe(true);
    expect(supplierBillBalance(bill)).toBe(60);
    expect(canLinkExpenseToBill({
      expenseAmount: 60, expenseCurrency: "USD", supplierId: "s1", bill,
    })).toEqual({ ok: true });
    expect(canLinkExpenseToBill({
      expenseAmount: 60.01, expenseCurrency: "USD", supplierId: "s1", bill,
    })).toMatchObject({ ok: false, error: expect.stringMatching(/supera el saldo/) });
    expect(canLinkExpenseToBill({
      expenseAmount: 10, expenseCurrency: "USD", supplierId: "s2", bill,
    })).toMatchObject({ ok: false, error: expect.stringMatching(/no pertenece/) });
    expect(canLinkExpenseToBill({
      expenseAmount: 10, expenseCurrency: "CNY", supplierId: "s1", bill,
    })).toMatchObject({ ok: false, error: expect.stringMatching(/moneda/) });
    expect(canLinkExpenseToBill({
      expenseAmount: 10, expenseCurrency: "USD", supplierId: "s1",
      bill: { ...bill, status: "pagada" },
    })).toMatchObject({ ok: false });
    expect(canLinkExpenseToBill({
      expenseAmount: 10, expenseCurrency: "USD", supplierId: "s1",
      bill: { ...bill, status: "anulada" },
    })).toMatchObject({ ok: false });
    expect(canLinkExpenseToBill({
      expenseAmount: 10, expenseCurrency: "USD", supplierId: "s1",
      bill: { ...bill, deleted_at: "2026-12-20T00:00:00Z" },
    })).toMatchObject({ ok: false });
  });
});
