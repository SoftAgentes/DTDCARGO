import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { ShipmentListRow } from "@/lib/studio/shipment-queries";
import type { ContenedoresDeEmbarques } from "@/lib/studio/embarques-contenedores";
import { ToastProvider } from "@/app/studio/_components/ui/ToastProvider";
import { EmbarquesClient } from "../EmbarquesClient";

// La lista, selección, cabecera y pestañas son reales. No se abre detalle ni se escribe negocio.
vi.mock("../ShipmentDetailDrawer", () => ({ ShipmentDetailDrawer: () => <div role="dialog">Detalle ficticio</div> }));
vi.mock("../../actions", () => ({ deleteShipmentsAction: vi.fn(async () => { throw Error("Acción real bloqueada"); }) }));

afterEach(cleanup);
const envio = (id: string): ShipmentListRow => ({
  id, code: `FICTICIO-${id}`, client_name: "Cliente ficticio", client_markbox: "DTD-8001",
  origin: "Origen ficticio", destination: "Destino ficticio", shipment_service: "puerta_a_puerta_DDP",
  status: "draft", weight_kg: 1, volume_m3: 1, created_at: "2026-11-24T12:00:00Z",
});
const contenedores: ContenedoresDeEmbarques = {
  contenedores: [
    { id: "c64", ref: "REFERENCIA-NO-COPIABLE", containerNo: "FICT0000001", numeroDtd: 64, status: "zarpado", naviera: null, eta: null, createdAt: "2026-11-01T12:00:00Z" },
    { id: "c63", ref: "REFERENCIA-SIN-NUMERO", containerNo: null, numeroDtd: 63, status: "zarpado", naviera: null, eta: null, createdAt: "2026-10-01T12:00:00Z" },
  ], porEmbarque: { A1: "c64", A2: "c63" },
};
function montar() {
  return render(<ToastProvider><EmbarquesClient pestanaInicial="all" shipments={[envio("A1"), envio("A2")]}
    contenedores={contenedores} adjuntos={undefined} eliminacion={{ estado: "lista", info: {
      A1: { bloqueos: {}, avisos: {} }, A2: { bloqueos: {}, avisos: {} },
    } }} /></ToastProvider>);
}
it("conserva el número sin el botón duplicado y navega sin apilar listas", async () => {
  const user = userEvent.setup();
  montar();
  const region = screen.getByRole("region", { name: "DDP 64" });
  const header = region.querySelector<HTMLButtonElement>("button.emb-cont-header")!;
  expect(header).toHaveTextContent("FICT0000001");
  expect(screen.queryByRole("button", { name: "Copiar contenedor" })).toBeNull();
  expect(screen.queryByText("REFERENCIA-NO-COPIABLE")).toBeNull();
  expect(screen.queryByText("REFERENCIA-SIN-NUMERO")).toBeNull();
  expect(screen.getByRole("region", { name: "DDP 63" })).toBeVisible();
  await user.click(header);
  expect(within(region).queryByRole("checkbox")).toBeNull();
  await user.click(within(region).getByRole("button", { name: "Envíos" }));
  const selected = within(region).getByRole("checkbox", { name: /^Seleccionar FICTICIO-A1$/ });
  await user.click(selected);
  expect(selected).toBeChecked();
  await user.click(within(region).getByRole("button", { name: "Clientes" }));
  expect(within(region).queryByRole("checkbox")).toBeNull();
});
