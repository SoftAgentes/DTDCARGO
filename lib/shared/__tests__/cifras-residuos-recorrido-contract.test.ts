import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fmtMedida, fmtNumero, fmtTasa } from "../cifras";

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
  // ── Segunda tanda (Director, 2026-12-01): Tesorería, Naviera y Despacho ──
  {
    archivo: "app/studio/(app)/tesoreria/_components/BillDrawer.tsx",
    crudo: /@ \$\{bill\.fx_rate\}/,
    formateado: "` @ ${fmtTasa(bill.fx_rate)}`",
  },
  {
    archivo: "app/studio/(app)/naviera/_components/AssignCargoDrawer.tsx",
    crudo: /\{projected\.cap\.cbm\}|\{l\.cbm \?\? 0\}/,
    formateado: "{fmtMedida(l.cbm ?? 0)} CBM",
  },
  {
    archivo: "app/studio/(app)/naviera/_components/ConsolidationDrawer.tsx",
    crudo: /\{t\.cbm_capacity\}/,
    formateado: "{fmtMedida(t.cbm_capacity)} CBM",
  },
  {
    archivo: "app/studio/(app)/naviera/_components/ContainerPlanView.tsx",
    crudo: /\{p\.cbmUbicado\}|\$\{b\.cbm\}|\$\{stats\.cbmUbicado\}|\$\{espacio\.cbmCapacity\}/,
    formateado: "${fmtMedida(stats.cbmUbicado)} de ${fmtMedida(espacio.cbmCapacity)} CBM",
  },
  {
    archivo: "app/studio/(app)/naviera/_components/NavieraClient.tsx",
    crudo: /\$\{(d\.stats|st)\.cap\.cbm\}/,
    formateado: "${fmtMedida(st.cap.cbm)} CBM",
  },
  {
    archivo: "app/studio/(app)/naviera/_components/PlanCargaCard.tsx",
    crudo: /\{d\.cbm\} CBM/,
    formateado: "{fmtMedida(d.cbm)} CBM",
  },
  {
    archivo: "app/studio/(app)/despacho/reglas/_components/RulesClient.tsx",
    crudo: /\{selected\.weight_kg\} kg/,
    formateado: "{fmtNumero(selected.weight_kg)} kg",
  },
  {
    archivo: "app/studio/(app)/despacho/_components/CreateOdDrawer.tsx",
    crudo: /\{t\.capacity_kg \?\? "—"\}|\{t\.capacity_cbm \?\? "—"\}|\$\{capacity\.capacity_(kg|cbm)\} (kg|cbm)/,
    formateado: "{fmtMedida(t.capacity_cbm)} cbm",
  },
  // La alícuota de IVA no se redondea a entero: 16,5 % no puede salir 17 %.
  {
    archivo: "app/portal/(app)/facturas/[code]/page.tsx",
    crudo: /ivaRate, \{ max: 0 \}/,
    formateado: "fmtNumero(inv.ivaRate, { max: 2 })",
  },
  {
    archivo: "app/portal/(app)/facturas/[code]/aceptar/page.tsx",
    crudo: /ivaRate, \{ max: 0 \}/,
    formateado: "fmtNumero(order.ivaRate, { max: 2 })",
  },
  {
    archivo: "app/portal/(app)/facturas/[code]/comprobante/page.tsx",
    crudo: /ivaRate, \{ max: 0 \}/,
    formateado: "fmtNumero(c.ivaRate, { max: 2 })",
  },
  {
    archivo: "app/studio/(app)/facturacion/[code]/page.tsx",
    crudo: /iva_rate, \{ max: 0 \}/,
    formateado: "fmtNumero(invoice.iva_rate, { max: 2 })",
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
    expect(fmtNumero(16.5, { max: 2 })).toBe("16,5");
    expect(fmtNumero(16, { max: 2 })).toBe("16");
    expect(fmtNumero(3000)).toBe("3.000");
    expect(fmtTasa(36.5)).toBe("36,5000");
  });
});
