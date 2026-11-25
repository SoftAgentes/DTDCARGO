import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CalculadoraForm } from "./CalculadoraForm";
import { calcularEnvioLCL, whatsappTextFromCotizacion, type Ciudad } from "@/lib/calculadora";
import { buildEstimadoWhatsAppMessage } from "@/lib/public/estimado-web";
import { buildWhatsAppLink } from "@/lib/design-tokens";
import { buildFleteWhatsAppMessage } from "@/lib/public/cotizador-flete";

const modal = vi.hoisted(() => ({ props: null as null | { buildPayload: (contact: unknown) => Record<string, unknown> } }));
vi.mock("./EstimadoModal", () => ({ EstimadoModal: (props: typeof modal.props) => { modal.props = props; return null; } }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const ciudades: Ciudad[] = [{ id: "ficticia", label: "Destino ficticio", km: 0, casco: true, ventaCbm: 0 }];
function textoDelEnlace(): string {
  const a = screen.getByRole("link", { name: /Enviar por WhatsApp/i }) as HTMLAnchorElement;
  const url = new URL(a.href);
  expect(url.hostname).toBe("wa.me");
  return url.searchParams.get("text")!;
}

describe("borrador humano del cotizador · sin navegación ni envío", () => {
  it.each(["ddp", "consolidado"] as const)("%s: decodifica importe con centavos y precisión de peso", modo => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    render(<CalculadoraForm modo={modo} ciudades={ciudades} directWhatsApp />);
    fireEvent.change(screen.getByLabelText("Tarifa de CBM"), { target: { value: "493,8" } });
    fireEvent.change(screen.getByPlaceholderText("12"), { target: { value: "2,5" } });
    fireEvent.change(screen.getByPlaceholderText("4800"), { target: { value: "1234,5678" } });
    const text = textoDelEnlace();
    expect(text).toContain("• CBM total: 2,5 m³");
    expect(text).toContain("• Peso total: 1.234,5678 kg");
    expect(text).toContain("• Estimado web: US$1.234,50");
    expect(text).toContain("¿Me confirman la tarifa final y los tiempos? (pagas al llegar)");
    expect(open).not.toHaveBeenCalled();
  });
  it("sin peso conserva desde y sin indicar, con total de dos decimales", () => {
    render(<CalculadoraForm ciudades={ciudades} directWhatsApp />);
    fireEvent.change(screen.getByLabelText("Tarifa de CBM"), { target: { value: "493,8" } });
    fireEvent.change(screen.getByPlaceholderText("12"), { target: { value: "2,5" } });
    const text = textoDelEnlace();
    expect(text).toContain("Peso total: sin indicar");
    expect(text).toContain("Estimado web: desde US$1.234,50");
    expect(text).toContain("Todavía no sé el peso de mi carga.");
  });
  it("alerta mantiene cantidades humanas y omite un precio inválido", () => {
    const input = { cbmTotal: 70.1234567, pesoKg: 1234.5678, ciudadId: "ficticia", embalaje: "estandar" as const };
    const cot = calcularEnvioLCL(input, undefined, ciudades);
    const original = JSON.stringify({ input, cot });
    const url = new URL(buildWhatsAppLink(whatsappTextFromCotizacion(cot, input)));
    const text = url.searchParams.get("text")!;
    expect(text).toContain("70,1234567 m³");
    expect(text).toContain("1.234,5678 kg");
    expect(text).toContain("cotización a medida");
    expect(text).not.toContain("Estimado web:");
    expect(JSON.stringify({ input, cot })).toBe(original);
  });
  it("cantidad diminuta, nota y código de estimado permanecen literales", () => {
    const input = { cbmTotal: 1.23e-25, pesoKg: 0, ciudadId: "ficticia", embalaje: "estandar" as const };
    const cot = calcularEnvioLCL(input, undefined, ciudades);
    const nota = "Referencia 1.234,50 / 2.5: conservar & +";
    const code = "EST-2026-001234.50";
    const msg = buildEstimadoWhatsAppMessage({ baseMessage: whatsappTextFromCotizacion(cot, input), nota, estimateCode: code });
    const text = new URL(buildWhatsAppLink(msg)).searchParams.get("text")!;
    expect(text).toContain(`CBM total: 0,${"0".repeat(24)}123 m³`);
    expect(text).toContain(`Nota: ${nota}`);
    expect(text).toContain(`Mi código de estimado: ${code}`);
  });
  it("payload estructurado conserva Numbers y precio del motor", () => {
    render(<CalculadoraForm ciudades={ciudades} />);
    fireEvent.change(screen.getByLabelText("Tarifa de CBM"), { target: { value: "493,8" } });
    fireEvent.change(screen.getByPlaceholderText("12"), { target: { value: "2,5" } });
    fireEvent.change(screen.getByPlaceholderText("4800"), { target: { value: "1234,5678" } });
    const payload = modal.props!.buildPayload({ nombre: "Ficticio", telefono: "", nota: "" });
    expect(payload).toMatchObject({ cbm: 2.5, weightKg: 1234.5678, totalUsd: 1234.5 });
    expect(JSON.parse(JSON.stringify(payload))).toMatchObject({ cbm: 2.5, weightKg: 1234.5678, totalUsd: 1234.5 });
  });
  it("análogo marítimo localiza precio y conserva ruta/modo/firma", () => {
    const msg = buildFleteWhatsAppMessage({ originName: "Origen ficticio", destName: "Puerto ficticio", modeLabel: "Marítimo FCL", priceUsd: 1234.5 });
    const text = new URL(buildWhatsAppLink(msg)).searchParams.get("text")!;
    expect(text).toContain("Origen ficticio → Puerto ficticio");
    expect(text).toContain("Modo: Marítimo FCL");
    expect(text).toContain("Estimado web: desde US$1.234,5");
  });
});
