import { describe, expect, it, vi } from "vitest";
import { render, waitFor, cleanup, fireEvent, screen } from "@testing-library/react";
import { PackingListFormSection } from "./PackingListFormSection";
import { renderToStaticMarkup } from "react-dom/server";
import { computeTotals } from "@/lib/studio/prealertas/packlist-form";
import { PackingListDocumentPreview } from "./PackingListDocumentPreview";
import { PackingListDelProveedor } from "@/app/portal/(app)/compras/[code]/_components/PackingListDelProveedor";
import { formatProviderMoney, formatProviderNumber } from "./provider-format";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
import { rows, fields, packingFixture, cotejoFixture } from "@/docs/specs/0687-rebrand-cifras-formato-ve/qa/packing-fixture";
describe("Cifras humanas del mismo packing", () => {
  it("lee los totales de la superficie impresa sin enviar", async () => {
    localStorage.clear();
    const request = vi.fn();
    const { container } = render(<PackingListFormSection token="fixture-sin-servicios" locale="en" prefill={{ rows, currency: "EUR" }} request={request} />);
    await waitFor(() => expect(container.querySelector("tfoot")?.textContent).toContain("2.469,134"));
    expect(container.querySelector("tfoot")?.textContent).toContain("0,2468");
    expect(container.querySelector("tfoot")?.textContent).toContain("27.694,98");
    expect(request).not.toHaveBeenCalled();
    cleanup();
  });
  it("rechaza texto invalido antes de enviar y conserva cero genuino", async () => {
    localStorage.clear();
    const request = vi.fn(async () => new Response(JSON.stringify({ ok: true, versionNo: 1, folio: "DEMO" })));
    const { container } = render(<PackingListFormSection token="fixture-invalid" locale="es" prefill={{ rows: [{ ...rows[0], wkg: "abc" }] }} request={request} />);
    fireEvent.click(screen.getByRole("button", { name: "Formato estándar" }));
    await waitFor(() => expect(container.querySelector('input[aria-label="kg/caja, fila 1"]')).toHaveProperty("value", "abc"));
    fireEvent.click(screen.getByRole("button", { name: "Enviar documento a DTD" }));
    expect(request).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Revisa las cifras");
    fireEvent.change(container.querySelector('input[aria-label="kg/caja, fila 1"]')!, { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar documento a DTD" }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    cleanup();
  });
  it("imprime la precision del campo y conserva vacio separado de cero", async () => {
    localStorage.clear();
    const { container } = render(<PackingListFormSection token="fixture-precision" locale="es" prefill={{ rows: [{ ...rows[0], wkg: "1,23456", cbm: "0,12345", unit: "1,23456789" }, { ...rows[1], wkg: "0", cbm: "" }] }} />);
    await waitFor(() => expect([...container.querySelectorAll(".pl-print-number")].map(n => n.textContent)).toContain("1,235"));
    const text = [...container.querySelectorAll(".pl-print-number")].map(n => n.textContent);
    expect(text).toContain("0,1235"); expect(text).toContain("1,23456789");
    expect(text).toContain("0"); expect(text).toContain("");
    expect(text).not.toContain("1,23456");
    cleanup();
  });
  it.each(["es", "en", "zh"] as const)("conserva idioma %s y valores de proveedor y Portal", locale => {
    const calculated = computeTotals(rows);
    expect(computeTotals(rows.map(row => ({ ...row, unit: String(row.unit).replace(",", ".") })))).toEqual(calculated);
    expect(formatProviderMoney(12323.5, "RMB", locale)).toBe("RMB 12.323,50");
    expect(formatProviderNumber(1234.567, locale)).toBe("1.234,567");
    const preview = renderToStaticMarkup(<PackingListDocumentPreview fields={fields} rows={rows} mark="DEMO" locale={locale} onClose={() => {}} />);
    const portal = renderToStaticMarkup(<PackingListDelProveedor packing={packingFixture()} cotejo={cotejoFixture()} />);
    for (const html of [preview, portal]) {
      expect(html).toContain("RMB 1,2345");
      expect(html).toContain("2.469,134");
      expect(html).toContain("0,2468");
      expect(html).toContain("0012.30");
      expect(html).toContain("杯子");
      expect(html).toContain("盖子");
      expect(html).toContain(formatProviderMoney(calculated.totals.amount, "RMB", locale));
    }
    expect(calculated.rows[1].wkg).toBe(0);
    expect((12323.5).toLocaleString("en-US", { minimumFractionDigits: 2 })).toBe("12,323.50");
  });
});
