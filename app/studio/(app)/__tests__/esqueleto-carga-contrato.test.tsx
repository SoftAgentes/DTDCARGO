/**
 * Contrato SDD-0688 · fase 12 (esqueleto de carga).
 *
 * 1. El layout del Studio envuelve `children` con `PresentacionCarga`, dentro de
 *    `.studio-content`: sin ese ámbito, `CargaVisible` queda oculto y ningún
 *    `loading.tsx` se ve.
 * 2. Cada `loading.tsx` de `app/studio/(app)` está en la lista de abajo (piso y
 *    techo: uno nuevo obliga a declararlo aquí) y toda ruta del grupo 2 de la
 *    spec (operación diaria) tiene el suyo.
 * 3. Un `loading.tsx` solo importa `OperacionCargando`: no lee sesión, permisos
 *    ni datos, así que el esqueleto que ve quien no tiene acceso es estructura
 *    genérica. Lo único que pinta es «Cargando contenido…».
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import ClientesFicha from "../clientes/@ficha/loading";
import ClientesEstadoCuenta from "../clientes/[markbox]/estado-de-cuenta/loading";
import ClientesMarkbox from "../clientes/[markbox]/loading";
import ClientesDuplicados from "../clientes/duplicados/loading";
import ClientesAliasFicha from "../clientes/ficha/[markbox]/loading";
import Clientes from "../clientes/loading";
import ClientesMigrarLegado from "../clientes/migrar-legado/loading";
import ClientesRegistrosLink from "../clientes/registros-link/loading";
import Cn from "../cn/loading";
import Cobranzas from "../cobranzas/loading";
import CobranzasRecibo from "../cobranzas/recibo/[code]/loading";
import Crm from "../crm/loading";
import Dashboard from "../dashboard/loading";
import EmbarquesFicha from "../embarques/@ficha/loading";
import EmbarquesAliasFicha from "../embarques/ficha-cliente/[markbox]/loading";
import Embarques from "../embarques/loading";
import FacturacionCode from "../facturacion/[code]/loading";
import Facturacion from "../facturacion/loading";
import TrackingId from "../tracking/[id]/loading";
import Tracking from "../tracking/loading";
import TrackingNuevo from "../tracking/nuevo/loading";

const STUDIO_APP = join(process.cwd(), "app", "studio", "(app)");
const leer = (rel: string) => readFileSync(join(STUDIO_APP, rel), "utf8");

/** `null` = no pinta esqueleto a propósito (slot de panel o alias que redirige). */
const LOADINGS: Record<string, { Loading: ComponentType; forma: string | null }> = {
  "clientes/@ficha/loading.tsx": { Loading: ClientesFicha, forma: null },
  "clientes/[markbox]/estado-de-cuenta/loading.tsx": { Loading: ClientesEstadoCuenta, forma: "document" },
  "clientes/[markbox]/loading.tsx": { Loading: ClientesMarkbox, forma: "detail" },
  "clientes/duplicados/loading.tsx": { Loading: ClientesDuplicados, forma: "pairs" },
  "clientes/ficha/[markbox]/loading.tsx": { Loading: ClientesAliasFicha, forma: null },
  "clientes/loading.tsx": { Loading: Clientes, forma: "list" },
  "clientes/migrar-legado/loading.tsx": { Loading: ClientesMigrarLegado, forma: "form" },
  "clientes/registros-link/loading.tsx": { Loading: ClientesRegistrosLink, forma: "list" },
  "cn/loading.tsx": { Loading: Cn, forma: "warehouse" },
  "cobranzas/loading.tsx": { Loading: Cobranzas, forma: "list" },
  "cobranzas/recibo/[code]/loading.tsx": { Loading: CobranzasRecibo, forma: "document" },
  "crm/loading.tsx": { Loading: Crm, forma: "board" },
  "dashboard/loading.tsx": { Loading: Dashboard, forma: "dashboard" },
  "embarques/@ficha/loading.tsx": { Loading: EmbarquesFicha, forma: null },
  "embarques/ficha-cliente/[markbox]/loading.tsx": { Loading: EmbarquesAliasFicha, forma: null },
  "embarques/loading.tsx": { Loading: Embarques, forma: "list" },
  "facturacion/[code]/loading.tsx": { Loading: FacturacionCode, forma: "document" },
  "facturacion/loading.tsx": { Loading: Facturacion, forma: "list" },
  "tracking/[id]/loading.tsx": { Loading: TrackingId, forma: "detail" },
  "tracking/loading.tsx": { Loading: Tracking, forma: "list" },
  "tracking/nuevo/loading.tsx": { Loading: TrackingNuevo, forma: "form" },
};

