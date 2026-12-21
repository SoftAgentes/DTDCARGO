import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../../tracking-plan-actions", () => ({
  saveConsolidationTrackingPlan: vi.fn(async () => ({ ok: true })),
}));

import { TrackingPlanCard } from "../TrackingPlanCard";

describe("SDD-0720 · TrackingPlanCard", () => {
  it("muestra la planificación guardada y su vista previa", () => {
    render(
      <TrackingPlanCard
        consolidationId="c1"
        consolidationRef="DTD-CONSOL-0001"
        initialPlan={{
          departureDate: "2099-12-01",
          transitDays: 24,
          arrivalDate: "2099-12-25",
          customsDays: 10,
          warehouseDays: 2,
          deliveryDays: 2,
          published: true,
          updatedAt: null,
        }}
      />,
    );
    expect(screen.getByText(/Seguimiento manual/)).toBeInTheDocument();
    expect(screen.getAllByText(/25 dic/).length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Días en aduana")).toBeInTheDocument();
  });

  it("avisa fechas vencidas sin afirmar que el estado cambió", () => {
    render(
      <TrackingPlanCard
        consolidationId="c1"
        consolidationRef="DTD-CONSOL-0001"
        initialPlan={{
          departureDate: "2020-01-01",
          transitDays: 10,
          arrivalDate: "2020-01-12",
          customsDays: 5,
          warehouseDays: 2,
          deliveryDays: 2,
          published: true,
          updatedAt: null,
        }}
      />,
    );
    expect(screen.getByText(/fechas estimadas vencidas/)).toBeInTheDocument();
    expect(screen.getByText(/el estado no cambia solo/i)).toBeInTheDocument();
  });
});
