// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * SDD-0687 §19 · detalles menores del recorrido visual: contratos de fuente
 * de la factura del Studio (página de servidor) y de la cinta de prueba.
 */
const leer = (ruta: string) => readFileSync(resolve(process.cwd(), ruta), "utf8");

describe("SDD-0687 §19 · detalles del recorrido", () => {
  it("la factura del Studio rotula la tasa por su fuente, no siempre BCV", () => {
    const fuente = leer("app/studio/(app)/facturacion/[code]/page.tsx");
    expect(fuente).toContain("etiquetaTasaFactura(invoice.fx_rate_source)");
    expect(fuente).not.toContain("Tasa FX (BCV)");
    expect(leer("lib/studio/invoice-queries.ts")).toContain("fx_rate, fx_rate_source,");
  });

  it("el Portal pide la fuente de la tasa de la factura", () => {
    expect(leer("lib/portal/portal-queries.ts")).toContain("fx_rate, fx_rate_source,");
  });

  it("a menos de 640 px la cinta de prueba no deja pestaña con texto sobre el título", () => {
    const css = leer("app/globals.css");
    const bloque = /@media \(max-width: 639\.98px\) \{\s*\.entorno-prueba__etiqueta \{([^}]*)\}/.exec(css);
    expect(bloque).not.toBeNull();
    expect(bloque![1]).toContain("position: absolute");
    expect(bloque![1]).toContain("clip-path: inset(50%)");
  });
});
