/** SDD-0687 §4.2: literal real en SSR/hidratación y acción sintética. */
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { validatePaymentReportInput } from "@/lib/portal/payment-report-types";

const mock = vi.hoisted(() => ({ action: vi.fn() }));
vi.mock("@/app/portal/(app)/facturas/[code]/reportar/actions", () => ({ reportPaymentAction: mock.action }));
import { PaymentReportForm } from "@/app/portal/(app)/facturas/[code]/reportar/PaymentReportForm";

let root: Root;
const CODE = "FAC-SINTETICA-0687";
const raw = (data: FormData) => ({ amount: data.get("amount"), method: data.get("method"), paidAt: data.get("paid_at"), note: data.get("note") });
const validate = (data: FormData) => validatePaymentReportInput(raw(data), { kind: "new", businessDay: "2026-11-25" });

async function hydrate() {
  const ui = <PaymentReportForm invoiceCode={CODE} currency="USD" todayIso="2026-11-25" />;
  const container = document.createElement("div");
  container.innerHTML = renderToString(ui);
  document.body.append(container);
  await act(async () => { root = hydrateRoot(container, ui); });
  return userEvent.setup();
}

async function fields(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(screen.getByLabelText(/cómo pagaste/i), "transferencia");
  fireEvent.change(screen.getByLabelText(/fecha del pago/i), { target: { value: "2026-11-24" } });
  const proof = screen.getByLabelText(/^comprobante$/i) as HTMLInputElement;
  const nativeFiles = proof.files!;
  const file = new File(["comprobante ficticio"], "prueba-0687.png", { type: "image/png" });
  await user.upload(proof, file);
  // jsdom29 no ofrece DataTransfer: completa su FileList nativo como el focal
  // existente. No sustituye FormData ni la lectura del archivo por el formulario.
  const impl = (value: object) => Object.getOwnPropertySymbols(value).find(key => key.description === "impl");
  const listKey = impl(nativeFiles), fileKey = impl(file);
  if (!listKey || !fileKey) throw new Error("Revisar fixture FileList nativo de jsdom");
  (Reflect.get(nativeFiles, listKey) as unknown[]).push(Reflect.get(file, fileKey));
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files")!.set!.call(proof, nativeFiles);
  await user.type(screen.getByLabelText(/^nota/i), "Referencia sintética");
  expect(new FormData(proof.form!).get("proof")).toBe(file);
  return file;
}

beforeEach(() => mock.action.mockReset());
afterEach(async () => { if (root) await act(async () => root.unmount()); cleanup(); document.body.replaceChildren(); });

describe.each(["teclas", "pegado"] as const)("Monto literal por %s", gesture => {
  const cases = [
    ["12.50", 12.5], ["12,50", 12.5], ["0,50", 0.5], ["9999999,99", 9999999.99],
    ["12e2", null], ["1.234,50", null], ["1,234.50", null], ["1.234.567", null],
    ["1,234,567", null], ["1.234", null], ["12,500", null], ["12.345", null],
    ["", null], ["0", null], ["-0,50", null], ["10000000", null], ["12,", null],
  ] as const;
  it.each(cases)("%s conserva texto y valida a %s", async (literal, amount) => {
    const user = await hydrate();
    const file = await fields(user);
    const input = screen.getByLabelText(/monto pagado/i) as HTMLInputElement;
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveAttribute("inputmode", "decimal");
    expect(input).toHaveAttribute("placeholder", "0,00");
    await user.click(input);
    if (gesture === "teclas" && literal) await user.type(input, literal);
    else if (gesture === "pegado") await user.paste(literal);
    expect(input.value).toBe(literal);
    expect(new FormData(input.form!).get("amount")).toBe(literal);
    mock.action.mockResolvedValue({ error: "Respuesta sintética; no se registró un pago." });
    await user.click(screen.getByRole("button", { name: "Reportar pago" }));
    if (amount === null) {
      expect(mock.action).not.toHaveBeenCalled();
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAccessibleDescription(/Sin separadores de miles/);
      expect(document.getElementById("amount-error")).toHaveTextContent(/.+/);
      await waitFor(() => expect(input).toHaveFocus());
      expect(input.value).toBe(literal);
    } else {
      await waitFor(() => expect(mock.action).toHaveBeenCalledTimes(1));
      const data = mock.action.mock.calls[0][2] as FormData;
      expect(data.get("amount")).toBe(literal);
      expect(data.get("proof")).toBe(file);
      expect(validate(data).input?.amount).toBe(amount);
    }
  });
});

it("error local se corrige sin borrar el literal ni pedir un envío inválido", async () => {
  const user = await hydrate(); await fields(user);
  const input = screen.getByLabelText(/monto pagado/i);
  await user.type(input, "12e2");
  await user.click(screen.getByRole("button", { name: "Reportar pago" }));
  expect(input).toHaveAttribute("aria-invalid", "true");
  await user.clear(input); await user.type(input, "12,50");
  expect(input).not.toHaveAttribute("aria-invalid");
  expect(input).toHaveValue("12,50"); expect(mock.action).not.toHaveBeenCalled();
});

it("incierto conserva FormData, literal, archivo e IDs en el mismo reintento", async () => {
  const user = await hydrate(); const file = await fields(user);
  const input = screen.getByLabelText(/monto pagado/i);
  await user.click(input); await user.paste("12,50");
  mock.action.mockRejectedValueOnce(new Error("Respuesta perdida sintética"));
  mock.action.mockImplementationOnce(async (_code, _state, data: FormData) => ({ ok: true, receipt: {
    requestId: data.get("request_id"), reportId: data.get("report_id"), status: "reportado", cancelled: false,
  } }));
  await user.click(screen.getByRole("button", { name: "Reportar pago" }));
  const retry = await screen.findByRole("button", { name: "Reintentar el mismo envío" });
  expect(input).toBeDisabled(); expect(input).toHaveValue("12,50");
  const first = mock.action.mock.calls[0][2] as FormData;
  expect(first.get("amount")).toBe("12,50"); expect(first.get("proof")).toBe(file);
  expect(validate(first).input?.amount).toBe(12.5);
  for (const id of ["request_id", "report_id"]) expect(first.get(id)).toMatch(/^[0-9a-f-]{36}$/);
  const before = [...first.entries()];
  await user.click(retry);
  await screen.findByText("Reporte registrado.");
  expect(mock.action).toHaveBeenCalledTimes(2);
  expect(mock.action.mock.calls[1][0]).toBe(CODE);
  expect(mock.action.mock.calls[1][2]).toBe(first);
  expect([...first.entries()]).toEqual(before);
});
