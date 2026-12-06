import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Label, FORMATS } from "../_components/Label";
import { DTD_BRAND } from "@/lib/shared/brand-context";

describe("BD-076: etiquetas de papel", () => {
  it.each(FORMATS)("conserva datos y QR en $id y reserva vino a identidad", (format) => {
    const html = renderToStaticMarkup(<Label format={format}
      client={{ markbox: "DTD-0001", name: "Ficticio", brand: DTD_BRAND }}
      warehouse={{ code: "YIWU", city: "Yiwu", city_cn: "义乌", address_cn: "测试", contact_cn: "测试", phone: "000", wechat: "DEMO" }}
      boxIndex={1} totalBoxes={3} boxCode="DTD-B-000001" qr brand={DTD_BRAND} />);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const mark = [...doc.querySelectorAll("div")].find(el => el.textContent === "DTD-0001");
    expect(mark?.style.color).toBe("rgb(15, 30, 61)");
    const badge = [...doc.querySelectorAll("div")].find(el => el.textContent === "YIWU");
    expect(badge?.style.background).toBe("rgb(15, 30, 61)");
    expect(doc.querySelector("svg")?.getAttribute("aria-label")).toContain("DTD-B-000001");
    expect(doc.body.textContent).toContain("Shipping Mark · 货主代码");
    expect(doc.body.textContent).toContain("BOX · 箱号");
    expect(doc.querySelector(".dtd-label")?.getAttribute("style")).toContain(`width:${format.cell.w}mm`);
  });

  // El vino es identidad de DTD: solo el nombre de la marca y la línea del
  // encabezado dependen de la marca. «寄至» ya era vino en main y no se mide aquí.
  const WAREHOUSE = { code: "YIWU", city: "Yiwu", city_cn: "义乌", address_cn: "测试", contact_cn: "测试", phone: "000", wechat: "DEMO" };
  const tieneVino = (style: string | null) => {
    const s = (style ?? "").toLowerCase();
    return s.includes("#7f0f1a") || s.includes("rgb(127, 15, 26)");
  };
  const partesDeMarca = (brand: typeof DTD_BRAND) => {
    const html = renderToStaticMarkup(<Label format={FORMATS[0]}
      client={{ markbox: "ALI-0001", name: "Ficticio", brand }}
      warehouse={WAREHOUSE}
      boxIndex={1} totalBoxes={3} boxCode="DTD-B-000001" qr brand={brand} />);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const nombre = [...doc.querySelectorAll("div")].find(el => el.textContent === brand.name);
    // El encabezado es el primer hijo directo de la etiqueta.
    const encabezado = doc.querySelector(".dtd-label > div");
    return { nombre, encabezado };
  };

  it("con marca de aliado el nombre y la línea del encabezado no usan el vino de DTD", () => {
    const aliado = { ...DTD_BRAND, kind: "aliado" as const, name: "Aliado Demo" };
    const { nombre, encabezado } = partesDeMarca(aliado);
    expect(nombre).toBeTruthy();
    expect(encabezado).toBeTruthy();
    expect(tieneVino(nombre!.getAttribute("style"))).toBe(false);
    expect(tieneVino(encabezado!.getAttribute("style"))).toBe(false);
  });

  it("con la marca DTD el nombre y la línea del encabezado sí llevan el vino", () => {
    const { nombre, encabezado } = partesDeMarca(DTD_BRAND);
    expect(nombre).toBeTruthy();
    expect(encabezado).toBeTruthy();
    expect(tieneVino(nombre!.getAttribute("style"))).toBe(true);
    expect(tieneVino(encabezado!.getAttribute("style"))).toBe(true);
  });
});
