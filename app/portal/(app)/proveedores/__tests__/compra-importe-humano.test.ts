// @vitest-environment node
/**
 * SDD-0549 · Proveedores y compras del Portal por principal y tenant.
 *
 * Sesión híbrida con el Shipping Mark DTD-0001 en los tenants A (el del
 * principal) y B. El doble aplica los filtros en lecturas, UPDATE y conteos, y
 * no modela la RLS. Con el código anterior (RPC `get_portal_client_markbox` /
 * `get_portal_client_tenant` y filtros sólo por Shipping Mark), un id o código
 * del tenant B que llegara en el formulario se editaba, se borraba o colgaba
 * compras y servicios; y un proveedor del B bloqueaba el alta por «duplicado».
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  MARKBOX,
  TENANT_A,
  TENANT_B,
  portalDouble,
  portalMembership,
  type PortalDouble,
  type Row,
} from "@/lib/portal/__tests__/portal-tenant-double";

const h = vi.hoisted(() => ({ double: null as unknown as PortalDouble }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db/server", () => ({ createClient: async () => h.double.db }));
vi.mock("@/lib/db/admin", () => ({
  createAdminClient: () => {
    throw new Error("sin service_role en la prueba");
  },
}));
vi.mock("@/lib/studio/workflow/workflow-rule-engine", () => ({ fireWorkflowEvent: vi.fn() }));

import { createPrealertaAction, updatePrealertaDetalleAction } from "../actions";

const LEGACY_RPC = {
  get_portal_client_markbox: MARKBOX,
  get_portal_client_tenant: TENANT_A,
  next_supplier_seq: 2,
  next_order_seq: 1,
};

function supplier(id: string, tenantId: string, name: string): Row {
  return {
    id,
    tenant_id: tenantId,
    client_markbox: MARKBOX,
    supplier_seq: 1,
    name,
    city: null,
    wechat: null,
    contact: null,
    notes: null,
    deleted_at: null,
    created_at: "2026-10-01T00:00:00Z",
    updated_at: "2026-10-01T00:00:00Z",
  };
}

function prealerta(id: string, tenantId: string, supplierId: string, code: string): Row {
  return {
    id,
    tenant_id: tenantId,
    client_markbox: MARKBOX,
    supplier_id: supplierId,
    code,
    description: `Compra ${id}`,
    tracking_cn: null,
    client_note: null,
    boxes: 1,
    est_value_usd: null,
    status: "anunciada",
    received_at: null,
    shipment_id: null,
    share_token: null,
    sales_order_id: null,
    deleted_at: null,
    created_at: "2026-10-01T00:00:00Z",
    updated_at: "2026-10-01T00:00:00Z",
  };
}

function tables(membership: Row = portalMembership()): Record<string, Row[]> {
  return {
    client_users: [membership],
    suppliers_cn: [
      supplier("sup-a", TENANT_A, "Proveedor A"),
      // Proveedor del tenant A sin compras propias; la única compra que lo nombra
      // es una fila incoherente del tenant B (abajo) y no debe bloquearlo.
      supplier("sup-a-libre", TENANT_A, "Proveedor A libre"),
      supplier("sup-b", TENANT_B, "Proveedor B"),
      supplier("sup-b-libre", TENANT_B, "Proveedor B libre"),
    ],
    prealertas: [
      prealerta("pre-a", TENANT_A, "sup-a", "DTD-0001-1-1"),
      prealerta("pre-b", TENANT_B, "sup-b", "DTD-0001-1-9"),
      prealerta("pre-bx", TENANT_B, "sup-a-libre", "DTD-0001-2-9"),
    ],
    prealerta_service_requests: [],
  };
}

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}


beforeEach(() => {
  h.double = portalDouble({ tables: tables(), rpc: LEGACY_RPC });
});


const samples = [
  ["12,50", 12.5], ["12.50", 12.5], ["0", 0], ["", null], [undefined, null], ["9999999999,99", 9999999999.99],
] as const;
const invalid = ["1.234,50", "1,234.50", "12e2", "1e-2", "12.501", "12,500", "10000000000", "-1", "Infinity", "abc"];
const writes = () => h.double.operations.filter(op => op.kind !== "select");
for (const route of ["crear", "detalle"] as const) {
  const submit = (raw: string | undefined) => {
    const fd = form({ supplierId: "sup-a", description: "Conservar descripcion", boxes: "3", trackingCn: "CN-PRUEBA", clientNote: "Conservar nota", prealertaCode: "DTD-0001-1-1" });
    if (raw !== undefined) fd.set("estValueUsd", raw);
    return route === "crear" ? createPrealertaAction({}, fd) : updatePrealertaDetalleAction({}, fd);
  };
  describe(`monto humano ${route}`, () => {
    it.each(samples)("guarda literal %s con DTO %s", async (raw, value) => {
      const result = await submit(raw);
      expect(result.ok).toBe(true);
      const saved = route === "crear" ? h.double.store.prealertas.at(-1) : h.double.store.prealertas.find(r => r.id === "pre-a");
      expect(saved).toMatchObject({ est_value_usd: value, description: "Conservar descripcion", boxes: 3, tracking_cn: "CN-PRUEBA", tenant_id: TENANT_A, client_markbox: MARKBOX });
      expect(saved?.status).toBe("anunciada");
    });
    it.each(invalid)("rechaza %s sin ninguna escritura", async raw => {
      const before = JSON.stringify(h.double.store);
      const result = await submit(raw);
      expect(result.fieldErrors?.estValueUsd).toBeTruthy();
      expect(writes()).toEqual([]);
      expect(JSON.stringify(h.double.store)).toBe(before);
    });
  });
}
it("reintento idempotente conserva monto y compra inicial sin duplicar", async () => {
  const fd = form({ supplierId: "sup-a", description: "Compra sintetica", boxes: "1", estValueUsd: "12,50", request_id: "11111111-1111-4111-8111-111111111111" });
  const first = await createPrealertaAction({}, fd);
  const count = h.double.store.prealertas.length;
  const second = await createPrealertaAction({}, fd);
  expect(first.ok).toBe(true); expect(second).toMatchObject({ ok: true, replayed: true, prealertaCode: first.prealertaCode });
  expect(h.double.store.prealertas).toHaveLength(count);
  expect(h.double.store.prealertas.at(-1)?.est_value_usd).toBe(12.5);
});

describe("agregado de errores sin DTO invalido", () => {
  it.each(["-1", "12e2", "12,500", "10000000000"])("crear conserva descripcion y cajas junto a razon precisa de %s", async raw => {
    const result = await createPrealertaAction({}, form({ description: "", boxes: "0", estValueUsd: raw }));
    expect(Object.keys(result.fieldErrors ?? {}).sort()).toEqual(["boxes", "description", "estValueUsd"]);
    expect(result.fieldErrors?.description).toContain("Describe");
    expect(result.fieldErrors?.boxes).toContain("mínimo 1");
    const { parseCompraImporteHumano } = await import("@/lib/shared/compra-importe-humano");
    const parsed = parseCompraImporteHumano(raw);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(result.fieldErrors?.estValueUsd).toBe(parsed.error);
    if (raw === "10000000000") expect(result.fieldErrors?.estValueUsd).toContain("límite");
    expect(h.double.operations).toEqual([]); expect(h.double.rpcCalls).toEqual([]);
  });
  it("update agrega cajas y monto, con descripcion opcional y cero escrituras", async () => {
    const before = JSON.stringify(h.double.store);
    const result = await updatePrealertaDetalleAction({}, form({ prealertaCode: "DTD-0001-1-1", description: "", boxes: "0", estValueUsd: "12e2" }));
    expect(Object.keys(result.fieldErrors ?? {}).sort()).toEqual(["boxes", "estValueUsd"]);
    expect(result.fieldErrors?.estValueUsd).toContain("un solo punto");
    expect(writes()).toEqual([]); expect(JSON.stringify(h.double.store)).toBe(before);
  });
  it("update mantiene precedencia de tenant y estado ante monto invalido", async () => {
    const foreign = await updatePrealertaDetalleAction({}, form({ prealertaCode: "DTD-0001-1-9", boxes: "0", estValueUsd: "12e2" }));
    expect(foreign.error).toBeTruthy(); expect(foreign.fieldErrors).toBeUndefined();
    const purchase = h.double.store.prealertas.find(r => r.id === "pre-a")!;
    purchase.status = "recibida";
    const locked = await updatePrealertaDetalleAction({}, form({ prealertaCode: purchase.code as string, boxes: "0", estValueUsd: "12e2" }));
    expect(locked.error).toContain("ya está en proceso"); expect(locked.fieldErrors).toBeUndefined();
    expect(writes()).toEqual([]);
  });
  it("la correccion valida vuelve a entregar DTO numerico", async () => {
    const bad = await createPrealertaAction({}, form({ supplierId: "sup-a", description: "", boxes: "0", estValueUsd: "12e2" }));
    expect(Object.keys(bad.fieldErrors ?? {})).toHaveLength(3); expect(writes()).toEqual([]);
    const good = await createPrealertaAction({}, form({ supplierId: "sup-a", description: "Compra corregida", boxes: "2", estValueUsd: "12,50" }));
    expect(good.ok).toBe(true); expect(h.double.store.prealertas.at(-1)).toMatchObject({ description: "Compra corregida", boxes: 2, est_value_usd: 12.5 });
  });
});
