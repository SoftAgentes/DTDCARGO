import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import { resumenMonetarioPantalla as resumen } from "@/lib/shared/resumen-monetario-pantalla";
import { KpiMonetario } from "./KpiMonetario";

afterEach(cleanup);
it("abre y cierra el desglose nativo del indicador y conserva cantidades originales", async () => {
  const user=userEvent.setup();
  render(<KpiMonetario label="Por cobrar" resumen={resumen([{amount:20,currency:"USD"},{amount:100,currency:"CNY",rate:10}])}/>);
  expect(screen.getByText("$30,00")).toBeTruthy();
  const control=screen.getByLabelText("Desglose por moneda de Por cobrar");
  await user.click(control);
  expect(control.closest("details")!.open).toBe(true);
  expect(screen.getByText("USD")).toBeTruthy();
  expect(screen.getByText("$20,00")).toBeTruthy();
  expect(screen.getByText("CNY")).toBeTruthy();
  expect(screen.getByText("100,00")).toBeTruthy();
  expect(screen.queryByText("100.00")).toBeNull();
  expect(screen.queryByText("$100,00")).toBeNull();
  await user.click(control);
  expect(control.closest("details")!.open).toBe(false);
});
it("no presenta subtotal parcial como total completo", () => {
  render(<KpiMonetario label="Vencido" status={{tono:"danger",texto:"Requiere cobro"}} resumen={resumen([{amount:20,currency:"USD"},{amount:100,currency:"CNY"}])}/>);
  expect(screen.getByText("Requiere cobro")).toBeTruthy();
  expect(screen.getByText("—")).toBeTruthy();
  expect(screen.getByText("Importe no disponible como total completo.")).toBeTruthy();
  expect(screen.getByText(/Subtotal parcial convertido a USD/).textContent).toContain("$20,00");
  expect(screen.getByText("1 documento sin tasa disponible.")).toBeTruthy();
});
it("sin tasa total no inventa un subtotal cero; sin filas sí muestra cero real", () => {
  const view=render(<KpiMonetario label="Por cobrar" resumen={resumen([{amount:100,currency:"CNY"}])}/>);
  expect(screen.queryByText(/Subtotal parcial/)).toBeNull();
  expect(screen.queryByText("$0,00")).toBeNull();
  view.rerender(<KpiMonetario label="Por cobrar" resumen={resumen([])}/>);
  expect(screen.getByText("$0,00")).toBeTruthy();
  expect(screen.getByText("Sin documentos en este indicador.")).toBeTruthy();
});
