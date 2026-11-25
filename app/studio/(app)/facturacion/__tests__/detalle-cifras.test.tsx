import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { isValidElement, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildFacturasCsv } from "@/lib/studio/export/comercial-csv";
import { calcularTotales, FacturaDocument, type FacturaPdfInput } from "@/lib/studio/pdf/factura-pdf";
import type { Invoice } from "@/lib/studio/invoice-types";
const doble = vi.hoisted(() => ({ leer: vi.fn() }));
vi.mock("@/lib/db/server", () => ({ createClient: () => ({from: () => ({select: () => ({maybeSingle: async () => ({data:{iva_enabled:true}})})})}) }));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => { throw new Error("No se permite servicio real"); } }));
vi.mock("@/lib/studio/invoice-queries", () => ({ getInvoiceByCode: doble.leer }));
vi.mock("@/lib/studio/rbac-guard", () => ({ requireModuleView: async () => undefined }));
vi.mock("@/lib/studio/fiscal/queries", () => ({ getFiscalSettingsSafe: async () => ({ fiscal_module_enabled:false }) }));
vi.mock("@/lib/studio/payment-queries", () => ({ listCashAccounts:async()=>[],listReceipts:async()=>[],receiptCodesByReport:async()=>new Map() }));
vi.mock("@/lib/portal/payment-report-queries", () => ({ listInvoiceReports:async()=>[] }));
vi.mock("@/lib/portal/payment-proof", () => ({ createProofSignedUrl:vi.fn() }));
vi.mock("@/lib/studio/fidelizacion/referral-credit-queries", () => ({ strandedCreditsForInvoice:async()=>[] }));
vi.mock("@/lib/studio/fx-rates", () => ({ tasasVesPorFecha:async()=>new Map() }));
vi.mock("@/lib/studio/bitacora/dates", () => ({ todayCaracasISO:()=>"2026-01-01" }));
vi.mock("../_components/InvoiceDetailClient", () => ({ InvoiceDetailClient:()=>null }));
vi.mock("../_components/StudioInvoicePaymentReports", () => ({ StudioInvoicePaymentReports:()=>null }));
import Page from "../[code]/page";
afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());
function fixture(extra: Partial<Invoice> = {}): Invoice {
  return {
    id:"factura-ficticia",tenant_id:"tenant-ficticio",invoice_code:"FAC-00123",client_markbox:"00123",
    client_name:"Cliente de prueba",client_rif:null,client_doc_kind:null,shipment_id:null,shipment_code:null,
    currency:"VES",fx_rate:0.00000001,iva_rate:8.5,iva_mode:"con_iva",base_amount:1000,
    iva_amount:85,total_amount:1085,status:"borrador",issued_at:"2026-01-01",due_date:null,
    paid_amount:0,last_payment_at:null,lines:[{desc:"Servicio ficticio",qty:1,unitPrice:1000}],notes:null,
    created_at:"2026-01-01T12:00:00Z",updated_at:"2026-01-01T12:00:00Z",deleted_at:null,...extra,
  } satisfies Invoice;
}
async function pintar(invoice: Invoice) {
  const copia = structuredClone(invoice);
  doble.leer.mockResolvedValue(invoice);
  const view = render(await Page({params:Promise.resolve({code:invoice.invoice_code})}));
  expect(invoice).toEqual(copia);
  return view;
}
function campo(label: string) { return screen.getByText(label, {exact:true}).parentElement!; }
describe("Factura Studio: IVA y tasa con su precisión real", () => {
  it.each([
    [0.00000001,"0,00000001"], [12.34567891,"12,34567891"],
    [1234.5,"1.234,5"], [999999999999.99,"999.999.999.999,99"],
  ] as const)("tasa %s conserva magnitud y decimales", async (fx_rate,literal) => {
    const {container} = await pintar(fixture({fx_rate}));
    expect(campo("Tasa FX (BCV)")).toHaveTextContent(literal);
    expect(container.textContent).toContain("IVA 8,5%");
    expect(container.textContent).not.toContain("IVA 9%");
    expect(campo("Shipping Mark")).toHaveTextContent("00123");
    expect(campo("Moneda")).toHaveTextContent("Bol");
    expect(container.textContent).toContain("1.085,00");
  });
  it.each([[8.55,"8,55"],[16,"16"],[0.01,"0,01"]] as const)("IVA %s preserva su escala", async (iva_rate,literal) => {
    const {container}=await pintar(fixture({iva_rate}));
    expect(container.textContent).toContain(`IVA ${literal}%`);
    expect(campo("Tasa FX (BCV)")).toHaveTextContent("0,00000001");
  });
  it("ausencia FX y cero IVA conservan los bloques condicionales", async () => {
    const {container}=await pintar(fixture({fx_rate:null,iva_rate:0,iva_amount:0,total_amount:1000}));
    expect(screen.queryByText("Tasa FX (BCV)")).toBeNull();
    expect(container.textContent).not.toMatch(/IVA [0-9.,]+%/);
    expect(container.textContent).toContain("1.000,00");
  });
});

