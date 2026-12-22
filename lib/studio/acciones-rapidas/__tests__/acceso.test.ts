import { describe, expect, it } from "vitest";
import {
  ACCIONES_RAPIDAS,
  PANTALLAS_FAVORITAS,
  type AccionRapidaDef,
} from "../catalogo";
import { accionesRapidasDisponibles } from "../acceso";
import { FEATURE_FLAG_DEFAULTS, type FeatureFlags } from "@/lib/studio/feature-flags-types";
import { isKnownModule } from "@/lib/studio/rbac";

const ids = (lista: readonly { id: string }[]) => lista.map((x) => x.id).sort();
const FLAGS = FEATURE_FLAG_DEFAULTS;
const TODAS_LAS_ACCIONES = ids(ACCIONES_RAPIDAS);
const TODAS_LAS_PANTALLAS = ids(PANTALLAS_FAVORITAS);

describe("catálogo de acciones rápidas y favoritos", () => {
  it("cada módulo existe en el registro y cada href apunta a /studio", () => {
    for (const def of [...ACCIONES_RAPIDAS, ...PANTALLAS_FAVORITAS]) {
      expect(isKnownModule(def.module), def.id).toBe(true);
      expect(def.href.startsWith("/studio/"), def.id).toBe(true);
    }
    expect(TODAS_LAS_ACCIONES).toHaveLength(9);
    expect(TODAS_LAS_ACCIONES).toEqual(expect.arrayContaining([
      "nuevo-gasto", "pago-proveedor", "cobro-cliente", "nota-entrega",
      "cliente-nuevo", "invitacion-portal", "nuevo-estimado",
      "recepcion-cn", "consolidado",
    ]));
  });

  it("sólo hay una entrada de nota de entrega (sin factura fiscal separada)", () => {
    const facturacion = ACCIONES_RAPIDAS.filter((a) => a.href.startsWith("/studio/facturacion"));
    expect(facturacion.map((a) => a.id)).toEqual(["nota-entrega"]);
  });
});

