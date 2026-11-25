import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CostingClient } from "./CostingClient";
import { costingTotals, marginByRoute, type CostingRow } from "@/lib/studio/costing/queries";
import { shipmentEconomics } from "@/lib/studio/costing/types";
import { buildForecast } from "@/lib/studio/costing/ui";
import type { Shipment } from "@/lib/studio/shipment-types";
vi.mock("next/navigation",()=>({useRouter:()=>({refresh:vi.fn()})}));
vi.mock("../actions",()=>({saveShipmentCosts:vi.fn(),createTemplate:vi.fn(),updateTemplate:vi.fn(),softDeleteTemplate:vi.fn()}));
afterEach(cleanup);
const rows:CostingRow[]=[{shipment:{id:"S",code:"FOCO-SINT",client_name:"Sintético",origin:"CN",destination:"VE",shipment_service:"consolidado_lcl"} as Shipment,costs:null,facturasSinTasa:0,eco:shipmentEconomics({revenueUsd:1234567.5,costs:{freight:123456789.5,customs:0,transport:0,handling:0,insurance:0,commission:0,other:0}})}];
function mount(){return render(<CostingClient rows={rows} totals={costingTotals(rows)} routes={marginByRoute(rows)} templates={[]} forecast={buildForecast([],[])} vesRate={36.45}/>);}
it.each(["header","ranking"])("retorna al disparador real del editor: %s",async source=>{
 mount();if(source==="ranking")fireEvent.click(screen.getByRole("tab",{name:"Ranking de embarques"}));
 const trigger=screen.getByRole("button",{name:source==="header"?"Editar costos":"Editar costos de FOCO-SINT"});trigger.focus();fireEvent.click(trigger);
 expect(await screen.findByRole("dialog")).toBeTruthy();
 // El disparador usa transición asíncrona; probar cierre cuando terminó su apertura.
 await waitFor(()=>expect((trigger as HTMLButtonElement).disabled).toBe(false));
 fireEvent.keyDown(document,{key:"Escape"});
 await waitFor(()=>expect(screen.queryByRole("dialog")).toBeNull());await waitFor(()=>expect(document.activeElement).toBe(trigger));
});
it.each([["Ranking de embarques","Ranking de embarques"],["Margen por ruta","Margen por ruta"]])("mantiene región enfocable y texto completo en %s",(tab,label)=>{
 mount();fireEvent.click(screen.getByRole("tab",{name:tab}));expect(screen.getByRole("region",{name:label}).tabIndex).toBe(0);expect(screen.getAllByText("$123.456.790").length).toBeGreaterThan(0);
});

it("etiqueta BCV localiza la tasa sin redondearla ni alterar props",()=>{
 const vesRate=1234.56789;
 render(<CostingClient rows={rows} totals={costingTotals(rows)} routes={marginByRoute(rows)} templates={[]} forecast={buildForecast([],[])} vesRate={vesRate}/>);
 expect(screen.getByText("Moneda · BCV 1.234,56789")).toBeTruthy();expect(vesRate).toBe(1234.56789);
});
