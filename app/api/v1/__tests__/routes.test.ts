// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const TENANT = "33333333-3333-4333-8333-333333333333";
const ID = "11111111-1111-4111-8111-111111111111";
const RESET = "2026-12-20T12:35:00.000Z";
const TODOS = [
  "shipments:read",
  "containers:read",
  "clients:read",
  "preorders:read",
  "reports:read",
];

const mocks = vi.hoisted(() => ({
  auth:
    null as
      | { ok: true; context: Record<string, unknown>; rate: Record<string, unknown> }
      | { ok: false; status: number; error: string; headers?: Record<string, string> }
      | null,
  leerEmbarques: vi.fn(),
  leerEmbarque: vi.fn(),
  leerContenedores: vi.fn(),
  leerClientes: vi.fn(),
  leerPreordenes: vi.fn(),
  leerResumenOperativo: vi.fn(),
}));

vi.mock("@/lib/db/admin", () => ({ createAdminClient: () => ({}) }));

vi.mock("@/lib/studio/api-lectura/auth", () => ({
  autenticarSolicitud: async () => mocks.auth,
  cabecerasRate: (rate: { limit: number; remaining: number; resetAt: string }) => ({
    "X-RateLimit-Limit": String(rate.limit),
    "X-RateLimit-Remaining": String(rate.remaining),
    "X-RateLimit-Reset": rate.resetAt,
  }),
}));

vi.mock("@/lib/studio/api-lectura/queries", () => ({
  leerEmbarques: mocks.leerEmbarques,
  leerEmbarque: mocks.leerEmbarque,
  leerContenedores: mocks.leerContenedores,
  leerClientes: mocks.leerClientes,
  leerPreordenes: mocks.leerPreordenes,
  leerResumenOperativo: mocks.leerResumenOperativo,
}));

import * as me from "../me/route";
import * as shipments from "../shipments/route";
import * as shipment from "../shipments/[id]/route";
import * as containers from "../containers/route";
import * as clients from "../clients/route";
import * as preorders from "../preorders/route";
import * as reports from "../reports/route";
import * as admin from "../admin/[[...rest]]/route";

const pagina = { data: [], pagination: { limit: 1, has_more: false, next_cursor: null } };

function authOk(scopes: string[] = TODOS) {
  mocks.auth = {
    ok: true,
    context: {
      keyId: "key-1",
      tenantId: TENANT,
      accountName: "Miguel – Supervisor",
      role: "viewer",
      scopes,
    },
    rate: { limit: 60, remaining: 59, resetAt: RESET },
  };
}

const pedido = (ruta = "/api/v1/shipments") =>
  new Request(`https://dtdcargo.com${ruta}`, {
    headers: { authorization: "Bearer dtd_ro_prueba" },
  });

beforeEach(() => {
  vi.clearAllMocks();
  authOk();
  mocks.leerEmbarques.mockResolvedValue(pagina);
  mocks.leerEmbarque.mockResolvedValue({ shipment: { id: ID }, events: [] });
  mocks.leerContenedores.mockResolvedValue(pagina);
  mocks.leerClientes.mockResolvedValue(pagina);
  mocks.leerPreordenes.mockResolvedValue(pagina);
  mocks.leerResumenOperativo.mockResolvedValue({ shipments: { total: 0 } });
});

