// @vitest-environment node
import { execFileSync } from "node:child_process";
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Invoice } from "@/lib/studio/invoice-types";
import { buildFacturasCsv, FACTURAS_CSV_HEADERS } from "@/lib/studio/export/comercial-csv";

const h = vi.hoisted(() => ({
  autenticado: true, permitido: true, cliente: {},
  listar: vi.fn(), filtros: vi.fn(), permiso: vi.fn(),
}));
vi.mock("@/lib/http/studio-session", () => ({ requireStudioSession: async () =>
  h.autenticado ? { supabase: h.cliente } : NextResponse.json({}, { status: 401 }) }));
vi.mock("@/lib/studio/rbac-guard", () => ({ getStudioAccess: async () =>
  ({ role: "admin", overrides: {}, grants: {} }) }));
vi.mock("@/lib/studio/rbac", () => ({ canAccessModule: (...args: unknown[]) => {
  h.permiso(...args); return h.permitido;
} }));
vi.mock("@/lib/studio/invoice-queries", () => ({
  listInvoices: (...args: unknown[]) => h.listar(...args),
  parseInvoiceFiltersFromSearchParams: (raw: unknown) => h.filtros(raw),
}));
vi.mock("@/lib/studio/quote-queries", () => ({ listQuotes: vi.fn(), parseQuoteFiltersFromSearchParams: vi.fn() }));
import { GET } from "../route";

const pedir = () => GET(new Request("http://studio.test/api/studio/comercial/export?tipo=facturas&tab=por_cobrar&q=FICT&client=DEMO"));
beforeEach(() => {
  vi.clearAllMocks(); h.autenticado = true; h.permitido = true;
  h.filtros.mockReturnValue({ tab: "por_cobrar", q: "FICT", client: "DEMO" });
});
describe("SDD-0687: descarga comercial con datos ficticios", () => {
  it("entrega las 18 columnas, tasa precisa y celda multilínea mediante el constructor real", async () => {
    const datos = [null, 1e-8, 0.004, 12.34567891, 1234.5].map((fx_rate, n) => ({
      invoice_code: `FICT-${n}`, status: "borrador", currency: "VES", fx_rate,
      client_name: 'Ejemplo, "A"\nsegunda línea', client_markbox: "00123",
      base_amount: 1234.5, iva_rate: 0, iva_amount: 0, total_amount: 1234.5,
      paid_amount: 34.5, due_date: null,
    } as Invoice));
    h.listar.mockResolvedValue(datos);
    const r = await pedir();
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(r.headers.get("content-disposition")).toMatch(/^attachment; filename="facturas-\d{4}-\d{2}-\d{2}\.csv"$/);
    const bytes = Buffer.from(await r.arrayBuffer());
    expect([...bytes.subarray(0, 3)]).toEqual([239, 187, 191]);
    expect(bytes.toString("utf8")).toBe(buildFacturasCsv(datos));
    const rows: string[][] = JSON.parse(execFileSync("python", ["-c",
      "import csv,io,json,sys; print(json.dumps(list(csv.reader(io.StringIO(sys.stdin.read().lstrip('\\ufeff'))))))",
    ], { input: bytes, encoding: "utf8", env: { ...process.env, PYTHONUTF8: "1" } }));
    expect(rows[0]).toEqual([...FACTURAS_CSV_HEADERS]);
    expect(rows).toHaveLength(6);
    rows.slice(1).forEach((row, n) => expect(row).toEqual([
      `FICT-${n}`, "Borrador", "No", datos[n].client_name, "00123", "", "VES",
      ["", "0.00000001", "0.004", "12.34567891", "1234.50"][n],
      "1234.50", "0", "0.00", "1234.50", "34.50", "1200.00", "", "", "", "",
    ]));
    expect(h.filtros).toHaveBeenCalledWith(expect.objectContaining({ tab: "por_cobrar", q: "FICT", client: "DEMO" }));
    expect(h.listar).toHaveBeenCalledWith(h.cliente, h.filtros.mock.results[0].value);
    expect(h.permiso).toHaveBeenCalledWith("admin", "invoices", {}, {});
  });
  it.each([401, 403])("corta antes de consultar cuando responde %s", async status => {
    h.autenticado = status !== 401; h.permitido = false;
    expect((await pedir()).status).toBe(status);
    expect(h.listar).not.toHaveBeenCalled();
  });
});
