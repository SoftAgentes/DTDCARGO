import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import type { Invoice } from "@/lib/studio/invoice-types";
import type { PaymentReceipt } from "@/lib/studio/payment-types";
import { resumenMonetarioPantalla } from "@/lib/shared/resumen-monetario-pantalla";
import type { SupabaseClient } from "@supabase/supabase-js";
import { collectionKpis, receivablesQueue } from "@/lib/studio/payment-queries";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/i18n", () => ({ useT: () => (key: string) => key }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({ useToast: () => ({ success: vi.fn() }) }));
vi.mock("./CobranzaDrawer", () => ({ CobranzaDrawer: ({ receivable, onClose }: { receivable: {invoice:Invoice}; onClose:()=>void }) => <section role="dialog" aria-label={receivable.invoice.invoice_code}><button onClick={onClose}>Cerrar fixture</button></section> }));
vi.mock("./IdentifyPaymentDrawer", () => ({ IdentifyPaymentDrawer: () => null }));
vi.mock("./UnidentifiedPaymentDrawer", () => ({ UnidentifiedPaymentDrawer: () => null }));
vi.mock("../actions", () => ({
  previewRecordatorios: async () => ({ aEnviar: [
    { code:"F-DEMO-0", clientName:"Cliente ficticio", balance:0, currency:"USD" },
    { code:"F-DEMO-1", clientName:"Cliente ficticio", balance:0, currency:"USD", importePantallaValido:false },
    { code:"F-DEMO-2", clientName:"Cliente ficticio", balance:-19.75, currency:"CNY" },
  ], omitidos:[] }),
  enviarRecordatorios: vi.fn(),
}));
import { CobranzasClient } from "./CobranzasClient";

afterEach(cleanup);
it("muestra moneda e inválidos y conserva selección por teclado y vista previa", async () => {
  const user=userEvent.setup();
  const props:ComponentProps<typeof CobranzasClient>={
    receivables:["USD","CNY","VES","USDT"].map((currency,i)=>({
      invoice:{id:`demo-${i}`,invoice_code:`F-DEMO-${i}`,currency,total_amount:80.25,paid_amount:100,client_name:"Cliente ficticio",due_date:null} as Invoice,
      balance:-19.75,balanceUsd:null,daysOverdue:null,stage:"al-dia",lastActivity:null,promiseDate:null,
    })),
    kpis:{porCobrar:0,vencido:NaN,enPromesa:1234.5,porCobrarUsd:0,vencidoUsd:0,casosSinTasa:0,casos:4,tasaCobro:0,
      presentacionMonetaria:{porCobrar:resumenMonetarioPantalla([]),vencido:resumenMonetarioPantalla([{amount:null,currency:"USD"}]),enPromesa:resumenMonetarioPantalla([{amount:1234.5,currency:"USD"}])}},
    cashAccounts:[],
    unidentified:[{id:"demo-r",receipt_code:"R-DEMO-0",amount:1234.5,currency:"CNY",application_status:"recibido_sin_ref",fund_class:"third_party",method:"transferencia",received_at:"2026-11-24"} as PaymentReceipt],
    separation:{thirdPartyUsd:0,localRevenueUsd:0,unidentifiedUsd:0,unidentifiedCount:0,receiptCount:0,from:"2026-11-01",to:"2026-11-24",importesPantallaValidos:{thirdPartyUsd:true,localRevenueUsd:false,unidentifiedUsd:true}},
  };
  render(<CobranzasClient {...props}/>);
  const row=(i:number)=>screen.getByText(`F-DEMO-${i}`).closest("tr")!;
  expect(row(0).textContent).toContain("-$19,75");
  for(const [i,currency] of [[1,"CNY"],[2,"VES"],[3,"USDT"]] as const){
    expect(row(i).textContent).toContain(`-19.75 ${currency}`);
    expect(row(i).textContent).not.toContain("$");
  }
  expect(screen.getByText("1,234.50 CNY")).toBeTruthy();
  expect(screen.getAllByText("$0,00").length).toBeGreaterThan(0);
  const region=screen.getByRole("region",{name:/Cuentas por cobrar: tabla/});
  region.scrollBy=vi.fn();
  fireEvent.keyDown(region,{key:"ArrowRight"});
  expect(region.scrollBy).toHaveBeenCalledOnce();
  const open=within(row(1)).getByRole("button",{name:"Abrir factura F-DEMO-1"});
  open.focus(); await user.keyboard("{Enter}");
  expect(screen.getByRole("dialog",{name:"F-DEMO-1"})).toBeTruthy();
  expect(open.getAttribute("aria-pressed")).toBe("true");
  await user.click(screen.getByText("Cerrar fixture"));
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.click(screen.getByText("Recordatorio masivo"));
  const drawer=await screen.findByRole("dialog");
  expect(within(drawer).getByText("$0,00")).toBeTruthy();
  expect(within(drawer).getByText("— · Importe no disponible")).toBeTruthy();
  expect(within(drawer).getByText("-19.75 CNY")).toBeTruthy();
});

it("query → tarjeta → detalle convierte por documento sin cambiar el agregado canónico", async () => {
  const data=[{currency:"USD",total_amount:"20",fx_rate:null},{currency:"CNY",total_amount:"100",fx_rate:"10"}].map((r,i)=>({
    ...r,id:`demo-${i}`,invoice_code:`F-DEMO-${i}`,client_name:"Cliente ficticio",status:"emitida",paid_amount:"0",due_date:"2000-01-01",
  }));
  const client={from:(table:string)=>{
    const all=table==="invoices"?data:[];let page=all;
    const q:Record<string,unknown>={};
    for(const m of ["select","is","in","order"])q[m]=()=>q;
    q.range=(from:number,to:number)=>{page=all.slice(from,to+1);return q;};
    q.then=(resolve:(value:unknown)=>void)=>resolve({data:page,error:null});return q;
  }} as unknown as SupabaseClient;
  const kpis=await collectionKpis(client,"2026-11-24",true);
  expect(kpis.porCobrar).toBe(120);expect(kpis.porCobrarUsd).toBe(30);
  const queue=await receivablesQueue(client,"2026-11-24");
  render(<CobranzasClient receivables={queue} kpis={kpis} cashAccounts={[]} unidentified={[]} separation={{thirdPartyUsd:0,localRevenueUsd:0,unidentifiedUsd:0,unidentifiedCount:0,receiptCount:0,from:"2026-11-01",to:"2026-11-24"}}/>);
  expect(screen.getAllByText("$30,00")).toHaveLength(2);
  expect(screen.queryByText("$120")).toBeNull();
  const summary=screen.getByLabelText("Desglose por moneda de Por cobrar");
  await userEvent.click(summary);
  const detail=within(summary.closest("details")!);
  expect(detail.getByText("USD")).toBeTruthy();expect(detail.getByText("$20,00")).toBeTruthy();
  expect(detail.getByText("CNY")).toBeTruthy();expect(detail.getByText("100.00")).toBeTruthy();
});
