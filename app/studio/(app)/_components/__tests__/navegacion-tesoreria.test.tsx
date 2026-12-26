/**
 * DTD-AGT-038 · Navegación de la reorganización de Finanzas (parte de DTD-AGT-038).
 *
 * Contrato de navegación sin duplicados:
 *  - el rótulo «Tesorería» sale del menú; el módulo `treasury` sigue en
 *    `/studio/tesoreria` con CxP, pagos, pagos previos, proveedores y sus guards;
 *  - Rendiciones (SDD-0069) sale del menú y se abre desde Centro de reportes,
 *    conservando `/studio/rendiciones`, rol admin y superadmin, snapshot y anulación;
 *  - toda entrada visible del menú apunta a una ruta real y única;
 *  - los permisos por rol y los candados RBAC no cambian.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FEATURE_FLAG_DEFAULTS } from "@/lib/studio/feature-flags-types";
import { MODULES, PARENTS, type ModuleDef } from "@/lib/studio/modules";
import {
  ADMIN_ONLY_MODULES,
  MONEY_MODULES,
  ROLE_MODULE_ACCESS,
  SUPERADMIN_ONLY_MODULES,
  canAccessModule,
} from "@/lib/studio/rbac";
import { STUDIO_USER_ROLES, type UserMembershipWithProfile } from "@/lib/studio/user-types";
import { GRANTABLE_MODULES } from "@/lib/studio/user-module-grants";
import { construirIndice } from "@/lib/studio/busqueda/indice";
import { listarReportesVisibles } from "@/lib/studio/reportes/catalogo-reportes";
import { MapaAcceso } from "@/app/studio/(app)/usuarios/_components/acceso/MapaAcceso";

vi.mock("next/navigation", () => ({
  usePathname: () => "/studio/reportes",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("../BandejaBadge", () => ({ BandejaBadge: () => null }));

const { StudioSidebar } = await import("../StudioSidebar");
const { CentroReportes } = await import("@/app/studio/(app)/reportes/_components/CentroReportes");

const RAIZ = process.cwd();
const leer = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");
const existePagina = (slug: string) =>
  existsSync(join(RAIZ, "app", "studio", "(app)", slug.replace(/^\/studio\/?/, ""), "page.tsx"));

const visibles = MODULES.filter((m) => !m.hidden && !m.menuHidden && !m.dentroDe);
const menuLabel = (m: ModuleDef) => m.menuLabel ?? m.label;

afterEach(() => {
  cleanup();
  try {
    localStorage.clear();
  } catch {
    // sin storage
  }
});

describe("DTD-AGT-038 · mapa de menú sin duplicados", () => {
  it("cada entrada visible del menú lleva a una ruta real existente", () => {
    for (const m of visibles) {
      expect(existePagina(m.slug), `${m.id}: falta página para ${m.slug}`).toBe(true);
    }
  });

  it("no hay dos entradas visibles apuntando al mismo destino", () => {
    const destinos = visibles.map((m) => m.slug);
    expect(new Set(destinos).size).toBe(destinos.length);
  });

  it("ningún rótulo visible del menú dice Tesorería", () => {
    for (const m of visibles) {
      expect(menuLabel(m).toLowerCase()).not.toBe("tesorería");
    }
  });

  it("Cuentas por pagar conserva el módulo treasury y sus pestañas en /studio/tesoreria", () => {
    const treasury = MODULES.find((m) => m.id === "treasury");
    expect(treasury).toMatchObject({
      slug: "/studio/tesoreria",
      menuLabel: "Cuentas por pagar",
      label: "Tesorería",
      parent: "gastosCaja",
    });
    expect(treasury?.parent).toBeTruthy();
    expect(PARENTS[treasury?.parent ?? ""]?.label).toBe("Gastos y caja");
    expect(existePagina("/studio/tesoreria")).toBe(true);

    const page = leer("app/studio/(app)/tesoreria/page.tsx");
    expect(page).toContain('requireModuleView("treasury")');
    expect(page).toContain("payablesQueue");
    expect(page).toContain("listPayments");
    expect(page).toContain("listSuppliers");
    expect(page).toContain("listCashAccounts");
    expect(page).toContain("payments={payments}");

    const cliente = leer("app/studio/(app)/tesoreria/_components/TesoreriaClient.tsx");
    for (const pestana of ["Cuentas por pagar", "Pagos", "Pagos previos", "Proveedores"]) {
      expect(cliente).toContain(`label: "${pestana}"`);
    }
  });

  it("conserva los accesos de CxP desde ficha, pagos previos y bancos/conciliación", () => {
    // Orden de compra → pagos previos y CxP desde la ficha.
    const po = leer("app/studio/(app)/ordenes-compra/_components/PoDrawer.tsx");
    expect(po).toContain("/studio/tesoreria?tab=previos&cxp=");
    expect(po).toContain("Ver pagos previos en Tesorería");
    // Libro control → CxP y pago de proveedor siguen apuntando a Tesorería.
    const libro = leer("lib/studio/accounting/libro-control.ts");
    expect(libro).toContain('return "/studio/tesoreria"');
    expect(libro).toContain('cxp: "/studio/tesoreria"');
    expect(libro).toContain('pago_proveedor: "/studio/tesoreria"');
    // Bancos/conciliación: pestaña real de Contabilidad y reporte formal.
    const contabilidad = leer("app/studio/(app)/contabilidad/page.tsx");
    expect(contabilidad).toContain('tabRaw === "conciliacion"');
    expect(existePagina("/studio/contabilidad")).toBe(true);
    expect(existePagina("/studio/reportes/conciliacion-bancaria")).toBe(true);
    // Gastos sigue en su ruta real con su guard.
    expect(existePagina("/studio/gastos")).toBe(true);
    expect(leer("app/studio/(app)/gastos/page.tsx")).toContain('requireModuleView("expenses")');
  });

  it("Centro de reportes es la entrada de /studio/reportes y conserva su ruta", () => {
    const reports = MODULES.find((m) => m.id === "reports");
    expect(reports).toMatchObject({
      slug: "/studio/reportes",
      menuLabel: "Centro de reportes",
      parent: "analisisFinanciero",
    });
    expect(existePagina("/studio/reportes")).toBe(true);
  });
});

describe("DTD-AGT-038 · Rendiciones SDD-0069 desde Centro de reportes", () => {
  it("sale del menú pero conserva módulo, ruta, guard admin y candados RBAC", () => {
    const renditions = MODULES.find((m) => m.id === "renditions");
    expect(renditions).toMatchObject({
      slug: "/studio/rendiciones",
      adminOnly: true,
      menuHidden: true,
    });
    expect(renditions?.hidden).toBeFalsy();
    expect(visibles.some((m) => m.id === "renditions")).toBe(false);
    expect(existePagina("/studio/rendiciones")).toBe(true);

    expect(ROLE_MODULE_ACCESS.renditions).toEqual([]);
    expect(ADMIN_ONLY_MODULES.has("renditions")).toBe(true);
    expect(SUPERADMIN_ONLY_MODULES.has("renditions")).toBe(true);
    for (const rol of STUDIO_USER_ROLES) {
      expect(canAccessModule(rol, "renditions")).toBe(rol === "admin");
    }

    const page = leer("app/studio/(app)/rendiciones/page.tsx");
    expect(page).toContain('requireModuleView("renditions")');
    expect(page).toContain('if (link.role !== "admin")');
    expect(page).toContain("Operadora");
    const actions = leer("app/studio/(app)/rendiciones/actions.ts");
    expect(actions).toContain("emitRenditionAction");
    expect(actions).toContain("voidRenditionAction");
    expect(actions).toContain('revalidatePath("/studio/rendiciones")');
  });

  it("sigue visible en búsqueda universal, Mapa de accesos y GRANTABLE_MODULES", () => {
    // Búsqueda universal: entrada de navegación presente con su ruta real.
    const admin = construirIndice({
      usuarioId: "u-admin",
      tenantId: "t-demo",
      role: "admin",
      warehouseScope: "all",
      flags: FEATURE_FLAG_DEFAULTS,
    });
    const navAdmin = admin.grupos.flatMap((g) => g.elementos);
    expect(navAdmin.find((e) => e.clave === "navegacion:/studio/rendiciones")).toMatchObject({
      titulo: "Rendiciones",
      ruta: "/studio/rendiciones",
    });
    // Con grant por persona también aparece, sin abrir a quien no lo tiene.
    const conGrant = construirIndice({
      usuarioId: "u-commercial",
      tenantId: "t-demo",
      role: "commercial",
      warehouseScope: "all",
      flags: FEATURE_FLAG_DEFAULTS,
      grants: { renditions: { view: true, edit: false } },
    });
    expect(
      conGrant.grupos.flatMap((g) => g.elementos).some((e) => e.ruta === "/studio/rendiciones"),
    ).toBe(true);
    const sinGrant = construirIndice({
      usuarioId: "u-otro",
      tenantId: "t-demo",
      role: "commercial",
      warehouseScope: "all",
      flags: FEATURE_FLAG_DEFAULTS,
    });
    expect(
      sinGrant.grupos.flatMap((g) => g.elementos).some((e) => e.ruta === "/studio/rendiciones"),
    ).toBe(false);

    // GRANTABLE_MODULES lo conserva.
    expect(GRANTABLE_MODULES.some((m) => m.id === "renditions")).toBe(true);

    // Mapa de accesos: aparece como chip en Finanzas.
    const miembro = {
      user_id: "u-admin",
      tenant_id: "t-demo",
      role: "admin",
      warehouse_scope: "all",
      disabled_at: null,
      last_login_at: null,
      invited_by: null,
      created_at: "2026-07-03T00:00:00Z",
      email: "admin@ficticio.test",
      profile: null,
    } as unknown as UserMembershipWithProfile;
    render(
      <MapaAcceso
        member={miembro}
        grants={[]}
        overrides={{}}
        pendientes={{}}
        nombres={{}}
        bloqueo={null}
        onElegir={vi.fn()}
        onSensible={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: /^Rendiciones:/ })).toBeTruthy();
  });

  it("Centro de reportes muestra el acceso a Rendiciones solo con permiso", () => {
    const reportes = listarReportesVisibles({ moduloReports: true, leeDinero: true });
    const { unmount } = render(
      <CentroReportes reportes={reportes} usuarioId="u-admin" puedeVerRendiciones />,
    );
    const enlace = screen.getByRole("link", { name: /Rendiciones/ });
    expect(enlace).toHaveAttribute("href", "/studio/rendiciones");
    expect(enlace.textContent).toContain("Informe quincenal a la Operadora");
    expect(screen.getByRole("heading", { name: "Informes a la Operadora" })).toBeInTheDocument();
    expect(document.body.textContent?.toLowerCase()).not.toContain("caja chica");
    unmount();

    render(<CentroReportes reportes={reportes} usuarioId="u-contable" />);
    expect(screen.queryByRole("link", { name: /Rendiciones/ })).toBeNull();
    expect(document.querySelector('[data-acceso="rendiciones"]')).toBeNull();
  });
});

describe("DTD-AGT-038 · menú visible y permisos por rol", () => {
  it("admin ve Cuentas por pagar y Centro de reportes, sin Tesorería ni Rendiciones en el menú", () => {
    render(<StudioSidebar role="admin" featureFlags={FEATURE_FLAG_DEFAULTS} />);
    const cabecera = screen.getByRole("button", { name: /^Finanzas$/i });
    if (cabecera.getAttribute("aria-expanded") !== "true") fireEvent.click(cabecera);
    const contenido = within(
      document.getElementById(cabecera.getAttribute("aria-controls") as string) as HTMLElement,
    );
    expect(contenido.getByRole("link", { name: "Cuentas por pagar" })).toHaveAttribute(
      "href",
      "/studio/tesoreria",
    );
    expect(contenido.getByRole("link", { name: "Centro de reportes" })).toHaveAttribute(
      "href",
      "/studio/reportes",
    );
    expect(contenido.getByRole("link", { name: "Gastos" })).toHaveAttribute("href", "/studio/gastos");
    expect(contenido.queryByRole("link", { name: "Rendiciones" })).toBeNull();
    expect(contenido.queryByText("Tesorería")).toBeNull();
  });

  it("los candados de rol de treasury y reports siguen igual", () => {
    expect(ROLE_MODULE_ACCESS.treasury).toEqual(["accounting"]);
    expect(ROLE_MODULE_ACCESS.reports).toEqual(["accounting"]);
    expect(MONEY_MODULES.has("treasury")).toBe(true);
    expect(MONEY_MODULES.has("reports")).toBe(true);
    for (const rol of STUDIO_USER_ROLES) {
      expect(canAccessModule(rol, "treasury")).toBe(rol === "admin" || rol === "accounting");
      expect(canAccessModule(rol, "reports")).toBe(rol === "admin" || rol === "accounting");
    }
  });
});
