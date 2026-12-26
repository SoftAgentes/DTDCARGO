import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
const access = vi.hoisted(() => ({ role: "accounting", tenantId: "t", overrides: {}, grants: {} }));
const denial = vi.hoisted(() => vi.fn(async () => null as string | null));
vi.mock("@/lib/studio/rbac-guard", () => ({ getStudioAccess: vi.fn(async () => access), moduleViewDenial: denial }));
vi.mock("@/lib/studio/privacidad-cn", () => ({ readCanSeeClientNames: vi.fn(async () => false) }));
import { consultarCobertura, filtroLineasPorCodigo } from "./container-coverage-queries";
type Row = Record<string, unknown>;
function db(tables: Record<string, Row[]>, fail?: string, partial?: string) {
  const calls: { table: string; ops: [string, unknown, unknown][] }[] = [];
  const client = { from(table: string) {
    const ops: [string, unknown, unknown][] = []; calls.push({ table, ops });
    let start = 0; let end = 999;
    const query = {
      select(v: string) { ops.push(["select", v, null]); return this; },
      eq(k: string, v: unknown) { ops.push(["eq", k, v]); return this; },
      is(k: string, v: unknown) { ops.push(["is", k, v]); return this; },
      neq(k: string, v: unknown) { ops.push(["neq", k, v]); return this; },
      in(k: string, v: unknown[]) { ops.push(["in", k, v]); return this; },
      contains(k: string, v: unknown) { ops.push(["contains", k, v]); return this; },
      order(k: string) { ops.push(["order", k, null]); return this; },
      range(a: number, b: number) { start = a; end = b; return this; },
      then(resolve: (r: { data: Row[] | null; error: { message: string } | null }) => void) {
        if (table === fail) return Promise.resolve(resolve({ data: null, error: { message: "network unavailable" } }));
        let rows = tables[table] ?? [];
        for (const [op, key, value] of ops) {
          if (op === "eq") rows = rows.filter((r) => r[String(key)] === value);
          if (op === "is") rows = rows.filter((r) => (r[String(key)] ?? null) === value);
          if (op === "neq") rows = rows.filter((r) => r[String(key)] !== value);
          if (op === "in") rows = rows.filter((r) => (value as unknown[]).includes(r[String(key)]));
          if (op === "contains") {
            if (typeof value !== "string") throw new Error("contains requiere JSON literal, no Array");
            const [needle] = JSON.parse(value) as Record<string, unknown>[];
            rows = rows.filter((r) => Array.isArray(r[String(key)])
              && (r[String(key)] as Record<string, unknown>[]).some((linea) => Object.entries(needle).every(([k, v]) => linea[k] === v)));
          }
        }
        const data = partial === table ? rows.slice(0, 1) : rows.slice(start, Math.min(end + 1, start + 1)); // servidor recorta a una fila
        return Promise.resolve(resolve({ data, error: null }));
      },
    }; return query;
  } } as unknown as SupabaseClient;
  return { client, calls };
}
const fixture = () => ({
  consolidations: [{ id: "c", tenant_id: "t", ref: "DTD-CONSOL-0004", container_no: "TEST000001", notes: "Carga X · contenedor DTD #64", deleted_at: null }, { id: "ajeno", tenant_id: "otro" }],
  consolidation_items: [{ id: "i1", tenant_id: "t", consolidation_id: "c", shipment_id: "s1", created_at: "2026-01-01" }, { id: "i2", tenant_id: "t", consolidation_id: "c", shipment_id: "s2", created_at: "2026-01-01" }],
  shipments: [{ id: "s1", tenant_id: "t", code: "E-1", client_markbox: "DTD-1", client_name: "Privado", shipment_service: "puerta_a_puerta_DDP", status: "in_transit", deleted_at: null }, { id: "s2", tenant_id: "t", code: 'E-2,.("texto")', client_markbox: null, shipment_service: "puerta_a_puerta_DDP", status: "in_transit", deleted_at: null }],
  invoices: [{ id: "f1", tenant_id: "t", invoice_code: "F-1", shipment_id: "s1", status: "borrador", lines: [{ shipmentCode: 'E-2,.("texto")' }], deleted_at: null }],
  exc0674_envios_cubiertos: [{ tenant_id: "t", invoice_id: "f1", shipment_id: "s2" }],
});
beforeEach(() => { access.role = "accounting"; access.tenantId = "t"; denial.mockResolvedValue(null); });
describe("consulta acotada de cobertura", () => {
  it("pagina hasta vacío, mezcla tres vínculos, oculta nombres y parametriza puntuación", async () => {
    const { client, calls } = db(fixture()); const r = await consultarCobertura(client, "c");
    expect(r.completo).toBe(true); expect(r.documentosCompletos).toBe(true); expect(r.filas).toHaveLength(2);
    expect(r.filas.map((f) => f.cobertura)).toEqual(["solo_borrador", "solo_borrador"]);
    expect(r.filas.every((f) => f.client === null)).toBe(true);
    expect(calls.filter((c) => c.table === "invoices").every((c) => c.ops.some(([op, k, v]) => op === "eq" && k === "tenant_id" && v === "t"))).toBe(true);
    expect(calls.some((c) => c.table === "invoices" && c.ops.some(([op, k, v]) => op === "contains" && k === "lines"
      && typeof v === "string" && JSON.parse(v)[0].shipmentCode === 'E-2,.("texto")'))).toBe(true);
    expect(r.contenedores).toHaveLength(1);
    expect(r.contenedores[0]).toMatchObject({ nombre: "DDP 64", ref: "DTD-CONSOL-0004" });
    expect(r.seleccionado?.nombre).toBe("DDP 64");
    expect(calls.find((c) => c.table === "consolidations")?.ops.some(([op, k]) => op === "select" && String(k).includes("notes"))).toBe(true);
  });
  it("el cliente real de Supabase envía la búsqueda por código como JSON cs válido", async () => {
    let capturada: URL | null = null;
    const client = createClient("https://medir.invalid", "SINTETICA-NO-ES-UN-SECRETO", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: async (input) => {
        capturada = new URL(String(input));
        return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
      } },
    });
    await client.from("invoices").select("id").eq("tenant_id", "t")
      .contains("lines", filtroLineasPorCodigo('E-2,.("texto")'));
    expect(capturada!.searchParams.get("lines")).toBe('cs.[{"shipmentCode":"E-2,.(\\"texto\\")"}]');
  });
  it("sin permiso Facturación no lee invoices ni vista; muestra no verificable", async () => {
    denial.mockResolvedValue("Sin permiso"); const { client, calls } = db(fixture()); const r = await consultarCobertura(client, "c");
    expect(calls.some((c) => c.table === "invoices" || c.table === "exc0674_envios_cubiertos")).toBe(false);
    expect(r.filas.every((f) => f.cobertura === "no_verificable" && f.documentos.length === 0)).toBe(true);
  });
  it("otro rol aunque tenga Reportes no supone visibilidad de la RLS financiera", async () => {
    access.role = "admin"; denial.mockResolvedValue("Sin permiso");
    const { client } = db(fixture()); expect((await consultarCobertura(client, "c")).documentosCompletos).toBe(false);
  });
  it("empresa ajena no consulta embarques/documentos", async () => {
    const { client, calls } = db(fixture()); const r = await consultarCobertura(client, "ajeno");
    expect(r.seleccionado).toBeNull(); expect(calls.some((c) => c.table === "invoices" || c.table === "shipments")).toBe(false);
  });
  it("vista ausente o fallo de red no se transforma en sin documento", async () => {
    const { client } = db(fixture(), "exc0674_envios_cubiertos"); const r = await consultarCobertura(client, "c");
    expect(r.documentosCompletos).toBe(false); expect(r.filas.every((f) => f.cobertura === "no_verificable")).toBe(true);
  });
  it("fuente operativa ausente no acredita vacío completo", async () => {
    const { client } = db(fixture(), "shipments"); const r = await consultarCobertura(client, "c");
    expect(r.completo).toBe(false); expect(r.filas).toEqual([]); expect(r.advertencias.join(" ")).toContain("no acredita ausencia");
  });
  it("asignación movida sale del contenedor y empate se decide por PK", async () => {
    const data = fixture(); data.consolidation_items.push({ id: "z", tenant_id: "t", consolidation_id: "otro-contenedor", shipment_id: "s2", created_at: "2026-01-01" });
    const { client } = db(data); expect((await consultarCobertura(client, "c")).filas.map((f) => f.shipmentId)).toEqual(["s1"]);
  });
  it("truncamiento no acredita cobertura completa", async () => {
    const { client } = db(fixture(), undefined, "invoices"); const r = await consultarCobertura(client, "c");
    expect(r.documentosCompletos).toBe(false); expect(r.filas.some((f) => f.cobertura === "sin_documento")).toBe(false);
  });
});
