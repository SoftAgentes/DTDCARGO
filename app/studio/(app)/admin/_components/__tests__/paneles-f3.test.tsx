import {act,cleanup,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {afterEach,beforeEach,describe,it,expect,vi} from "vitest";
import {LocaleProvider} from "@/lib/i18n";
import {PanelAdminReal,paneles} from "@/scripts/fixtures/admin-paneles";
const m=vi.hoisted(()=>({calls:[] as unknown[][],resolve:null as null|((value:Record<string,unknown>)=>void),close:vi.fn(),saved:vi.fn(),action:vi.fn()}));
vi.mock("next/navigation",()=>({useRouter:()=>({refresh:vi.fn(),push:vi.fn()}),usePathname:()=>"/studio/admin",useSearchParams:()=>new URLSearchParams()}));
vi.mock("@/app/studio/_components/ui/ToastProvider",()=>({useToast:()=>({success:vi.fn(),error:vi.fn(),warning:vi.fn()})}));
vi.mock("../../company-actions",()=>({saveBankAccountAction:m.action,deleteBankAccountAction:m.action,saveOfficeAction:m.action,deleteOfficeAction:m.action}));
vi.mock("../../calendar-actions",()=>({saveCalendarEventAction:m.action,deleteCalendarEventAction:m.action}));
vi.mock("../../api-integration-actions",()=>({saveWebhookAction:m.action,deleteWebhookAction:m.action}));
vi.mock("../../carrier-actions",()=>({saveTariffAction:m.action,bulkUpdateTariffPricesAction:m.action}));
vi.mock("../../calculator-actions",()=>({createCityAction:m.action,updateCityAction:m.action,deleteCityAction:m.action}));
vi.mock("../../agentes/actions",()=>({installSkillAction:m.action}));
vi.mock("../../rutas/actions",()=>({createCityAction:m.action,updateCityAction:m.action,softDeleteCityAction:m.action,createRouteAction:m.action,updateRouteAction:m.action,softDeleteRouteAction:m.action}));
beforeEach(()=>{m.calls=[];m.resolve=null;m.close.mockReset();m.saved.mockReset();m.action.mockImplementation((...args:unknown[])=>{m.calls.push(args);return new Promise<Record<string,unknown>>(resolve=>{m.resolve=resolve;});});});
afterEach(cleanup);
const sizes=["sm","md","sm","md","lg","md","md","md","md","lg"];
function open(kind:typeof paneles[number],editar=true){render(<LocaleProvider locale="es-VE" region="ve"><PanelAdminReal kind={kind} editar={editar} onClose={m.close} onSaved={m.saved}/></LocaleProvider>);return screen.getByRole("dialog");}
function preparar(panel:HTMLElement,kind:string){if(kind==="Lote")fireEvent.change(panel.querySelector('input[id="bulk-cost"]')!,{target:{value:"20,50"}});}
describe.each(paneles)("Admin F3 %s",kind=>{
 it("usa tamano por contenido y submit HTML asociado",()=>{const p=open(kind);const form=p.querySelector("form")!;const boton=p.querySelector<HTMLButtonElement>('footer button[type="submit"]')!;expect(p.style.width).toBe(`min(var(--panel-${sizes[paneles.indexOf(kind)]}), 96vw)`);expect(boton).toBeTruthy();expect(boton.form).toBe(form);expect(form.id).not.toBe("");});
 it("conserva submitter, payload, pending y error real",async()=>{
  const p=open(kind);preparar(p,kind);const form=p.querySelector("form")!;const boton=p.querySelector<HTMLButtonElement>('footer button[type="submit"]')!;
  expect(boton).not.toBeDisabled();boton.name="origen";boton.value="pie";const antes=Array.from(new FormData(form,boton).entries());
  fireEvent(form,new SubmitEvent("submit",{bubbles:true,cancelable:true,submitter:boton}));
  await waitFor(()=>expect(m.calls).toHaveLength(1));const payload=m.calls[0].find(a=>a instanceof FormData) as FormData;
  expect(Array.from(payload.entries())).toEqual(antes);expect(payload.get("origen")).toBe("pie");
  expect(boton).toBeDisabled();expect(within(p).getByRole("button",{name:"Cancelar"})).toBeDisabled();
  await act(async()=>m.resolve!({error:"Error ficticio conservado"}));
  expect(m.close).not.toHaveBeenCalled();expect(p).toHaveTextContent("Error ficticio conservado");expect(boton).not.toBeDisabled();expect(Array.from(new FormData(form,boton).entries())).toEqual(antes);
 });
 it("crear mantiene asociacion y cancelar no envia",()=>{const p=open(kind,false);const form=p.querySelector("form")!;expect(p.querySelector<HTMLButtonElement>('footer button[type="submit"]')!.form).toBe(form);fireEvent.click(within(p).getByRole("button",{name:"Cancelar"}));expect(m.close).toHaveBeenCalledTimes(1);expect(m.calls).toEqual([]);});
 it("conserva envio implicito y cierre exitoso",async()=>{
  const p=open(kind);preparar(p,kind);const form=p.querySelector("form")!;fireEvent(form,new SubmitEvent("submit",{bubbles:true,cancelable:true}));
  await waitFor(()=>expect(m.calls).toHaveLength(1));await act(async()=>m.resolve!({ok:true,updated:12}));await waitFor(()=>expect(m.close).toHaveBeenCalled());
 });
});
it("distingue confirmaciones de ambos CityDrawer",()=>{
 let p=open("CiudadCalculadora");fireEvent.click(within(p).getByRole("button",{name:"Eliminar"}));expect(within(p).getByRole("button",{name:/eliminar/})).toBeTruthy();cleanup();
 p=open("CiudadRutas");fireEvent.click(within(p).getByRole("button",{name:"Desactivar"}));expect(screen.getByRole("dialog",{name:"Desactivar ciudad"})).toBeTruthy();expect(m.calls).toEqual([]);
});
