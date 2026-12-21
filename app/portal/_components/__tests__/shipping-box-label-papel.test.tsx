import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ShippingBoxLabel } from "../ShippingBoxLabel";

describe("ShippingBoxLabel: contrato de papel", () => {
  it.each(["standard", "large"] as const)("conserva identificadores y QR en %s", (size) => {
    const html = renderToStaticMarkup(<ShippingBoxLabel markbox="DC-FA-1232"
      brandName="Marca ficticia" label={{ code: "FA-1232-1-1", boxN: 1, totalBoxes: 2, boxCode: "DTD-B-000001" }}
      presentation={{ size, language: "zh-es", showBrand: true }} />);
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.querySelector("strong")?.textContent).toBe("FA-1232");
    expect(doc.querySelector("svg")?.getAttribute("aria-label")).toBe("QR DTD-B-000001");
    expect(doc.querySelector("svg")?.getAttribute("width")).toBe(size === "large" ? "112" : "80");
    expect(doc.body.textContent).toContain("第 1/2 箱 · Caja 1/2");
    expect(doc.body.textContent).toContain("Marca ficticia");
    expect(doc.querySelector("style")?.textContent).toContain("@media print");
  });
});
