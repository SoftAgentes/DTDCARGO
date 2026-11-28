import { render, screen, cleanup } from "@testing-library/react";
import { describe, expect, it, vi, afterEach } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
import { ReportesClient } from "./ReportesClient";
afterEach(cleanup);
describe("0687 tarjetas USD", () => {
 it.each([[0,"$0"], [999,"$999"], [1200,"$1.200"], [1250000,"$1.250.000"], [-1250000,"-$1.250.000"], [123456789.5,"$123.456.790"]] as const)("facturado contra cobrado %s", (n, expected) => {
  const cashflow = { series: [{month:"2026-06", label:"JUN", billed:n, collected:0}], totalBilled:n, totalCollected:1200, outstanding:1250000, overdue:999, facturasSinTasa:1, recibosSinTasa:0 };
  const node = <ReportesClient category="con" period="3M" rep="cashflow" cashflow={cashflow} />;
  render(node);
  expect(screen.getAllByText("$1.200").length).toBeGreaterThan(0);
  expect(screen.getAllByText("$1.250.000").length).toBeGreaterThan(0);
  expect(screen.getAllByText(/subtotal conocido/i).length).toBeGreaterThan(0);
  expect(screen.getByRole("button", {name:/exportar csv/i}).hasAttribute("disabled")).toBe(false);
  expect(screen.getAllByText(expected).length).toBeGreaterThan(0);
 });
});

it("Revenue y Pipeline muestran unidades, notas y filas conservan centavos", () => {
 const { unmount } = render(<ReportesClient category="op" period="3M" rep="overview" overview={{shipments:1,cbm:10,revenueUsd:1200,active:1,monthly:[],portSplit:[],transitByPort:[],orphanRevenueUsd:1250000.25,unassigned:{count:0,cbm:0}}} />);
 expect(screen.getByText("$1.200")).toBeTruthy();
 expect(screen.getByText("$1.250.000,25")).toBeTruthy();
 unmount();
 render(<ReportesClient category="com" period="3M" rep="pipeline" pipeline={{byStatus:[{status:"draft",label:"Borrador",tone:"neutral",count:1,cbm:10,usd:1200.25,open:true}],openCount:1,openCbm:10,openUsd:1200,wonCount:1,wonUsd:1250000,monthlyTargetCbm:133,months:3,avgMonthlyOpenCbm:3.33,pctOfTarget:2.5,range:{from:"2026-01-01",to:"2026-03-31"}}} />);
 expect(screen.getByText("$1.200")).toBeTruthy();
 expect(screen.getByText("$1.250.000")).toBeTruthy();
 expect(screen.getByText("$1.200,25")).toBeTruthy();
 expect(screen.getByText("2,5%")).toBeTruthy();
});
