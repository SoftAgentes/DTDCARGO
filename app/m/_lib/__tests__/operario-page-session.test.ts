/**
 * SDD-0746 · D11 — cookie `dtd_op` inválida en `/m/*` no puede tumbar la
 * pantalla con 500. El guardia de páginas valida formato, delega cuando el
 * UUID es válido y absorbe el error de mutación de cookie del Server Component.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OperarioSession } from "@/lib/studio/operario-types";

const mocks = vi.hoisted(() => ({
  cookieValue: undefined as string | undefined,
  getCurrentOperario: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "dtd_op" && mocks.cookieValue !== undefined
        ? { name, value: mocks.cookieValue }
        : undefined,
  }),
}));

vi.mock("@/lib/auth/operario-session", () => ({
  getCurrentOperario: mocks.getCurrentOperario,
}));

import {
  getOperarioForPage,
  isOperarioIdFormat,
} from "../operario-page-session";

const RAÍZ = process.cwd();
const leer = (rel: string) => readFileSync(join(RAÍZ, rel), "utf8");

const UUID_VALIDO = "aaaaaaaa-0000-4000-8000-000000000001";

const SESION: OperarioSession = {
  operario_id: UUID_VALIDO,
  tenant_id: "33333333-3333-4333-8333-333333333333",
  warehouse_id: null,
  display_name: "Operario Demo",
  display_name_cn: null,
  role: "operario",
  roles: ["operario"],
  region: "cn",
  tms_driver_id: null,
  current_mode: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cookieValue = undefined;
  mocks.getCurrentOperario.mockResolvedValue(SESION);
});

describe("SDD-0746 · guardia de sesión de páginas /m", () => {
  it("cookie ausente → null sin consultar DB", async () => {
    mocks.cookieValue = undefined;
    await expect(getOperarioForPage()).resolves.toBeNull();
    expect(mocks.getCurrentOperario).not.toHaveBeenCalled();
  });

  it.each([
    "",
    "no-es-uuid",
    "00000000-0000-4000-8000-000000000000/../x",
    "aaaaaaaa-0000-4000-8000-00000000000g",
    "aaaaaaaa-0000-4000-8000",
    "aaaaaaaa000040008000000000000001",
  ])("cookie malformada %j → null sin consultar DB ni aceptarla", async (valor) => {
    mocks.cookieValue = valor;
    await expect(getOperarioForPage()).resolves.toBeNull();
    expect(mocks.getCurrentOperario).not.toHaveBeenCalled();
  });

  it("cookie con UUID válido → devuelve la sesión revalidada", async () => {
    mocks.cookieValue = UUID_VALIDO;
    await expect(getOperarioForPage()).resolves.toEqual(SESION);
    expect(mocks.getCurrentOperario).toHaveBeenCalledTimes(1);
  });

  it("UUID inexistente/inactivo: si el render intenta borrar la cookie, devuelve null en vez de 500", async () => {
    mocks.cookieValue = "00000000-0000-4000-8000-000000000000";
    mocks.getCurrentOperario.mockRejectedValueOnce(
      new Error(
        "Cookies can only be modified in a Server Action or Route Handler. Read more: https://nextjs.org/docs/app/api-reference/functions/cookies",
      ),
    );

    await expect(getOperarioForPage()).resolves.toBeNull();
    expect(mocks.getCurrentOperario).toHaveBeenCalledTimes(1);
  });

  it("un error real de DB no se disfraza de sesión ausente", async () => {
    mocks.cookieValue = UUID_VALIDO;
    mocks.getCurrentOperario.mockRejectedValueOnce(new Error("DB temporalmente caída"));

    await expect(getOperarioForPage()).rejects.toThrow("DB temporalmente caída");
  });

  it("solo acepta el formato UUID v4-ish que emite signInWithPin", () => {
    expect(isOperarioIdFormat(UUID_VALIDO)).toBe(true);
    expect(isOperarioIdFormat("no-es-uuid")).toBe(false);
    expect(isOperarioIdFormat(undefined)).toBe(false);
    expect(isOperarioIdFormat("")).toBe(false);
  });

  it("todas las páginas protegidas de /m usan el guardia en vez de getCurrentOperario directo", () => {
    const paginas = [
      "app/m/cn/page.tsx",
      "app/m/cn/recibir/page.tsx",
      "app/m/cn/nueva/page.tsx",
      "app/m/cn/servicios/page.tsx",
      "app/m/cn/estibar/page.tsx",
      "app/m/cn/estibar/[consolidationId]/page.tsx",
      "app/m/cn/recepcion/[id]/editar/page.tsx",
      "app/m/ve/modos/page.tsx",
      "app/m/ve/bodeguero/page.tsx",
      "app/m/ve/bodeguero/recepcion/page.tsx",
      "app/m/ve/bodeguero/recepcion/[id]/page.tsx",
      "app/m/ve/camionero/page.tsx",
    ];

    for (const pagina of paginas) {
      const fuente = leer(pagina);
      expect(fuente, pagina).toContain("getOperarioForPage");
      expect(fuente, pagina).not.toMatch(
        /import\s*\{[^}]*getCurrentOperario[^}]*\}\s*from\s*"@\/lib\/auth\/operario-session"/,
      );
      expect(fuente, pagina).not.toMatch(/await\s+getCurrentOperario\(/);
    }
  });
});
