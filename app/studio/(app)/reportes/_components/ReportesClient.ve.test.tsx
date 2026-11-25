import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { ReportesClient } from "./ReportesClient";
vi.mock("next/navigation", () => ({useRouter: () => ({push:vi.fn()}), useSearchParams: () => new URLSearchParams()}));
afterEach(cleanup);

it.each([
 ["900719925474099312345.67", "$900.719.925.474.099.312.345,67"],
 ["-12323.50", "−$12.323,50"], ["0.00", "$0,00"],
])("lector anual de Reportes conserva %s sin doble localización", (subtotalUsd, literal) => {
 const billing = {state: "completo" as const, subtotalUsd, sinTasaCount: 0};
 const data = {ranking: [], tierDist: [], totalClients: 1, totalBilledUsd: null, billing};
 const before = JSON.stringify(data);
 render(<ReportesClient category="com" period="1A" rep="by-client" byClient={data} />);
 expect(screen.getByText(literal, {exact:true})).toBeTruthy();
 expect(JSON.stringify(data)).toBe(before);
});
import { describe, expect, it } from "vitest";
import { fmtNumeroPantalla } from "@/lib/shared/cifras";
import { formatAnnualUsd, billingStatus } from "@/lib/shared/annual-billing";
import { fmtUsd, fmtUsdCard, fmtUsdPantalla, fmtUsdCompact } from "@/lib/money";

describe("Reportes: decisión definitiva de separadores", () => {
 it.each([[0,"$0"],[999,"$999"],[1200,"$1.200"],[1250000,"$1.250.000"],[-1250000,"-$1.250.000"],[1234.5,"$1.235"],[-1234.5,"-$1.235"]])("tarjeta %s", (n, expected) => expect(fmtUsdCard(n as number)).toBe(expected));
 it("conserva centavos, ausencia y signo anual exacto sin Number", () => {
  expect(fmtUsdPantalla(1234.5)).toBe("$1.234,50");
  expect(fmtUsdPantalla(-1234.5)).toBe("-$1.234,50");
  expect(formatAnnualUsd("900719925474099312345.67", "es-VE")).toBe("$900.719.925.474.099.312.345,67");
  expect(formatAnnualUsd("-1234.50", "es-VE")).toBe("−$1.234,50");
  expect(formatAnnualUsd(null, "es-VE")).toBe("—");
  expect(formatAnnualUsd("0.00", "es-VE")).toBe("$0,00");
 });
 it("adopta default humano y conserva contratos explícitos de anual y compactos", () => {
  expect(fmtUsd(1234.5)).toBe("$1.234,50");
  expect(fmtUsdCompact(1250000)).toBe("$1.25M");
  expect(formatAnnualUsd("1234.50")).toBe("$1,234.50");
  expect(fmtNumeroPantalla(1234.5678)).toBe("1.234,5678");
  expect(fmtNumeroPantalla(2.5)).toBe("2,5");
  expect(billingStatus({state:"sin_tasa",subtotalUsd:"0.00",sinTasaCount:1200}, fmtNumeroPantalla)).toContain("1.200");
 });
});


it("tarjetas IVA mantienen centavos y totales USD", () => {
 render(<ReportesClient category="con" period="3M" rep="iva" iva={{enabled:true,debito:1234.5,credito:10.25,cuota:1224.25,retenciones:0,aPagar:1224.25,excedente:0,baseGravada:10000.25,baseNoGravada:0,salesRows:1,purchaseRows:1,purchaseRowsWithIva:1,currencies:["USD"],range:{from:"2026-01-01",to:"2026-03-31"}}} />);
 for (const [label,value] of [["Débito fiscal","$1.234,50"],["Crédito fiscal","$10,25"],["Cuota tributaria","$1.224,25"]]) expect(screen.getByText(label).parentElement?.textContent).toContain(value);
});
it("Aging mantiene centavos y aviso parcial", () => {
 render(<ReportesClient category="con" period="3M" rep="aging" aging={{cxc:{total:1234.5,overdue:10.25,buckets:[],sinTasa:1},cxp:{total:0,overdue:0,buckets:[]}}} />);
 expect(screen.getByText("$1.234,50")).toBeTruthy();
 expect(screen.getByText("$10,25")).toBeTruthy();
 expect(screen.getAllByText(/subtotal conocido/i).length).toBeGreaterThan(0);
});
