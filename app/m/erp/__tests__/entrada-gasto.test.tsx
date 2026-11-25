import { describe, expect, it, vi, afterEach } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { CampoNumeroGasto } from "../_components/CampoNumeroGasto";
import { extraerNumerosGasto, gastoNumerosValidos, leerNumeroGasto, textoNumeroPrecargado } from "../entrada-gasto";
import { validateExpenseInput } from "@/lib/studio/expense-types";

afterEach(cleanup);
describe("Gasto móvil: frontera humana y transporte", () => {
  it.each(["12.50", "12,50", "+12,50"])("conserva valor y entrega decimal canónico: %s", async raw => {
    const capture = vi.fn();
    function Formulario() {
      const [value,setValue] = useState("");
      return <form onSubmit={event => {event.preventDefault(); capture(new FormData(event.currentTarget));}}>
        <CampoNumeroGasto id="monto" name="amount" value={value} onChange={setValue}/><button>Capturar</button>
      </form>;
    }
    const {container} = render(<Formulario/>);
    const user=userEvent.setup();
    const input=container.querySelector<HTMLInputElement>("#monto")!;
    await user.type(input,raw);
    expect(input.value).toBe(raw);
    expect(container.textContent).toContain("12,50");
    await user.click(container.querySelector("button")!);
    const form=capture.mock.calls[0][0] as FormData;
    expect(Number(form.get("amount"))).toBe(12.5);
    expect(String(form.get("amount"))).not.toContain(",");
    form.set("currency","VES");form.set("fx_rate","36,50000001");
    const {fieldErrors,...numeros}=extraerNumerosGasto(form);
    expect(fieldErrors).toEqual({});
    const result=validateExpenseInput({...numeros,currency:"VES",category:"taxi",method:"cash"});
    expect(result.fieldErrors).toBeUndefined();
    expect(result.input).toMatchObject({amount:12.5,fx_rate:36.50000001});
  });
  it.each(["1.234,50","1,234.50","", "12,500", "1e2", "--1", "abc"])("rechaza sin perder texto %s", raw => {
    expect(leerNumeroGasto(raw,"amount").ok).toBe(false);
    const {container}=render(<CampoNumeroGasto id="monto" name="amount" value={raw} onChange={vi.fn()}/>);
    expect(container.querySelector<HTMLInputElement>("#monto")!.value).toBe(raw);
    expect(container.querySelector<HTMLInputElement>('[name="amount"]')!.value).toBe("");
  });
  it.each(["0","-0","-12,5"])("el dominio sigue exigiendo positivo %s", raw => {
    expect(gastoNumerosValidos(raw,"USD","")).toBe(false);
    const form=new FormData();form.set("amount",raw);form.set("currency","USD");
    const n=extraerNumerosGasto(form);
    expect(validateExpenseInput({...n,currency:"USD",category:"taxi",method:"cash"}).fieldErrors?.amount).toBeTruthy();
    expect(n.fx_rate).toBeUndefined();
  });
  it("precisión propia de tasa y precarga conservadas; USD omite tasa", () => {
    expect(textoNumeroPrecargado(1e-8)).toBe("0.00000001");
    expect(leerNumeroGasto(textoNumeroPrecargado(1e-8),"fx_rate").ok).toBe(true);
    expect(leerNumeroGasto("36,50000001","fx_rate").ok).toBe(true);
    expect(leerNumeroGasto("36,500000001","fx_rate").ok).toBe(false);
    expect(leerNumeroGasto("0,01","amount").ok).toBe(true);
    const {container,rerender}=render(<CampoNumeroGasto id="tasa" name="fx_rate" value="36.50000001" onChange={vi.fn()}/>);
    expect(container.querySelector<HTMLInputElement>('[name="fx_rate"]')!.value).toBe("36.50000001");
    rerender(<CampoNumeroGasto id="tasa" name="fx_rate" value="7.25" onChange={vi.fn()}/>);
    expect(container.querySelector<HTMLInputElement>("#tasa")!.value).toBe("7.25");
    const f=new FormData();f.set("amount","12,50");f.set("currency","USD");
    expect(extraerNumerosGasto(f)).toMatchObject({amount:12.5,fx_rate:undefined,fieldErrors:{}});
  });
  it("compara FormData nativo anterior y nuevo con coma", () => {
    const {container}=render(<form><input type="number" name="antes"/><input type="text" name="despues"/></form>);
    const inputs=container.querySelectorAll("input");
    fireEvent.change(inputs[0],{target:{value:"12,50"}});
    fireEvent.change(inputs[1],{target:{value:"12,50"}});
    const form=new FormData(container.querySelector("form")!);
    expect(form.get("antes")).toBe("");
    expect(form.get("despues")).toBe("12,50");
  });
});


describe("precarga decimal sin redondeo", () => {
  it.each([
    [null, ""], [undefined, ""], [0, "0"], [-0, "-0"],
    [NaN, "NaN"], [Infinity, "∞"], [-Infinity, "-∞"],
    [1e-8, "0.00000001"], [1.234567891, "1.234567891"],
    [1.005, "1.005"], [999999999999.99, "999999999999.99"],
    [123456789.12345678, "123456789.12345678"],
  ] as const)("%s se precarga como %s", (n, literal) => {
    expect(textoNumeroPrecargado(n)).toBe(literal);
    if (n != null && Number.isFinite(n)) expect(Number(literal)).toBe(n);
  });
  it.each([
    ["amount", 1.005, "1.005"],
    ["fx_rate", 1.234567891, "1.234567891"],
  ] as const)("heredado fuera de escala en %s queda visible e inválido", (campo, n, literal) => {
    const { container } = render(<CampoNumeroGasto id="heredado" name={campo}
      value={textoNumeroPrecargado(n)} onChange={vi.fn()}/>);
    const visible = container.querySelector<HTMLInputElement>("#heredado")!;
    expect(visible.value).toBe(literal);
    expect(visible.getAttribute("aria-invalid")).toBe("true");
    expect(visible.validationMessage).not.toBe("");
    expect(container.querySelector<HTMLInputElement>(`[name="${campo}"]`)!.value).toBe("");
    expect(leerNumeroGasto(literal, campo)).toMatchObject({ ok: false, motivo: "decimales" });
  });
  it("al corregir una precarga conserva el literal nuevo por teclas y pegado", async () => {
    function Formulario() {
      const [value, setValue] = useState(textoNumeroPrecargado(1.234567891));
      return <form><CampoNumeroGasto id="editar-tasa" name="fx_rate" value={value} onChange={setValue}/></form>;
    }
    const { container } = render(<Formulario/>);
    const user = userEvent.setup();
    const visible = container.querySelector<HTMLInputElement>("#editar-tasa")!;
    await user.clear(visible);
    await user.type(visible, "12,50000000");
    expect(visible.value).toBe("12,50000000");
    expect(Number(container.querySelector<HTMLInputElement>('[name="fx_rate"]')!.value)).toBe(12.5);
    await user.clear(visible);
    await user.paste("12.50000001");
    expect(visible.value).toBe("12.50000001");
    expect(container.querySelector<HTMLInputElement>('[name="fx_rate"]')!.value).toBe("12.50000001");
    const form = new FormData(container.querySelector("form")!);
    form.set("amount", "12.50"); form.set("currency", "VES");
    expect(extraerNumerosGasto(form)).toMatchObject({ amount: 12.5, fx_rate: 12.50000001, fieldErrors: {} });
  });
});
