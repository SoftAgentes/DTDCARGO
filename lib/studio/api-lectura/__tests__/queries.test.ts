// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ErrorConsulta } from "../respond";
import {
  leerClientes,
  leerContenedores,
  leerEmbarque,
  leerEmbarques,
  leerPreordenes,
  leerResumenOperativo,
} from "../queries";

const TENANT = "33333333-3333-4333-8333-333333333333";
const ID = "11111111-1111-4111-8111-111111111111";
const ID2 = "22222222-2222-4222-8222-222222222222";
const TS = "2026-12-20T12:00:00.000Z";

type Op = Record<string, unknown>;
type Respuesta = { data?: unknown; error?: { message: string } | null; count?: number | null };

function fakeDb(resolver: (tabla: string, ops: Op[]) => Respuesta) {
  const calls: { tabla: string; ops: Op[] }[] = [];
  const make = (tabla: string, ops: Op[]): unknown => {
    const builder: Record<string, unknown> = {
      select(columns: string, opts?: Record<string, unknown>) {
        return make(tabla, [...ops, { op: "select", columns, ...(opts ?? {}) }]);
      },
      eq(col: string, val: unknown) {
        return make(tabla, [...ops, { op: "eq", col, val }]);
      },
      is(col: string, val: unknown) {
        return make(tabla, [...ops, { op: "is", col, val }]);
      },
      neq(col: string, val: unknown) {
        return make(tabla, [...ops, { op: "neq", col, val }]);
      },
      gte(col: string, val: unknown) {
        return make(tabla, [...ops, { op: "gte", col, val }]);
      },
      lte(col: string, val: unknown) {
        return make(tabla, [...ops, { op: "lte", col, val }]);
      },
      or(expr: string) {
        return make(tabla, [...ops, { op: "or", expr }]);
      },
      order(col: string, opts: unknown) {
        return make(tabla, [...ops, { op: "order", col, opts }]);
      },
      limit(n: number) {
        return make(tabla, [...ops, { op: "limit", n }]);
      },
      range(from: number, to: number) {
        return make(tabla, [...ops, { op: "range", from, to }]);
      },
      maybeSingle() {
        calls.push({ tabla, ops });
        const r = resolver(tabla, ops);
        return Promise.resolve({ data: r.data ?? null, error: r.error ?? null });
      },
      then(onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) {
        calls.push({ tabla, ops });
        const r = resolver(tabla, ops);
        return Promise.resolve({
          data: r.data ?? null,
          error: r.error ?? null,
          count: r.count ?? null,
        }).then(onFulfilled, onRejected);
      },
    };
    return builder;
  };
  return {
    db: { from: (tabla: string) => make(tabla, []) } as unknown as SupabaseClient,
    calls,
  };
}

const opsDe = (ops: Op[], nombre: string) => ops.filter((o) => o.op === nombre);

