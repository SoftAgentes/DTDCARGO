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

  it("con marca de aliado no usa el vino de DTD", () => {
    const aliado = { ...DTD_BRAND, kind: "aliado" as const, name: "Aliado Demo" };
    const html = renderToStaticMarkup(<Label format={FORMATS[0]}
      client={{ markbox: "ALI-0001", name: "Ficticio", brand: aliado }}
      warehouse={{ code: "YIWU", city: "Yiwu", city_cn: "义乌", address_cn: "测试", contact_cn: "测试", phone: "000", wechat: "DEMO" }}
      boxIndex={1} totalBoxes={3} boxCode="DTD-B-000001" qr brand={aliado} />);
    expect(html).toContain("Aliado Demo");
    expect(html.toLowerCase()).not.toContain("#7f0f1a");
    expect(html.toLowerCase()).not.toContain("rgb(127, 15, 26)");
  });
});
