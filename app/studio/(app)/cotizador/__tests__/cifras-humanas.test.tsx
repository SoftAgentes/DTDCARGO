import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/app/studio/_components/ui/ToastProvider";
import { calcQuoteTotal, type Quote } from "@/lib/studio/quote-types";
import type { SugerenciaTarifa } from "../actions";

const dobles = vi.hoisted(() => ({
  quote: vi.fn(), sugerencia: vi.fn(), crear: vi.fn(), actualizar: vi.fn(),
}));
vi.mock("@/lib/db/server", () => ({ createClient: () => {
  const lectura = { select: () => lectura, eq: () => lectura, is: () => lectura, maybeSingle: async () => ({ data: { phone: null } }) };
  return { from: () => lectura };
} }));
vi.mock("@/lib/studio/quote-queries", () => ({ getQuoteByCode: dobles.quote }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(), usePathname: () => "/studio/cotizador",
  notFound: () => { throw new Error("No encontrado"); },
}));
vi.mock("../actions", () => ({ createQuote: dobles.crear, updateQuote: dobles.actualizar,
  lookupSuggestedRate: dobles.sugerencia, softDeleteQuote: vi.fn() }));
vi.mock("../_components/QuoteDetailClient", () => ({ QuoteDetailClient: () => null }));
vi.mock("@/app/studio/_components/ui/ClientCombobox", () => ({ ClientCombobox: () => null }));
import Detail from "../[code]/page";
import { QuoteDrawer } from "../_components/QuoteDrawer";
import { CotizadorClient } from "../_components/CotizadorClient";

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); dobles.sugerencia.mockResolvedValue(null); });
function fixture(flat = false, extra: Partial<Quote> = {}): Quote {
  const data = {
    id: "q-ficticia", tenant_id: "tenant-ficticio", quote_code: "COT-00123", client_markbox: "00123",
    client_name: "Cliente de prueba", service: flat ? "fcl_directo" : "consolidado_lcl",
    origin: "Origen ficticio", destination: "Destino ficticio", cbm: flat ? null : 93.96,
    weight_kg: 1234.5, boxes: 1234, packaging: "paleta", rate_per_cbm: flat ? null : 12.5,
    flat_rate: flat ? 1174.5 : null, rate_used_id: null, subtotal_usd: 1174.5,
    packaging_cost: 60, total_usd: 1234.5, status: "draft", valid_until: "2099-12-31",
    sent_at: null, accepted_at: null, converted_to_shipment_id: null, sales_order_id: null,
    notes: null, prospect_name: null, prospect_email: null, prospect_whatsapp: null, nota: null,
    source: "studio", created_at: "2026-01-01T12:00:00Z", updated_at: "2026-01-01T12:00:00Z", deleted_at: null,
  } satisfies Quote;
  return { ...data, ...extra };
}
function campo(label: string) { return screen.getByText(label, { exact: true }).parentElement!; }
async function detalle(q: Quote) {
  dobles.quote.mockResolvedValue(q);
  const copia = structuredClone(q);
  const view = render(await Detail({ params: Promise.resolve({ code: q.quote_code }) }));
  expect(q).toEqual(copia);
  return view;
}
function drawer(q: Quote) { return render(<ToastProvider><QuoteDrawer mode="edit" quote={q} onClose={vi.fn()}/></ToastProvider>); }

