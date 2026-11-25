import { expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getInvoiceByCode } from "../invoice-queries";
import { listInvoiceReports, mapPaymentReportRow } from "@/lib/portal/payment-report-queries";
import { formatoImportePantalla } from "@/lib/shared/importe-pantalla";
vi.mock("@/lib/portal/portal-queries",()=>({getPortalClientPrincipal:vi.fn()}));
it.each([null,"ilegible",0,1234.5])("preserva canonicos y senales de renglones y reporte %s",async value=>{
 const original={id:"A",invoice_code:"F-DEMO",total_amount:2500,paid_amount:0,lines:[{desc:"Flete",qty:value,unitPrice:value}],amount:value,currency:"CNY"};
 const builder={select(){return this;},eq(){return this;},is(){return this;},maybeSingle:async()=>({data:original}),order:async()=>({data:[original]})};
 const db={from:()=>builder} as unknown as SupabaseClient;
 const invoice=(await getInvoiceByCode(db,"F-DEMO"))!;
 const line=invoice.lines[0];const valid=typeof value==="number";
 expect(line.validezImportesPantalla).toEqual({precio:valid,cantidad:valid});
 expect(line.unitPrice).toBe(valid?value:0);expect(line.qty).toBe(valid?value:0);
 expect(formatoImportePantalla(line.validezImportesPantalla?.precio===false?null:line.unitPrice,"CNY")).toBe(valid?value===0?"0.00 CNY":"1,234.50 CNY":"\u2014 \u00b7 Importe no disponible");
 const reports=(await listInvoiceReports(db,{tenantId:"T",invoiceId:"A"}))!;
 expect(reports[0].importeDisponiblePantalla).toBe(valid);
 // El mapper compartido sigue sin metadatos y conserva su normalizacion anterior.
 const shared=mapPaymentReportRow(original as never);
 expect(shared).not.toHaveProperty("importeDisponiblePantalla");
 expect(reports[0].amount).toEqual(shared.amount);
 expect(formatoImportePantalla(reports[0].importeDisponiblePantalla===false?null:reports[0].amount,"CNY")).toBe(valid?value===0?"0.00 CNY":"1,234.50 CNY":"\u2014 \u00b7 Importe no disponible");
});
