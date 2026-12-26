import { describe, expect, it } from "vitest";
import { actorReportesDeSesion } from "../actor";

describe("actor de Reportes Memorizados desde la sesión (SDD-0762)", () => {
  it("accounting con módulo reports ve y edita; conserva el rol para compartición por rol", () => {
    const actor = actorReportesDeSesion({
      usuarioId: "u-1",
      tenantId: "t-1",
      role: "accounting",
      autor: "Ana",
      reportesPermitidos: ["estado-resultados"],
    });
    expect(actor).toMatchObject({
      usuarioId: "u-1",
      tenantId: "t-1",
      autor: "Ana",
      rol: "accounting",
      puedeVerReportes: true,
      puedeEditar: true,
      reportesPermitidos: ["estado-resultados"],
    });
  });

  it("fail-closed: grant de reports sin lectura de dinero no ve ni edita", () => {
    const actor = actorReportesDeSesion({
      usuarioId: "u-2",
      tenantId: "t-1",
      role: "operations",
      grants: { reports: { view: true, edit: true } },
    });
    expect(actor.puedeVerReportes).toBe(false);
    expect(actor.puedeEditar).toBe(false);
    expect(actor.rol).toBe("operations");
  });

  it("admin ve y edita; un rol sin módulo reports no ve aunque esté en dinero (sin rol)", () => {
    expect(
      actorReportesDeSesion({ usuarioId: "u-3", tenantId: "t-1", role: "admin" }),
    ).toMatchObject({ puedeVerReportes: true, puedeEditar: true, rol: "admin" });
    expect(
      actorReportesDeSesion({ usuarioId: "u-4", tenantId: "t-1", role: null }),
    ).toMatchObject({ puedeVerReportes: false, puedeEditar: false });
  });
});
