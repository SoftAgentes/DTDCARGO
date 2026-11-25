import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { casosAnuales, leadFicticio as lead, pipelinesFicticios as pipelines, statusesFicticios as statuses } from "./__tests__/annual-billing-fixtures";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({ useToast: () => vi.fn() }));
vi.mock("./ConvertLeadDrawer", () => ({ ConvertLeadDrawer: () => null }));
vi.mock("./StageControl", () => ({ StageControl: () => null }));
vi.mock("./LeadActionsButton", () => ({ LeadActionsButton: () => null }));
import { KommoClient } from "./KommoClient";
afterEach(cleanup);

const base = { tab: "asesor" as const, direccion: null, tablero: null, recuperacion: null, embudos: null,
  overview: {leads:1,contacts:0,lastSyncAt:null,connStatus:"active" as const,subdomain:null},
  pipelines, statuses, leads: [lead], filters: {}, convertedAvailable: true, billingAvailable: true,
  contactByLead: {}, pendingOpsByLead: {}, staleOpsByLead: {}, canEdit: false, responsibleUsers: [] };
const nominalAmbasConvenciones = /\$9(?:,876\.50|\.876,50)/;
function fila() { return screen.getByText(lead.name).closest('[role="row"]') as HTMLElement; }

describe("CRM anual · worklist real localizado y exacto", () => {
  it.each(casosAnuales)("anual $billing.state / $billing.subtotalUsd", ({ billing, monto, estado }) => {
    const original = structuredClone(billing);
    render(<KommoClient {...base} convertedLeads={{1:"FICT-A"}} valueByLead={{1:billing}} />);
    const row = fila();
    const importe = within(row).getByText(estado).parentElement!;
    expect(importe).toHaveTextContent(monto);
    expect(within(row).getByTitle(estado)).toHaveTextContent(monto);
    expect(importe.textContent).not.toContain("$9,876.50");
    if (billing.subtotalUsd !== "9876.50") expect(importe.textContent).not.toMatch(nominalAmbasConvenciones);
    expect(billing).toEqual(original);
  });

  it.each(["sin entrada ERP", "cruce ausente", "lectura anual ausente"])("no cae al nominal: %s", (caso) => {
    render(<KommoClient {...base} convertedAvailable={caso !== "cruce ausente"}
      billingAvailable={caso !== "lectura anual ausente"}
      convertedLeads={caso === "cruce ausente" ? {} : {1:"FICT-A"}} valueByLead={{}} />);
    expect(fila()).toHaveTextContent("Facturación anual no disponible");
    expect(fila().textContent).not.toMatch(nominalAmbasConvenciones);
  });

  it("no convertido conserva nominal venezolano, con centavos, en su propia fila", () => {
    render(<KommoClient {...base} convertedLeads={{}} valueByLead={{}} />);
    expect(fila()).toHaveTextContent("$9.876,50");
    expect(fila().textContent).not.toContain("$9,876.50");
    expect(within(fila()).queryByText("Facturación anual no disponible")).toBeNull();
  });

  it.each([0, -50.01])("nominal %s conserva su guarda anterior de precio positivo", (price) => {
    render(<KommoClient {...base} leads={[{...lead,price}]} convertedLeads={{}} valueByLead={{}} />);
    expect(fila().textContent).not.toMatch(/\$0[,.]00|-\$50[,.]01/);
    expect(within(fila()).queryByText("Facturación anual no disponible")).toBeNull();
  });
});
