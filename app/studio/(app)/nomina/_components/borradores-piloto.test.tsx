import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Position } from "@/lib/studio/nomina/position-types";
import type { NominaActionState } from "@/lib/studio/nomina/employee-types";
import { createHolidayAction, createPositionAction, updatePositionAction, softDeletePositionAction } from "../actions";
import { FeriadoDrawer } from "./FeriadoDrawer";
import { PuestoDrawer } from "./PuestoDrawer";
vi.mock("../actions", () => ({ createHolidayAction: vi.fn(), createPositionAction: vi.fn(), updatePositionAction: vi.fn(), softDeletePositionAction: vi.fn() }));
const position: Position = {id:"puesto-ficticio",tenant_id:"tenant-ficticio",slug:"puesto-ficticio",title:"Puesto ficticio",area:"Operaciones",rbac_role:null,triggers:null,responsibilities:null,skills:null,kpi:null,owner_note:null,governance_note:null,sort_order:0,active:true,created_by:null,created_at:"2026-11-01",updated_at:"2026-11-01",deleted_at:null};
type Mode = "Feriado" | "Puesto nuevo" | "Puesto edición";
const modes: Mode[] = ["Feriado", "Puesto nuevo", "Puesto edición"];
const closeSpy = vi.fn();
function Fixture({mode}: {mode:Mode}) {
  const [open,setOpen]=useState(false);
  const close=()=>{closeSpy();setOpen(false);};
  return <><button type="button" onClick={()=>setOpen(true)}>Abrir piloto</button>{open && (mode==="Feriado" ? <FeriadoDrawer onClose={close}/> : <PuestoDrawer position={mode==="Puesto edición"?position:null} onClose={close}/>)}</>;
}
beforeEach(()=>{vi.resetAllMocks();});afterEach(cleanup);
// Igual al arnés existente de ConfirmDialog: jsdom no calcula visibilidad de layout.
const offsetParent = Object.getOwnPropertyDescriptor(HTMLElement.prototype,"offsetParent");
beforeAll(()=>Object.defineProperty(HTMLElement.prototype,"offsetParent",{configurable:true,get:()=>document.body}));
afterAll(()=>{if(offsetParent)Object.defineProperty(HTMLElement.prototype,"offsetParent",offsetParent);});
async function start(mode:Mode) {
  const user=userEvent.setup();render(<Fixture mode={mode}/>);const trigger=screen.getByRole("button",{name:"Abrir piloto"});await user.click(trigger);
  const form=document.querySelector<HTMLFormElement>("form")!;
  const field=form.querySelector<HTMLInputElement>(mode==="Feriado"?'input[name=label]':'input[name=title]')!;
  return {user,trigger,form,field};
}
function actionFor(mode:Mode) {return mode==="Feriado"?vi.mocked(createHolidayAction):mode==="Puesto nuevo"?vi.mocked(createPositionAction):vi.mocked(updatePositionAction);}
async function exit(user:ReturnType<typeof userEvent.setup>,method:string) {
  const drawer=screen.getAllByRole("dialog")[0];
  if(method==="Escape")await user.keyboard("{Escape}");
  else if(method==="velo")fireEvent.click(drawer.parentElement!);
  else await user.click(within(drawer).getByRole("button",{name:method}));
}
const confirm=()=>screen.getByRole("dialog",{name:"Descartar cambios sin guardar"});
describe.each(modes)("F11 · %s", mode=>{
  it.each(["Cancelar","Escape","Cerrar","velo"])("intacto sale por %s sin aviso ni acciones",async method=>{
    const {user,trigger}=await start(mode);await exit(user,method);
    expect(screen.queryByRole("dialog")).toBeNull();expect(closeSpy).toHaveBeenCalledTimes(1);expect(trigger).toHaveFocus();expect(actionFor(mode)).not.toHaveBeenCalled();
  });
  it.each(["Cancelar","Escape","Cerrar","velo"])("editar pide confirmar al salir por %s; seguir conserva borrador y foco",async method=>{
    const {user,field}=await start(mode);await user.clear(field);await user.type(field,"Cambio ficticio");
    const focusTarget=method==="Cancelar"||method==="Cerrar"?screen.getByRole("button",{name:method}):field;
    await exit(user,method);
    expect(confirm()).toHaveAccessibleDescription(/se perderán/);expect(closeSpy).not.toHaveBeenCalled();expect(screen.getByRole("button",{name:"Seguir editando"})).toHaveFocus();
    await user.click(screen.getByRole("button",{name:"Seguir editando"}));expect(screen.queryByRole("dialog",{name:"Descartar cambios sin guardar"})).toBeNull();expect(field).toHaveValue("Cambio ficticio");
    // El diálogo canónico restaura el control que solicitó el cierre.
    expect(focusTarget).toHaveFocus();
    expect(actionFor(mode)).not.toHaveBeenCalled();
  });
  it("editar y revertir no pregunta; espacios exteriores no cambian el dato efectivo",async()=>{
    const {user,field}=await start(mode);const initial=field.value;await user.clear(field);await user.type(field,"Temporal");await user.clear(field);if(initial)await user.type(field,"  "+initial+"  ");else await user.type(field,"   ");await exit(user,"Cancelar");expect(screen.queryByRole("dialog")).toBeNull();expect(closeSpy).toHaveBeenCalledTimes(1);
  });
  it("descartar con doble clic sale una sola vez y no ejecuta acciones",async()=>{
    const {user,field,trigger}=await start(mode);await user.type(field," Cambio");await exit(user,"Cancelar");await user.dblClick(screen.getByRole("button",{name:"Descartar cambios"}));expect(screen.queryByRole("dialog")).toBeNull();expect(closeSpy).toHaveBeenCalledTimes(1);expect(trigger).toHaveFocus();expect(actionFor(mode)).not.toHaveBeenCalled();
  });
  it("fallo conserva valores y guarda; reintento exitoso cierra sin segundo aviso",async()=>{
    const action=actionFor(mode);let resolve!: (value:NominaActionState)=>void;
    action.mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));
    const {user,field,form,trigger}=await start(mode);await user.clear(field);await user.type(field,"Cambio válido");
    if(mode==="Feriado")await user.type(screen.getByLabelText(/Fecha/,{selector:"input[type=text]"}),"25122026");
    else {const area=form.querySelector<HTMLInputElement>('[name=area]')!;await user.clear(area);await user.type(area,"Operaciones");}
    await user.click(document.querySelector<HTMLButtonElement>(`button[type="submit"][form="${form.id}"]`)!);await waitFor(()=>expect(screen.getByRole("button",{name:"Cancelar"})).toBeDisabled());await user.keyboard("{Escape}");expect(screen.getAllByRole("dialog")).toHaveLength(1);
    const sent=action.mock.calls[0].at(-1) as FormData;
    expect(sent.get(mode==="Feriado"?"label":"title")).toBe("Cambio válido");
    if(mode==="Feriado")expect(sent.get("holiday_date")).toBe("2026-12-25");
    else {expect(sent.get("slug")).toBe(mode==="Puesto edición"?position.slug:"");expect(sent.get("active")).toBe("on");}
    await act(async()=>resolve({error:"Error ficticio de guardado"}));expect(await screen.findByText("Error ficticio de guardado")).toBeVisible();expect(field).toHaveValue("Cambio válido");
    await exit(user,"Cancelar");expect(confirm()).toBeVisible();await user.click(screen.getByRole("button",{name:"Seguir editando"}));
    action.mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));await user.click(document.querySelector<HTMLButtonElement>(`button[type="submit"][form="${form.id}"]`)!);await act(async()=>resolve({ok:true}));await waitFor(()=>expect(screen.queryByRole("dialog")).toBeNull());expect(closeSpy).toHaveBeenCalledTimes(1);expect(trigger).toHaveFocus();expect(action).toHaveBeenCalledTimes(2);
  });
  it("el aviso mantiene Tab en la capa superior y Escape solo sigue editando",async()=>{
    const {user,field}=await start(mode);await user.type(field," Cambio");await user.keyboard("{Escape}");
    const safe=screen.getByRole("button",{name:"Seguir editando"});const discard=screen.getByRole("button",{name:"Descartar cambios"});
    await user.tab();expect(discard).toHaveFocus();await user.tab();expect(safe).toHaveFocus();
    await user.keyboard("{Escape}");expect(screen.getAllByRole("dialog")).toHaveLength(1);expect(field).toHaveFocus();expect(closeSpy).not.toHaveBeenCalled();
  });
});
it("Feriado detecta entrada parcial visible aunque ISO oculto esté vacío; borrar revierte",async()=>{
  const {user}=await start("Feriado");const date=screen.getByLabelText(/Fecha/,{selector:"input[type=text]"});await user.type(date,"25");expect(document.querySelector('input[name=holiday_date]')).toHaveValue("");
  await user.keyboard("{Escape}");expect(confirm()).toBeVisible();await user.click(screen.getByRole("button",{name:"Seguir editando"}));expect(date).toHaveValue("25");expect(date).toHaveFocus();
  await user.clear(date);await exit(user,"Cancelar");expect(screen.queryByRole("dialog")).toBeNull();expect(createHolidayAction).not.toHaveBeenCalled();
});
it("Puesto detecta y revierte checkbox y rol sin alterar slug",async()=>{
 const {user,form}=await start("Puesto edición");const checkbox=screen.getByRole("checkbox",{name:"Puesto activo"});await user.click(checkbox);await exit(user,"Cancelar");expect(confirm()).toBeVisible();await user.click(screen.getByRole("button",{name:"Seguir editando"}));await user.click(checkbox);
 const role=form.querySelector<HTMLSelectElement>('[name=rbac_role]')!;await user.selectOptions(role,"commercial");await exit(user,"Cancelar");expect(confirm()).toBeVisible();await user.click(screen.getByRole("button",{name:"Seguir editando"}));await user.selectOptions(role,"");expect(form.querySelector('[name=slug]')).toHaveValue(position.slug);await exit(user,"Cancelar");expect(closeSpy).toHaveBeenCalledTimes(1);
});
it("Feriado detecta alcance y su reversión",async()=>{
 const {user}=await start("Feriado");const scope=screen.getByLabelText("Alcance");await user.selectOptions(scope,"empresa");await exit(user,"Cancelar");expect(confirm()).toBeVisible();await user.click(screen.getByRole("button",{name:"Seguir editando"}));await user.selectOptions(scope,"nacional");await exit(user,"Cancelar");expect(closeSpy).toHaveBeenCalledTimes(1);
});
