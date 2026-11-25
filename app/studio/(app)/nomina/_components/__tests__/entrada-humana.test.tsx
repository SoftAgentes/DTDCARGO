import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { it, expect, vi } from "vitest";
import { Field } from "../form-bits";
import { PrestamoDrawer } from "../PrestamoDrawer";
const m=vi.hoisted(()=>({action:vi.fn(async(_prev:unknown,_fd:FormData)=>{void _prev;void _fd;return {fieldErrors:{principal_usd:"Revisa el monto."}};})}));
vi.mock("../../actions",()=>({createLoanAction:m.action,savePayrollRulesAction:m.action}));
vi.mock("@/lib/i18n",()=>({useT:()=> (k:string)=>k}));
it("el drawer real conserva literal y error accesible al enviar",async()=>{
 render(<PrestamoDrawer employees={[{id:"e",full_name:"Prueba",employee_code:"E-1",status:"activo"}]} onClose={()=>{}}/>);
 const input=screen.getByLabelText(/^Monto del/);
 expect(input).toHaveAttribute("type","text");
 fireEvent.change(input,{target:{value:"12,50"}});expect(input).toHaveValue("12,50");
 fireEvent.submit(input.closest("form")!);
 await waitFor(()=>expect(m.action).toHaveBeenCalled());
 expect(m.action.mock.calls[0]?.[1].get("principal_usd")).toBe("12,50");
 expect(input).toHaveValue("12,50");
 await waitFor(()=>expect(input).toHaveAttribute("aria-invalid","true"));
 expect(input).toHaveAccessibleDescription(/sin miles.*Revisa el monto/);
});
it("SSR conserva identidad y relaciones de ayuda/error",()=>{
 const html=renderToStaticMarkup(<Field label="Monto" error="Revisa el monto."><input id="monto" name="amount_usd" type="text" inputMode="decimal" defaultValue="12,50"/></Field>);
 expect(html).toContain('id="monto"');expect(html).toContain('value="12,50"');expect(html).toContain('aria-invalid="true"');expect(html).toContain('aria-describedby=');
});

import { ReglasDrawer } from "../ReglasDrawer";
it("reglas reales mantienen literal, recargo superior100 y dias enteros",()=>{
 const {container}=render(<ReglasDrawer rules={null} ampliada={true} onClose={()=>{}}/>);
 const recargo=container.querySelector<HTMLInputElement>('input[name="overtime_pct"]')!;
 expect(recargo.type).toBe("text");expect(recargo).not.toHaveAttribute("max","100");
 fireEvent.change(recargo,{target:{value:"150,50"}});expect(recargo.value).toBe("150,50");
 const opcional=container.querySelector<HTMLInputElement>('input[name="sso_patronal_pct"]')!;
 expect(opcional.type).toBe("text");expect(opcional.value).toBe("");
 expect(container.querySelector('input[name="utilidades_days"]')).toHaveAttribute("type","number");
});
