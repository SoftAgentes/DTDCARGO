import { describe, expect, it, vi } from "vitest";
import { render, waitFor, cleanup } from "@testing-library/react";
import { PackingListFormSection } from "./PackingListFormSection";
import { renderToStaticMarkup } from "react-dom/server";
import { computeTotals } from "@/lib/studio/prealertas/packlist-form";
import { PackingListDocumentPreview } from "./PackingListDocumentPreview";
import { PackingListDelProveedor } from "@/app/portal/(app)/compras/[code]/_components/PackingListDelProveedor";
import { formatProviderMoney, formatProviderNumber } from "./provider-format";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const rows = [{ zh: "?", es: "Vasos", ctns: "2", perctn: "1234.5", unit: "1.2345", wkg: "1234.567", cbm: "0.1234", hs: "0012.30", carton: "A1" }, { zh: "?", es: "Tapas", ctns: "1", perctn: "2", unit: "12323,50", wkg: "", cbm: "" }];
describe("Cifras humanas del mismo packing", () => {
  it("lee los totales de la superficie impresa sin enviar", async () => {
    localStorage.clear();
    const request = vi.fn();
    const { container } = render(<PackingListFormSection token="fixture-sin-servicios" locale="en" prefill={{ rows, currency: "EUR" }} request={request} />);
    await waitFor(() => expect(container.querySelector("tfoot")).toHaveTextContent("2.469,134"));
    expect(container.querySelector("tfoot")).toHaveTextContent("0,2468");
    expect(container.querySelector("tfoot")).toHaveTextContent("27.694,98");
    expect(request).not.toHaveBeenCalled();
    cleanup();
  });
  it.each(["es", "en", "zh"] as const)("conserva idioma %s y valores de proveedor y Portal", locale => {
    const calculated = computeTotals(rows);
    expect(computeTotals(rows.map(row => ({ ...row, unit: String(row.unit).replace(",", ".") })))).toEqual(calculated);
    expect(formatProviderMoney(12323.5, "RMB", locale)).toBe("RMB 12.323,50");
    expect(formatProviderNumber(1234.567, locale)).toBe("1.234,567");
    const fields = { company: "Sintético", email: "", wechat: "", address: "", city: "", folio: "", docDate: "2026-11-24", currency: "RMB" as const, note: "", lang: "en" as const };
    const preview = renderToStaticMarkup(<PackingListDocumentPreview fields={fields} rows={rows} mark="DEMO" locale={locale} onClose={() => {}} />);
    const packing = { filas: calculated.rows, totales: calculated.totals, moneda: "RMB" };
    // El objeto m?nimo se completa con los metadatos del contrato de lectura.
    const portal = renderToStaticMarkup(<PackingListDelProveedor packing={packing as never} cotejo={{} as never} />);
    for (const html of [preview, portal]) {
      expect(html).toContain("RMB 1,2345");
      expect(html).toContain("2.469,134");
      expect(html).toContain("0,2468");
      expect(html).toContain("0012.30");
      expect(html).toContain(formatProviderMoney(calculated.totals.amount, "RMB", locale));
    }
    expect(calculated.rows[1].wkg).toBe(0);
    expect((12323.5).toLocaleString("en-US", { minimumFractionDigits: 2 })).toBe("12,323.50");
  });
});
