import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { invoiceKpis, listInvoices } from "@/lib/studio/invoice-queries";
import userEvent from "@testing-library/user-event";
import { resumenMonetarioPantalla } from "@/lib/shared/resumen-monetario-pantalla";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("./InvoiceDrawer", () => ({ InvoiceDrawer: () => null }));
vi.mock("@/app/studio/_components/ui/useRowHighlight", () => ({ useRowHighlight: () => () => "" }));
import { FacturacionClient } from "./FacturacionClient";

afterEach(cleanup);
it("dato crudo → lectura real → fila con moneda, cero y ausencia discernibles", async () => {
  const data = [
    { currency: "USD", total_amount: "1234.50", paid_amount: "0" },
    { currency: "CNY", total_amount: "1234.50", paid_amount: "0" },
    { currency: "VES", total_amount: "-1234.50", paid_amount: "0" },
    { currency: "USDT", total_amount: "1234.50", paid_amount: "0" },
    { currency: "USD", total_amount: null, paid_amount: "0" },
    { currency: "USD", total_amount: "0", paid_amount: "0" },
    { currency: "USD", total_amount: "80.25", paid_amount: "100" },
    { currency: "USD", total_amount: "100", paid_amount: "" },
  ].map((row, i) => ({ id: `demo-${i}`, invoice_code: `F-DEMO-${i}`, client_name: "Cliente ficticio", client_markbox: "DEMO", status: "emitida", issued_at: "2026-11-24", due_date: "2026-12-24", ...row }));
  const query: Record<string, unknown> = {};
  for (const method of ["select", "is", "order", "limit"]) query[method] = () => query;
  query.then = (resolve: (result: unknown) => void) => resolve({ data, error: null });
  const invoices = await listInvoices({ from: () => query } as unknown as SupabaseClient);
  render(<FacturacionClient invoices={invoices} filters={{}} kpis={{ billedYtd: 1234.5, outstanding: 0, overdue: NaN,
    presentacionMonetaria: {
      billedYtd: resumenMonetarioPantalla([{amount:1234.5,currency:"USD"}]),
      outstanding: resumenMonetarioPantalla([]),
      overdue: resumenMonetarioPantalla([{amount:null,currency:"USD"}]),
    },
  }} counts={{ all: 8, pending: 8, overdue: 0, paid: 0 }} ivaOn={false} />);
  const row = (i: number) => screen.getByText(`F-DEMO-${i}`).closest("tr")!;
  expect(within(row(0)).getAllByText("$1.234,50")).toHaveLength(2);
  for (const [i, expected] of [[1,"1,234.50 CNY"],[2,"-1,234.50 VES"],[3,"1,234.50 USDT"]] as const) {
    expect(row(i).textContent).toContain(expected);
    expect(row(i).textContent).not.toContain("$");
  }
  expect(row(4).textContent).toContain("— · Importe no disponible");
  expect(row(4).textContent).not.toContain("$0,00");
  expect(within(row(5)).getAllByText("$0,00")).toHaveLength(2);
  expect(row(6).textContent).toContain("-$19,75");
  expect(row(7).textContent).toContain("$100,00");
  expect(row(7).textContent).toContain("— · Importe no disponible");
  expect(screen.queryByText("$1,235")).toBeNull();
  expect(screen.getByText("Importe no disponible como total completo.")).toBeTruthy();
  expect(screen.getByRole("region", { name: /Facturas: tabla/ }).tabIndex).toBe(0);
  const region = screen.getByRole("region", { name: /Facturas: tabla/ });
  region.scrollBy = vi.fn();
  fireEvent.keyDown(region, { key: "ArrowRight" });
  expect(region.scrollBy).toHaveBeenCalledOnce();
  for (const anchor of row(0).querySelectorAll("a")) expect(anchor.getAttribute("href")).toBe("/studio/facturacion/F-DEMO-0");
  expect(row(0).querySelectorAll('a:not([tabindex="-1"])')).toHaveLength(1);
});

it("query → tarjeta → detalle muestra USD 30 y originales USD 20 / CNY 100", async () => {
  const data=[{currency:"USD",total_amount:"20",fx_rate:null},{currency:"CNY",total_amount:"100",fx_rate:"10"}].map((r,i)=>({
    ...r,id:`demo-${i}`,invoice_code:`F-DEMO-${i}`,client_name:"Cliente ficticio",client_markbox:"DEMO",status:"emitida",paid_amount:"0",issued_at:`${new Date().getFullYear()}-01-01`,due_date:"2000-01-01",
  }));
  const client={from:()=>{
    let page=data;
    const q:Record<string,unknown>={};
    for(const m of ["select","is","order","limit"])q[m]=()=>q;
    q.or=()=>{page=[];return q;};
    q.range=(from:number,to:number)=>{page=data.slice(from,to+1);return q;};
    q.then=(resolve:(value:unknown)=>void)=>resolve({data:page,error:null});
    return q;
  }} as unknown as SupabaseClient;
  const kpis=await invoiceKpis(client,true);
  expect(kpis.outstanding).toBe(120);
  const invoices=await listInvoices(client,{q:"sin coincidencias"});
  render(<FacturacionClient invoices={invoices} filters={{q:"sin coincidencias"}} kpis={kpis} counts={{all:0,pending:0,overdue:0,paid:0}} ivaOn={false}/>);
  expect(screen.getByText("2 facturas con saldo")).toBeTruthy();
  expect(screen.getAllByText("$30,00")).toHaveLength(3);
  expect(screen.queryByText("$120")).toBeNull();
  const summary=screen.getByLabelText("Desglose por moneda de Por cobrar");
  await userEvent.click(summary);
  expect(summary.closest("details")!.open).toBe(true);
  const detail=within(summary.closest("details")!);
  expect(detail.getByText("USD")).toBeTruthy();
  expect(detail.getByText("$20,00")).toBeTruthy();
  expect(detail.getByText("CNY")).toBeTruthy();
  expect(detail.getByText("100.00")).toBeTruthy();
});
