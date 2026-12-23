// @vitest-environment node
/**
 * SDD-0727 · Filtro del catálogo en el servidor.
 * El selector de líneas nuevas solo recibe ítems vendibles y activos; los ids
 * históricos pedidos explícitamente suman su ítem aunque esté inactivo o no se venda.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

type Fila = Record<string, unknown>;

function splitTop(expr: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let actual = "";
  for (const ch of expr) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(actual);
      actual = "";
    } else {
      actual += ch;
    }
  }
  out.push(actual);
  return out;
}

function condicion(c: string, f: Fila): boolean {
  const i = c.indexOf(".");
  const col = c.slice(0, i);
  const resto = c.slice(i + 1);
  if (resto.startsWith("eq.")) {
    const raw = resto.slice(3);
    const valor = raw === "true" ? true : raw === "false" ? false : raw;
    return f[col] === valor;
  }
  if (resto.startsWith("is.")) {
    const raw = resto.slice(3);
    return raw === "null" ? f[col] == null : String(f[col]) === raw;
  }
  const en = /^in\.\((.*)\)$/.exec(resto);
  if (en) return en[1].split(",").includes(String(f[col]));
  throw new Error(`Condición no soportada: ${c}`);
}

function alternativa(a: string, f: Fila): boolean {
  if (a.startsWith("and(") && a.endsWith(")")) {
    return splitTop(a.slice(4, -1)).every((c) => condicion(c, f));
  }
  return condicion(a, f);
}

function dobleSupabase(filas: Fila[]) {
  const llamadas = { eq: [] as [string, unknown][], is: [] as [string, unknown][], or: [] as string[] };
  const filtros: ((f: Fila) => boolean)[] = [];
  const query = {
    select: () => query,
    eq: (col: string, valor: unknown) => {
      llamadas.eq.push([col, valor]);
      filtros.push((f) => f[col] === valor);
      return query;
    },
    is: (col: string, valor: unknown) => {
      llamadas.is.push([col, valor]);
      filtros.push((f) => (valor === null ? f[col] == null : f[col] === valor));
      return query;
    },
    or: (expr: string) => {
      llamadas.or.push(expr);
      const alternativas = splitTop(expr);
      filtros.push((f) => alternativas.some((a) => alternativa(a, f)));
      return query;
    },
    order: () => query,
    range: async (desde: number, hasta: number) => {
      const datos = filas
        .filter((f) => filtros.every((p) => p(f)))
        .sort((a, b) => String(a.code).localeCompare(String(b.code)))
        .slice(desde, hasta + 1);
      return { data: desde === 0 ? datos : [], error: null };
    },
  };
  return { db: { from: () => query }, llamadas };
}

const TENANT = "10000000-0000-4000-8000-000000000001";
const ACTIVO = "00000000-0000-4000-8000-000000000003";
const INACTIVO = "00000000-0000-4000-8000-000000000004";
const NO_VENDE = "00000000-0000-4000-8000-000000000005";
const OTRA_MONEDA = "00000000-0000-4000-8000-000000000006";
const OTRO_TENANT = "00000000-0000-4000-8000-000000000007";

const FILAS: Fila[] = [
  { id: ACTIVO, tenant_id: TENANT, code: "ACT", name: "Activo", kind: "Flete", unit: "m³", currency: "USD", price: 40, tramos: [], sells: true, deactivated_at: null },
  { id: INACTIVO, tenant_id: TENANT, code: "INA", name: "Inactivo", kind: "Flete", unit: "m³", currency: "USD", price: 35, tramos: [], sells: true, deactivated_at: "2026-12-20T00:00:00Z" },
  { id: NO_VENDE, tenant_id: TENANT, code: "NOV", name: "Solo compra", kind: "Servicio", unit: "servicio", currency: "USD", price: 10, tramos: [], sells: false, deactivated_at: null },
  { id: OTRA_MONEDA, tenant_id: TENANT, code: "VES", name: "En bolívares", kind: "Servicio", unit: "servicio", currency: "VES", price: 10, tramos: [], sells: true, deactivated_at: null },
  { id: OTRO_TENANT, tenant_id: "10000000-0000-4000-8000-000000000002", code: "OTR", name: "Ajeno", kind: "Servicio", unit: "servicio", currency: "USD", price: 10, tramos: [], sells: true, deactivated_at: null },
];

const m = vi.hoisted(() => ({ db: null as unknown }));

vi.mock("@/lib/db/server", () => ({ createClient: async () => m.db }));
vi.mock("@/lib/studio/rbac-guard", () => ({
  moduleEditGate: async () => ({ ok: true, tenantId: "10000000-0000-4000-8000-000000000001", userId: "u1", role: "admin" }),
}));

import { leerCatalogo } from "../catalogo-actions";

beforeEach(() => {
  m.db = null;
});

describe("leerCatalogo · SDD-0727", () => {
  it("para líneas nuevas devuelve solo ítems vendibles y activos de la empresa y moneda", async () => {
    const doble = dobleSupabase(FILAS);
    m.db = doble.db;
    const r = await leerCatalogo("USD");
    expect(r).toEqual({ ok: true, dato: [expect.objectContaining({ id: ACTIVO, code: "ACT" })] });
    expect(doble.llamadas.or).toEqual([]);
    expect(doble.llamadas.eq).toEqual(expect.arrayContaining([["tenant_id", TENANT], ["currency", "USD"]]));
  });

  it("suma los ítems históricos pedidos por id aunque estén inactivos o no se vendan", async () => {
    const doble = dobleSupabase(FILAS);
    m.db = doble.db;
    const r = await leerCatalogo("USD", [INACTIVO, NO_VENDE, INACTIVO]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.dato.map((i) => i.id).sort()).toEqual([INACTIVO, NO_VENDE, ACTIVO].sort());
    expect(doble.llamadas.or.length).toBeGreaterThan(0);
    for (const expr of doble.llamadas.or) expect(expr).toContain(`id.in.(${INACTIVO},${NO_VENDE})`);
  });

  it("ignora ids inválidos y no cruza empresa ni moneda al incluir históricos", async () => {
    const doble = dobleSupabase(FILAS);
    m.db = doble.db;
    const r = await leerCatalogo("USD", [OTRA_MONEDA, OTRO_TENANT, "mal-id);drop"]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.dato.map((i) => i.id)).toEqual([ACTIVO]);
    expect(doble.llamadas.or[0]).not.toContain("mal-id");
  });

  it("SDD-0740: si incluirIds no es un array, lee el catálogo sin lanzar", async () => {
    for (const malformado of [null, "activo", { 0: ACTIVO }, 42]) {
      const doble = dobleSupabase(FILAS);
      m.db = doble.db;
      const r = await leerCatalogo("USD", malformado as unknown as string[]);
      expect(r.ok, String(malformado)).toBe(true);
      expect(doble.llamadas.or, String(malformado)).toEqual([]);
    }
  });
});
