// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }));

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getUser } }),
}));

import { proxy } from "@/proxy";

const recuperar = "/studio/login/recuperar";
const protegidas = [
  "/studio/login/recuperar/otra",
  "/studio/login/recuperarse",
  "/studio/login/recuperar-clave",
  "/studio/reset/confirmar",
  "/studio/resumen",
];

function pedir(ruta: string, metodo: "GET" | "POST" = "GET") {
  return proxy(new NextRequest(`http://127.0.0.1:3000${ruta}`, {
    method: metodo,
    headers: metodo === "POST" ? { "next-action": "accion-ficticia" } : undefined,
  }));
}

function pasa(res: Response) {
  expect(res.status).toBe(200);
  expect(res.headers.get("location")).toBeNull();
  expect(res.headers.get("x-middleware-next")).toBe("1");
}

beforeEach(() => {
  vi.stubEnv("MAINTENANCE_MODE", "0");
  vi.stubEnv("PRACTICA_MODO", "");
  getUser.mockReset().mockResolvedValue({ data: { user: null } });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("proxy · recuperación pública de Studio (SDD-0252)", () => {
  it("deja llegar el GET anónimo a la página exacta, incluso con query", async () => {
    pasa(await pedir(recuperar));
    pasa(await pedir(`${recuperar}?origen=login`));
  });

  it("deja llegar la acción anónima del formulario a la misma ruta", async () => {
    pasa(await pedir(recuperar, "POST"));
    expect(getUser).toHaveBeenCalledOnce();
  });

  it.each(protegidas)("%s sigue protegido para GET y POST sin sesión", async (ruta) => {
    for (const metodo of ["GET", "POST"] as const) {
      const res = await pedir(ruta, metodo);
      expect(res.status).toBe(307);
      expect(new URL(res.headers.get("location")!).pathname).toBe("/studio/login");
    }
  });

  it("con sesión conserva la recuperación y el paso al layout de las rutas protegidas", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "usuario-ficticio" } } });
    for (const metodo of ["GET", "POST"] as const) {
      for (const ruta of [recuperar, ...protegidas]) pasa(await pedir(ruta, metodo));
    }
    const login = await pedir("/studio/login");
    expect(login.status).toBe(307);
    expect(new URL(login.headers.get("location")!).pathname).toBe("/studio/resumen");
  });

  it.each(["GET", "POST"] as const)("mantenimiento corta %s antes de resolver sesión", async (metodo) => {
    vi.stubEnv("MAINTENANCE_MODE", "1");
    const res = await pedir(recuperar, metodo);
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("300");
    expect(getUser).not.toHaveBeenCalled();
  });
});
