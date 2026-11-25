import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { FclCalculator } from "./FclCalculator";
import { CalculadoraForm } from "./CalculadoraForm";
import { fmtNumeroPantalla } from "@/lib/shared/cifras";
import { calcFclEstimate } from "@/lib/calc/fcl";

afterEach(cleanup);
vi.mock("@/lib/fonts", () => ({ jetbrainsMono: { variable: "" } }));
vi.mock("@/components/Nav", () => ({ Nav: () => null }));
vi.mock("@/components/Footer", () => ({ Footer: () => null }));
vi.mock("@/components/WhatsAppFAB", () => ({ WhatsAppFAB: () => null }));
vi.mock("@/lib/public/rates-queries", () => ({
  getPublicFclRoutes: async () => [{ origin: "Origen ficticio", destination: "Puerto ficticio", flatRate: 12345.67, minCharge: null, transitDays: 40, validUntil: null }],
  getPublicCbmRate: async () => ({ per_cbm: 1234.56, min_charge: 50, valid_until: null }),
  getPublicCalculatorConfig: async () => null,
  getPublicCalculatorCities: async () => [],
  getPublicCarrierTariffs: async () => [],
  combinarDestinos: () => [],
}));
const routes = [{ origin: "Origen ficticio", destination: "Puerto ficticio", flatRate: 12345.67, minCharge: null, transitDays: 40, validUntil: null }];
describe("SDD-0687 cotizadores públicos", () => {
  it("páginas y embeds reales comparten presentación SSR con fuentes ficticias", async () => {
    const fcl = (await import("@/app/fcl/page")).default;
    const fclEmbed = (await import("@/app/fcl/embed/page")).default;
    const tarifas = (await import("@/app/tarifas/page")).default;
    const tarifasEmbed = (await import("@/app/tarifas/embed/page")).default;
    expect(renderToString(await fcl())).toContain("$12.346");
    expect(renderToString(await fclEmbed({ searchParams: Promise.resolve({}) }))).toContain("$12.346");
    expect(renderToString(await tarifas())).toContain("1.235");
    expect(renderToString(await tarifasEmbed({ searchParams: Promise.resolve({}) }))).toContain("1.235");
  });
  it("SSR muestra miles VE y conserva redondeo entero FCL y multiplicación", () => {
    expect(renderToString(<FclCalculator routes={routes} />)).toContain("$12.346");
    render(<FclCalculator routes={routes} />);
    fireEvent.change(screen.getByLabelText("Contenedores"), { target: { value: "2" } });
    expect(screen.getByText("$24.691")).toBeInTheDocument();
    expect(calcFclEstimate(routes[0], { containers: 2 }).total).toBe(24691.34);
    const link = screen.getByRole("link", { name: "Coordinar este FCL" }) as HTMLAnchorElement;
    expect(new URL(link.href).hostname).toBe("wa.me");
    expect(new URL(link.href).searchParams.get("text")).toContain("Estimado: $24.691 USD");
  });
  it("conserva el modo vacío FCL", () => {
    render(<FclCalculator routes={[]} />);
    expect(screen.getByRole("link", { name: "Pedir mi tarifa FCL" })).toHaveAttribute("href", expect.stringContaining("wa.me"));
    expect(screen.queryByLabelText("Contenedores")).toBeNull();
  });
  it.each(["0.01", "0,01"])("admite %s, conserva centavos y CBM", value => {
    render(<CalculadoraForm directWhatsApp serverRate={{ per_cbm: 850, min_charge: 50, valid_until: null }} />);
    fireEvent.change(screen.getByPlaceholderText("12"), { target: { value } });
    fireEvent.change(screen.getByPlaceholderText("4800"), { target: { value: "2" } });
    expect(screen.getByText("$8,50")).toBeInTheDocument();
    expect(screen.getByText("0,01 CBM × $850")).toBeInTheDocument();
  });
  it("agrupa miles incluso cuatro dígitos sin perder decimales contractuales", () => {
    expect(fmtNumeroPantalla(1234.5, { minimumFractionDigits: 2, maximumFractionDigits: 2 })).toBe("1.234,50");
    expect(fmtNumeroPantalla(1234567, { maximumFractionDigits: 0 })).toBe("1.234.567");
    expect(fmtNumeroPantalla(1.23456)).toBe("1,23456");
  });
});
