import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { invoiceKpis, listInvoices } from "../invoice-queries";
import { collectionKpis, fundsSeparationSummary, listUnidentifiedReceipts, receivablesQueue } from "../payment-queries";
import { formatoImportePantalla, saldoDisponiblePantalla } from "@/lib/shared/importe-pantalla";

function client(invoices: Record<string, unknown>[], receipts: Record<string, unknown>[] = [], activities: Record<string, unknown>[] = []): SupabaseClient {
  return { from: (table: string) => {
    const data = table === "invoices" ? invoices : table === "payment_receipts" ? receipts : activities;
    const query: Record<string, unknown> = {};
    let page = data;
    for (const method of ["select","is","in","eq","gte","lte","order","range","limit"]) query[method] = () => query;
    query.range = (from: number, to: number) => { page = data.slice(from, to + 1); return query; };
    query.then = (resolve: (value: unknown) => void) => resolve({ data: page, error: null });
    return query;
  } } as unknown as SupabaseClient;
}
const factura = { id:"demo", invoice_code:"F-DEMO-0", status:"emitida", currency:"USD", due_date:"2099-12-24", issued_at:`${new Date().getFullYear()}-01-01`, total_amount:"1234.50", paid_amount:"0" };

describe("validez previa a coerción sin cambiar números canónicos", () => {
  it.each([null, undefined, "", "error", NaN, Infinity, -Infinity])("detecta %s desde listInvoices", async raw => {
    const [invoice] = await listInvoices(client([{...factura,total_amount:raw}]));
    expect(invoice.total_amount).toBe(0);
    expect(invoice.validezImportesPantalla?.total).toBe(false);
    expect(saldoDisponiblePantalla(invoice)).toBe(false);
    expect(formatoImportePantalla(invoice.validezImportesPantalla?.total === false ? null : invoice.total_amount)).toContain("Importe no disponible");
  });
  it("mantiene decimales Postgres y saldo negativo válidos", async () => {
    const [invoice] = await listInvoices(client([{...factura,paid_amount:"1300.00"}]));
    expect(invoice.total_amount).toBe(1234.5);
    expect(saldoDisponiblePantalla(invoice)).toBe(true);
  });
  it("pago ausente no oculta facturado conocido ni vencidas no dependientes", async () => {
    const kpis = await invoiceKpis(client([{...factura,paid_amount:null}]));
    expect(kpis.billedYtd).toBe(1234.5);
    expect(kpis.importesPantallaValidos).toEqual({billedYtd:true,outstanding:false,overdue:true});
    const antiguos = await invoiceKpis(client([{...factura,issued_at:"2000-01-01",total_amount:null}]));
    expect(antiguos.importesPantallaValidos?.billedYtd).toBe(true);
  });
  it("Cobranzas conserva señal en saldo admitido y KPI detecta ausente filtrado", async () => {
    const [row] = await receivablesQueue(client([{...factura,paid_amount:null}]), "2026-11-24");
    expect(row.balance).toBe(1234.5);
    expect(saldoDisponiblePantalla(row.invoice)).toBe(false);
    const kpis = await collectionKpis(client([{...factura,total_amount:null}]), "2026-11-24");
    expect(kpis.porCobrar).toBe(0);
    expect(kpis.importesPantallaValidos).toEqual({porCobrar:false,vencido:true,enPromesa:true,porCobrarUsd:false});
  });
  it("separa validez por rubro y señala recibidos ausentes", async () => {
    const receipts=[{amount:null,currency:"CNY",fund_class:"local_revenue",application_status:"aplicado"},{amount:"12.50",currency:"USD",fund_class:"third_party",application_status:"recibido_sin_ref"}];
    const funds=await fundsSeparationSummary(client([],receipts),{from:"2026-11-01",to:"2026-11-24"});
    expect(funds.importesPantallaValidos).toEqual({thirdPartyUsd:true,localRevenueUsd:false,unidentifiedUsd:true});
    expect(funds.thirdPartyUsd).toBe(12.5);
    const [receipt]=await listUnidentifiedReceipts(client([],receipts));
    expect(receipt.amount).toBe(0);
    expect(receipt.importePantallaValido).toBe(false);
  });
  it("solo una promesa dependiente invalida En promesa", async () => {
    const actividades = [{id:"gestion-demo",invoice_id:"demo",kind:"promesa",promised_date:"2099-12-31",created_at:"2026-11-24T00:00:00Z"}];
    const kpis = await collectionKpis(client([{...factura,paid_amount:null}],[],actividades), "2026-11-24");
    expect(kpis.importesPantallaValidos).toEqual({porCobrar:false,vencido:true,enPromesa:false,porCobrarUsd:false});
  });
  it("una vencida inválida no oculta promesas independientes", async () => {
    const kpis = await collectionKpis(client([{...factura,due_date:"2026-01-01",paid_amount:null}]), "2026-11-24");
    expect(kpis.importesPantallaValidos).toEqual({porCobrar:false,vencido:false,enPromesa:true,porCobrarUsd:false});
  });
  it("cada tarjeta USD conserva período, estado, saldo y tasa documental", async () => {
    const rows=[
      {...factura,id:"a",total_amount:"20",paid_amount:"5",due_date:"2000-01-01"},
      {...factura,id:"b",currency:"CNY",total_amount:"100",paid_amount:"20",fx_rate:"10"},
      {...factura,id:"c",currency:"VES",total_amount:"365",paid_amount:"0",fx_rate:"36.5",issued_at:"2000-01-01",due_date:"2000-01-01"},
      {...factura,id:"d",currency:"USDT",status:"pagada",total_amount:"5",paid_amount:"5"},
      {...factura,id:"e",status:"borrador",total_amount:"999"},
      {...factura,id:"f",status:"anulada",total_amount:"999"},
    ];
    const billing=await invoiceKpis(client(rows),true);
    expect(billing.billedYtd).toBe(125);
    expect(billing.presentacionMonetaria?.billedYtd.totalUsd).toBe(35);
    expect(billing.presentacionMonetaria?.outstanding.totalUsd).toBe(33);
    expect(billing.presentacionMonetaria?.overdue.totalUsd).toBe(25);
    expect(billing.presentacionMonetaria?.billedYtd.grupos.some(g=>g.moneda==="VES")).toBe(false);
    const activities=[{id:"gestion-b",invoice_id:"b",kind:"promesa",promised_date:"2099-12-31",created_at:"2026-11-24T00:00:00Z"}];
    const collection=await collectionKpis(client(rows,[],activities),"2026-11-24",true);
    expect(collection.presentacionMonetaria?.porCobrar.totalUsd).toBe(33);
    expect(collection.presentacionMonetaria?.enPromesa.totalUsd).toBe(8);
    expect(collection.presentacionMonetaria?.vencido.totalUsd).toBe(25);
  });
});
