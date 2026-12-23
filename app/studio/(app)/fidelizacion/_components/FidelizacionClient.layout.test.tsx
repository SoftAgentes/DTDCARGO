/**
 * SDD-0744: Fidelización no desborda en móvil: cabecera con salto de línea,
 * rejilla adaptativa y tabla de referidos con desplazamiento propio. Datos sintéticos.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Referral } from "@/lib/studio/fidelizacion/types";
import { tierCountsFromClients } from "@/lib/studio/fidelizacion/queries";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("./RegisterReferralDrawer", () => ({ RegisterReferralDrawer: () => null }));
vi.mock("./ReferralDrawer", () => ({ ReferralDrawer: () => null }));
vi.mock("./ReferralSettingsDrawer", () => ({ ReferralSettingsDrawer: () => null }));

import { FidelizacionClient } from "./FidelizacionClient";

const REFERIDO = {
  id: "r-sintetico",
  tenant_id: "t-demo",
  referral_code: "REF-2026-9993",
  referrer_client_id: null,
  referrer_markbox: "DTD-9993",
  referred_name: "Referido sintético",
  referred_company: "Empresa ficticia",
  referred_email: null,
  referred_phone: null,
  referred_client_id: null,
  status: "invitado",
  reward_usd: 80,
  lead_id: null,
  notes: null,
  applied_invoice_id: null,
  applied_entry_id: null,
  applied_at: null,
  accredited_reason: null,
  sale_voided_at: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  deleted_at: null,
} as unknown as Referral;

const PROPS = {
  clients: [],
  tierCounts: tierCountsFromClients([]),
  referrals: [REFERIDO],
  stats: { total: 1, activos: 1, acreditados: 0, creditsIssued: 0, convRate: 0 },
  topReferrers: [],
  canApplyCredit: false,
  canAccreditManually: false,
  referralSettings: { referrerRewardUsd: 80, referredRewardUsd: 60 },
  canConfigure: true,
  strandedCredits: [],
  strandedComplete: true,
};

afterEach(cleanup);

describe("SDD-0744 · Fidelización en pantalla angosta", () => {
  it("la cabecera permite salto de línea y las grillas usan min(100%, …)", () => {
    const { container } = render(<FidelizacionClient {...PROPS} />);

    const configurar = screen.getByRole("button", { name: "Configurar referidos" });
    expect((configurar.parentElement as HTMLElement).style.flexWrap).toBe("wrap");

    const grillas = Array.from(container.querySelectorAll("div")).map(
      (el) => el.style.gridTemplateColumns,
    );
    expect(grillas).toContain("repeat(auto-fit, minmax(min(100%, 360px), 1fr))");
  });

  it("la tabla de referidos es una región desplazable con ancho mínimo", () => {
    render(<FidelizacionClient {...PROPS} />);
    fireEvent.click(screen.getByRole("button", { name: /^Referidos/ }));

    const region = screen.getByRole("region", { name: "Referidos" });
    expect(region.tabIndex).toBe(0);
    expect(region.style.overflowX).toBe("auto");
    expect((region.firstElementChild as HTMLElement).style.minWidth).toBe("780px");
    expect(screen.getByText("Referido sintético")).toBeInTheDocument();
  });
});
