import { beforeEach, describe, expect, it, vi } from "vitest";

const acceso = vi.hoisted(() => ({ bandeja: true, embudos: false }));
const permiso = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  redirect: (ruta: string) => { throw new Error("redirige " + ruta); },
}));
vi.mock("@/lib/studio/crm-acceso-server", () => ({ leerAccesoCrm: async () => acceso }));
vi.mock("@/lib/studio/rbac-guard", () => ({ requireModuleView: permiso }));
vi.mock("@/lib/db/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/studio/conversaciones/conversations-queries", () => ({}));
vi.mock("@/lib/studio/chatwoot/portal-solo-lectura", () => ({}));
vi.mock("../_components/ConversacionesClient", () => ({}));
vi.mock("../_components/GenerateDigestsPanel", () => ({}));
vi.mock("../../crm/_components/CrmPestanas", () => ({}));

import ConversacionesPage from "../page";

describe("Entrada histórica de Soporte", () => {
  beforeEach(() => {
    acceso.bandeja = true;
    permiso.mockReset().mockRejectedValue(new Error("permiso anterior requerido"));
  });

  it("abre Chatwoot sin consultar datos del módulo anterior", async () => {
    await expect(ConversacionesPage({ searchParams: Promise.resolve({}) }))
      .rejects.toThrow("redirige /studio/bandeja");
    expect(permiso).not.toHaveBeenCalled();
  });

  it.each([
    { bandeja: true, c: "hilo-anterior" },
    { bandeja: false, c: undefined },
  ])("conserva el control de acceso anterior para %j", async ({ bandeja, c }) => {
    acceso.bandeja = bandeja;
    await expect(ConversacionesPage({ searchParams: Promise.resolve({ c }) }))
      .rejects.toThrow("permiso anterior requerido");
    expect(permiso).toHaveBeenCalledWith("conversaciones");
  });
});
