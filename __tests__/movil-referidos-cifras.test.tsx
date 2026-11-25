import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MyEmployee, MyPayslip } from "@/lib/studio/nomina/employee-self-queries";
import type { PortalReferralProgram } from "@/lib/portal/portal-referral-queries";

const dobles = vi.hoisted(() => ({ program: vi.fn(), action: vi.fn() }));
vi.mock("@/lib/db/server", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/portal/portal-referral-queries", () => ({ getMyReferralProgram: dobles.program }));
vi.mock("@/lib/portal/portal-queries", () => ({ getProfileCompleteness: async () => null }));
vi.mock("@/app/m/emp/actions", () => ({ updateMyProfileAction: dobles.action, fetchMyPayslipAction: dobles.action }));
vi.mock("@/app/m/emp/_components/MensajesTab", () => ({ MensajesTab: () => null }));
vi.mock("@/app/portal/_components/ReferralInviteForm", () => ({ ReferralInviteForm: () => null }));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({ useToast: () => ({ success: vi.fn() }) }));

import { EmpClient } from "@/app/m/emp/_components/EmpClient";
import { ReciboTab } from "@/app/m/emp/_components/ReciboTab";
import ReferralsPage from "@/app/portal/(app)/referidos/page";

const me: MyEmployee = {
  id: "demo", employee_code: "DEMO", full_name: "Empleado ficticio",
  salary_usd: 12323.5, national_id: null, position_label: null, department: null,
  phone: null, email: null, hire_date: null, bank_name: null, bank_account: null,
  bank_account_type: null, status: "activo",
};
const payslip: MyPayslip = {
  line_id: "demo", run_id: "demo", period_label: "Demo", run_status: "confirmado",
  paid_at: null, confirmed_at: null, employee_code: "DEMO", employee_name: "Empleado ficticio",
  base_salary_usd: 12323.5, worked_days: 15, overtime_hours: 0, night_hours: 0,
  overtime_pay_usd: 0, night_pay_usd: 0, loan_deduction_usd: 12.25,
  statutory_deductions_usd: 0, gross_usd: 12323.5, total_deductions_usd: 12.25,
  net_usd: 12311.25, breakdown: [],
};
function program(): PortalReferralProgram {
  return {
    shareCode: "REF-DEMO", tier: {
      tier: { id: "bronze", label: "Demo", tone: "neutral", min: 0, benefits: [] },
      next: { id: "silver", label: "Siguiente", tone: "neutral", min: 20000, benefits: [] },
      pct: 20, toNext: 12323.5,
    },
    billing: { state: "completo", subtotalUsd: "12323.50", sinTasaCount: 0 }, billedUsd: 12323.5,
    referredReward: 12.25, referrerReward: 0, creditsEarnedUsd: 0, pendingCreditsUsd: 0,
    referrals: [{ id: "demo", referredName: "Compra ficticia", referredCompany: null, status: "acreditado", rewardUsd: 12323.5, createdAt: "2026-11-24" }],
  };
}
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("SDD-0687 · importes visibles móvil y referidos", () => {
  it.each([
    ["900719925474099312345.67", "$900.719.925.474.099.312.345,67"],
    ["-12323.50", "−$12.323,50"], ["0.00", "$0,00"],
  ])("lector anual de Referidos conserva %s con la API real", async (subtotalUsd, literal) => {
    const data = program();
    data.billing.subtotalUsd = subtotalUsd;
    data.tier = null;
    const before = JSON.stringify(data);
    dobles.program.mockResolvedValue(data);
    render(await ReferralsPage());
    expect(screen.getByText(`Facturado: ${literal}`, { exact: true })).toBeTruthy();
    expect(JSON.stringify(data)).toBe(before);
  });
  it.each(["es", "zh-CN"])("inicio, perfil y recibo conservan USD y centavos en %s", (idioma) => {
    document.documentElement.lang = idioma;
    render(<EmpClient me={me} payslip={payslip} periods={[]} comms={[]} pendingBank={null} />);
    expect(screen.getByText("$12.311,25")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Perfil" }));
    expect(screen.getByText("$12.323,50")).toBeTruthy();
    expect(screen.getByText("Sueldo (USD)")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Recibo$/ }));
    expect(screen.getByText("$12.323,50")).toBeTruthy();
    expect(screen.getByText("-$12,25")).toBeTruthy();
    expect(screen.getByText("$12.311,25")).toBeTruthy();
    expect(screen.getByText(/Montos en USD/)).toBeTruthy();
    const wa = screen.getByRole("link", { name: /WhatsApp/ }).getAttribute("href")!;
    expect(decodeURIComponent(wa)).toContain("$12.311,25");
    expect(screen.getByRole("link", { name: /Descargar PDF/ }).getAttribute("href")).toBe("/m/emp/recibo/Demo/pdf");
    expect(dobles.action).not.toHaveBeenCalled();
  });

  it.each([[0, "$0,00"], [-12.25, "-$12,25"], [1234567890.12, "$1.234.567.890,12"]])("preserva neto %s y deducciones del desglose", (net_usd, literal) => {
    render(<ReciboTab me={me} initialPayslip={{ ...payslip, net_usd, breakdown: [{ label: "Ingreso demo", amount: 12323.5 }, { label: "Deducción demo", amount: -12.25 }, { label: "Cero demo", amount: 0 }] }} periods={[]} />);
    expect(screen.getByText("Ingreso demo").parentElement?.textContent).toBe("Ingreso demo$12.323,50");
    expect(screen.getByText("Deducción demo").parentElement?.textContent).toBe("Deducción demo-$12,25");
    expect(screen.getByText("Cero demo").parentElement?.textContent).toBe("Cero demo$0,00");
    expect(screen.getByText("Neto a cobrar").parentElement?.textContent).toBe(`Neto a cobrar${literal}`);
  });

  it.each(["es", "zh-CN"])("referidos muestra recompensa, compra, progreso y facturación en %s", async (idioma) => {
    document.documentElement.lang = idioma;
    dobles.program.mockResolvedValue(program());
    render(await ReferralsPage());
    expect(screen.getByText("$12,25", { exact: true })).toBeTruthy();
    expect(screen.getByText("$0,00", { exact: true })).toBeTruthy();
    expect(screen.getByText(/recibe \$12,25 de descuento/)).toBeTruthy();
    expect(screen.getByText(/acredita \$0,00/)).toBeTruthy();
    expect(screen.getByText("+$12.323,50")).toBeTruthy();
    expect(screen.getByText("$12.323,50", { exact: true })).toBeTruthy();
    expect(screen.getByText(/Facturado anual: \$12.323,50/)).toBeTruthy();
    expect(screen.getByText("En construcción")).toBeTruthy();
  });

  it("conserva cada centavo de una cadena anual grande sin Number, y negativo acreditado", async () => {
    const data = program();
    data.tier = null;
    data.billing.subtotalUsd = "1801439850948198624691.33";
    data.referrals[0].rewardUsd = -12.25;
    dobles.program.mockResolvedValue(data);
    render(await ReferralsPage());
    expect(screen.getByText(/Facturado: \$1\.801\.439\.850\.948\.198\.624\.691,33/)).toBeTruthy();
    expect(screen.getByText("-$12,25")).toBeTruthy();
    expect(screen.queryByText("+-$12,25")).toBeNull();
  });
});
