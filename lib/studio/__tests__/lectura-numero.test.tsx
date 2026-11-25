let idioma: "es-VE" | "zh-CN" = "es-VE";
/**
 * SDD-0660 (revisiÃ³n de #668, I2 y N2): el filtro de mes de Gastos no vive en un
 * <form>. A medio escribir no navega (el filtro no se vacÃ­a al reescribir el mes)
 * y Â«ExportarÂ» espera, para no bajar un mes distinto al que se ve en el campo.
 */
import { cleanup, render } from "@testing-library/react";

import { afterEach, describe, expect, it, vi } from "vitest";
import type { Expense } from "@/lib/studio/expense-types";

const replace = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push, replace }),
  usePathname: () => "/studio/gastos",
  useSearchParams: () => new URLSearchParams("month=2026-10"),
}));
vi.mock("@/app/studio/_components/ui/ToastProvider", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }),
}));
vi.mock("@/lib/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/i18n")>()),
  useT: () => (key: string, params?: Record<string, unknown>) => key + " " + Object.values(params ?? {}).join(" "),
  useLocale: () => idioma,
}));
vi.mock("@/app/studio/(app)/gastos/actions", () => ({ resolveExpenseAlertAction: vi.fn(), exportExpensesCsvAction: vi.fn() }));
vi.mock("@/app/studio/(app)/gastos/_components/ExpenseDrawer", () => ({ ExpenseDrawer: () => null }));
vi.mock("@/app/studio/(app)/gastos/_components/ExpenseRowActions", () => ({ ExpenseRowActions: () => null }));

import { GastosClient } from "@/app/studio/(app)/gastos/_components/GastosClient";

afterEach(() => {
  cleanup();
  replace.mockClear();
  push.mockClear();
});

const GASTO: Expense = {
  id: "g1", tenant_id: "t1", user_id: "u1", expense_code: "G-1", amount: 10, currency: "USD", amount_usd: 10, fx_rate: 1,
  category: "otro", scope: "external", method: "cash", shipment_id: null, note: "SintÃ©tico", location: null, billable: false,
  receipt_path: null, receipt_document_id: null, account_id: "c1", occurred_at: "2026-10-05T12:00:00Z",
  created_at: "2026-10-05T12:00:00Z", updated_at: "2026-10-05T12:00:00Z", deleted_at: null,
};


import { formatNumber, formatCurrency } from "../lectura-numero";
import { formatNumber as anterior, formatCurrency as monedaAnterior, formatDate } from "@/lib/i18n/format";
import { GastosKpis } from "@/app/studio/(app)/gastos/_components/GastosKpis";
import { CostoChatCard } from "@/app/studio/(panel)/ficha-chat/_components/CostoChatCard";

describe.each(["es-VE", "zh-CN"] as const)("Lectura Studio %s", locale => {
  it("compara importes y conserva identidad, signo, cero y ausencia no finita", () => {
    for (const currency of ["USD", "VES", "CNY"] as const) {
      for (const n of [12323.5, -12323.5, 0, -0]) {
        const nuevo = formatCurrency(n, currency, locale);
        expect(nuevo).toContain(new Intl.NumberFormat("es-VE", {minimumFractionDigits:2, maximumFractionDigits:2}).format(Math.abs(n)));
        const partes = new Intl.NumberFormat(locale, {style:"currency",currency}).formatToParts(n);
        for (const parte of partes.filter(p => ["currency","minusSign"].includes(p.type))) expect(nuevo).toContain(parte.value);
        if (locale === "es-VE") expect(nuevo).toBe(monedaAnterior(n,currency,locale));
      }
    }
    expect(formatNumber(NaN, locale)).toBe("");
    expect(formatCurrency(NaN,"USD",locale)).toBe("");
    expect(anterior(12323.5,"zh-CN",{minimumFractionDigits:2})).toBe("12,323.50");
    expect(formatNumber(12323.5,locale,{minimumFractionDigits:2})).toBe("12.323,50");
    expect(formatNumber(0.12345678,locale,{maximumFractionDigits:8})).toBe("0,12345678");
    expect(formatDate("2026-05-27T12:00:00Z",locale)).toBe(new Intl.DateTimeFormat(locale,{year:"numeric",month:"short",day:"numeric"}).format(new Date("2026-05-27T12:00:00Z")));
  });
  it("renderiza Gastos sin cambiar monto y mantiene la fecha en su idioma", () => {
    idioma=locale;
    for (const currency of ["USD","VES","CNY"] as const) {
      const gasto = Object.freeze({...GASTO,currency,amount:12323.5,amount_usd:12323.5});
      const {container,unmount}=render(<GastosClient expenses={[gasto]} shipments={[]} scope="external" month="2026-10" fxPrefill={{}} activeAlerts={[]} attachmentsPilotEnabled={false} canVoidExpense={false}/>);
      expect(container.textContent).toContain("12.323,50");
      expect(container.textContent).toContain(new Intl.DateTimeFormat(locale,{timeZone:"America/Caracas",year:"numeric",month:"short",day:"numeric"}).format(new Date(gasto.occurred_at)));
      expect(gasto.amount).toBe(12323.5);
      unmount();
    }
    const kpis=Object.freeze({shipmentTotalUsd:12000,externalTotalUsd:323.5,count:2});
    const {container}=render(<GastosKpis kpis={kpis} locale={locale}/>);
    expect(container.textContent).toContain("12.323,50");
    expect(kpis.shipmentTotalUsd+kpis.externalTotalUsd).toBe(12323.5);
  });
  it("costo de conversaci?n conserva tarifa de cuatro decimales y total de dos", () => {
    idioma=locale;
    const costo=Object.freeze({enviados:1000,tarifa:0.1234,total:123.4,completo:true,mercado:"Sint?tico",vigenteDesde:"2026-10-01",fuente:"https://example.invalid"});
    const {container}=render(<CostoChatCard costo={costo}/>);
    expect(container.textContent).toContain("US$ 0,1234");
    expect(container.textContent).toContain("US$ 123,40");
    expect(container.textContent).toContain("bandeja.ficha.costo");
    expect(formatNumber(costo.tarifa,locale,{minimumFractionDigits:4,maximumFractionDigits:4})).toBe("0,1234");
    expect(costo.total).toBe(Math.round(costo.enviados*costo.tarifa*10000)/10000);
  });
});

