// @vitest-environment node
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MontoFacturaOv } from "./MontoFacturaOv";

/**
 * SDD-0687 (addendum OV, 0575) · El drawer de la OV lista cada factura en
 * dólares con su tasa; sin tasa, en su moneda con «Sin tasa».
 */
const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("MontoFacturaOv", () => {
  it("VES con tasa: dólares arriba y el original con su tasa debajo", () => {
    const t = texto(renderToStaticMarkup(
      <MontoFacturaOv inv={{ total_amount: 3650, currency: "VES", fx_rate: 36.5 }} />,
    ));
    expect(t).toBe("$100,00 VES 3.650,00 · tasa 36,5000");
  });

  it("VES sin tasa: bolívares y la etiqueta «Sin tasa», sin $", () => {
    const t = texto(renderToStaticMarkup(
      <MontoFacturaOv inv={{ total_amount: 5220, currency: "VES", fx_rate: null }} />,
    ));
    expect(t).toBe("VES 5.220,00 Sin tasa");
    expect(t).not.toContain("$");
  });

  it("USD: solo el monto", () => {
    const t = texto(renderToStaticMarkup(
      <MontoFacturaOv inv={{ total_amount: 1234.5, currency: "USD", fx_rate: null }} />,
    ));
    expect(t).toBe("$1.234,50");
  });

  it("el drawer de la OV pinta las facturas con este componente, no con fmtUsd del monto crudo", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(resolve(here, "OvDrawer.tsx"), "utf8");
    expect(src).toContain("<MontoFacturaOv inv={inv} />");
    expect(src).not.toMatch(/fmt\w*\(\s*inv\.total_amount/);
  });
});
