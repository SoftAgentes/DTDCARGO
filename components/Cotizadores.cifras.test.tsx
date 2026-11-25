import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { FclCalculator } from "./FclCalculator";
import { CalculadoraForm } from "./CalculadoraForm";
import { fmtNumeroPantalla } from "@/lib/shared/cifras";
import { calcFclEstimate } from "@/lib/calc/fcl";
import { calcularEnvioLCL, mensajeDestinoSinCobertura, whatsappTextFromCotizacion, type Ciudad } from "@/lib/calculadora";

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
  it("localiza días FCL en pantalla y texto del enlace sin abrirlo", () => {
    render(<FclCalculator routes={[{ ...routes[0], transitDays: 1234.5 }]} />);
    expect(screen.getByText("1.234,5 días")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Coordinar este FCL" }) as HTMLAnchorElement;
    expect(new URL(link.href).searchParams.get("text")).toContain("Tránsito aprox: 1.234,5 días");
    fireEvent.change(screen.getByLabelText("Contenedores"), { target: { value: "1234" } });
    expect(screen.getByText("1.234")).toBeInTheDocument();
    expect(new URL(link.href).searchParams.get("text")).toContain("Contenedores: 1.234");
  });
  it("el aviso previo a la carga y la alerta del motor usan el mismo copy de ciudad", () => {
    const ciudades: Ciudad[] = [
      { id: "fuera-ficticia", label: "Ciudad sin cobertura ficticia", km: 0, casco: false, ventaCbm: null, cubierta: false, cercana: "vecina-ficticia" },
      { id: "vecina-ficticia", label: "Vecina ficticia", km: 0, casco: false, ventaCbm: 1234.5, cubierta: true },
    ];
    render(<CalculadoraForm directWhatsApp ciudades={ciudades} />);
    const esperado = mensajeDestinoSinCobertura(ciudades[0].label, { label: ciudades[1].label, ventaCbm: 1234.5 });
    expect(esperado).toContain("$1.234,50");
    expect(screen.getAllByText(esperado)).toHaveLength(1);
    fireEvent.change(screen.getByPlaceholderText("12"), { target: { value: "2,5" } });
    fireEvent.change(screen.getByPlaceholderText("4800"), { target: { value: "200" } });
    const input = { cbmTotal: 2.5, pesoKg: 200, ciudadId: ciudades[0].id, embalaje: "estandar" as const };
    const cot = calcularEnvioLCL(input, undefined, ciudades);
    expect(cot.alerta?.mensaje).toBe(esperado);
    expect(screen.getAllByText(esperado).length).toBeGreaterThanOrEqual(2);
    expect(whatsappTextFromCotizacion(cot, input)).toContain(esperado);
  });
  it("localiza líneas humanas DDP sin modificar las cantidades del motor", () => {
    const input = { cbmTotal: 2.5, pesoKg: 200.5, ciudadId: "valencia", embalaje: "estandar" as const };
    const cot = calcularEnvioLCL(input);
    const text = whatsappTextFromCotizacion(cot, input);
    expect(text).toContain("CBM total: 2,5 m³");
    expect(text).toContain("Peso total: 200,5 kg");
    expect(text).toContain("Estimado web: US$2.125,00");
  });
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
