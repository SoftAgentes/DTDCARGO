/**
 * SDD-0743 · Clientes: la tarjeta GPS del drawer apila su encabezado en
 * pantallas angostas y las acciones de direcciones llegan al alto táctil.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Client } from "@/lib/studio/client-types";
import type { ClientDeliveryAddress } from "@/lib/studio/client-address-types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../../actions", () => ({
  createClientAction: vi.fn(),
  updateClientAction: vi.fn(),
  geocodeClientAddressAction: vi.fn(),
  softDeleteClientAction: vi.fn(),
  addClientAddressAction: vi.fn(),
  setDefaultClientAddressAction: vi.fn(),
  deleteClientAddressAction: vi.fn(),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ show: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }),
}));

import { ClientDrawer } from "../ClientDrawer";
import { DeliveryAddressesCard } from "../DeliveryAddressesCard";

const client: Client = {
  id: "c-1", tenant_id: "t", markbox: "DTD-0101", name: "Cliente Ficticio, C.A.",
  email: "cliente@prueba.test", phone: "+1 202 555 0100", address: "Av. Ficticia 123",
  rif: "J-00000001-0", contact_name: "Contacto Ficticio", tier: "vip", notes: null,
  lat: 10.5, lng: -66.9, registration_channel: "admin", doc_kind: "empresa",
  doc_verify_status: null, doc_verify_source: null, doc_registry_name: null,
  doc_verified_at: null, cedula_photo_path: null, advisor_id: null, aliado_id: null,
  person_id: null, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  deleted_at: null,
};

const direccion: ClientDeliveryAddress = {
  id: "a-1", clientId: client.id, label: "Oficina", line: "Av. Ficticia 123, piso 4",
  city: "Caracas", citySlug: "caracas", state: "Distrito Capital", reference: null, isDefault: false,
};

const RAIZ = process.cwd();
const fuente = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SDD-0743 · Clientes sin recortes", () => {
  it("el encabezado GPS del drawer usa las clases que apilan en angosto", () => {
    const { container } = render(<ClientDrawer mode="edit" client={client} onClose={() => {}} />);
    expect(container.querySelector(".studio-client-gps-head")).not.toBeNull();
    expect(container.querySelector(".studio-client-gps-head-actions")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Buscar desde dirección" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Capturar GPS aquí" })).toBeInTheDocument();
    const css = fuente("app/studio/(app)/clientes/_components/clientes-paneles.css");
    expect(css).toMatch(/@container \(max-width: 460px\)[\s\S]*\.studio-client-gps-head[\s\S]*flex-direction:\s*column/);
    expect(css).toMatch(/\.studio-client-gps-head-actions[\s\S]*justify-content:\s*flex-start/);
  });

  it("las acciones de direcciones llegan al alto mínimo táctil de 32 px", () => {
    render(
      <DeliveryAddressesCard clientId={client.id} markbox={client.markbox} addresses={[direccion]} />,
    );
    expect(screen.getByRole("button", { name: "Predeterminar" })).toHaveStyle({ minHeight: "32px" });
    expect(screen.getByRole("button", { name: "Eliminar" })).toHaveStyle({ minHeight: "32px" });
    expect(screen.getByRole("button", { name: "+ Agregar dirección" })).toHaveStyle({ minHeight: "32px" });
  });
});
