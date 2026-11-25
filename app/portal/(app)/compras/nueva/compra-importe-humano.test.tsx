import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SupplierView, PrealertaActionState } from "@/lib/studio/prealertas/types";
import { parseCompraImporteHumano } from "@/lib/shared/compra-importe-humano";
const h = vi.hoisted(() => ({ action: vi.fn(), writes: [] as Array<number | null>, raw: [] as Array<FormData> }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("../../proveedores/actions", () => ({ createSupplierAction: async () => ({}), createPrealertaAction: (...args: unknown[]) => h.action(...args), updatePrealertaDetalleAction: (...args: unknown[]) => h.action(...args) }));
import { NewPurchaseForm } from "./NewPurchaseForm";
import { PurchaseStepDetalle } from "./PurchaseStepDetalle";
const supplier = { id: "sup", supplierSeq: 1, name: "Proveedor sintetico", wechat: null, city: null, contact: null, notes: null, orderCount: 0, nextCode: "DTD-DEMO-1-1" } satisfies SupplierView;
beforeEach(() => {
  h.writes = []; h.raw = []; h.action.mockReset();
  h.action.mockImplementation(async (_: PrealertaActionState, fd: FormData): Promise<PrealertaActionState> => {
    h.raw.push(fd);
    const parsed = parseCompraImporteHumano(fd.get("estValueUsd"));
    if (!parsed.ok) return { fieldErrors: { estValueUsd: parsed.error } };
    h.writes.push(parsed.value);
    return { error: "Respuesta sintetica: conserva el borrador" };
  });
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ available: false })));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
for (const route of ["largo", "detalle"] as const) {
  for (const gesture of ["teclear", "pegar"] as const) {
    describe(`${route} ${gesture}`, () => {
      it.each([["12,50", 12.5], ["12.50", 12.5], ["0", 0], ["", null], ["9999999999,99", 9999999999.99], ["1.234,50", undefined], ["1,234.50", undefined], ["12e2", undefined], ["12.501", undefined], ["10000000000", undefined]] as const)("conserva literal %s y valida antes de escribir", async (literal, value) => {
        const user = userEvent.setup();
        if (route === "largo") render(<NewPurchaseForm suppliers={[supplier]} addons={[]} preselected={supplier} />);
        else render(<PurchaseStepDetalle code="DTD-DEMO-1-1" modo="suelto" guardado={{ description: "Descripcion guardada", boxes: 3, estValueUsd: 42, trackingCn: "CN-GUARDADO" }} />);
        const field = screen.getByLabelText(/Valor estimado USD/);
        const description = screen.getByLabelText(/Descripci.n de la compra/);
        if (route === "largo") await user.type(description, "Descripcion guardada");
        await user.clear(field);
        if (literal) { if (gesture === "teclear") await user.type(field, literal); else { await user.click(field); await user.paste(literal); } }
        expect(field).toHaveValue(literal);
        await user.click(screen.getByRole("button", { name: route === "largo" ? "Registrar compra" : "Guardar el detalle" }));
        await waitFor(() => expect(h.raw).toHaveLength(1));
        expect(h.raw[0].get("estValueUsd")).toBe(literal);
        expect(field).toHaveValue(literal); expect(description).toHaveValue("Descripcion guardada");
        if (value === undefined) {
          expect(h.writes).toEqual([]);
          await waitFor(() => expect(field).toHaveAttribute("aria-invalid", "true"));
          expect(field).toHaveAccessibleDescription();
          expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
        } else expect(h.writes).toEqual([value]);
      });
    });
  }
}

it.each(["largo", "detalle"] as const)("lee agregado asociado y conserva literal en %s", async route => {
  const precise = parseCompraImporteHumano("12e2");
  if (precise.ok) throw new Error("El literal debe ser invalido");
  h.action.mockResolvedValue({ fieldErrors: { ...(route === "largo" ? { description: "Describe que viene en la compra." } : {}), boxes: "Indica la cantidad de cajas (mínimo 1).", estValueUsd: precise.error } });
  if (route === "largo") render(<NewPurchaseForm suppliers={[supplier]} addons={[]} preselected={supplier} />);
  else render(<PurchaseStepDetalle code="DTD-DEMO-1-1" modo="suelto" />);
  const amount = screen.getByLabelText(/Valor estimado USD/);
  fireEvent.change(amount, { target: { value: "12e2" } });
  fireEvent.change(screen.getByLabelText(route === "largo" ? /^Cajas$/ : /Total de cajas/), { target: { value: "0" } });
  // El DTO invalido puede llegar directo a la action; se verifica la lectura de su respuesta completa.
  fireEvent.submit(amount.closest("form")!);
  await waitFor(() => expect(amount).toHaveAccessibleDescription(precise.error));
  expect(amount).toHaveValue("12e2"); expect(amount).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByText("Indica la cantidad de cajas (mínimo 1).")).toBeVisible();
  if (route === "largo") expect(screen.getByText("Describe que viene en la compra.")).toBeVisible();
  expect(h.writes).toEqual([]);
});