describe("SDD-0720 · consultas de la API de lectura", () => {
  it("embarques: filtra por tenant, excluye eliminados, pagina con limit+1 y devuelve solo campos permitidos", async () => {
    const { db, calls } = fakeDb(() => ({
      data: [
        {
          id: ID,
          code: "DTD-1001",
          tenant_id: TENANT,
          client_name: "Cliente",
          client_markbox: "DTD-1001",
          origin: "Yiwu",
          destination: "Valencia",
          shipment_service: "consolidado_lcl",
          status: "in_transit",
          weight_kg: "12.5",
          volume_m3: 1.234,
          vehicle_category: null,
          vehicle_model: null,
          arrived_destination_at: null,
          planned_departure_at: null,
          planned_arrival_at: null,
          planned_delivery_at: null,
          created_at: TS,
          updated_at: TS,
          notes: "secreto interno",
        },
        { id: ID2, code: "DTD-1002", created_at: TS, updated_at: TS },
      ],
    }));

    const out = await leerEmbarques(db, TENANT, new URL("https://x.test/shipments?limit=1"));

    expect(out.data).toHaveLength(1);
    expect(out.pagination.has_more).toBe(true);
    expect(out.pagination.next_cursor).toBeTruthy();
    expect(out.data[0]).toMatchObject({
      id: ID,
      code: "DTD-1001",
      weight_kg: 12.5,
      volume_m3: 1.234,
    });
    expect(out.data[0]).not.toHaveProperty("tenant_id");
    expect(out.data[0]).not.toHaveProperty("notes");

    const ops = calls[0].ops;
    expect(calls[0].tabla).toBe("shipments");
    expect(opsDe(ops, "eq")).toContainEqual({ op: "eq", col: "tenant_id", val: TENANT });
    expect(opsDe(ops, "is")).toContainEqual({ op: "is", col: "deleted_at", val: null });
    expect(opsDe(ops, "limit")).toContainEqual({ op: "limit", n: 2 });
    expect(opsDe(ops, "order")).toEqual([
      { op: "order", col: "created_at", opts: { ascending: false } },
      { op: "order", col: "id", opts: { ascending: false } },
    ]);
  });

  it("embarques: rechaza status, servicio, fecha, limit y cursor inválidos antes de consultar", async () => {
    const casos = [
      "?status=inventado",
      "?service=inventado",
      "?created_from=2026-99-99",
      "?limit=0",
      "?limit=101",
      "?cursor=basura",
    ];
    for (const qs of casos) {
      const { db, calls } = fakeDb(() => ({ data: [] }));
      await expect(leerEmbarques(db, TENANT, new URL(`https://x.test/shipments${qs}`))).rejects.toMatchObject({
        status: 400,
      });
      expect(calls, qs).toHaveLength(0);
    }
  });

  it("embarques: aplica filtros y búsqueda con el tenant siempre presente", async () => {
    const { db, calls } = fakeDb(() => ({ data: [] }));
    await leerEmbarques(
      db,
      TENANT,
      new URL(
        "https://x.test/shipments?status=delivered&service=fcl_directo&created_from=2026-12-01&created_to=2026-12-20&q=DTD-1001",
      ),
    );
    const ops = calls[0].ops;
    expect(opsDe(ops, "eq")).toContainEqual({ op: "eq", col: "status", val: "delivered" });
    expect(opsDe(ops, "eq")).toContainEqual({
      op: "eq",
      col: "shipment_service",
      val: "fcl_directo",
    });
    expect(opsDe(ops, "gte")).toContainEqual({
      op: "gte",
      col: "created_at",
      val: "2026-12-01T00:00:00.000Z",
    });
    expect(opsDe(ops, "lte")).toContainEqual({
      op: "lte",
      col: "created_at",
      val: "2026-12-20T23:59:59.999Z",
    });
    const or = opsDe(ops, "or").map((o) => String(o.expr));
    expect(or.some((e) => e.includes("code.ilike.%DTD-1001%"))).toBe(true);
  });

  it("detalle de embarque: exige uuid, filtra tenant en envío y eventos, y devuelve 404 si no existe", async () => {
    const { db, calls } = fakeDb((tabla) => {
      if (tabla === "shipments") {
        return {
          data: {
            id: ID,
            code: "DTD-1001",
            notes: "nota",
            cancellation_reason: null,
            delivered_at: null,
            created_at: TS,
            updated_at: TS,
          },
        };
      }
      return {
        data: [{ id: ID2, status: "in_transit", note: "salió", occurred_at: TS }],
      };
    });

    const out = await leerEmbarque(db, TENANT, ID);
    expect(out.shipment).toMatchObject({ id: ID, code: "DTD-1001", notes: "nota" });
    expect(out.events).toEqual([{ id: ID2, status: "in_transit", note: "salió", occurred_at: TS }]);
    expect(calls.map((c) => c.tabla)).toEqual(["shipments", "shipment_events"]);
    for (const c of calls) {
      expect(opsDe(c.ops, "eq")).toContainEqual({ op: "eq", col: "tenant_id", val: TENANT });
    }
    expect(opsDe(calls[1].ops, "eq")).toContainEqual({ op: "eq", col: "shipment_id", val: ID });

    const { db: sinFila } = fakeDb(() => ({ data: null }));
    await expect(leerEmbarque(sinFila, TENANT, ID)).rejects.toBeInstanceOf(ErrorConsulta);
    await expect(leerEmbarque(sinFila, TENANT, ID)).rejects.toMatchObject({ status: 404 });

    const { db: malo, calls: llamadasMalas } = fakeDb(() => ({ data: null }));
    await expect(leerEmbarque(malo, TENANT, "no-uuid")).rejects.toMatchObject({ status: 400 });
    expect(llamadasMalas).toHaveLength(0);
  });

  it("contenedores: filtra tenant y deriva container_no y número DTD de las notas", async () => {
    const { db, calls } = fakeDb(() => ({
      data: [
        {
          id: ID,
          ref: "DTD-CONSOL-0064",
          container_no: "TLLU7792550",
          container_type: "40HC",
          status: "cerrado",
          notes: "carga contenedor DTD #64",
          sailing_id: ID2,
          created_at: TS,
          updated_at: TS,
        },
      ],
    }));
    const out = await leerContenedores(db, TENANT, new URL("https://x.test/containers?status=cerrado"));
    expect(out.data[0]).toMatchObject({
      id: ID,
      ref: "DTD-CONSOL-0064",
      container_no: "TLLU7792550",
      numero_dtd: 64,
      status: "cerrado",
    });
    const ops = calls[0].ops;
    expect(opsDe(ops, "eq")).toContainEqual({ op: "eq", col: "tenant_id", val: TENANT });
    expect(opsDe(ops, "eq")).toContainEqual({ op: "eq", col: "status", val: "cerrado" });
  });

  it("contenedores: rechaza estado desconocido", async () => {
    const { db } = fakeDb(() => ({ data: [] }));
    await expect(
      leerContenedores(db, TENANT, new URL("https://x.test/containers?status=inventado")),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("clientes: filtra tenant y minimiza PII (sin contacto, RIF ni verificación documental)", async () => {
    const { db, calls } = fakeDb(() => ({
      data: [
        {
          id: ID,
          markbox: "DTD-1001",
          name: "Cliente",
          email: "c@example.test",
          phone: "555",
          address: "Valencia",
          rif: "J-1",
          contact_name: "Ana",
          tier: "mayorista",
          registration_channel: "portal",
          doc_verify_status: "verificado",
          cedula_photo_path: "privado/foto.jpg",
          created_at: TS,
          updated_at: TS,
        },
      ],
    }));
    const out = await leerClientes(db, TENANT, new URL("https://x.test/clients?tier=mayorista&q=DTD"));
    expect(out.data[0]).toEqual({
      id: ID,
      markbox: "DTD-1001",
      name: "Cliente",
      tier: "mayorista",
      registration_channel: "portal",
      created_at: TS,
      updated_at: TS,
    });
    for (const campo of ["email", "phone", "address", "rif", "contact_name", "doc_verify_status", "cedula_photo_path"]) {
      expect(out.data[0]).not.toHaveProperty(campo);
    }
    const ops = calls[0].ops;
    const select = String(opsDe(ops, "select")[0].columns);
    expect(select).not.toMatch(/\b(email|phone|address|rif|contact_name)\b/);
    expect(opsDe(ops, "eq")).toContainEqual({ op: "eq", col: "tenant_id", val: TENANT });
    expect(opsDe(ops, "eq")).toContainEqual({ op: "eq", col: "tier", val: "mayorista" });
    const busqueda = opsDe(ops, "or").map((o) => String(o.expr)).join(" ");
    expect(busqueda).not.toMatch(/email|phone|rif/);
  });

  it("pre-órdenes: solo borradores, filtra tenant y nunca selecciona ni devuelve dinero", async () => {
    const { db, calls } = fakeDb(() => ({
      data: [
        {
          id: ID,
          invoice_code: "F-2026-0001",
          client_markbox: "DTD-1001",
          client_name: "Cliente",
          shipment_id: ID2,
          shipment_code: "DTD-1001",
          status: "borrador",
          created_at: TS,
          updated_at: TS,
          total_amount: 999,
          currency: "USD",
        },
      ],
    }));
    const out = await leerPreordenes(db, TENANT, new URL("https://x.test/preorders"));
    expect(out.data[0]).toMatchObject({ id: ID, invoice_code: "F-2026-0001", status: "borrador" });
    expect(JSON.stringify(out)).not.toContain("999");
    expect(JSON.stringify(out)).not.toContain("total_amount");
    const ops = calls[0].ops;
    const select = opsDe(ops, "select")[0];
    expect(String(select.columns)).not.toMatch(/total_amount|paid_amount|currency|lines|fx_rate/);
    expect(opsDe(ops, "eq")).toContainEqual({ op: "eq", col: "tenant_id", val: TENANT });
    expect(opsDe(ops, "eq")).toContainEqual({ op: "eq", col: "status", val: "borrador" });
  });

  it("reportes: resumen operativo con conteos por estado/servicio y sin dinero", async () => {
    let shipmentTotal = 0;
    const { db, calls } = fakeDb((tabla, ops) => {
      if (tabla === "consolidations") {
        return {
          data: [{ status: "consolidando" }, { status: "consolidando" }, { status: "arribado" }],
        };
      }
      const eqs = opsDe(ops, "eq");
      const status = eqs.find((o) => o.col === "status")?.val;
      const service = eqs.find((o) => o.col === "shipment_service")?.val;
      const hasDeletedFilter = opsDe(ops, "is").some((o) => o.col === "deleted_at");
      if (!hasDeletedFilter) return { count: 99999 };
      if (tabla === "clients") return { count: 42 };
      if (tabla === "invoices") return { count: status === "borrador" ? 7 : 0 };
      shipmentTotal += 1;
      if (status) return { count: status === "delivered" ? 3 : status === "in_transit" ? 2 : 0 };
      if (service) return { count: service === "fcl_directo" ? 1 : 0 };
      return { count: 10 };
    });

    const out = await leerResumenOperativo(db, TENANT);
    expect(out.shipments.total).toBe(10);
    expect(out.shipments.by_status.delivered).toBe(3);
    expect(out.shipments.by_status.in_transit).toBe(2);
    expect(out.shipments.by_service.fcl_directo).toBe(1);
    expect(out.clients.total).toBe(42);
    expect(out.preorders.total).toBe(7);
    expect(out.containers).toEqual({
      total: 3,
      by_status: { consolidando: 2, arribado: 1 },
    });
    expect(JSON.stringify(out)).not.toMatch(/usd|monto|total_amount|salario|nomina/i);
    expect(shipmentTotal).toBeGreaterThan(5);
    for (const c of calls) {
      expect(opsDe(c.ops, "eq")).toContainEqual({ op: "eq", col: "tenant_id", val: TENANT });
    }
  });
});
