import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PaymentReportForm } from "./PaymentReportForm";
import { reportPaymentAction } from "./actions";

const io = vi.hoisted(() => ({ from: vi.fn(), storage: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => ({ rpc: io.rpc }) }));
vi.mock("@/lib/db/admin", () => ({
  createAdminClient: () => ({ from: io.from, storage: { from: io.storage } }),
}));
vi.mock("@/lib/portal/portal-queries", () => ({
  getPortalClientPrincipal: async () => ({
    tenantId: "tenant-sintetico", userId: "actor-sintetico",
    client: { id: "cliente-sintetico", markbox: "DTD-TEST" },
  }),
}));
vi.mock("@/lib/studio/payment-report-notify", () => ({ notifyPaymentReportToAdmin: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("./actions", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./actions")>();
  return { ...actual, reportPaymentAction: vi.fn(actual.reportPaymentAction) };
});

const invoice = { currency: "VES", total: 0.55, paid: 0, fxRate: 36.5 };
const code = "FAC-SINTETICA";
const now = new Date("2026-12-03T16:00:00Z").getTime();
let storedRate: number;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("PORTAL_PAYMENT_PREPARATION_ENABLED", "1");
  vi.stubEnv("PORTAL_PAYMENT_PREPARATION_KEY", "ab".repeat(32));
  vi.spyOn(Date, "now").mockReturnValue(now);
  storedRate = invoice.fxRate;
  io.from.mockImplementation((table: string) => {
    const reply = {
      data: table === "invoices" ? {
        id: "factura-sintetica", currency: invoice.currency, status: "emitida",
        fx_rate: storedRate, total_amount: invoice.total, paid_amount: invoice.paid,
      } : null,
      count: 0, error: null,
    };
    const query = {
      select: () => query, eq: () => query, is: () => query,
      maybeSingle: async () => reply,
      then: (resolve: (result: typeof reply) => unknown) => Promise.resolve(reply).then(resolve),
    };
    return query;
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

function fillForm(amount: string) {
  render(<PaymentReportForm invoiceCode={code} currency="VES" todayIso="2026-12-03"
    preparationInvoice={invoice} />);
  fireEvent.input(screen.getByLabelText(/monto pagado/i), { target: { value: amount } });
  fireEvent.change(screen.getByLabelText(/cómo pagaste/i), { target: { value: "transferencia" } });
  fireEvent.change(screen.getByLabelText(/fecha del pago/i), { target: { value: "2026-12-02" } });
  fireEvent.input(screen.getByLabelText(/^nota/i), { target: { value: "Referencia sintética" } });
  const input = screen.getByLabelText(/^comprobante$/i) as HTMLInputElement;
  const file = new File(["comprobante sintético"], "prueba.pdf", { type: "application/pdf" });
  // jsdom no ofrece DataTransfer. Poblar su FileList nativo permite
  // comprobar el archivo que realmente lee el FormData del formulario.
  const list = input.files!;
  const implKey = (value: object) => Object.getOwnPropertySymbols(value).find((key) => key.description === "impl")!;
  (Reflect.get(list, implKey(list)) as unknown[]).push(Reflect.get(file, implKey(file)));
  fireEvent.change(input);
  expect(new FormData(input.form!).get("proof")).toBe(file);
  return { file, form: input.form! };
}

async function submit(form: HTMLFormElement) {
  await act(async () => { fireEvent.submit(form); });
}

it("pide el saldo completo cuando el abono deja un residual que redondea a cero", async () => {
  const { file, form } = fillForm("0.01");
  await submit(form);
  expect(screen.getByText(/ingresa el saldo completo/i)).toBeVisible();
  expect(new FormData(form).get("proof")).toBe(file);
  expect(reportPaymentAction).not.toHaveBeenCalled();
  fireEvent.input(screen.getByLabelText(/monto pagado/i), { target: { value: "0.02" } });
  await submit(form);
  expect(screen.getByRole("button", { name: "Enviar reporte preparado" })).toBeEnabled();
  expect(io.storage).not.toHaveBeenCalled();
  expect(io.rpc).not.toHaveBeenCalled();
});

it.each(["vencimiento", "cambio de tasa"])("ofrece volver al detalle por %s en el primer envío", async (cause) => {
  const { form } = fillForm("0.02");
  await submit(form);
  expect(screen.getByRole("button", { name: "Enviar reporte preparado" })).toBeEnabled();
  if (cause === "vencimiento") vi.mocked(Date.now).mockReturnValue(now + 15 * 60_000);
  else storedRate = 40;
  await submit(form);
  expect(screen.getByRole("link", { name: "Volver a la factura para preparar de nuevo" }))
    .toHaveAttribute("href", `/portal/facturas/${code}`);
  expect(screen.queryByRole("button", { name: "Enviar reporte preparado" })).not.toBeInTheDocument();
  await submit(form);
  expect(reportPaymentAction).toHaveBeenCalledTimes(1);
  expect(io.storage).not.toHaveBeenCalled();
  expect(io.rpc).not.toHaveBeenCalled();
});

it.each(["respuesta perdida", "error genérico"])("conserva el reintento idéntico tras %s aunque el sobre venza", async (cause) => {
  const { file, form } = fillForm("0.02");
  await submit(form);
  const reportMock = vi.mocked(reportPaymentAction);
  if (cause === "respuesta perdida") reportMock.mockRejectedValueOnce(new Error("corte sintético"));
  else reportMock.mockResolvedValueOnce({ error: "Error genérico sintético." });
  await submit(form);
  const first = reportMock.mock.calls[0][2];
  const fields = [...first.entries()];
  vi.mocked(Date.now).mockReturnValue(now + 15 * 60_000);
  await submit(form);
  expect(screen.queryByRole("link", { name: /preparar de nuevo/i })).not.toBeInTheDocument();
  if (cause === "respuesta perdida") {
    expect(screen.getByRole("button", { name: "Reintentar el mismo envío" })).toBeEnabled();
  }
  expect(reportMock).toHaveBeenCalledTimes(2);
  const retry = reportMock.mock.calls[1][2];
  expect([...retry.entries()]).toEqual(fields);
  expect(retry.get("proof")).toBe(file);
  for (const key of ["preparation", "request_id", "report_id"]) {
    expect(retry.get(key)).toEqual(expect.any(String));
  }
  expect(io.storage).not.toHaveBeenCalled();
  expect(io.rpc).not.toHaveBeenCalled();
});
