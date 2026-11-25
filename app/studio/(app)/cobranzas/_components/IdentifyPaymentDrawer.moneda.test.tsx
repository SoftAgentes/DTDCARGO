import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Receivable } from "@/lib/studio/payment-queries";
import type { PaymentReceipt } from "@/lib/studio/payment-types";
import { getInvoiceByCode } from "@/lib/studio/invoice-queries";
import { IdentifyPaymentDrawer } from "./IdentifyPaymentDrawer";
vi.mock("../actions", () => ({ identifyPayment: vi.fn(() => { throw Error("Sin mutaciones"); }) }));
afterEach(cleanup);
const receipt = (currency: "USD" | "CNY") => ({receipt_code:"R-DEMO",currency,amount:1234.5,received_at:"2026-11-24",method:"transferencia"}) as PaymentReceipt;
it.each([["USD", "$1.234,50"], ["CNY", "1,234.50 CNY"]] as const)("%s sin opciones no agrega dolar", (currency, expected) => {
 render(<IdentifyPaymentDrawer receipt={receipt(currency)} receivables={[]} onClose={()=>{}} onDone={()=>{}}/>);
 expect(screen.getByText(/No hay facturas/).textContent?.replace(/\s+/g," ").trim()).toBe(`No hay facturas en ${currency} con saldo \u2265 ${expected} para aplicar este pago. Emite o reliquida la factura primero.`);
});
it("seleccion y confirmacion conservan saldo desde query real", async () => {
 const original={id:"A",invoice_code:"F-DEMO",client_markbox:"DEMO",client_name:"Cliente ficticio",currency:"CNY",fx_rate:10,total_amount:"2500",paid_amount:"0",lines:[]};
 const db=createClient("http://fixture.invalid", "clave-ficticia", {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:async(_url, init)=>{expect(init?.method ?? "GET").toBe("GET");return new Response(JSON.stringify(original),{headers:{"Content-Type":"application/json"}});}}});
 const invoice=(await getInvoiceByCode(db,"F-DEMO"))!;
 const receivable: Receivable = {invoice,balance:2500,balanceUsd:250,stage:"al-dia",daysOverdue:0,lastActivity:null,promiseDate:null};
 render(<IdentifyPaymentDrawer receipt={receipt("CNY")} receivables={[receivable]} onClose={()=>{}} onDone={()=>{}}/>);
 fireEvent.change(screen.getByLabelText("Cliente"),{target:{value:"DEMO"}});
 expect(screen.getByRole("option",{name:/F-DEMO/})).toHaveTextContent("F-DEMO \u00b7 saldo 2,500.00 CNY");
 fireEvent.change(screen.getByLabelText(/Factura \(saldo/),{target:{value:"A"}});
 expect(screen.getByText(/Se aplican/)).toHaveTextContent("Se aplican 1,234.50 CNY");
 expect(screen.getByText(/Se aplican/)).toHaveTextContent("Quedar\u00e1 un saldo de 1,265.50 CNY.");
});
