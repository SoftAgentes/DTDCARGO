import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LocaleProvider, t } from "@/lib/i18n";
import { ExpenseDrawer, formatDateShort } from "@/app/studio/(app)/gastos/_components/ExpenseDrawer";
import { parseNumericExpressionDetailed } from "@/lib/studio/util/parse-numeric-expression";
import { toAmountUsd } from "@/lib/studio/expense-types";
import { formatCurrency } from "../lectura-numero";

const { capturar } = vi.hoisted(() => ({ capturar: vi.fn(async (_prev: unknown, data: FormData) => {
  // Frontera de persistencia sustituida: captura solo en memoria, sin servicios.
  return { ok: true, expenseCode: String(data.get("note")) };
}) }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("@/app/studio/(app)/gastos/actions", () => ({ createExpenseAction: capturar, updateExpenseAction: capturar }));
vi.mock("@/app/studio/_components/attachments/AttachmentUploader", () => ({ AttachmentUploader: () => null }));

afterEach(() => { cleanup(); capturar.mockClear(); });

describe.each(["es-VE", "zh-CN"] as const)("Drawer real en %s", locale => {
  it.each(["VES", "CNY", "USD"] as const)("punto y coma conservan importe y transporte %s", async currency => {
    const capturados: Record<string, FormDataEntryValue>[] = [];
    for (const separador of [".", ","]) {
      const user = userEvent.setup();
      const saved = vi.fn();
      const { container, unmount } = render(<LocaleProvider locale={locale} region={currency === "CNY" ? "cn" : "ve"}>
        <ExpenseDrawer onClose={vi.fn()} onSaved={saved} shipments={[]} fxPrefill={{ "VES/USD": {rate: 36.5, setAt: "2026-05-27"}, "CNY/USD": {rate: 7.25, setAt: "2026-05-27"} }} defaultScope="external" forceScope="external" attachmentsPilotEnabled={false}/>
      </LocaleProvider>);
      expect(screen.getByRole("dialog")).toHaveAccessibleName(t(locale,"expenses.drawer.title"));
      await user.selectOptions(container.querySelector("#ex-currency")!, currency);
      const literal = `12323${separador}50`;
      const parsed = parseNumericExpressionDetailed(literal, "dinero");
      expect(parsed).toMatchObject({status:"valid", value:12323.5, canonical:"12323.5"});
      const amount = container.querySelector<HTMLInputElement>("#ex-amount")!;
      await user.type(amount, literal);
      await user.click(container.querySelector("#ex-currency")!);
      expect(amount).toHaveValue("12323,5");
      expect(container.textContent).toContain("12.323,50");
      if (currency !== "USD") {
        const fx = container.querySelector<HTMLInputElement>("#ex-fx")!;
        await user.clear(fx);
        const rate = currency === "VES" ? 36.5 : 7.25;
        await user.type(fx, String(rate).replace(".", separador));
        await user.click(container.querySelector("#ex-currency")!);
        expect(container.textContent).toContain(formatCurrency(toAmountUsd(12323.5,currency,rate)!,"USD",locale));
        expect(container.textContent).toContain(t(locale,"expenses.fx.prefill_recent",{date:formatDateShort("2026-05-27",locale)}));
        expect(formatDateShort("2026-05-27",locale)).toBe(new Intl.DateTimeFormat(locale,{day:"2-digit",month:"short",timeZone:"UTC"}).format(new Date("2026-05-27")));
      }
      await user.type(container.querySelector("#ex-note")!, "Cuenta ficticia");
      await user.click(screen.getByRole("button",{name:t(locale,"expenses.drawer.submit")}));
      await waitFor(() => expect(capturar).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(saved).toHaveBeenCalled());
      const data = capturar.mock.calls[0][1];
      const objeto = Object.fromEntries(data.entries());
      expect(objeto).toMatchObject({amount:"12323.5",currency,fx_rate:currency === "USD" ? "1" : currency === "VES" ? "36.5" : "7.25", note:"Cuenta ficticia"});
      capturados.push(objeto);
      unmount();
      capturar.mockClear();
    }
    expect(capturados[0]).toEqual(capturados[1]);
  });
});
