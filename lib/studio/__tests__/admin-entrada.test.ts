// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { validateCompanyIdentityInput } from "../company-types";
import { leerNumero, numeroEditable } from "../ia/pantalla";
function datos(texto: string) {
  const fd = new FormData(); fd.set("legal_name", "Empresa de prueba");
  for (const k of ["iva_rate", "islr_rate", "igtf_rate"]) fd.set(k, texto);
  return fd;
}
describe("Empresa ingreso humano", () => {
  it.each(["0", "100", "16,50", "16.50", "0,01", "99.99"])("acepta %s", texto => {
    const r = validateCompanyIdentityInput(datos(texto));
    expect(r.fieldErrors).toBeUndefined();
    expect(r.input?.ivaRate).toBe(Number(texto.replace(",", ".")));
  });
  it.each(["1,234", "1.250", "1e1", "0x10", "101", "-1", "", "4 5", "1,2.3", "1.234,50", "0.001", "100.001"])("rechaza %s", texto => {
    const r = validateCompanyIdentityInput(datos(texto));
    expect(r.input).toBeUndefined(); expect(Object.keys(r.fieldErrors!)).toEqual(["iva_rate", "islr_rate", "igtf_rate"]);
  });
  it.each([0.000001, 14.999999, 999999.999999, 1000, 1.234])("roundtrip IA %s", n => {
    expect(leerNumero(numeroEditable(n))).toBe(n);
  });
});

vi.mock("@/app/studio/(app)/admin/ia/actions", () => ({guardarTopeAction: async () => {}, quitarTopeAction: async () => {}}));
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PestanaGasto } from "@/app/studio/(app)/admin/ia/_components/PestanaGasto";
it("el formulario real abre el tope completo, sin miles ni redondeo", () => {
  const html = renderToStaticMarkup(createElement(PestanaGasto, {
    datos: {cuentas: [], modelos: [], catalogo: [], topeOficinaUsd:14.999999, gasto:[]},
    costo: {conTokens: true, origenTope:"pantalla", topeMensualUsd:14.999999, topeLlamadasMes:null, precioDe: () => ({entradaPorMTok:1,salidaPorMTok:1})}, techoUsd:15,
  }));
  expect(html).toContain('value="14,999999"');
  expect(html).toContain('aria-describedby="ia-tope-ayuda"');
  expect(html).toContain('hasta 15 USD');
  expect(html).not.toContain('999999,999999');
});
