import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fmtMedida } from "../cifras";

/**
 * SDD-0687 §18 · Residuos del recorrido visual (2026-12-01).
 *
 * Páginas de servidor y pasos del móvil que no se montan solos en una prueba:
 * se fija el código fuente. Cada caso mostraba una cifra cruda (`3.4`, `12.5`)
 * en vez de pasarla por el formateador único (`3,4`, `12,5`).
 */
const RAIZ = join(__dirname, "..", "..", "..");
const leer = (ruta: string) => readFileSync(join(RAIZ, ruta), "utf8");

const CASOS: { archivo: string; crudo: RegExp; formateado: string }[] = [
  {
    archivo: "app/portal/(app)/facturas/[code]/page.tsx",
    crudo: /\{line\.qty\}/,
    formateado: "{fmtMedida(line.qty)} ×",
  },
  {
    archivo: "app/portal/(app)/facturas/[code]/aceptar/page.tsx",
    crudo: /\{line\.qty\}/,
    formateado: "{fmtMedida(line.qty)} ×",
  },
  {
    archivo: "app/portal/(app)/facturas/[code]/comprobante/page.tsx",
    crudo: /\{l\.qty\}/,
    formateado: "{fmtMedida(l.qty)}",
  },
  {
    archivo: "app/studio/(app)/facturacion/[code]/page.tsx",
    crudo: /\{l\.qty\}/,
    formateado: "{fmtMedida(l.qty)}",
  },
  {
    archivo: "app/portal/(app)/club/page.tsx",
    crudo: /\{gb\.(targetCbm|myParticipation\.estimatedCbm)\} m³/,
    formateado: 'fmtMedida(gb.myParticipation.estimatedCbm, "m³")',
  },
  {
    archivo: "app/m/cn/nueva/_components/NuevaRecepcionClient.tsx",
    crudo: /\$\{reception\.weight\} kg/,
    formateado: 'fmtMedida(reception.weight, "kg")',
  },
];

describe("SDD-0687 §18 · residuos del recorrido visual", () => {
  it.each(CASOS)("$archivo pasa la cifra por el formateador", ({ archivo, crudo, formateado }) => {
    const fuente = leer(archivo);
    expect(fuente).not.toMatch(crudo);
    expect(fuente).toContain(formateado);
  });

  it("el formateador da lo que se espera ver en esas pantallas", () => {
    expect(fmtMedida(3.4)).toBe("3,4");
    expect(fmtMedida("3.4")).toBe("3,4");
    expect(fmtMedida(1250)).toBe("1.250");
    expect(fmtMedida("12.5", "kg")).toBe("12,5 kg");
    expect(fmtMedida(0.0125, "m³")).toBe("0,0125 m³");
  });
});
