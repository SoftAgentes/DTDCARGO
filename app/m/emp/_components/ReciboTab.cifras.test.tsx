/**
 * SDD-0687 fase 6a · El recibo del empleado y su texto de WhatsApp salen con el
 * formateador único (`$1.234,50`), los dos iguales. Cierra la fila del recibo
 * en §15.3: el texto ya cambió con la fase 3 y aquí queda fijado.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { MyEmployee, MyPayslip } from "@/lib/studio/nomina/employee-self-queries";

vi.mock("../actions", () => ({ fetchMyPayslipAction: vi.fn() }));

import { ReciboTab } from "./ReciboTab";

afterEach(cleanup);

const me = {
  id: "e1",
  employee_code: "EMP-001",
  full_name: "Empleada Prueba",
} as MyEmployee;

const payslip: MyPayslip = {
  line_id: "l1",
  run_id: "r1",
  period_label: "2026-11",
  run_status: "pagado",
  paid_at: null,
  confirmed_at: null,
  employee_code: "EMP-001",
  employee_name: "Empleada Prueba",
  base_salary_usd: 1500,
  worked_days: 30,
  overtime_hours: 0,
  night_hours: 0,
  overtime_pay_usd: 0,
  night_pay_usd: 0,
  loan_deduction_usd: 0,
  statutory_deductions_usd: 265.5,
  gross_usd: 1500,
  total_deductions_usd: 265.5,
  net_usd: 1234.5,
  breakdown: [],
};

describe("ReciboTab · cifras", () => {
  it("pantalla y WhatsApp en 1.234,50", () => {
    render(<ReciboTab me={me} initialPayslip={payslip} periods={[]} />);
    expect(screen.getAllByText("$1.234,50").length).toBeGreaterThan(0);
    expect(screen.getAllByText("$1.500,00").length).toBeGreaterThan(0);

    const wa = screen
      .getAllByRole("link")
      .find((a) => a.getAttribute("href")?.startsWith("https://wa.me/"));
    expect(wa).toBeDefined();
    const texto = new URL(wa!.getAttribute("href")!).searchParams.get("text") ?? "";
    expect(texto).toContain("Sueldo base: $1.500,00");
    expect(texto).toContain("-Deducciones de ley (SSO/RPE/FAOV): $265,50");
    expect(texto).toContain("*Neto a cobrar: $1.234,50*");
    expect(texto).not.toMatch(/1,234\.50|1,500\.00/);
  });
});
