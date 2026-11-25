import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ToastProvider } from "@/app/studio/_components/ui/ToastProvider";
import { computeCapacity, type DispatchOrderRow } from "@/lib/studio/dispatch-types";
import type { AvailableDriver, AvailableTruck } from "@/lib/studio/dispatch-mobile-queries";
const actions = vi.hoisted(() => ({ advance:vi.fn(),reassign:vi.fn(),split:vi.fn() }));
vi.mock("../actions",()=>({advanceOdAction:actions.advance,reassignOdAction:actions.reassign,splitPackageP2Action:actions.split,signOutAction:vi.fn()}));
vi.mock("../../modos/actions",()=>({switchModeAction:vi.fn()}));
vi.mock("@/lib/studio/hooks/use-realtime-refresh",()=>({useRealtimeRefresh:()=>({status:"connected"})}));
vi.mock("@/app/m/_components/SettingsMenu",()=>({SettingsMenu:()=>null,useThemeMode:()=>({theme:"light",toggle:vi.fn()})}));
vi.mock("./SplitQueueRetryRunner",()=>({SplitQueueRetryRunner:()=>null}));
import { BodegueroClient } from "./BodegueroClient";
afterEach(()=>{cleanup();vi.clearAllMocks();});
function fixture(kg:number,cbm=1,capacityKg:number|null=10,capacityCbm:number|null=2):DispatchOrderRow {
  return {
    id:"od-ficticia",tenant_id:"tenant-ficticio",order_code:"OD-00123",status:"cargando",hub:"valencia",
    route_id:null,truck_id:"truck-demo",driver_id:"driver-demo",capacity_kg_snapshot:capacityKg,capacity_cbm_snapshot:capacityCbm,
    total_kg:kg,total_cbm:cbm,package_count:1,cities_ordered:["Ciudad ficticia"],created_at:"2026-01-01",updated_at:"2026-01-01",
    departed_at:null,completed_at:null,closed_at:null,cancelled_at:null,reassigned_at:null,progress_pct:0,current_city:null,
    cancel_reason:null,parent_od_id:null,created_by:null,updated_by:null,cancelled_by:null,
    route:null,truck:{id:"truck-demo",plate:"DEMO-00123",brand:null},driver:{id:"driver-demo",name:"Chofer ficticio",rating:4.5},
    packages:[{od_id:"od-ficticia",package_kind:"warehouse_receipt_ve",package_id:"package-demo",markbox:"00123",
      client_name:"Cliente ficticio",city:"Ciudad ficticia",pay:"pagado",description:null,boxes_total:1,boxes_shipped:1,
      weight_kg:kg,cbm,hs_code:null,aes_code:null,split_reason:null,split_reason_text:null,added_at:"2026-01-01"}],
  } satisfies DispatchOrderRow;
}
const driver={id:"driver-demo",name:"Chofer ficticio",phone:null,hub_code:"VE",rating:4.5} satisfies AvailableDriver;
function montar(od:DispatchOrderRow) {
  const truck={id:"truck-demo",plate:"DEMO-00123",brand:null,vehicle_type:null,capacity_kg:od.capacity_kg_snapshot,
    capacity_cbm:od.capacity_cbm_snapshot,driver_id:"driver-demo",status:"disponible",hub_code:"VE"} satisfies AvailableTruck;
  const copy=structuredClone(od);
  const view=render(<ToastProvider><BodegueroClient operario={{operario_id:"operario-ficticio",displayName:"Operario ficticio",firstName:"Demo",initials:"DM",role:"bodeguero",roles:["bodeguero"]}}
    ods={[od]} tenantId="tenant-ficticio" availableTrucks={[truck]} availableDrivers={[driver]} showWarehouseLocation={false}/></ToastProvider>);
  return {...view,copy};
}
function abrir(){fireEvent.click(screen.getByText("OD-00123"));}
function barra(label:string){return screen.getByText(label,{exact:true}).parentElement!.parentElement!;}
describe("Bodeguero real: pesos y capacidad humana",()=>{
  it.each([[0.49,"0,49"],[1234.5,"1.234,5"],[0,"0"],[10.004,"10,004"]] as const)("lista y detalle conservan %s kg",(kg,texto)=>{
    const od=fixture(kg);const {container,copy}=montar(od);
    expect(screen.getByText(`${texto} kg`)).toBeTruthy();
    abrir();expect(screen.getByText(`${texto} kg`)).toBeTruthy();
    expect(container.textContent).not.toContain("1,234.5 kg");expect(od).toEqual(copy);
    expect(actions.advance).not.toHaveBeenCalled();expect(actions.reassign).not.toHaveBeenCalled();
  });
  it.each([
    [10,1,"10/10 kg · 100%","1/2 m³ · 50%",false],
    [10.004,1,"10,004/10 kg · 100,04%","1/2 m³ · 50%",true],
    [10.00001,1,"10,00001/10 kg · >100%","1/2 m³ · 50%",true],
    [9.99999,1,"9,99999/10 kg · <100%","1/2 m³ · 50%",false],
    [0.49,2.00008,"0,49/10 kg · 4,9%","2,00008/2 m³ · >100%",true],
  ] as const)("barra y aviso coinciden con capacidad %s kg/%s m³",(kg,cbm,peso,volumen,exceso)=>{
    const od=fixture(kg,cbm);const {copy}=montar(od);abrir();
    const cap=computeCapacity(od.packages,{capacity_kg:10,capacity_cbm:2});
    expect(cap.overflow).toBe(exceso);
    expect(barra("Peso")).toHaveTextContent(peso);
    expect(barra("Volumen")).toHaveTextContent(volumen);
    const relleno=barra("Peso").lastElementChild!.firstElementChild as HTMLElement;
    expect(relleno.style.width).toBe(`${Math.min(100,Math.max(0,cap.kg_pct))}%`);
    expect(relleno.style.background).toBe(cap.kg_pct>100?"var(--danger)":cap.kg_pct>90?"var(--warning)":"var(--success)");
    fireEvent.click(screen.getByRole("button",{name:"Reasignar camión / chofer"}));
    const warning=screen.queryByText(/Capacidad insuficiente/);
    if(exceso){
      expect(warning).not.toBeNull();
      const pesoPct=peso.split(" · ")[1];const volumenPct=volumen.split(" · ")[1];
      expect(warning).toHaveTextContent(`${pesoPct} peso · ${volumenPct} volumen.`);
    }else expect(warning).toBeNull();
    expect(screen.getByLabelText("Chofer")).toHaveValue("driver-demo");
    expect(screen.getByRole("option",{name:"Chofer ficticio · VE · 4.5★"})).toHaveValue("driver-demo");
    expect(od).toEqual(copy);expect(actions.reassign).not.toHaveBeenCalled();
  });
  it("miles y fracciones proporcionales conservan los cálculos",()=>{
    const od=fixture(2469,2,2000,4);od.packages[0].boxes_total=2;od.packages[0].boxes_shipped=1;
    montar(od);abrir();
    const usage=computeCapacity(od.packages,{capacity_kg:2000,capacity_cbm:4});
    expect(usage).toMatchObject({kg_used:1234.5,cbm_used:1,cbm_pct:25,overflow:false});
    expect(usage.kg_pct).toBe((1234.5/2000)*100);
    expect(barra("Peso")).toHaveTextContent("1.234,5/2.000 kg · 61,72%");
    expect(barra("Volumen")).toHaveTextContent("1/4 m³ · 25%");
  });
  it.each([null,0])("snapshot %s mantiene barras ausentes",capacity=>{
    montar(fixture(0.49,1,capacity,capacity));abrir();
    expect(screen.queryByText("Peso",{exact:true})).toBeNull();
    expect(screen.getByText("0,49 kg")).toBeTruthy();
  });
});
