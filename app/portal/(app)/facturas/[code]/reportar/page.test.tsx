// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ invoice: vi.fn(), redirect: vi.fn((path: string) => { throw new Error(path); }) }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/portal/portal-queries", () => ({ getMyInvoice: mocks.invoice }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("./PaymentReportForm", () => ({ PaymentReportForm: () => null }));
import ReportPaymentPage from "./page";

beforeEach(() => vi.clearAllMocks());

it.each([100, 101])("no ofrece un intento nuevo si lo pagado es %s sobre total 100", async (paid) => {
  mocks.invoice.mockResolvedValue({ code: "F-SYNTH", total: 100, paid, currency: "VES", fxRate: null, status: "emitida" });
  await expect(ReportPaymentPage({ params: Promise.resolve({ code: "F-SYNTH" }) })).rejects.toThrow("/portal/facturas/F-SYNTH");
  expect(mocks.redirect).toHaveBeenCalledWith("/portal/facturas/F-SYNTH");
});
