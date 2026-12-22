/**
 * guardarAccionesRapidasAction (SDD-0735): sólo ids del catálogo, payload
 * compacto y sólo la clave `studio_shortcuts` del metadata propio.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  user: { id: "u1" } as { id: string } | null,
  updateError: null as { message: string } | null,
  updateUser: vi.fn(),
}));

vi.mock("@/lib/db/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: db.user } }),
      updateUser: async (attrs: unknown) => {
        db.updateUser(attrs);
        return { data: {}, error: db.updateError };
      },
    },
  }),
}));

import { guardarAccionesRapidasAction } from "./acciones-rapidas-actions";

beforeEach(() => {
  db.user = { id: "u1" };
  db.updateError = null;
  db.updateUser.mockClear();
});

describe("guardarAccionesRapidasAction", () => {
  it("guarda acciones y favoritos en studio_shortcuts y nada más", async () => {
    const entrada = {
      acciones: ["cliente-nuevo", "recepcion-cn"],
      favoritos: ["cartera-por-vencer"],
    };
    expect(await guardarAccionesRapidasAction(entrada)).toEqual({ ok: true });
    expect(db.updateUser).toHaveBeenCalledWith({ data: { studio_shortcuts: entrada } });
  });

  it("descarta campos de más: no se cuelan otras claves al metadata", async () => {
    await guardarAccionesRapidasAction({
      acciones: ["cliente-nuevo"],
      favoritos: [],
      role: "admin",
    } as unknown as Parameters<typeof guardarAccionesRapidasAction>[0]);
    expect(db.updateUser).toHaveBeenCalledWith({
      data: { studio_shortcuts: { acciones: ["cliente-nuevo"], favoritos: [] } },
    });
  });

  it.each([
    { acciones: ["inventada"], favoritos: [] },
    { acciones: [], favoritos: ["inventada"] },
    { acciones: ["cliente-nuevo", "cliente-nuevo"], favoritos: [] },
    { acciones: ["cliente-nuevo"] },
    null,
    "cliente-nuevo",
  ])("rechaza %j sin escribir", async (entrada) => {
    expect(await guardarAccionesRapidasAction(entrada as never)).toEqual({
      error: "Las acciones rápidas no son válidas.",
    });
    expect(db.updateUser).not.toHaveBeenCalled();
  });

  it("sin sesión no guarda", async () => {
    db.user = null;
    expect(await guardarAccionesRapidasAction({ acciones: [], favoritos: [] })).toEqual({
      error: "Inicia sesión primero.",
    });
    expect(db.updateUser).not.toHaveBeenCalled();
  });

  it("si Auth falla, lo dice sin filtrar el detalle", async () => {
    db.updateError = { message: "detalle interno" };
    expect(await guardarAccionesRapidasAction({ acciones: [], favoritos: [] })).toEqual({
      error: "No se pudo guardar en tu usuario.",
    });
  });
});
