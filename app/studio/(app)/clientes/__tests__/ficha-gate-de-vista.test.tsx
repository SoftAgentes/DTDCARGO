/**
 * Defensa en profundidad · la ficha de cliente comprueba la vista del módulo.
 *
 * `/studio/clientes/[markbox]` llama ella misma a `requireModuleView("clients")`
 * antes de leer la ficha, además del layout. Aquí corre el gate REAL
 * (`lib/studio/rbac-guard`) sobre un doble de la sesión, y se espían la consulta
 * de la ficha y el cliente de servicio:
 *   - sin sesión, o con un rol sin el módulo, la página redirige como el layout
 *     y ninguna de las dos se llama;
 *   - con acceso, la página sigue y la consulta sí se llama (control positivo:
 *     el espía está conectado).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  usuario: null as null | { id: string },
  membresia: null as null | { role: string; tenant_id: string; warehouse_scope: string | null },
  getClientByMarkbox: vi.fn(async () => null),
  createAdminClient: vi.fn(() => ({})),
}));

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/lib/db/server", () => ({
  createClient: async () => {
    const fila = {
      select: () => fila,
      eq: () => fila,
      is: () => fila,
      limit: () => fila,
      maybeSingle: async () => ({ data: h.membresia, error: null }),
    };
    return {
      auth: { getUser: async () => ({ data: { user: h.usuario } }) },
      from: () => fila,
    };
  },
}));
vi.mock("@/lib/db/admin", () => ({ createAdminClient: h.createAdminClient }));
vi.mock("@/lib/studio/role-module-overrides-queries", () => ({ getRoleModuleOverrides: async () => ({}) }));
vi.mock("@/lib/studio/user-module-grants-queries", () => ({ getMyModuleGrants: async () => ({}) }));
vi.mock("@/lib/studio/client-codigo-viejo", () => ({ markboxVigenteDeCodigoViejo: async () => null }));
vi.mock("@/lib/studio/client-queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/studio/client-queries")>()),
  getClientByMarkbox: h.getClientByMarkbox,
}));

import ClienteDetallePage from "../[markbox]/page";

const abrir = () => ClienteDetallePage({ params: Promise.resolve({ markbox: "DTD-0000" }) });

beforeEach(() => {
  h.usuario = null;
  h.membresia = null;
  h.getClientByMarkbox.mockClear();
  h.createAdminClient.mockClear();
});

describe("ficha de cliente · gate de vista en la página", () => {
  it("sin sesión: redirige al tablero con el aviso del módulo y no lee la ficha", async () => {
    await expect(abrir()).rejects.toThrow("NEXT_REDIRECT /studio/dashboard?denied=clients");
    expect(h.getClientByMarkbox).not.toHaveBeenCalled();
    expect(h.createAdminClient).not.toHaveBeenCalled();
  });

  it("rol sin el módulo de clientes (almacén): redirige y no lee la ficha", async () => {
    h.usuario = { id: "usuario-ficticio" };
    h.membresia = { role: "warehouse", tenant_id: "tenant-ficticio", warehouse_scope: null };
    await expect(abrir()).rejects.toThrow("NEXT_REDIRECT /studio/dashboard?denied=clients");
    expect(h.getClientByMarkbox).not.toHaveBeenCalled();
    expect(h.createAdminClient).not.toHaveBeenCalled();
  });

  it("membresía desactivada (sin fila activa): redirige y no lee la ficha", async () => {
    h.usuario = { id: "usuario-ficticio" };
    h.membresia = null;
    await expect(abrir()).rejects.toThrow("NEXT_REDIRECT /studio/dashboard?denied=clients");
    expect(h.getClientByMarkbox).not.toHaveBeenCalled();
  });

  it("control positivo: con acceso, la página pasa el gate y consulta la ficha", async () => {
    h.usuario = { id: "usuario-ficticio" };
    h.membresia = { role: "commercial", tenant_id: "tenant-ficticio", warehouse_scope: null };
    // La consulta doblada no encuentra la ficha: la página termina en 404, no en redirección.
    await expect(abrir()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(h.getClientByMarkbox).toHaveBeenCalledTimes(1);
  });
});