describe("accionesRapidasDisponibles · filtro real de servidor", () => {
  it("admin (Sam) recibe todo lo disponible y el default completo", () => {
    const r = accionesRapidasDisponibles({ role: "admin", warehouseScope: "all" }, FLAGS);
    expect(ids(r.acciones)).toEqual(TODAS_LAS_ACCIONES);
    // La Bandeja está detrás del flag chatwoot_inbox (apagado por defecto).
    expect(ids(r.favoritos)).toEqual(TODAS_LAS_PANTALLAS.filter((id) => id !== "bandeja-conversaciones"));
    expect(r.porDefecto).toEqual(ACCIONES_RAPIDAS.map((a) => a.id));

    const conBandeja = accionesRapidasDisponibles(
      { role: "admin", warehouseScope: "all" },
      { ...FLAGS, chatwoot_inbox: true },
    );
    expect(ids(conBandeja.favoritos)).toEqual(TODAS_LAS_PANTALLAS);
  });

  it("operations (logística/clientes) no arranca con nuevo gasto ni pago a proveedor", () => {
    const r = accionesRapidasDisponibles({ role: "operations", warehouseScope: "all" }, FLAGS);
    expect(r.porDefecto).not.toContain("nuevo-gasto");
    expect(r.porDefecto).not.toContain("pago-proveedor");
    expect(r.porDefecto).not.toContain("cobro-cliente");
    expect(r.porDefecto).not.toContain("nota-entrega");
    expect(r.porDefecto).toEqual(expect.arrayContaining([
      "recepcion-cn", "consolidado", "cliente-nuevo", "invitacion-portal", "nuevo-estimado",
    ]));
    // Pago a proveedor ni siquiera está disponible (tesorería no es de operations).
    expect(ids(r.acciones)).not.toContain("pago-proveedor");
    expect(ids(r.acciones)).toContain("nuevo-gasto"); // el módulo sí lo permite y puede agregarlo
    expect(ids(r.favoritos)).toEqual(expect.arrayContaining([
      "clientes-por-revisar", "contenedores-en-camino", "estimados",
    ]));
    expect(ids(r.favoritos)).not.toContain("cartera-por-vencer");
    expect(ids(r.favoritos)).not.toContain("embarques-sin-facturar");
  });

  it("accounting (Joli) recibe finanzas y clientes", () => {
    const r = accionesRapidasDisponibles({ role: "accounting", warehouseScope: "all" }, FLAGS);
    expect(r.porDefecto).toEqual(expect.arrayContaining([
      "nuevo-gasto", "pago-proveedor", "cobro-cliente", "nota-entrega",
      "cliente-nuevo", "invitacion-portal", "nuevo-estimado",
    ]));
    expect(r.porDefecto).not.toContain("recepcion-cn");
    expect(r.porDefecto).not.toContain("consolidado");
    expect(ids(r.favoritos)).toEqual(expect.arrayContaining([
      "cartera-por-vencer", "embarques-sin-facturar", "gastos-por-contenedor",
      "cobertura-por-contenedor", "reportes-contables", "clientes-por-revisar",
    ]));
  });

  it("los demás roles sólo reciben lo que sus módulos permiten, sin excepciones duras", () => {
    const commercial = accionesRapidasDisponibles({ role: "commercial", warehouseScope: "all" }, FLAGS);
    expect(ids(commercial.acciones)).toEqual([
      "cliente-nuevo", "invitacion-portal", "nuevo-estimado",
    ]);
    expect(ids(commercial.favoritos)).toEqual([
      "clientes-por-revisar", "estimados",
    ]);

    const warehouse = accionesRapidasDisponibles({ role: "warehouse", warehouseScope: "cn" }, FLAGS);
    expect(ids(warehouse.acciones)).toEqual(["nuevo-gasto", "recepcion-cn"]);

    const marketing = accionesRapidasDisponibles({ role: "marketing", warehouseScope: "all" }, FLAGS);
    expect(warehouse.acciones.length).toBeGreaterThan(0); // piso: el rol sí mira algo
    expect(marketing.acciones).toEqual([]);
    expect(marketing.favoritos).toEqual([]);
  });

  it("support es read-only: no crea ni registra, pero puede guardar favoritos de vista", () => {
    const r = accionesRapidasDisponibles({ role: "support", warehouseScope: "all" }, FLAGS);
    expect(r.acciones).toEqual([]);
    expect(ids(r.favoritos)).toEqual(expect.arrayContaining([
      "clientes-por-revisar", "contenedores-en-camino", "estimados",
    ]));
    expect(ids(r.favoritos)).not.toContain("cartera-por-vencer");
  });

  it("sin rol o rol nulo falla cerrado", () => {
    const r = accionesRapidasDisponibles({ role: null, warehouseScope: "all" }, FLAGS);
    expect(r.acciones).toEqual([]);
    expect(r.favoritos).toEqual([]);
    expect(r.porDefecto).toEqual([]);
  });

  it("respeta el scope de almacén para recepción en China", () => {
    const cn = accionesRapidasDisponibles({ role: "operations", warehouseScope: "cn" }, FLAGS);
    const ve = accionesRapidasDisponibles({ role: "operations", warehouseScope: "ve" }, FLAGS);
    expect(ids(cn.acciones)).toContain("recepcion-cn");
    expect(ids(ve.acciones)).not.toContain("recepcion-cn");
    expect(ids(ve.favoritos)).not.toContain("contenedores-en-camino");
    // admin ignora scope (igual que requireModuleView)
    const adminVe = accionesRapidasDisponibles({ role: "admin", warehouseScope: "ve" }, FLAGS);
    expect(ids(adminVe.acciones)).toEqual(TODAS_LAS_ACCIONES);
  });

  it("aplica overrides por rol: una revocación de edición quita el botón, no el favorito de vista", () => {
    const r = accionesRapidasDisponibles(
      {
        role: "commercial",
        warehouseScope: "all",
        overrides: { "commercial:clients": { view: true, edit: false } },
      },
      FLAGS,
    );
    expect(ids(r.acciones)).toEqual(["nuevo-estimado"]);
    expect(ids(r.favoritos)).toContain("clientes-por-revisar");

    const sinVista = accionesRapidasDisponibles(
      {
        role: "commercial",
        warehouseScope: "all",
        overrides: { "commercial:clients": { view: false, edit: false } },
      },
      FLAGS,
    );
    expect(ids(sinVista.favoritos)).not.toContain("clientes-por-revisar");
  });

  it("aplica grants de persona: un extra de edición abre la acción; uno vencido no", () => {
    const vigente = accionesRapidasDisponibles(
      {
        role: "commercial",
        warehouseScope: "all",
        grants: { cn: { view: true, edit: true } },
      },
      FLAGS,
    );
    expect(ids(vigente.acciones)).toContain("recepcion-cn");
    expect(ids(vigente.favoritos)).toContain("contenedores-en-camino");

    const vencido = accionesRapidasDisponibles(
      {
        role: "commercial",
        warehouseScope: "all",
        grants: { cn: { view: true, edit: true, expiresAt: "2020-01-01T00:00:00.000Z" } },
      },
      FLAGS,
    );
    expect(ids(vencido.acciones)).not.toContain("recepcion-cn");
  });

  it("aplica feature flags del tenant: la Bandeja sólo aparece si chatwoot_inbox está encendido", () => {
    const apagado = accionesRapidasDisponibles({ role: "commercial", warehouseScope: "all" }, FLAGS);
    expect(ids(apagado.favoritos)).not.toContain("bandeja-conversaciones");

    const encendido: FeatureFlags = { ...FLAGS, chatwoot_inbox: true };
    const prendido = accionesRapidasDisponibles({ role: "commercial", warehouseScope: "all" }, encendido);
    expect(ids(prendido.favoritos)).toContain("bandeja-conversaciones");
  });
});

describe("modo editar vs ver", () => {
  it("no ofrece crear cuando el rol sólo ve el módulo", () => {
    const r = accionesRapidasDisponibles(
      {
        role: "commercial",
        warehouseScope: "all",
        overrides: { "commercial:expenses": { view: true, edit: false } },
      },
      FLAGS,
    );
    const gasto = r.acciones.find((a: AccionRapidaDef) => a.id === "nuevo-gasto");
    expect(gasto).toBeUndefined();
    expect(ids(r.favoritos)).toContain("gastos-por-contenedor");
  });
});
