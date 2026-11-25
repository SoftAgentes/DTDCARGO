import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { casosAnuales, leadFicticio as lead, pipelinesFicticios as pipelines, statusesFicticios as statuses } from "./__tests__/annual-billing-fixtures";
import type { AnnualBillingRead } from "@/lib/shared/annual-billing";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("./StageControl", () => ({ StageControl: () => null }));
vi.mock("./LeadActionsButton", () => ({ LeadActionsButton: () => null }));
import { KommoBoardView } from "./KommoBoardView";
afterEach(cleanup);

const base = { pipelines, statuses, leads: [lead], realCountByStatus: {142: 1}, pipelineId: 1,
  subdomain: null, convertedAvailable: true, billingAvailable: true, ownerName: {}, pendingOpsByLead: {},
  staleOpsByLead: {}, asesores: [], canEdit: false, boardCap: 2000 };
const nominalAmbasConvenciones = /\$9(?:,876\.50|\.876,50)/;

describe("CRM anual · tablero real localizado y exacto", () => {
  it.each(casosAnuales)("tarjeta conserva $billing.state / $billing.subtotalUsd", ({ billing, monto, estado }) => {
    const original = structuredClone(billing);
    const props = { ...base, convertedMarkboxByLead: {1: "FICT-A"}, valueByLead: {1: billing} };
    const html = renderToStaticMarkup(<KommoBoardView {...props} />);
    expect(html).toContain(monto);
    render(<KommoBoardView {...props} />);
    const tarjeta = screen.getByText(lead.name).closest("article")!;
    expect(tarjeta).toHaveTextContent(monto);
    expect(within(tarjeta).getByText(estado)).toBeInTheDocument();
    expect(tarjeta.textContent).not.toContain("$9,876.50");
    if (billing.subtotalUsd !== "9876.50") expect(tarjeta.textContent).not.toMatch(nominalAmbasConvenciones);
    const columna = screen.getByRole("region", { name: "Ganado ficticio" });
    expect(columna).toHaveTextContent(`ERP: ${monto}`);
    expect(billing).toEqual(original);
  });

  it("mismo importe anual y nominal comparte convención en la misma columna, sin sumarlos", () => {
    render(<KommoBoardView {...base} leads={[lead, {...lead, id: 2, name: "Caso ficticio nominal"}]}
      realCountByStatus={{142:2}} convertedMarkboxByLead={{1:"FICT-A"}}
      valueByLead={{1:{state:"completo",subtotalUsd:"9876.50",sinTasaCount:0}}} />);
    const columna = screen.getByRole("region", { name: "Ganado ficticio" });
    expect(columna).toHaveTextContent("ERP: $9.876,50");
    expect(columna).toHaveTextContent("Valor nominal CRM: $9.876,50");
    expect(columna.textContent).not.toContain("$9,876.50");
    expect(columna.textContent).not.toContain("$19.753,00");
    expect(screen.getByText("Caso ficticio nominal").closest("article")).toHaveTextContent("$9.876,50");
  });

  it.each(["sin entrada ERP", "cruce ausente", "lectura anual ausente"])("no cae al nominal: %s", (caso) => {
    render(<KommoBoardView {...base} convertedAvailable={caso !== "cruce ausente"}
      billingAvailable={caso !== "lectura anual ausente"}
      convertedMarkboxByLead={caso === "cruce ausente" ? {} : {1:"FICT-A"}} valueByLead={{}} />);
    const tarjeta = screen.getByText(lead.name).closest("article")!;
    expect(tarjeta).toHaveTextContent("Facturación anual no disponible");
    expect(tarjeta.textContent).not.toMatch(nominalAmbasConvenciones);
  });

  it("un cruce parcial conserva anual desconocido y nominal independiente de otra tarjeta", () => {
    const billing: AnnualBillingRead = {state:"sin_tasa",subtotalUsd:"100.01",sinTasaCount:1200};
    render(<KommoBoardView {...base} leads={[lead,{...lead,id:2,name:"Nominal independiente"},{...lead,id:3,name:"ERP ausente"}]}
      realCountByStatus={{142:3}} convertedMarkboxByLead={{1:"FICT-A",3:"FICT-C"}} valueByLead={{1:billing}} />);
    const columna = screen.getByRole("region", { name: "Ganado ficticio" });
    expect(columna).toHaveTextContent("ERP: —");
    expect(columna).toHaveTextContent("Valor nominal CRM: $9.876,50");
    expect(screen.getByText(lead.name).closest("article")).toHaveTextContent("$100,01Subtotal parcial · 1.200 facturas sin tasa");
    expect(screen.getByText("ERP ausente").closest("article")!.textContent).not.toMatch(nominalAmbasConvenciones);
  });
});
