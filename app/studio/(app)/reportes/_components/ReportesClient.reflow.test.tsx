import { render, screen, cleanup } from "@testing-library/react";
import { describe, expect, it, vi, afterEach } from "vitest";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
import { costingTotals, marginByRoute, marginByClient, costPerCbmByRoute, type CostingRow } from "@/lib/studio/costing/queries";
import { shipmentEconomics } from "@/lib/studio/costing/types";
import type { Shipment } from "@/lib/studio/shipment-types";
import { ReportesClient } from "./ReportesClient";
afterEach(cleanup);
describe("0688 reflujo Reportes", () => {
 it.each([0, 999, 1200, 1250000, -1250000, 123456789.5])("facturado contra cobrado %s", (n) => {
  const cashflow = { series: [{month:"2026-06", label:"JUN", billed:n, collected:0}], totalBilled:n, totalCollected:1200, outstanding:1250000, overdue:999, facturasSinTasa:1, recibosSinTasa:0 };
  const node = <ReportesClient category="con" period="3M" rep="cashflow" cashflow={cashflow} />;
  render(node);
  expect(screen.getAllByText("$1.200").length).toBeGreaterThan(0);
  expect(screen.getAllByText("$1.250.000").length).toBeGreaterThan(0);
  expect(screen.getAllByText(/subtotal conocido/i).length).toBeGreaterThan(0);
  expect(screen.getByRole("button", {name:/exportar csv/i}).hasAttribute("disabled")).toBe(false);
  if(n===123456789.5) {
   expect(screen.getByText("$123.456.790")).toBeTruthy();
   const evidenceDir = join(tmpdir(), "dtd-task_a8b832bb76b1");
   mkdirSync(evidenceDir, {recursive:true});
   const rows: CostingRow[] = [{ shipment: { id:"S", code:"S", client_name:"Cliente prueba", origin:"CN", destination:"VE", volume_m3:10 } as Shipment, costs:null, facturasSinTasa:1, eco:shipmentEconomics({revenueUsd:123456789.5,costs:{freight:1250000,customs:0,transport:0,handling:0,insurance:0,commission:0,other:0}}) }];
   const combined = {totals:costingTotals(rows),byRoute:marginByRoute(rows),byClient:marginByClient(rows),byCbm:costPerCbmByRoute(rows),withCosts:1,shipments:1};
   const mix = <ReportesClient category="mix" period="3M" rep="rent-route" combined={combined} />;
   const overview = <ReportesClient category="op" period="3M" rep="overview" overview={{shipments:1,cbm:10,revenueUsd:-123456789.5,active:1,monthly:[],portSplit:[],transitByPort:[],orphanRevenueUsd:1200,unassigned:{count:0,cbm:0}}} />;
   const pipeline = <ReportesClient category="com" period="3M" rep="pipeline" pipeline={{byStatus:[{status:"draft",label:"Borrador",tone:"neutral",count:1,cbm:10,usd:123456789.5,open:true}],openCount:1,openCbm:10,openUsd:123456789.5,wonCount:1,wonUsd:1250000,monthlyTargetCbm:133,months:3,avgMonthlyOpenCbm:3.33,pctOfTarget:2.5,range:{from:"2026-01-01",to:"2026-03-31"}}} />;
   const routes = <ReportesClient category="op" period="3M" rep="routes" routes={[{key:"CN-VE",origin:"CN",destination:"VE",label:"Ruta de prueba",count:1200,cbm:10,avgTransit:30,revenue:123456789.5,rate:1200}]} />;
   const carriers = <ReportesClient category="op" period="3M" rep="carriers" carriers={[{carrierId:"C",name:"Naviera de prueba",bookings:1200,sailings:30}]} />;
   const services = <ReportesClient category="op" period="3M" rep="services" services={[{service:"consolidado_lcl",label:"Maritimo",count:1200,cbm:10,avgTransit:30,revenue:123456789.5,rate:1200}]} />;
   render(<>{routes}{carriers}{pipeline}{mix}{overview}</>);
   for (const [label, value] of [["Facturado con IVA","$123.456.790"],["Cobrado","$1.200"],["Por cobrar","$1.250.000"],["Vencido","$999"],["USD en pipeline","$123.456.790"],["Aceptado","$1.250.000"],["Ingreso · subtotal conocido","$123.456.790"],["Costo directo","$1.250.000"],["Revenue","-$123.456.790"]]) {
    expect(screen.getAllByText(label).some(el => el.parentElement?.textContent?.includes(value))).toBe(true);
   }
   for (const name of ["Detalle por ruta", "Detalle por naviera", "Estados del estimado"]) {
    expect(screen.getByRole("region", {name}).tabIndex).toBe(0);
   }
   const css = readFileSync("app/studio/tokens.css", "utf8") + readFileSync("app/studio/(app)/reportes/_components/ReportesClient.css", "utf8");
   writeFileSync(join(evidenceDir, "index.html"), `<html><head><meta charset="utf-8"><style>${css}\n@font-face{font-family:Sora;src:url(/lib/font-files/sora-latin-wght.woff2)}@font-face{font-family:Nunito;src:url(/lib/font-files/nunito-sans-latin-wght.woff2)}@font-face{font-family:JetBrains;src:url(/lib/font-files/jetbrains-mono-latin-wght.woff2)}:root{--f-display:Sora;--f-sans:Nunito;--f-mono:JetBrains}body{margin:0;background:var(--bg-base);color:var(--ink);padding:16px;box-sizing:border-box}*{box-sizing:border-box}</style></head><body><section data-view="cashflow">${renderToStaticMarkup(node)}</section><section data-view="mix">${renderToStaticMarkup(mix)}</section><section data-view="overview">${renderToStaticMarkup(overview)}</section><section data-view="pipeline">${renderToStaticMarkup(pipeline)}</section><section data-view="routes">${renderToStaticMarkup(routes)}</section><section data-view="carriers">${renderToStaticMarkup(carriers)}</section><section data-view="services">${renderToStaticMarkup(services)}</section></body></html>`);
  }
 });
});
