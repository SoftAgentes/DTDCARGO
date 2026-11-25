import { useState } from "react";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider, t, type Locale } from "@/lib/i18n";
import type { WarehouseCN, WarehouseReceiptActionState } from "@/lib/studio/warehouse-cn-types";
import { NewReceiptDrawer } from "./NewReceiptDrawer";

const m = vi.hoisted(() => ({ create: vi.fn(), push: vi.fn(), success: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: m.push }), useSearchParams: () => new URLSearchParams() }));
vi.mock("../actions", () => ({ createReceiptAction: (...args: unknown[]) => m.create(...args) }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({ useToast: () => ({ success: m.success }) }));
// SplitActionButton, DrawerShell, DrawerFooter y LocaleProvider son los reales.
const warehouses = [{ id: "w1", code: "QA-YIW", hub_code: "YIW", hub_name_es: "Almacén ficticio", hub_name_cn: "虚构仓库", warehouse_name: null, city: null, address: null, active: true, display_order: 1, created_at: "2026-11-24T00:00:00Z" }] satisfies WarehouseCN[];
function Harness({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(false);
  return <LocaleProvider locale={locale} region="cn"><button onClick={() => setOpen(true)}>Abrir recepción</button>{open && <NewReceiptDrawer warehouses={warehouses} clients={[]} onClose={() => setOpen(false)} />}</LocaleProvider>;
}
function deferred() {
  let resolve!: (value: WarehouseReceiptActionState) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<WarehouseReceiptActionState>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
beforeEach(() => { vi.resetAllMocks(); localStorage.clear(); });
afterEach(cleanup);

describe("Recepción · cierre durante transición real del split", () => {
  for (const locale of ["es-VE", "zh-CN"] as const) {
    for (const mode of ["close", "open", "next"] as const) {
      for (const outcome of ["éxito", "error", "rechazo"] as const) {
        it(`${locale} / ${mode} / ${outcome}: conserva formulario y una llamada hasta resolver`, async () => {
          const user = userEvent.setup();
          const first = deferred();
          const retry = deferred();
          m.create.mockReturnValueOnce(first.promise).mockReturnValueOnce(retry.promise);
          render(<Harness locale={locale} />);
          const opener = screen.getByRole("button", { name: "Abrir recepción" });
          await user.click(opener);
          const panel = screen.getByRole("dialog");
          await user.selectOptions(panel.querySelector<HTMLSelectElement>("#rd-warehouse")!, "w1");
          await user.click(within(panel).getByRole("button", { name: t(locale, "warehouse_cn.drawer.orphan_toggle"), exact: true }));
          await user.type(panel.querySelector<HTMLInputElement>('input[id^="item-desc-"]')!, "货物 · Borrador ficticio");
          await user.type(panel.querySelector<HTMLInputElement>("#rd-boxes")!, "3");
          const notes = panel.querySelector<HTMLTextAreaElement>("#rd-notes")!;
          await user.type(notes, "No perder el borrador 中文");
          const label = t(locale, mode === "close" ? "warehouse_cn.drawer.submit_close" : mode === "open" ? "warehouse_cn.drawer.submit_open" : "warehouse_cn.drawer.submit_next");
          const menu = within(panel).getByRole("button", { name: "Más opciones de la acción" });
          await user.click(menu);
          await user.keyboard("{Escape}");
          expect(screen.queryByRole("menu")).toBeNull();
          await waitFor(() => expect(menu).toHaveFocus());
          await user.click(menu);
          await user.click(screen.getByRole("menuitem", { name: new RegExp(`^${label}`) }));
          await waitFor(() => expect(m.create).toHaveBeenCalledTimes(1));
          const cancel = within(panel.querySelector("footer")!).getByRole("button", { name: t(locale, "chrome.action.cancel"), exact: true });
          const close = within(panel).getByRole("button", { name: t(locale, "chrome.action.close"), exact: true });
          expect(cancel).toBeDisabled();
          expect(close).toBeDisabled();
          await user.keyboard("{Escape}");
          await user.click(cancel);
          await user.click(close);
          await user.click(panel.parentElement!);
          expect(screen.getByRole("dialog")).toBe(panel);
          expect(notes).toHaveValue("No perder el borrador 中文");
          await user.click(within(panel).getByRole("button", { name: t(locale, "warehouse_cn.drawer.submitting"), exact: true }));
          expect(m.create).toHaveBeenCalledTimes(1);
          await act(async () => {
            if (outcome === "éxito") first.resolve({ ok: true, createdReceiptCode: "WR-FICTICIO" });
            else if (outcome === "error") first.resolve({ error: "Error ficticio" });
            else first.reject(new Error("Rechazo ficticio"));
          });
          if (outcome !== "éxito") {
            await waitFor(() => expect(cancel).toBeEnabled());
            expect(close).toBeEnabled();
            expect(notes).toHaveValue("No perder el borrador 中文");
            const primary = within(panel).getByRole("button", { name: label, exact: true });
            expect(primary).toBeEnabled();
            primary.focus();
            await user.keyboard("{Enter}");
            await waitFor(() => expect(m.create).toHaveBeenCalledTimes(2));
            await act(async () => retry.resolve({ ok: true, createdReceiptCode: "WR-FICTICIO" }));
          }
          if (mode === "next") {
            await waitFor(() => expect(notes).toHaveValue(""));
            expect(panel.querySelector("#rd-warehouse")).toHaveValue("w1");
            await waitFor(() => expect(cancel).toBeEnabled());
            await user.click(cancel);
            expect(m.push).not.toHaveBeenCalled();
          } else {
            expect(m.push).toHaveBeenCalledExactlyOnceWith(mode === "open" ? "/studio/cn/WR-FICTICIO" : "/studio/cn?highlight=WR-FICTICIO&hl-tone=warm");
          }
          await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
          await waitFor(() => expect(opener).toHaveFocus());
          expect(m.create).toHaveBeenCalledTimes(outcome === "éxito" ? 1 : 2);
        });
      }
    }
  }
});