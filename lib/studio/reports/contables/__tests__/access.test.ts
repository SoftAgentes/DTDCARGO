import { describe, expect, it } from "vitest";
import {
  DENEGACION_ROLES_NO_DINERO,
  denegacionReportesContables,
} from "../access";

describe("SDD-0736 · acceso a reportes contables y RLS de dinero", () => {
  it("permite a accounting y admin", () => {
    expect(denegacionReportesContables({ role: "accounting" })).toBeNull();
    expect(denegacionReportesContables({ role: "admin" })).toBeNull();
  });

  it("rechaza de forma explícita a un rol no contable con acceso por persona (grant) a reports", () => {
    const grants = { reports: { view: true, edit: false } };
    expect(denegacionReportesContables({ role: "commercial", grants })).toBe(
      DENEGACION_ROLES_NO_DINERO,
    );
    expect(denegacionReportesContables({ role: "operations", grants })).toBe(
      DENEGACION_ROLES_NO_DINERO,
    );
    expect(denegacionReportesContables({ role: "support", grants })).toBe(
      DENEGACION_ROLES_NO_DINERO,
    );
  });

  it("sin acceso al módulo también rechaza (y no confía en un rol nulo)", () => {
    expect(denegacionReportesContables({ role: "commercial" })).not.toBeNull();
    expect(denegacionReportesContables({ role: null })).not.toBeNull();
    expect(
      denegacionReportesContables({
        role: "commercial",
        grants: { reports: { view: true, edit: false, expiresAt: "2020-01-01T00:00:00Z" } },
      }),
    ).not.toBeNull();
  });
});
