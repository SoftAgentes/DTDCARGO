import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { casosAnuales, leadFicticio as lead, pipelinesFicticios as pipelines, statusesFicticios as statuses } from "./__tests__/annual-billing-fixtures";
import { agingBuckets, conversionStats, emailCoverage, funnelHealth, ownershipDistribution, valueContrast, type KommoDireccionData } from "@/lib/studio/kommo-analytics";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("./StageMapConfig", () => ({ StageMapConfig: () => null }));
vi.mock("./MarkboxFieldConfig", () => ({ MarkboxFieldConfig: () => null }));
import { DireccionTab } from "./DireccionTab";
afterEach(cleanup);

describe("CRM anual · Dirección conserva contraste y precisión", () => {
  it.each(casosAnuales)("anual $billing.state / $billing.subtotalUsd", ({ billing, monto, estado }) => {
    const original = structuredClone(billing);
    const map = billing.state === "no_disponible" ? null : new Map([["FICT-A",billing]]);
    const data: KommoDireccionData = { totals:{leads:1,contacts:0}, conversion:conversionStats([lead]), convertedCount:1,
      email:emailCoverage([]), funnel:funnelHealth([lead],pipelines,statuses), aging:agingBuckets([lead], Date.parse("2026-10-20T12:00:00Z")),
      ownership:ownershipDistribution([lead]), value:valueContrast([lead],{1:"FICT-A"},map), convertedMarkboxByLead:{1:"FICT-A"},
      valueByLead:{1:billing}, convertedAvailable:true, billingAvailable:map!==null, complete:true };
    const ui = <DireccionTab data={data} writeback={null} pipelines={pipelines} statuses={statuses} stageMap={{}}
      canEditStageMap={false} markboxFields={[]} markboxFieldId={null} markboxContactFields={[]} markboxContactFieldId={null} />;
    expect(renderToStaticMarkup(ui)).toContain(monto);
    render(ui);
    const kpi = screen.getByText("Facturación ERP atribuida").parentElement!;
    expect(kpi).toHaveTextContent(monto);
    expect(kpi).toHaveTextContent(estado);
    expect(kpi.textContent).not.toContain("$9,876.50");
    if (billing.subtotalUsd !== "9876.50") expect(kpi.textContent).not.toMatch(/\$9(?:,876\.50|\.876,50)/);
    const nominal = screen.getByText("Valor en el CRM").parentElement!;
    expect(nominal).toHaveTextContent("$9.876,50");
    expect(nominal.textContent).not.toContain("$9,876.50");
    expect(screen.getAllByText(estado).length).toBeGreaterThan(1);
    expect(screen.getByText("Conversión del CRM")).toBeInTheDocument();
    expect(billing).toEqual(original);
  });
});
