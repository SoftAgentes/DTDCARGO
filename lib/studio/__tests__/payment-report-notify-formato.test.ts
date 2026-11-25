/** SDD-0687 · HTML y texto de avisos reales, con todos los canales aislados. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ sendEmail: vi.fn(), dispatchAlert: vi.fn(), createAdmin: vi.fn() }));
vi.mock("@/lib/studio/mail/send-email", () => ({ sendEmail: h.sendEmail }));
vi.mock("@/lib/studio/alerts/dispatch-alert", () => ({ dispatchAlert: h.dispatchAlert }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: h.createAdmin }));
vi.mock("@/lib/studio/new-client-notify", () => ({
  resolveAdminEntries: async () => [{ email: "equipo@example.test" }],
  escapeHtml: (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"),
}));

import { notifyPaymentReportToAdmin } from "../payment-report-notify";
import { buildPaymentResolutionEmail } from "../payment-report-resolution-notify";

beforeEach(() => {
  vi.clearAllMocks();
  h.sendEmail.mockResolvedValue({ ok: true });
  h.dispatchAlert.mockResolvedValue(undefined);
  h.createAdmin.mockImplementation(() => { throw new Error("DB desactivada en este fixture"); });
});

describe("avisos de importes ISO sin envíos", () => {
  it.each([
    ["USD", 1234.5, "USD 1.234,50"], ["CNY", 2500.75, "CNY 2.500,75"],
    ["VES", 0, "VES 0,00"], ["USDT", -1234.5, "USDT -1.234,50"],
  ] as const)("admin y resolución %s renderizan %s sin convertir ni enviar", async (currency, amount, esperado) => {
    const payload = Object.freeze({ invoiceCode: "F-DEMO-001", markbox: "DTD-DEMO", clientName: "Cliente ficticio",
      amount, currency, method: "transferencia" as const, paidAt: "2026-11-24", hasProof: false });
    const db = new Proxy({}, { get() { throw new Error("Lectura DB inesperada"); } }) as SupabaseClient;
    await notifyPaymentReportToAdmin(db, "tenant-ficticio", payload);
    expect(h.sendEmail).toHaveBeenCalledTimes(1);
    const aviso = h.sendEmail.mock.calls[0][2];
    const adminDom = document.createElement("div"); adminDom.innerHTML = aviso.html;
    expect(adminDom.textContent).toContain(esperado);
    expect(aviso.subject).toContain(esperado);
    expect(h.dispatchAlert.mock.calls[0][3].telegramText).toContain(esperado);
    for (const status of ["confirmado", "rechazado"] as const) {
      const email = buildPaymentResolutionEmail({ status, invoiceCode: payload.invoiceCode, amount, currency,
        method: payload.method, paidAt: payload.paidAt, reason: "Revisión ficticia", portalUrl: "https://example.test/factura" });
      const dom = document.createElement("div"); dom.innerHTML = email.html;
      expect(dom.textContent).toContain(esperado);
    }
    expect(payload.amount).toBe(amount);
    expect(h.createAdmin).not.toHaveBeenCalled();
  });
});