/** Grupo 2 de §5 de la spec: operación diaria. */
const GRUPO_2 = ["dashboard", "embarques", "tracking", "clientes", "cn", "cobranzas", "facturacion", "crm"];

function loadingsEnDisco(dir = STUDIO_APP): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name === "__tests__") continue;
      out.push(...loadingsEnDisco(join(dir, e.name)));
    } else if (e.name === "loading.tsx") {
      out.push(relative(STUDIO_APP, join(dir, e.name)).split(sep).join("/"));
    }
  }
  return out;
}

/** El layout envuelve `children` con el ámbito, dentro de `.studio-content`. */
function envuelveChildren(layout: string): boolean {
  const importa = /import\s*\{\s*PresentacionCarga\s*\}\s*from\s*"\.\/_components\/PresentacionCarga";/.test(layout);
  const contenido = layout.split('className="studio-content"')[1]?.split("</main>")[0] ?? "";
  const envuelto = /<PresentacionCarga>\s*\{children\}\s*<\/PresentacionCarga>/.test(contenido);
  const suelto = (layout.match(/\{children\}/g) ?? []).length;
  return importa && envuelto && suelto === 1;
}

/** Un `loading.tsx` solo puede importar la pieza de carga. */
function soloImportaLaPieza(fuente: string): boolean {
  const imports = [...fuente.matchAll(/^\s*import\b[^;]*?from\s*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  return imports.every((ruta) => ruta === "@/app/studio/(app)/_components/OperacionCargando");
}

const texto = (html: string) => html.replace(/<[^>]+>/g, "");

describe("SDD-0688 · esqueleto de carga · layout del Studio", () => {
  const layout = leer("layout.tsx");

  it("envuelve children con PresentacionCarga dentro de .studio-content", () => {
    expect(envuelveChildren(layout)).toBe(true);
  });

  it("mutante: sin el envoltorio, el contrato cae", () => {
    const mutante = layout.replace(/<PresentacionCarga>\s*\{children\}\s*<\/PresentacionCarga>/, "{children}");
    expect(mutante).not.toBe(layout);
    expect(envuelveChildren(mutante)).toBe(false);
  });

  it("mutante: el envoltorio fuera de .studio-content no cuenta", () => {
    const sinContenido = layout.replace('className="studio-content"', 'className="otro"');
    expect(sinContenido).not.toBe(layout);
    expect(envuelveChildren(sinContenido)).toBe(false);
  });

  it("conserva el marco: GuiaStudio, DeniedToast y AparienciaUsuario siguen montados", () => {
    expect(layout).toContain("<GuiaStudio ");
    expect(layout).toContain("<DeniedToast />");
    expect(layout).toContain("<AparienciaUsuario ");
  });
});

describe("SDD-0688 · esqueleto de carga · loading.tsx por módulo", () => {
  it("los loading.tsx en disco son exactamente los declarados", () => {
    expect(loadingsEnDisco().sort()).toEqual(Object.keys(LOADINGS).sort());
  });

  it("toda ruta del grupo 2 tiene loading.tsx con esqueleto", () => {
    for (const modulo of GRUPO_2) {
      expect(LOADINGS[`${modulo}/loading.tsx`]?.forma, modulo).toBeTruthy();
    }
  });

  for (const [rel, { Loading, forma }] of Object.entries(LOADINGS)) {
    it(`${rel} solo importa OperacionCargando`, () => {
      expect(soloImportaLaPieza(leer(rel))).toBe(true);
    });

    it(`${rel} pinta ${forma ?? "nada"} sin datos`, () => {
      const html = renderToStaticMarkup(<Loading />);
      if (forma === null) {
        expect(html).toBe("");
        return;
      }
      expect(html).toContain(`data-loading-mounted="${forma}"`);
      expect(html).toContain(`data-loading-shape="${forma}"`);
      // Oculto hasta que PresentacionCarga lo presenta.
      expect(html).toMatch(/style="visibility:\s*hidden/);
      expect(texto(html)).toBe("Cargando contenido…");
    });
  }

  it("mutante: un loading.tsx que importa la DB o permisos cae", () => {
    const fuente = leer("clientes/loading.tsx");
    expect(soloImportaLaPieza(`import { createClient } from "@/lib/db/server";\n${fuente}`)).toBe(false);
    expect(soloImportaLaPieza(`import { requireModuleView } from '@/lib/studio/rbac-guard';\n${fuente}`)).toBe(false);
  });
});
