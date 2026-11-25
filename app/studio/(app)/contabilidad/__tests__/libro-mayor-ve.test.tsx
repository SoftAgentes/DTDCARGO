import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Account } from "@/lib/studio/account-types";
import type { AccountLedger } from "@/lib/studio/journal-queries";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams("tab=mayor"),
}));
import { LibroMayorTab } from "../_components/LibroMayorTab";

const account: Account = {
  id: "a", code: "1.1", name: "Caja ficticia", type: "A", tenant_id: "prueba",
  parent_id: null, qbo_type: null, subtype: null, is_postable: true,
  notes: null, created_at: "", updated_at: "",
};

describe("Libro mayor · lectura y control nativo", () => {
  it("débito/crédito conservan magnitud, raya por cero y saldo negativo contable", () => {
    const ledger: AccountLedger = {
      account, totalDebit: 12323.5, totalCredit: 24647, balance: -12323.5,
      movements: [
        { entry_id: "e1", entry_code: "A-1", entry_date: "2025-03-01", status: "asentado", memo: "Prueba", line_memo: null, debit: 12323.5, credit: 0, running: 12323.5 },
        { entry_id: "e2", entry_code: "A-2", entry_date: "2025-03-02", status: "asentado", memo: "Reverso", line_memo: null, debit: 0, credit: 24647, running: -12323.5 },
      ],
    };
    const antes = JSON.stringify(ledger);
    const { container } = render(<LibroMayorTab accounts={[account]} balances={{}} ledger={ledger} ledgerAccountId="a" />);
    expect(screen.getAllByText("12.323,50")).toHaveLength(2);
    expect(screen.getByText("$12.323,50")).toBeInTheDocument();
    expect(screen.getByText("$(12.323,50)")).toBeInTheDocument();
    expect(screen.getByText("(12.323,50)")).toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(2);
    expect(container).not.toHaveTextContent("12,323.50");
    expect(container).not.toHaveTextContent("-$12.323,50");
    const selector = screen.getByRole("combobox");
    fireEvent.change(selector, { target: { value: "" } });
    expect(push).toHaveBeenCalledExactlyOnceWith("/studio/contabilidad?tab=mayor");
    expect(JSON.stringify(ledger)).toBe(antes);
    expect(ledger.totalDebit - ledger.totalCredit).toBe(-12323.5);
  });
});
