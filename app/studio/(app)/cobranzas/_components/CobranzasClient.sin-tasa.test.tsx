import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { computeCollectionKpis, computeFundsSeparation, fundsSeparationSummary } from "@/lib/studio/payment-queries";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
// Edición fuera de esta prueba. El agregado, la tarjeta y sus primitivas son reales.
vi.mock("./CobranzaDrawer", () => ({ CobranzaDrawer: () => null }));
vi.mock("./IdentifyPaymentDrawer", () => ({ IdentifyPaymentDrawer: () => null }));
vi.mock("./UnidentifiedPaymentDrawer", () => ({ UnidentifiedPaymentDrawer: () => null }));
vi.mock("./RecordatoriosDrawer", () => ({ RecordatoriosDrawer: () => null }));
import { CobranzasClient } from "./CobranzasClient";

const range = { from: "2026-06-01", to: "2026-06-30" };
type Receipt = Parameters<typeof computeFundsSeparation>[0][number];
const missing: Receipt = { amount: 700, currency: "CNY", fx_rate: null, fund_class: "third_party", application_status: "recibido_sin_ref" };
const known: Receipt = { amount: 20, currency: "USD", fx_rate: null, fund_class: "local_revenue", application_status: "aplicado" };

async function view(receipts: Receipt[]) {
  // Adaptador real, incluidas las señales de presentación previas a coerción.
  const rows=receipts.map((r,i)=>({...r,id:`receipt-demo-${i}`}));
  const client={from:()=>{
    let page=rows;
    const q:Record<string,unknown>={};
    for(const m of ["select","is","gte","lte","order"])q[m]=()=>q;
    q.range=(from:number,to:number)=>{page=rows.slice(from,to+1);return q;};
    q.then=(resolve:(result:unknown)=>void)=>resolve({data:page,error:null});return q;
  }} as unknown as SupabaseClient;
  const separation = await fundsSeparationSummary(client, range, true);
  render(<CobranzasClient receivables={[]} kpis={computeCollectionKpis([])} cashAccounts={[]} unidentified={[]} separation={separation} />);
  return within(screen.getByText("Separación de fondos · mandato").closest("section")!);
}
afterEach(cleanup);

describe("0572 revisión · fondos con conversión incompleta", () => {
  it.each([true, false])("no inventa total para los rubros sin tasa, mezcla=%s", async (mixed) => {
    const card = await view(mixed ? [missing, known] : [missing]);
    expect(card.getByText(/sin identificar · 1 pago/i)).toBeInTheDocument();
    expect(card.getByText(/1 cobro sin tasa/i)).toBeInTheDocument();
    const tercero=card.getByRole("region",{name:"Fondos de terceros · equivalente USD"});
    expect(tercero.firstElementChild).toHaveTextContent(/^—$/);
    expect(within(tercero).getByText("Importe no disponible como total completo.")).toBeInTheDocument();
    expect(within(tercero).queryByText(/Subtotal parcial/)).toBeNull();
    if (mixed) expect(card.getByRole("region",{name:"Ingreso local · equivalente USD"}).firstElementChild).toHaveTextContent(/^\$20,00$/);
    expect(card.queryByText(/sin identificar · 0 pago/i)).not.toBeInTheDocument();
  });

  it("cero conocido mantiene el cero sin aviso falso", async () => {
    const card = await view([{ ...known, amount: 0 }]);
    for(const label of ["Fondos de terceros","Ingreso local","Sin identificar"]){
      expect(card.getByRole("region",{name:`${label} · equivalente USD`}).firstElementChild).toHaveTextContent(/^\$0,00$/);
    }
    expect(card.queryByText(/sin tasa|subtotal|conversión incompleta/i)).not.toBeInTheDocument();
  });

  it("solo rotula parcial cuando el mismo rubro tiene una parte convertible", async()=>{
    const card=await view([missing,{...known,fund_class:"third_party",application_status:"recibido_sin_ref"}]);
    const tercero=within(card.getByRole("region",{name:"Fondos de terceros · equivalente USD"}));
    expect(tercero.getByText(/Subtotal parcial convertido a USD: \$20,00/)).toBeInTheDocument();
    expect(tercero.getByText("Importe no disponible como total completo.")).toBeInTheDocument();
  });
});
