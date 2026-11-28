import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ReportesClient } from "./ReportesClient";
import { costingTotals, marginByRoute, marginByClient, costPerCbmByRoute, type CostingRow } from "@/lib/studio/costing/queries";
import { shipmentEconomics } from "@/lib/studio/costing/types";
import type { Shipment } from "@/lib/studio/shipment-types";
import { buildViewCsv } from "@/lib/studio/reports/export-csv";
import { fmtNumeroPantalla } from "@/lib/shared/cifras";
vi.mock("next/navigation", () => ({useRouter: () => ({push:vi.fn()}), useSearchParams: () => new URLSearchParams()}));
afterEach(cleanup);
const evidence: {view:string; count:number; text:string}[] = [];
function record(view:string,count:number,container:HTMLElement) {
 evidence.push({view,count,text:container.textContent ?? ""});
 const out=join(tmpdir(),"dtd-task_14f57b3d5995");mkdirSync(out,{recursive:true});writeFileSync(join(out,"lectura-conjunta.json"),JSON.stringify(evidence,null,2));
}
function combined(revenue:number,cost:number,sinTasa=0) {
 const rows:CostingRow[]=[{shipment:{id:"S",code:"S",client_name:"Prueba",origin:"CN",destination:"VE",volume_m3:10} as Shipment,costs:null,facturasSinTasa:sinTasa,eco:shipmentEconomics({revenueUsd:revenue,costs:{freight:cost,customs:0,transport:0,handling:0,insurance:0,commission:0,other:0}})}];
 return {totals:costingTotals(rows),byRoute:marginByRoute(rows),byClient:marginByClient(rows),byCbm:costPerCbmByRoute(rows),withCosts:1,shipments:1};
}
describe("Reportes: lectura conjunta de cifras humanas",()=>{
 it.each([0,1234])("cashflow: nota, pie y tooltip con %s y cero recibos",count=>{
  const cashflow={series:[{month:"2026-06",label:"JUN",billed:1234.5,collected:0,facturasSinTasa:count,recibosSinTasa:0}],totalBilled:1234.5,totalCollected:0,outstanding:0,overdue:0,facturasSinTasa:count,recibosSinTasa:0};
  const before=structuredClone(cashflow);const csv=buildViewCsv({category:"con",rep:"cashflow",cashflow});
  const {container}=render(<ReportesClient category="con" rep="cashflow" period="3M" cashflow={cashflow}/>);
  if(count){
   expect(screen.getByText(/1\.234 documento sin tasa|1\.234 documentos sin tasa/)).toBeTruthy();
   expect(screen.getByText("Sin tasa, fuera de los totales: 1.234 factura(s) y 0 recibo(s).")).toBeTruthy();
   expect(container.querySelector("svg title")?.textContent).toContain("1.234 factura(s) y 0 recibo(s) sin tasa");
  }else{
   expect(screen.queryByText(/Sin tasa, fuera/)).toBeNull();
   expect(container.querySelector("svg title")?.textContent).not.toContain("sin tasa");
   expect(screen.getAllByText("$0")).toHaveLength(3);
  }
  expect(cashflow).toEqual(before);expect(buildViewCsv({category:"con",rep:"cashflow",cashflow})).toEqual(csv);
  record("cashflow",count,container);
 });
 it.each([0,1234])("Aging: nota y pie con %s y cero por pagar",count=>{
  const {container}=render(<ReportesClient category="con" rep="aging" period="3M" aging={{cxc:{total:1234.5,overdue:0,buckets:[],sinTasa:count},cxp:{total:0,overdue:0,buckets:[],sinTasa:0}}}/>);
  if(count){expect(screen.getByText("Sin tasa, fuera de los buckets: 1.234 por cobrar y 0 por pagar.")).toBeTruthy();expect(screen.getByText(/1\.234 documentos sin tasa/)).toBeTruthy();}
  else expect(screen.queryByText(/Sin tasa, fuera/)).toBeNull();
  record("aging",count,container);
 });
 it.each(["routes","services"])("%s: conteo de fila localizado",rep=>{
  const route={key:"CN-VE",origin:"CN",destination:"VE",label:"CN-VE",count:1,cbm:10,avgTransit:30,revenue:1234.5,rate:123.45,facturasSinTasa:1234};
  const {container}=render(<ReportesClient category="op" rep={rep} period="3M" routes={[route]} services={[{...route,service:"consolidado_lcl",label:"Consolidado"}]}/>);
  expect(screen.getByText(/Subtotal conocido · 1\.234 factura\(s\) sin tasa/)).toBeTruthy();record(rep,1234,container);
 });
 it.each([[100,1234.5,"1.235% sobre ingreso"],[0,1234.5,"0% sobre ingreso"]])("costo/ingreso redondea igual y localiza %s / %s",(revenue,cost,label)=>{
  const data=combined(revenue as number,cost as number);const snapshot=structuredClone(data);
  const {container}=render(<ReportesClient category="mix" rep="rent-route" period="3M" combined={data}/>);
  expect(screen.getByText(label as string)).toBeTruthy();expect(data).toEqual(snapshot);record("combined",revenue as number,container);
 });
 it("mantiene precisión por defecto del helper para integrar opciones de Cotizadores",()=>{
  expect(fmtNumeroPantalla(1234.5678)).toBe("1.234,5678");expect(fmtNumeroPantalla(0)).toBe("0");expect(fmtNumeroPantalla(2.5)).toBe("2,5");
 });
});

it("Combined: dos KPI completos y fila con centavos, sin escala monetaria", () => {
 const { container } = render(<ReportesClient category="mix" rep="rent-route" period="3M" combined={combined(1250000.25,1200.25)}/>);
 expect(screen.getByText("$1.250.000")).toBeTruthy();
 expect(screen.getByText("$1.200")).toBeTruthy();
 expect(screen.getByText("$1.250.000,25")).toBeTruthy();
 expect(screen.getByText("$1.200,25")).toBeTruthy();
 expect(container.textContent).not.toMatch(/\$[\d.,]+[KM]\b/);
});