function textos(nodo: ReactNode): string {
  if (typeof nodo === "string" || typeof nodo === "number") return String(nodo);
  if (Array.isArray(nodo)) return nodo.map(textos).join("");
  if (isValidElement<{ children?: ReactNode }>(nodo)) return textos(nodo.props.children);
  return "";
}
function metadatos(nodo: ReactNode): string[] {
  if (Array.isArray(nodo)) return nodo.flatMap(metadatos);
  if (isValidElement<{ children?: ReactNode; metaLines?: string[] }>(nodo)) {
    return [...(nodo.props.metaLines ?? []), ...metadatos(nodo.props.children)];
  }
  return [];
}
async function leerDto(raw: Record<string, unknown>) {
  const real = await vi.importActual<typeof import("@/lib/studio/invoice-queries")>("@/lib/studio/invoice-queries");
  const consulta = { select: () => consulta, eq: () => consulta, is: () => consulta, maybeSingle: async () => ({ data: raw, error: null }) };
  const cliente = { from: () => consulta } as unknown as SupabaseClient;
  return real.getInvoiceByCode(cliente, "FAC-00123");
}
describe("lectura real DTO: detalle, CSV y contrato del comprobante", () => {
  it.each([["0.00000001","0,00000001"],["12.34567891","12,34567891"]])("tasa cruda %s no pierde escala", async (raw, humano) => {
    const dto = await leerDto({ ...fixture(), fx_rate: raw, iva_rate: "8.50" });
    expect(dto).not.toBeNull();
    expect(dto!.fx_rate).toBe(Number(raw));
    expect(dto!.iva_rate).toBe(8.5);
    await pintar(dto!);
    expect(campo("Tasa FX (BCV)")).toHaveTextContent(humano);
    const csv = buildFacturasCsv([dto!]).split("\r\n");
    expect(csv).toHaveLength(2);
    const cells = csv[1].split(",");
    expect(cells).toHaveLength(18);
    expect(cells[7]).toBe(raw); expect(cells[9]).toBe("8.5");
    const pdf = { code:dto!.invoice_code,clientName:dto!.client_name,clientMarkbox:dto!.client_markbox,
      shipmentCode:dto!.shipment_code,currency:dto!.currency,fxRate:dto!.fx_rate,ivaRate:dto!.iva_rate,
      base:dto!.base_amount,ivaAmount:dto!.iva_amount,total:dto!.total_amount,paid:dto!.paid_amount,
      status:dto!.status,issuedAt:dto!.issued_at,dueDate:dto!.due_date,lines:dto!.lines,notes:dto!.notes } satisfies FacturaPdfInput;
    expect(calcularTotales(pdf)).toMatchObject({base:1000,ivaRate:8.5,ivaAmount:85,total:1085,paid:0});
    const arbol = FacturaDocument({invoice:pdf});
    const documento = textos(arbol);
    expect(metadatos(arbol)).toContain(`Tasa aplicada: ${dto!.fx_rate}`);
    expect(documento).toContain("IVA 8.5%");
  });
  it("el DTO invalida datos crudos; la vista no los presenta como cero genuino", async () => {
    const dto = await leerDto({ ...fixture(), fx_rate:"invalida",total_amount:"invalido",iva_rate:"invalido" });
    expect(dto!.fx_rate).toBeNull();
    expect(dto!.validezImportesPantalla?.total).toBe(false);
    const {container}=await pintar(dto!);
    expect(screen.queryByText("Tasa FX (BCV)")).toBeNull();
    expect(screen.getByText("Total facturado").parentElement).toHaveTextContent("\u2014");
    expect(container.textContent).not.toMatch(/IVA [0-9.,]+%/);
  });
});
