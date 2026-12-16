// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { matchLine } from "../reconcile-actions";

const { revalidatePath, estado } = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  estado: {
    movimientos: [] as Record<string, unknown>[],
    errorActualizacion: null as { code: string; message: string } | null,
  },
}));

vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/studio/rbac-guard", () => ({ moduleEditDenial: async () => null }));
vi.mock("@/lib/db/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "usuario" } } }) },
    from: (tabla: string) => {
      const filtros: [string, unknown][] = [];
      let parche: Record<string, unknown> | undefined;
      let seleccion = "";
      const consulta = {
        update: (cambios: Record<string, unknown>) => {
          parche = cambios;
          return consulta;
        },
        select: (columnas: string) => {
          seleccion = columnas;
          return consulta;
        },
        eq: (columna: string, valor: unknown) => {
          filtros.push([columna, valor]);
          return consulta;
        },
        is: (columna: string, valor: unknown) => consulta.eq(columna, valor),
        maybeSingle: async () => {
          if (tabla === "user_tenants") return { data: { tenant_id: "tenant" }, error: null };
          if (tabla === "journal_entries") {
            return { data: { id: "asiento", status: "asentado", deleted_at: null }, error: null };
          }
          if (tabla !== "bank_statement_lines" || !parche || seleccion !== "id") {
            throw new Error("Se esperaba una actualización del movimiento que devolviera el ID.");
          }
          if (estado.errorActualizacion) return { data: null, error: estado.errorActualizacion };
          const filas = estado.movimientos.filter((fila) =>
            filtros.every(([columna, valor]) => fila[columna] === valor),
          );
          if (filas.length !== 1) return { data: null, error: null };
          Object.assign(filas[0], parche);
          return { data: { id: filas[0].id }, error: null };
        },
      };
      return consulta;
    },
  }),
}));

const NO_CONFIRMADO = "No se confirmó la conciliación. Actualiza el extracto y revisa el movimiento.";

beforeEach(() => {
  revalidatePath.mockClear();
  estado.errorActualizacion = null;
  estado.movimientos = [{
    id: "movimiento", tenant_id: "tenant", status: "pending", matched_entry_id: null,
  }];
});

describe("SDD-0105 · confirmación de una conciliación", () => {
  it("devuelve éxito al ligar exactamente un movimiento pendiente, con confianza baja", async () => {
    await expect(matchLine("movimiento", "asiento", "low")).resolves.toEqual({ ok: true });
    expect(estado.movimientos[0]).toMatchObject({
      status: "matched", matched_entry_id: "asiento", match_confidence: "low", reconciled_by: "usuario",
    });
    expect(revalidatePath).toHaveBeenCalledExactlyOnceWith("/studio/contabilidad");
  });

  it.each([
    ["un ID diferente", { id: "otro" }],
    ["un movimiento de otro tenant", { tenant_id: "ajeno" }],
    ["un movimiento que pasó a manual", { status: "manual" }],
    ["un vínculo anterior", { matched_entry_id: "anterior" }],
  ])("rechaza confirmar %s", async (_caso, cambio) => {
    Object.assign(estado.movimientos[0], cambio);
    const previo = { ...estado.movimientos[0] };
    await expect(matchLine("movimiento", "asiento")).resolves.toEqual({ error: NO_CONFIRMADO });
    expect(estado.movimientos).toEqual([previo]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("la repetición no sobreescribe la primera conciliación", async () => {
    await expect(matchLine("movimiento", "asiento", "low")).resolves.toEqual({ ok: true });
    const previo = { ...estado.movimientos[0] };
    await expect(matchLine("movimiento", "asiento", "high")).resolves.toEqual({ error: NO_CONFIRMADO });
    expect(estado.movimientos).toEqual([previo]);
    expect(revalidatePath).toHaveBeenCalledTimes(1);
  });

  it("conserva el mensaje de asiento ligado a otro movimiento", async () => {
    estado.errorActualizacion = { code: "23505", message: "duplicado" };
    await expect(matchLine("movimiento", "asiento")).resolves.toEqual({
      error: "Ese asiento ya está conciliado con otro movimiento.",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