describe("Cotizador: cifras por región real", () => {
  it.each([false, true])("detalle en modo flat=%s", async flat => {
    const q = fixture(flat);
    await detalle(q);
    const card = screen.getByText("Total estimado").closest("section")!;
    expect(card).toHaveTextContent("$1.234,50");
    expect(card).toHaveTextContent("Subtotal: $1.174,50");
    expect(card).toHaveTextContent("Embalaje: +$60,00");
    expect(campo("Peso")).toHaveTextContent("1.234,50 kg");
    expect(campo("Cajas")).toHaveTextContent("1.234");
    expect(campo("Volumen")).toHaveTextContent(flat ? "—" : "93,96");
    expect(campo("Tarifa")).toHaveTextContent(flat ? "$1.174,50 flat" : "$12,50/CBM");
    expect(campo("Shipping Mark")).toHaveTextContent("00123");
    expect(card.textContent).not.toContain("1,234.50");
  });
  it.each([0, null])("detalle distingue ausencia y cero en medidas: %s", async n => {
    await detalle(fixture(false, { cbm: n, weight_kg: n, boxes: n, rate_per_cbm: null, flat_rate: null,
      packaging: "carton", subtotal_usd: 0, packaging_cost: 0, total_usd: 0 }));
    expect(campo("Peso")).toHaveTextContent(n === null ? "—" : "0,00 kg");
    expect(campo("Cajas")).toHaveTextContent(n === null ? "—" : "0");
    expect(campo("Volumen")).toHaveTextContent(n === null ? "—" : "0");
    expect(campo("Tarifa")).toHaveTextContent("—");
    expect(screen.getByText("Total estimado").closest("section")).toHaveTextContent("$0,00");
    expect(screen.queryByText("Embalaje:")).toBeNull();
  });
  it("detalle conserva magnitud larga soportada y centavos", async () => {
    await detalle(fixture(true, { flat_rate: 99999939.99, subtotal_usd: 99999939.99,
      total_usd: 99999999.99, weight_kg: 99999999.99 }));
    expect(campo("Tarifa")).toHaveTextContent("$99.999.939,99 flat");
    expect(campo("Peso")).toHaveTextContent("99.999.999,99 kg");
    expect(screen.getByText("Total estimado").closest("section")).toHaveTextContent("$99.999.999,99");
  });
  it.each([false, true])("listado en modo flat=%s", flat => {
    render(<ToastProvider><CotizadorClient quotes={[fixture(flat)]} filters={{status:"all",source:"all"}}/></ToastProvider>);
    const fila = screen.getByText("COT-00123").closest("a")!;
    expect(fila).toHaveTextContent("$1.234,50");
    expect(fila).toHaveAttribute("href", "/studio/cotizador/COT-00123");
    expect(fila).not.toHaveTextContent("1,234.50");
  });
  it.each([false, true])("drawer conserva resumen y transporte en flat=%s", flat => {
    const q = fixture(flat); const view = drawer(q);
    const calculado = calcQuoteTotal({service:q.service,cbm:q.cbm,ratePerCbm:q.rate_per_cbm,flatRate:q.flat_rate,packaging:q.packaging});
    expect(calculado).toEqual({subtotal:1174.5,packagingCost:60,total:1234.5});
    expect(campo("Subtotal flete")).toHaveTextContent("$1.174,50");
    expect(screen.getByText("Total", {exact:true}).parentElement!.parentElement).toHaveTextContent("$1.234,50");
    expect(screen.getAllByText("+$60,00").length).toBeGreaterThanOrEqual(3);
    const peso = view.container.querySelector(`label[for="${flat ? "qd-weight-flat" : "qd-weight"}"]`)!.parentElement!;
    expect(peso).toHaveTextContent("1.234,50 kg");
    if (!flat) {
      expect(view.container.querySelector('label[for="qd-boxes"]')!.parentElement).toHaveTextContent("1.234");
      expect(view.container.querySelector('label[for="qd-cbm"]')!.parentElement).toHaveTextContent("93,96");
    }
    const form = new FormData(view.container.querySelector("form")!);
    expect(Number(form.get(flat ? "flat_rate" : "rate_per_cbm"))).toBe(flat ? 1174.5 : 12.5);
    expect(form.get("client_markbox")).toBe("00123");
    expect(dobles.crear).not.toHaveBeenCalled(); expect(dobles.actualizar).not.toHaveBeenCalled();
  });
  it.each([false, true])("tarifa de catálogo y piso en flat=%s", async flat => {
    const rate = { id:"r",tenant_id:"t",service:flat ? "fcl_directo" : "consolidado_lcl",origin:"Origen",destination:"Destino",
      per_cbm:flat ? null : 1234.5,flat_rate:flat ? 1234.5 : null,min_charge:1234.5,transit_days:null,
      valid_from:null,valid_until:null,is_public:false,status:"published",notes:null,created_at:"2026-01-01",updated_at:"2026-01-01",deleted_at:null,
      expiry_warn_sent_at:null,expiry_overdue_sent_at:null } satisfies NonNullable<SugerenciaTarifa["rate"]>;
    dobles.sugerencia.mockResolvedValue({rate,origen:"descuento",descuentoPct:8.5,bookName:"Lista ficticia",rateId:"r"} satisfies SugerenciaTarifa);
    drawer(fixture(flat));
    await waitFor(() => expect(screen.getByText("Tarifa en catálogo:", {exact:false})).toHaveTextContent(flat ? "$1.234,50/ctr" : "$1.234,50/CBM"));
    expect(screen.getByText(/el piso de/)).toHaveTextContent("$1.234,50 no lleva descuento");
    expect(screen.getByText(/sobre la de la casa/)).toHaveTextContent("8,5 %");
  });
  it("drawer vacío muestra cero sin inventar cantidades", () => {
    drawer(fixture(false, {cbm:null,weight_kg:null,boxes:null,rate_per_cbm:null,flat_rate:null,packaging:"carton"}));
    expect(campo("Subtotal flete")).toHaveTextContent("$0,00");
    expect(screen.getByText("Total", {exact:true}).parentElement!.parentElement).toHaveTextContent("$0,00");
    expect(screen.queryByText("+$0,00")).toBeNull();
  });
});
