/**
 * SDD-0745 · chip «Completado» de Mis cursos (Academia).
 *
 * Hallazgo de la revisión independiente de #943: el estado completado usaba
 * `text-status-success` (#1f8a5b, 4.33:1 a 11 px sobre tarjeta blanca). Debe
 * conservar el texto «Completado» y usar el token AA `--portal-success-ink`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const mocks = vi.hoisted(() => ({
  academy: vi.fn(),
}));

vi.mock("@/lib/db/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/portal/portal-queries", () => ({
  getPortalClient: async () => ({ markbox: "DTD-9001" }),
  getProfileCompleteness: async () => ({
    hasPhoto: true,
    hasAddress: true,
    complete: true,
  }),
}));
vi.mock("@/lib/portal/portal-academy-queries", () => ({
  getPortalAcademy: mocks.academy,
  tierLabel: (tier: string) => (tier === "core" ? "Core" : tier),
}));
vi.mock("@/components/GuiaAlibabaCard", () => ({ GuiaAlibabaCard: () => null }));

import PortalAcademiaPage from "../page";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Academia · chip Completado (SDD-0745 D6)", () => {
  it("un curso completado muestra «Completado» con la clase del token AA", async () => {
    mocks.academy.mockResolvedValue({
      isMember: true,
      courses: [
        {
          courseId: "curso-demo",
          title: "Importa desde China: curso demo",
          tier: "core",
          progressPct: 100,
          completed: true,
        },
      ],
      diplomas: [],
    });

    const html = renderToStaticMarkup(await PortalAcademiaPage());

    expect(html).toContain("100% completado");
    expect(html).toContain(">Completado</span>");
    expect(html).toContain("text-[color:var(--portal-success-ink)]");
    expect(html).not.toContain("text-status-success");
  });

  it("un curso en progreso no pinta el chip Completado", async () => {
    mocks.academy.mockResolvedValue({
      isMember: true,
      courses: [
        {
          courseId: "curso-demo",
          title: "Importa desde China: curso demo",
          tier: "core",
          progressPct: 50,
          completed: false,
        },
      ],
      diplomas: [],
    });

    const html = renderToStaticMarkup(await PortalAcademiaPage());

    expect(html).toContain("50% completado");
    expect(html).not.toContain(">Completado</span>");
    expect(html).not.toContain("text-[color:var(--portal-success-ink)]");
  });
});
