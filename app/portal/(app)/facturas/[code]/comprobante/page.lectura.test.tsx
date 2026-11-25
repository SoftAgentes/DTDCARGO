import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { buildComprobante } from "@/lib/portal/comprobante";
import type { PortalInvoiceDetail } from "@/lib/portal/portal-types";

const h = vi.hoisted(() => ({ invoice: null as PortalInvoiceDetail | null, client: true, ally: false }));
vi.mock("next/navigation", () => ({ notFound: () => { throw Error("NEXT_NOT_FOUND"); } }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => Object.freeze({}) }));
vi.mock("@/lib/portal/portal-queries", () => ({
  getMyInvoice: async () => h.invoice,
  getPortalClient: async () => h.client ? { markbox: "XX-YY-1234", address: "Dirección ficticia" } : null,
}));
vi.mock("@/lib/studio/aliados/brand-resolve", () => ({ resolveBrandForPortal: async () => ({
  kind: h.ally ? "aliado" : "dtd", name: h.ally ? "Aliado ficticio" : "DTD Cargo",
  legalName: "Entidad ficticia", supportEmail: "ayuda@example.invalid", supportWebsite: "https://example.invalid",
}) }));
vi.mock("@/components/BrandMark", () => ({ BrandMark: () => <span data-logo>Logo ficticio</span> }));
vi.mock("./PrintButton", () => ({ PrintButton: () => <button>Imprimir / Guardar PDF</button> }));
import Page from "./page";

function invoice(over: Partial<PortalInvoiceDetail> = {}): PortalInvoiceDetail {
  return { id:"inv-ficticia",tenantId:"tenant-ficticio",clientRif:null,clientDocKind:null,
    code:"FICT-001", clientName:"Cliente ficticio",status:"emitida",currency:"VES",
    fxRate:0.004,ivaRate:16.125,base:1234.5,ivaAmount:199.06125,total:1433.56125,paid:0,
    issuedAt:"2026-01-01",dueDate:"2099-12-31",shipmentCode:"ENV-FICT",shipmentId:null,
    notes:"Nota pública ficticia",createdAt:"2026-01-01T00:00:00Z",
    lines:[{desc:"Concepto ficticio",qty:1234.5,unitPrice:1}],...over };
}
async function ssr() {
  const html = renderToStaticMarkup(await Page({params:Promise.resolve({code:"FICT-001"})}));
  const doc = new DOMParser().parseFromString(html,"text/html");
  return { html, doc, article: doc.querySelector<HTMLElement>("#portal-comprobante")! };
}
afterEach(() => {h.invoice=null;h.client=true;h.ally=false;});

describe("Comprobante HTML: cifras SSR reales", () => {
  it.each([0.004,12.34567891,1e-8,-0.004])("tasa %s conserva precisión y no modifica DTO", async fxRate => {
    h.invoice=invoice({fxRate});
    const before=JSON.stringify(h.invoice);const modelo=buildComprobante(h.invoice);
    const {article}=await ssr();
    expect(article.textContent).toContain(`VES · BCV ${fxRate.toLocaleString("es-VE",{maximumSignificantDigits:21})}`);
    expect(article.querySelector("tbody tr")?.children[1].textContent).toBe("1.234,5");
    expect(article.textContent).toContain("IVA (16,125%)");
    expect(article.textContent).toContain("VES 1.234,50");
    expect(JSON.stringify(h.invoice)).toBe(before);expect(buildComprobante(h.invoice)).toEqual(modelo);
  });
  it.each([0,0.0001,-1234.5])("cantidad %s conserva signo, escala y cálculo", async qty => {
    h.invoice=invoice({lines:[{desc:"Ajuste ficticio",qty,unitPrice:12.5}]});
    const {article}=await ssr();
    expect(article.querySelector("tbody tr")?.children[1].textContent).toBe(qty.toLocaleString("es-VE",{maximumSignificantDigits:21}));
    expect(buildComprobante(h.invoice).lines[0].subtotal).toBe(qty*12.5);
  });
  it.each(["USD","CNY","VES","USDT"] as const)("moneda %s conserva identidad y negativos",async currency=>{
    h.invoice=invoice({currency,total:-12.5,base:-12.5,ivaRate:0,ivaAmount:0});
    expect((await ssr()).article.textContent).toContain(`${currency} -12,50`);
  });
  it.each(["invoice","client"])("sin %s mantiene gate 404", async missing=>{
    h.invoice=missing==="invoice"?null:invoice();h.client=missing!=="client";
    await expect(ssr()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("Comprobante HTML: hoja y controles separados BD-076", () => {
  it.each([false,true])("marca aliada=%s conserva identidad pública y privacidad del markbox",async ally=>{
    h.ally=ally;h.invoice=invoice();
    const {article,doc,html}=await ssr();
    const vino=[...article.querySelectorAll<HTMLElement>("[style]")].filter(e=>e.style.color==="var(--doc-wine)");
    expect(vino.map(e=>e.textContent)).toEqual(ally?["Aliado ficticio"]:[]);
    expect(article.querySelector("header")?.style.borderBottom).toBe("2px solid var(--doc-wine)");
    expect(article.textContent).toContain("YY-1234");expect(article.textContent).not.toContain("XX-YY-1234");
    expect(article.textContent).toContain("ayuda@example.invalid");expect(article.textContent).toContain("https://example.invalid");
    expect(article.textContent).toContain("Entidad ficticia");expect(article.textContent).toContain("Nota pública ficticia");
    expect(article.textContent).toContain(ally?"Aliado ficticio":"DTD Cargo");
    if(ally)expect(article.textContent).not.toContain("Con Confianza");
    const estado=[...article.querySelectorAll("span")].find(e=>e.textContent==="Pendiente");
    expect(estado?.style.color).toBe("var(--doc-ink)");
    expect(article.querySelector("button")).toBeNull();
    expect(doc.querySelector("[data-print-hide] button")?.textContent).toContain("Imprimir");
    expect(html).toContain("[data-print-hide] { display: none !important; }");
    expect(html).toContain("#portal-comprobante, #portal-comprobante * { visibility: visible !important; }");
  });
  it.each([
    {status:"anulada" as const,paid:300,total:1000,label:"Anulada"},
    {status:"emitida" as const,paid:1500,total:1000,label:"Pagada"},
    {status:"emitida" as const,paid:0,total:1000,label:"Pendiente"},
  ])("estado $label se entiende sin color",async caso=>{
    h.invoice=invoice(caso);const {article}=await ssr();
    expect(article.textContent).toContain(caso.label);
    if(caso.status==="anulada")expect(article.textContent).toContain("lo que pagaste en ella no se descuenta");
    if(caso.paid>=caso.total || caso.status==="anulada")expect(article.textContent).not.toContain("Saldo pendiente");
    expect(article.textContent).toContain("Total");
    if(caso.paid>0)expect(article.textContent).toContain("Pagado");
  });
});
