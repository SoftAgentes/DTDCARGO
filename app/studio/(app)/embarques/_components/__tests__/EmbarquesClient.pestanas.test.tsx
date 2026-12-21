import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ShipmentListRow } from "@/lib/studio/shipment-queries";

vi.mock("../../actions", () => ({
  deleteShipmentsAction: vi.fn(),
  leerPlanDeBorradoAction: vi.fn(),
  ejecutarPasoDeBorradoAction: vi.fn(),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ show: vi.fn(), success: vi.fn(), info: vi.fn(), error: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }),
}));

const { EmbarquesClient } = await import("../EmbarquesClient");

function envio(i: number, status: ShipmentListRow["status"]): ShipmentListRow {
  return {
    id: `s-${i}`,
    code: `S-2026-${String(i).padStart(4, "0")}`,
    client_name: "Cliente de prueba",
    client_markbox: `DTD-00${i}`,
    origin: "Yiwu",
    destination: "Valencia",
    shipment_service: "puerta_a_puerta_DDP",
    status,
    weight_kg: null,
    volume_m3: 1,
    created_at: `2026-10-0${i}T10:00:00Z`,
  };
}

const ENVIOS = [
  envio(1, "in_warehouse"),
  envio(2, "in_transit"),
  envio(3, "shipped"),
  envio(4, "in_customs"),
  envio(5, "delivered"),
];

afterEach(cleanup);

function pestana(nombre: RegExp) {
  return screen.getByRole("button", { name: nombre });
}

describe("EmbarquesClient · pestañas (SDD-0682)", () => {
  it("abre en camino y ofrece tres estados y un alcance secundario", async () => {
    render(<EmbarquesClient shipments={ENVIOS} adjuntos={undefined} />);
    expect(screen.queryByRole("button", { name: /^(Activos|Todos)/ })).toBeNull();
    expect(pestana(/^En camino/).getAttribute("aria-pressed")).toBe("true");
    expect(pestana(/^En camino/).textContent).toContain("2");
    expect(pestana(/^Entregados/).textContent).toContain("1");
    await userEvent.selectOptions(screen.getByLabelText("Alcance"), "all");
    expect(pestana(/^En camino/).getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(pestana(/^Con alerta/));
    expect(pestana(/^Con alerta/).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByLabelText("Alcance")).toHaveValue("vista");
  });
});
