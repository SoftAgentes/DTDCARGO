/**
 * SDD-0729 · El precio estimado se decide en el SERVIDOR.
 *
 * Sólo who ve Facturación (accounting/admin con la puerta `invoices` abierta)
 * recibe la prop `estimados`, separada de `montos`. Los demás roles no leen
 * tarifas ni reciben el estimado; el portal del cliente no usa esta página.
 * Datos inventados.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { canAccessModule } from "@/lib/studio/rbac";
import type { StudioUserRole } from "@/lib/studio/user-types";

const estado = vi.hoisted(() => ({
  rol: "commercial" as string,
  tablas: [] as string[],
  extras: [] as string[],
  sinFacturacion: false,
}));

const mocks = vi.hoisted(() => ({
  leerEstimados: vi.fn(),
  leerMontos: vi.fn(),
}));

function supabaseDoble() {
  return {
    from(tabla: string) {
      estado.tablas.push(tabla);
      const q = {
        select: () => q,
        in: () => q,
        is: () => q,
        neq: () => q,
        order: () => q,
        then: (res: (r: { data: unknown[]; error: null }) => unknown) =>
          Promise.resolve({ data: [], error: null }).then(res),
      };
      return q;
    },
  };
}

vi.mock("@/lib/db/server", () => ({ createClient: async () => supabaseDoble() }));

vi.mock("@/lib/studio/rbac-guard", () => ({
  requireModuleView: async () => undefined,
  getStudioAccess: async () => ({ role: estado.rol }),
  moduleViewDenial: async (_s: unknown, mod: string) =>
    (mod === "invoices" && estado.sinFacturacion) ||
    !(canAccessModule(estado.rol as StudioUserRole, mod) || estado.extras.includes(mod))
      ? "No tienes permiso para ver esto."
      : null,
}));

vi.mock("@/lib/studio/shipment-queries", () => ({
  listShipments: async () => [
    { id: "s1", shipment_service: "puerta_a_puerta_DDP" },
    { id: "s2", shipment_service: "puerta_a_puerta_DDP" },
  ],
}));
vi.mock("@/lib/studio/documents/adjuntos-queries", () => ({
  contarAdjuntosDeEmbarques: async () => null,
}));
vi.mock("@/lib/studio/documents/adjuntos", () => ({ conteosPorId: () => null }));
vi.mock("@/lib/studio/borrado/servidor", () => ({ leerInfoEmbarques: async () => null }));

vi.mock("@/lib/studio/embarques-contenedores-queries", async (original) => ({
  ...(await original<typeof import("@/lib/studio/embarques-contenedores-queries")>()),
  leerContenedoresDeEmbarques: async () => ({
    contenedores: [
      {
        id: "c64",
        ref: "DTD-CONSOL-0002",
        containerNo: null,
        numeroDtd: 64,
        status: "zarpado",
        naviera: null,
        eta: null,
        createdAt: "2026-09-29T00:00:00Z",
      },
    ],
    // s2 queda FUERA de contenedor a propósito (SDD-0729: la pre-orden fuera
    // de contenedor también debe excluir el estimado).
    porEmbarque: { s1: "c64" },
    cajasPorEmbarque: { s1: 10 },
  }),
  leerRecibidasDeContenedores: async () => null,
  leerMontosDeContenedores: (...a: unknown[]) => mocks.leerMontos(...a),
}));

vi.mock("@/lib/studio/embarques-precio-estimado", () => ({
  leerEstimadosDeEmbarques: (...a: unknown[]) => mocks.leerEstimados(...a),
}));

vi.mock("../_components/EmbarquesClient", () => ({ EmbarquesClient: () => null }));

import EmbarquesPage from "../page";

async function propsDe(rol: string): Promise<Record<string, unknown>> {
  estado.rol = rol;
  const el = (await EmbarquesPage()) as ReactElement<Record<string, unknown>>;
  return el.props;
}

const ESTIMADOS = {
  estado: "lista" as const,
  porEmbarque: { s2: { montoUsd: 1234.5, origen: "publico" as const } },
};

beforeEach(() => {
  estado.tablas = [];
  estado.extras = [];
  estado.sinFacturacion = false;
  mocks.leerEstimados.mockReset();
  mocks.leerEstimados.mockResolvedValue(ESTIMADOS);
  mocks.leerMontos.mockReset();
  mocks.leerMontos.mockResolvedValue({ estado: "lista", porEmbarque: {} });
});

describe("Embarques · precio estimado por rol (SDD-0729)", () => {
  it.each(["commercial", "operations", "support", "warehouse", "marketing"])(
    "%s: no se leen tarifas ni viaja la prop estimados",
    async (rol) => {
      const props = await propsDe(rol);
      expect(mocks.leerEstimados).not.toHaveBeenCalled();
      expect("estimados" in props).toBe(false);
      expect(JSON.stringify(props)).not.toMatch(/estimados|montoUsd/);
    },
  );

  it.each(["accounting", "admin"])(
    "%s: recibe los estimados en una prop separada de los montos",
    async (rol) => {
      const props = await propsDe(rol);
      expect(mocks.leerEstimados).toHaveBeenCalledTimes(1);
      expect(props.estimados).toEqual(ESTIMADOS);
      expect(props.montos).toEqual({ estado: "lista", porEmbarque: {} });
    },
  );

  it("sin la puerta de Facturación abierta no se calcula ni viaja el estimado", async () => {
    estado.sinFacturacion = true;
    const props = await propsDe("accounting");
    expect(mocks.leerEstimados).not.toHaveBeenCalled();
    expect("estimados" in props).toBe(false);
  });

  it("un acceso extra a Facturación sin el rol no recibe el estimado", async () => {
    estado.extras = ["invoices"];
    const props = await propsDe("commercial");
    expect(mocks.leerEstimados).not.toHaveBeenCalled();
    expect("estimados" in props).toBe(false);
  });

  it("SDD-0729: una pre-orden de un embarque fuera de contenedor excluye su estimado", async () => {
    mocks.leerMontos.mockImplementation(
      async (_db: unknown, _datos: unknown, shipmentIds?: readonly string[]) => ({
        estado: "lista",
        porEmbarque: shipmentIds?.includes("s2")
          ? {
              s2: {
                facturas: 1,
                totalUsd: 25,
                pagadoUsd: 0,
                otraMoneda: 0,
                borradores: 1,
                sinFacturarUsd: 25,
                documentos: [],
              },
            }
          : {},
      }),
    );
    mocks.leerEstimados.mockImplementation(
      async (_db: unknown, filas: readonly { id: string }[], opts?: { conFactura?: ReadonlySet<string> }) => ({
        estado: "lista",
        porEmbarque: Object.fromEntries(
          filas
            .filter((s) => !opts?.conFactura?.has(s.id))
            .map((s) => [s.id, { montoUsd: 1000, origen: "publico" }]),
        ),
      }),
    );
    const props = await propsDe("accounting");
    // La página pasa todos los ids a la lectura de montos, no sólo los del contenedor.
    expect(mocks.leerMontos.mock.calls[0][2]).toEqual(["s1", "s2"]);
    // La pre-orden de s2 (fuera de contenedor) entra en conFactura.
    const opts = mocks.leerEstimados.mock.calls[0][2] as { conFactura?: ReadonlySet<string> };
    expect([...(opts.conFactura ?? [])]).toEqual(["s2"]);
    expect(props.montos).toEqual({
      estado: "lista",
      porEmbarque: expect.objectContaining({ s2: expect.objectContaining({ borradores: 1 }) }),
    });
    expect(props.estimados).toEqual({
      estado: "lista",
      porEmbarque: { s1: { montoUsd: 1000, origen: "publico" } },
    });
  });
});