describe("SDD-0720 · contrato de rutas /api/v1", () => {
  it("/me: sin llave 401; con llave 200 y sin tocar datos de negocio", async () => {
    mocks.auth = { ok: false, status: 401, error: "Falta la llave de API (Authorization: Bearer)." };
    const sin = await me.GET(pedido("/api/v1/me"));
    expect(sin.status).toBe(401);

    authOk();
    const con = await me.GET(pedido("/api/v1/me"));
    expect(con.status).toBe(200);
    expect(con.headers.get("cache-control")).toBe("no-store");
    expect(con.headers.get("x-frame-options")).toBe("DENY");
    expect(con.headers.get("referrer-policy")).toBe("no-referrer");
    expect(con.headers.get("x-ratelimit-remaining")).toBe("59");
    await expect(con.json()).resolves.toEqual({
      ok: true,
      cuenta: "Miguel – Supervisor",
      rol: "viewer",
      scopes: TODOS,
      api: "lectura",
    });
    for (const fn of [
      mocks.leerEmbarques,
      mocks.leerEmbarque,
      mocks.leerContenedores,
      mocks.leerClientes,
      mocks.leerPreordenes,
      mocks.leerResumenOperativo,
    ]) {
      expect(fn).not.toHaveBeenCalled();
    }
  });

  it("cada lista exige su scope y pasa el tenant de la llave, nunca uno del cliente", async () => {
    const casos = [
      {
        nombre: "shipments",
        ruta: "/api/v1/shipments?limit=1",
        modulo: shipments,
        fn: mocks.leerEmbarques,
        scope: "shipments:read",
      },
      {
        nombre: "containers",
        ruta: "/api/v1/containers?limit=1",
        modulo: containers,
        fn: mocks.leerContenedores,
        scope: "containers:read",
      },
      {
        nombre: "clients",
        ruta: "/api/v1/clients?limit=1",
        modulo: clients,
        fn: mocks.leerClientes,
        scope: "clients:read",
      },
      {
        nombre: "preorders",
        ruta: "/api/v1/preorders?limit=1",
        modulo: preorders,
        fn: mocks.leerPreordenes,
        scope: "preorders:read",
      },
      {
        nombre: "reports",
        ruta: "/api/v1/reports",
        modulo: reports,
        fn: mocks.leerResumenOperativo,
        scope: "reports:read",
      },
    ];

    for (const caso of casos) {
      vi.clearAllMocks();
      authOk(TODOS.filter((s) => s !== caso.scope));
      const denegado = await caso.modulo.GET(pedido(caso.ruta));
      expect(denegado.status, `${caso.nombre} sin scope`).toBe(403);
      expect(caso.fn, `${caso.nombre} sin scope`).not.toHaveBeenCalled();

      authOk();
      const ok = await caso.modulo.GET(pedido(caso.ruta));
      expect(ok.status, `${caso.nombre} con scope`).toBe(200);
      expect(caso.fn, `${caso.nombre} con scope`).toHaveBeenCalledTimes(1);
      const args = caso.fn.mock.calls[0];
      expect(args[1], `${caso.nombre} tenant`).toBe(TENANT);
      if (caso.nombre !== "reports") {
        expect(args[2]).toBeInstanceOf(URL);
      }
    }
  });

  it("detalle del embarque pasa el id y el tenant de la llave", async () => {
    const res = await shipment.GET(pedido(`/api/v1/shipments/${ID}`), {
      params: Promise.resolve({ id: ID }),
    });
    expect(res.status).toBe(200);
    expect(mocks.leerEmbarque).toHaveBeenCalledWith(expect.anything(), TENANT, ID);
  });

  it("una llave sin scope de embarques no entra al detalle", async () => {
    authOk(["clients:read"]);
    const res = await shipment.GET(pedido(`/api/v1/shipments/${ID}`), {
      params: Promise.resolve({ id: ID }),
    });
    expect(res.status).toBe(403);
    expect(mocks.leerEmbarque).not.toHaveBeenCalled();
  });

  it("ningún módulo acepta escritura: POST/PUT/PATCH/DELETE responden 403 sin tocar consultas", async () => {
    const modulos = [me, shipments, shipment, containers, clients, preorders, reports, admin];
    for (const modulo of modulos) {
      for (const metodo of ["POST", "PUT", "PATCH", "DELETE"] as const) {
        const fn = (modulo as Record<string, unknown>)[metodo] as (() => Response) | undefined;
        expect(fn, `${metodo} exportado`).toBeTypeOf("function");
        const res = fn!();
        expect(res.status, metodo).toBe(403);
        await expect(res.json()).resolves.toMatchObject({
          error: expect.stringContaining("solo lectura"),
        });
      }
    }
    for (const fn of [
      mocks.leerEmbarques,
      mocks.leerEmbarque,
      mocks.leerContenedores,
      mocks.leerClientes,
      mocks.leerPreordenes,
      mocks.leerResumenOperativo,
    ]) {
      expect(fn).not.toHaveBeenCalled();
    }
  });

  it("administración: 403 con llave válida, 401 sin llave, y nunca ejecuta consultas", async () => {
    const conLlave = await admin.GET(pedido("/api/v1/admin"));
    expect(conLlave.status).toBe(403);
    await expect(conLlave.json()).resolves.toEqual({
      error: "La cuenta de solo lectura no tiene acceso a administración.",
    });

    mocks.auth = { ok: false, status: 401, error: "Falta la llave de API (Authorization: Bearer)." };
    const sinLlave = await admin.GET(pedido("/api/v1/admin/usuarios"));
    expect(sinLlave.status).toBe(401);

    expect(mocks.leerEmbarques).not.toHaveBeenCalled();
  });

  it("un error de negocio de la consulta conserva su status y el formato { error }", async () => {
    const { ErrorConsulta } = await import("@/lib/studio/api-lectura/respond");
    mocks.leerEmbarques.mockRejectedValue(new ErrorConsulta(400, "`status` inválido."));
    const res = await shipments.GET(pedido("/api/v1/shipments?status=malo"));
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "`status` inválido." });
  });
});
