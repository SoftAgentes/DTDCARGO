import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Account } from "@/lib/studio/account-types";
import type { AccountBalanceMap } from "@/lib/studio/account-queries";
import type { FixedAsset } from "@/lib/studio/accounting/fixed-asset-types";
import type { BankStatement, BankStatementLine } from "@/lib/studio/accounting/bank-statement-types";
import type { JournalEntry } from "@/lib/studio/journal-types";

const acciones = vi.hoisted(() => ({
  createAsset: vi.fn<(prev: unknown, fd: FormData) => Promise<{ error: string }>>(async () => ({ error: "Doble local" })),
  createStatement: vi.fn<(prev: unknown, fd: FormData) => Promise<{ error: string }>>(async () => ({ error: "Doble local" })),
  createJournalEntry: vi.fn<(prev: unknown, fd: FormData) => Promise<{ error: string }>>(async () => ({ error: "Doble local" })),
}));
vi.mock("../assets-actions", () => ({ ...acciones, disposeAsset: vi.fn(), postDepreciationAction: vi.fn() }));
vi.mock("../reconcile-actions", () => ({ ...acciones, matchLine: vi.fn(), setLineStatus: vi.fn(), addLines: vi.fn() }));
vi.mock("../actions", () => ({ ...acciones, postEntry: vi.fn(), voidEntry: vi.fn(), softDeleteEntry: vi.fn(), createAccount: vi.fn(), updateAccount: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/studio/contabilidad",
  useSearchParams: () => new URLSearchParams("tab=diario"),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

import { ActivosFijosTab } from "../_components/ActivosFijosTab";
import { AssetDrawer } from "../_components/AssetDrawer";
import { ConciliacionTab } from "../_components/ConciliacionTab";
import { StatementDrawer } from "../_components/StatementDrawer";
import { EntryDrawer } from "../_components/EntryDrawer";
import { LibroDiarioTab } from "../_components/LibroDiarioTab";
import { PlanCuentasTab } from "../_components/PlanCuentasTab";

const cuenta = (id: string, code: string): Account => ({
  id, code, name: `Cuenta ficticia ${code}`, type: "A", tenant_id: "t",
  parent_id: null, qbo_type: null, subtype: null, is_postable: true,
  notes: null, created_at: "", updated_at: "",
});
const CAJA = cuenta("caja", "1.1.1");
const VENTAS: Account = { ...cuenta("ventas", "4.1"), type: "I" };
const ACTIVO: FixedAsset = {
  id: "a1", tenant_id: "t", name: "Equipo ficticio", asset_account_id: "a",
  accum_dep_account_id: null, expense_account_id: null, cost: 12323.5,
  salvage_value: 0, acquired_on: "2026-10-01", useful_life_months: 10,
  method: "linea_recta", status: "activo", disposed_on: null, notes: null,
  created_at: "", updated_at: "",
};
const movimiento = (direction: BankStatementLine["direction"], amount: number): BankStatementLine => ({
  id: direction, statement_id: "st", tenant_id: "t", line_date: "2026-11-01",
  description: `Movimiento ${direction}`, reference: null, direction, amount,
  status: "pending", matched_entry_id: null, match_confidence: null, note: null,
  reconciled_at: null, reconciled_by: null, created_at: "", updated_at: "",
});
const EXTRACTO: BankStatement = {
  id: "st", tenant_id: "t", account_id: "caja", period_label: "2026-11",
  period_start: null, period_end: null, bank_name: "Banco ficticio", statement_ref: null,
  opening_balance: 1000, closing_balance: 0, currency: "USD", status: "open", notes: null,
  created_at: "", updated_at: "", account_code: "1.1.1", account_name: "Caja ficticia",
  lines: [movimiento("credit", 12323.5), movimiento("debit", 100)],
};

/** Región real del componente: importe vecino al rótulo, nunca búsqueda global. */
function lectura(root: HTMLElement, etiqueta: string, importe: string) {
  const label = within(root).getByText(etiqueta, { exact: true });
  const region = label.parentElement;
  expect(region).not.toBeNull();
  expect(within(region!).getByText(importe, { exact: true })).toBeInTheDocument();
  expect(region).not.toHaveTextContent(/\d,\d{3}\.\d{2}/);
  return region!;
}
function cambiar(root: HTMLElement, etiqueta: string | RegExp, valor: string) {
  const input = within(root).getByLabelText(etiqueta);
  fireEvent.change(input, { target: { value: valor } });
  fireEvent.blur(input);
  return input;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-01T12:00:00Z"));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("SDD-0687 · siete consumidores reales, lectura por región", () => {
  it("ActivosFijosTab: cuatro KPI y cuatro celdas conservan costo, cuota y neto", () => {
    const antes = JSON.stringify(ACTIVO);
    const { container, rerender } = render(<ActivosFijosTab assets={[ACTIVO]} assetAccounts={[]} closingDate={null} showCreate={false} onCloseCreate={() => {}} />);
    lectura(container, "Costo total", "$12.323,50");
    lectura(container, "Depreciación acumulada", "$1.232,35");
    lectura(container, "Valor neto en libros", "$11.091,15");
    lectura(container, "Cuota del mes", "$1.232,35");
    const fila = screen.getByText("Equipo ficticio").parentElement!.parentElement!;
    expect(within(fila).getByText("$12.323,50")).toBeInTheDocument();
    expect(within(fila).getAllByText("$1.232,35")).toHaveLength(2);
    expect(within(fila).getByText("$11.091,15")).toBeInTheDocument();
    expect(fila).not.toHaveTextContent("12,323.50");
    expect(JSON.stringify(ACTIVO)).toBe(antes);
    expect(12323.5 - 1232.35).toBe(11091.15);
    rerender(<ActivosFijosTab assets={[]} assetAccounts={[]} closingDate={null} showCreate={false} onCloseCreate={() => {}} />);
    expect(screen.getByText("Aún no hay activos fijos registrados.")).toBeInTheDocument();
    expect(screen.queryByText("Costo total")).toBeNull();
  });

  it("AssetDrawer: guarda vista vacía, tres cifras calculadas e inputs canónicos", async () => {
    render(<AssetDrawer assetAccounts={[cuenta("a", "1.2.1")]} onClose={() => {}} />);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Completa costo y vida útil para ver la cuota mensual.")).toBeInTheDocument();
    expect(within(dialog).queryByText("$0,00")).toBeNull();
    cambiar(dialog, /Nombre/, "Equipo ficticio");
    cambiar(dialog, /Cuenta del activo/, "a");
    cambiar(dialog, /^Costo/, "12323,50");
    cambiar(dialog, /Valor residual/, "0");
    cambiar(dialog, /Vida útil/, "10");
    cambiar(dialog, /Fecha de adquisición/, "2026-10-01");
    lectura(dialog, "Cuota mensual", "$1.232,35");
    lectura(dialog, "Acumulada a hoy (1 m)", "$1.232,35");
    lectura(dialog, "Valor neto en libros", "$11.091,15");
    fireEvent.click(within(dialog).getByRole("button", { name: /Registrar activo/ }));
    await waitFor(() => expect(acciones.createAsset).toHaveBeenCalledTimes(1));
    const fd = acciones.createAsset.mock.calls[0][1];
    expect(fd.get("cost")).toBe("12323.5");
    expect(fd.get("salvage_value")).toBe("0");
    expect(fd.get("useful_life_months")).toBe("10");
    expect(fd.get("cost")).not.toBe("12.323,50");
    cambiar(dialog, /Valor residual/, "20000");
    expect(within(dialog).getByText("Completa costo y vida útil para ver la cuota mensual.")).toBeInTheDocument();
    expect(within(dialog).queryByText("Cuota mensual")).toBeNull();
    expect(within(dialog).getByRole("button", { name: /Registrar activo/ })).toBeDisabled();
  });

  it("ConciliacionTab: tira y movimientos conservan +/− y saldo negativo con signo", () => {
    const antes = JSON.stringify(EXTRACTO);
    const props = { statements: [EXTRACTO], activeStatement: EXTRACTO, bankAccounts: [], candidates: [], showCreate: false, onCloseCreate: () => {} };
    const { container, rerender } = render(<ConciliacionTab {...props} />);
    lectura(container, "Saldo inicial", "$1.000,00");
    lectura(container, "Créditos", "+$12.323,50");
    lectura(container, "Débitos", "−$100,00");
    lectura(container, "Saldo final", "$0,00");
    lectura(container, "Diferencia", "$13.223,50");
    const credito = screen.getByText("Movimiento credit").parentElement!.parentElement!;
    const debito = screen.getByText("Movimiento debit").parentElement!.parentElement!;
    expect(within(credito).getByText("+$12.323,50")).toBeInTheDocument();
    expect(within(credito).queryByText("−$12.323,50")).toBeNull();
    expect(within(debito).getByText("−$100,00")).toBeInTheDocument();
    expect(within(debito).queryByText("+$100,00")).toBeNull();
    expect(JSON.stringify(EXTRACTO)).toBe(antes);
    const negativo = { ...EXTRACTO, closing_balance: -12323.5, lines: [] };
    rerender(<ConciliacionTab {...props} statements={[negativo]} activeStatement={negativo} />);
    const saldo = lectura(container, "Saldo final", "-$12.323,50");
    expect(saldo).not.toHaveTextContent("$-12.323,50");
    expect(negativo.closing_balance).toBe(-12323.5);
  });

  it.each<[number, number, string, string, string]>([
    [-12323.5, -12.5, "-$12.323,50", "-$12,50", "$87,50"],
    [12323.5, 12.5, "$12.323,50", "$12,50", "$24.534,50"],
    [0, 0, "$0,00", "$0,00", "$12.223,50"],
    [-0, -0, "$0,00", "$0,00", "$12.223,50"],
  ])("saldos inicial=%s y final=%s: detalle/lista, signos vecinos y DTO intactos", (opening, closing, inicial, final, diferencia) => {
    const statement = { ...EXTRACTO, opening_balance: opening, closing_balance: closing };
    const antes = JSON.stringify(statement);
    const { container } = render(<ConciliacionTab statements={[statement]} activeStatement={statement} bankAccounts={[]} candidates={[]} showCreate={false} onCloseCreate={() => {}} />);
    lectura(container, "Saldo inicial", inicial);
    lectura(container, "Saldo final", final);
    lectura(container, "Diferencia", diferencia);
    lectura(container, "Créditos", "+$12.323,50");
    lectura(container, "Débitos", "−$100,00");
    const filaLista = screen.getByText("2026-11").closest("a")!;
    expect(within(filaLista).getByText(final, { exact: true })).toBeInTheDocument();
    expect(container).not.toHaveTextContent(/\$-|--\$|\+[-−]\$/);
    expect(JSON.stringify(statement)).toBe(antes);
    expect(Object.is(statement.opening_balance, opening)).toBe(true);
    expect(Object.is(statement.closing_balance, closing)).toBe(true);
  });

  it.each<[string, string, string]>([
    ["-12323,50", "-$12.323,50", "$12.323,50"],
    ["12323,50", "$12.323,50", "$12.323,50"],
    ["-0", "$0,00", "OK"],
    ["0", "$0,00", "OK"],
  ])("vista previa de saldo %s: signo y canónicos de los campos", (entrada, esperado, diferencia) => {
    render(<StatementDrawer bankAccounts={[CAJA]} onClose={() => {}} />);
    const dialog = screen.getByRole("dialog");
    const resumen = within(dialog).getByText("Saldo final esperado").parentElement!.parentElement!;
    cambiar(dialog, /^Saldo inicial/, entrada);
    cambiar(dialog, /^Saldo final/, entrada);
    lectura(resumen, "Saldo inicial", esperado);
    lectura(resumen, "Saldo final esperado", esperado);
    lectura(resumen, "+ Créditos", "$0,00");
    lectura(resumen, "− Débitos", "$0,00");
    // Sin movimientos, ambos saldos iguales cuadran; la magnitud se comprueba
    // al volver el saldo final a cero, sin tocar reglas ni el DTO de líneas.
    expect(within(resumen).getByText("OK", { exact: true })).toBeInTheDocument();
    cambiar(dialog, /^Saldo final/, "0");
    lectura(resumen, diferencia === "OK" ? "Cuadra" : "Diferencia", diferencia);
    expect(resumen).not.toHaveTextContent(/\$-|--\$|\+[-−]\$/);
    const form = dialog.querySelector("form")!;
    const fd = new FormData(form);
    expect(fd.get("opening_balance")).toBe(String(Number(entrada.replace(",", "."))));
    expect(fd.get("closing_balance")).toBe("0");
    expect(fd.get("lines")).toBe("[]");
    expect(acciones.createStatement).not.toHaveBeenCalled();
  });

  it("lista: el mismo saldo negativo lleva signo antes de USD y conserva el control vecino", () => {
    const negativo = { ...EXTRACTO, closing_balance: -12323.5 };
    render(<ConciliacionTab statements={[negativo]} activeStatement={negativo} bankAccounts={[]} candidates={[]} showCreate={false} onCloseCreate={() => {}} />);
    const fila = screen.getByText("2026-11").closest("a")!;
    expect(within(fila).getByText("-$12.323,50", { exact: true })).toBeInTheDocument();
    expect(fila).not.toHaveTextContent("$-12.323,50");
    const cerrar = screen.getByRole("link", { name: "Cerrar extracto 2026-11 · 1.1.1" });
    expect(cerrar).toHaveAttribute("href", "/studio/contabilidad?tab=conciliacion");
    expect(cerrar).toHaveAttribute("aria-expanded", "true");
    expect(negativo.closing_balance).toBe(-12323.5);
  });

  it("StatementDrawer: créditos, débitos, diferencia, cero y JSON del submit sin locale", async () => {
    render(<StatementDrawer bankAccounts={[CAJA]} onClose={() => {}} />);
    const dialog = screen.getByRole("dialog");
    const resumen = within(dialog).getByText("Saldo final esperado").parentElement!.parentElement!;
    lectura(resumen, "Saldo inicial", "$0,00");
    lectura(resumen, "+ Créditos", "$0,00");
    lectura(resumen, "− Débitos", "$0,00");
    expect(within(dialog).getByRole("button", { name: /Cargar extracto/ })).toBeDisabled();
    cambiar(dialog, /Cuenta banco/, "caja");
    cambiar(dialog, /^Saldo inicial/, "1000");
    cambiar(dialog, /^Saldo final/, "0");
    cambiar(dialog, "Descripción movimiento 1", "Crédito ficticio");
    cambiar(dialog, "Monto movimiento 1", "12323,50");
    lectura(resumen, "+ Créditos", "$12.323,50");
    lectura(resumen, "Saldo final esperado", "$13.323,50");
    fireEvent.click(within(dialog).getByRole("button", { name: /Agregar movimiento/ }));
    cambiar(dialog, "Descripción movimiento 2", "Débito ficticio");
    cambiar(dialog, "Sentido movimiento 2", "debit");
    cambiar(dialog, "Monto movimiento 2", "100");
    lectura(resumen, "− Débitos", "$100,00");
    lectura(resumen, "Saldo final esperado", "$13.223,50");
    lectura(resumen, "Diferencia", "$13.223,50");
    fireEvent.click(within(dialog).getByRole("button", { name: /Cargar extracto/ }));
    await waitFor(() => expect(acciones.createStatement).toHaveBeenCalledTimes(1));
    const fd = acciones.createStatement.mock.calls[0][1];
    expect(fd.get("opening_balance")).toBe("1000");
    expect(fd.get("closing_balance")).toBe("0");
    const raw = fd.get("lines");
    expect(typeof raw).toBe("string");
    expect(raw).not.toContain("12.323,50");
    expect(JSON.parse(String(raw))).toEqual([
      { line_date: "2026-11-01", description: "Crédito ficticio", reference: null, direction: "credit", amount: 12323.5 },
      { line_date: "2026-11-01", description: "Débito ficticio", reference: null, direction: "debit", amount: 100 },
    ]);
  });

  it("EntryDrawer: debe/haber, diferencia y equilibrio guardan líneas numéricas", async () => {
    render(<EntryDrawer postableAccounts={[CAJA, VENTAS]} onClose={() => {}} />);
    const dialog = screen.getByRole("dialog");
    lectura(dialog, "Total debe", "$0,00");
    lectura(dialog, "Total haber", "$0,00");
    cambiar(dialog, "Cuenta línea 1", "caja");
    cambiar(dialog, "Debe línea 1", "12323,50");
    cambiar(dialog, "Cuenta línea 2", "ventas");
    lectura(dialog, "Total debe", "$12.323,50");
    lectura(dialog, "Diferencia", "$12.323,50");
    expect(within(dialog).getByRole("button", { name: "Crear y asentar" })).toBeDisabled();
    cambiar(dialog, "Haber línea 2", "24647");
    lectura(dialog, "Total haber", "$24.647,00");
    lectura(dialog, "Diferencia", "$12.323,50");
    expect(within(dialog).getByRole("button", { name: "Crear y asentar" })).toBeDisabled();
    cambiar(dialog, "Haber línea 2", "12323.50");
    lectura(dialog, "Total haber", "$12.323,50");
    expect(within(dialog).getByText("debe = haber")).toBeInTheDocument();
    expect(within(dialog).queryByText("12,323.50")).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Crear y asentar" }));
    await waitFor(() => expect(acciones.createJournalEntry).toHaveBeenCalledTimes(1));
    const fd = acciones.createJournalEntry.mock.calls[0][1];
    expect(JSON.parse(String(fd.get("lines")))).toEqual([
      { account_id: "caja", debit: 12323.5, credit: 0, line_memo: null },
      { account_id: "ventas", debit: 0, credit: 12323.5, line_memo: null },
    ]);
  });

  it("LibroDiarioTab: total por fila y cero, guardando DTO y URL CSV", () => {
    const asiento = (id: string, debit: number): JournalEntry => ({
      id, tenant_id: "t", entry_code: id, entry_date: "2026-11-01", memo: "Asiento ficticio",
      status: "asentado", source: "manual", protection: { state: "sin_vinculo_visible", reading: "completa", relation: "ninguno_visible" },
      invoice_id: null, receipt_id: null, bill_id: null, supplier_payment_id: null,
      posted_at: null, created_at: "", updated_at: "", deleted_at: null,
      lines: [
        { id: `dr-${id}`, entry_id: id, account_id: "caja", debit, credit: 0, line_memo: null },
        { id: `cr-${id}`, entry_id: id, account_id: "ventas", debit: 0, credit: debit, line_memo: null },
      ],
    });
    const entries = [asiento("A-1", 12323.5), asiento("A-0", 0)];
    const antes = JSON.stringify(entries);
    render(<LibroDiarioTab entries={entries} totalEntries={2} asentadosCount={2} accountsCount={2} postableAccounts={[CAJA, VENTAS]} showCreate={false} onOpenCreate={() => {}} onCloseCreate={() => {}} />);
    const fila = screen.getByText("A-1").closest<HTMLElement>("[data-row-id]")!;
    expect(within(fila).getByText("$12.323,50")).toBeInTheDocument();
    expect(fila).not.toHaveTextContent("12,323.50");
    const cero = screen.getByText("A-0").closest<HTMLElement>("[data-row-id]")!;
    expect(within(cero).getByText("$0,00")).toBeInTheDocument();
    const form = screen.getByRole("form", { name: "Exportar el diario a CSV" });
    expect(form).toHaveAttribute("action", "/api/studio/contabilidad/export");
    expect(form).toHaveAttribute("method", "get");
    expect(JSON.stringify(entries)).toBe(antes);
    expect(entries[0].lines![0].debit).toBe(12323.5);
    expect(entries[0].lines!.reduce((total, line) => total + line.debit - line.credit, 0)).toBe(0);
  });

  it("PlanCuentasTab: débito/crédito, paréntesis, cero y ausencia por fila", () => {
    const accounts = [CAJA, cuenta("b", "1.1.2"), cuenta("c", "1.1.3")];
    const balances: AccountBalanceMap = { caja: { debit: 12323.5, credit: 24647, balance: -12323.5 }, b: { debit: 0, credit: 0, balance: 0 } };
    const antes = JSON.stringify(balances);
    const { container } = render(<PlanCuentasTab accounts={accounts} balances={balances} showCreate={false} onOpenCreate={() => {}} onCloseCreate={() => {}} />);
    const fila = container.querySelector<HTMLElement>('[data-row-id="1.1.1"]')!;
    expect(within(fila).getByText("12.323,50")).toBeInTheDocument();
    expect(within(fila).getByText("24.647,00")).toBeInTheDocument();
    expect(within(fila).getByText("(12.323,50)")).toBeInTheDocument();
    expect(fila).not.toHaveTextContent("12,323.50");
    const cero = container.querySelector<HTMLElement>('[data-row-id="1.1.2"]')!;
    expect(within(cero).getAllByText("—")).toHaveLength(2);
    expect(within(cero).getByText("0,00")).toBeInTheDocument();
    const ausente = container.querySelector<HTMLElement>('[data-row-id="1.1.3"]')!;
    expect(within(ausente).getAllByText("—")).toHaveLength(3);
    expect(within(ausente).queryByText("0,00")).toBeNull();
    expect(JSON.stringify(balances)).toBe(antes);
  });
});
