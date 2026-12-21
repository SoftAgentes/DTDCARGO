// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  autenticarSolicitud,
  esFormatoLlaveLectura,
  hashToken,
  leerBearer,
} from "../auth";

const TOKEN = `dtd_ro_${"a".repeat(48)}`;
const HASH = hashToken(TOKEN);
const KEY_ID = "11111111-1111-4111-8111-111111111111";
const TENANT = "33333333-3333-4333-8333-333333333333";
const RESET = "2026-12-20T12:35:00.000Z";

type Opcion = {
  fila?: Record<string, unknown> | null;
  errorLectura?: { message: string } | null;
  consumo?: Record<string, unknown> | Record<string, unknown>[] | null;
  errorConsumo?: { message: string } | null;
};

function fakeDb(op: Opcion = {}) {
  const llamadas: { tipo: string; arg?: unknown }[] = [];
  const client = {
    from(tabla: string) {
      llamadas.push({ tipo: "from", arg: tabla });
      const consulta = {
        select() {
          llamadas.push({ tipo: "select" });
          return consulta;
        },
        eq(col: string, val: unknown) {
          llamadas.push({ tipo: "eq", arg: [col, val] });
          return consulta;
        },
        async maybeSingle() {
          llamadas.push({ tipo: "maybeSingle" });
          return {
            data: op.fila === undefined ? null : op.fila,
            error: op.errorLectura ?? null,
          };
        },
      };
      return consulta;
    },
    async rpc(nombre: string, args: unknown) {
      llamadas.push({ tipo: "rpc", arg: [nombre, args] });
      return {
        data: op.consumo === undefined ? [{ allowed: true, remaining: 59, reset_at: RESET }] : op.consumo,
        error: op.errorConsumo ?? null,
      };
    },
  } as unknown as SupabaseClient;
  return { client, llamadas };
}

const request = (authorization?: string, headers: Record<string, string> = {}) =>
  new Request("https://dtdcargo.com/api/v1/me", {
    headers: { ...(authorization ? { authorization } : {}), ...headers },
  });

afterEach(() => {
  vi.unstubAllEnvs();
});

const filaBase = {
  id: KEY_ID,
  tenant_id: TENANT,
  name: "Miguel – Supervisor",
  api_role: "viewer",
  api_scopes: ["shipments:read", "clients:read"],
  api_rate_limit_per_minute: 60,
  revoked_at: null,
};

describe("SDD-0720 · autenticación de llave de solo lectura", () => {
  it("lee solo Bearer y exige el formato dtd_ro_", () => {
    expect(leerBearer("Bearer abc")).toBe("abc");
    expect(leerBearer("bearer abc")).toBe("abc");
    expect(leerBearer("Basic abc")).toBeNull();
    expect(leerBearer(null)).toBeNull();
    expect(esFormatoLlaveLectura(TOKEN)).toBe(true);
    expect(esFormatoLlaveLectura(`dtd_live_${"a".repeat(48)}`)).toBe(false);
    expect(esFormatoLlaveLectura("dtd_ro_corta")).toBe(false);
  });

  it("sin llave responde 401 sin tocar la base", async () => {
    const { client, llamadas } = fakeDb();
    const r = await autenticarSolicitud(request(), client);
    expect(r).toMatchObject({ ok: false, status: 401 });
    if (!r.ok) expect(r.headers).toEqual({ "WWW-Authenticate": "Bearer" });
    expect(llamadas).toEqual([]);
  });

  it("rechaza una llave con prefijo admin (dtd_live_) sin consultar", async () => {
    const { client, llamadas } = fakeDb();
    const r = await autenticarSolicitud(request(`Bearer dtd_live_${"b".repeat(48)}`), client);
    expect(r).toMatchObject({ ok: false, status: 401 });
    expect(llamadas).toEqual([]);
  });

  it("busca por SHA-256 (nunca por el token) y devuelve tenant y scopes de la fila", async () => {
    const { client, llamadas } = fakeDb({ fila: filaBase });
    const r = await autenticarSolicitud(request(`Bearer ${TOKEN}`), client);
    expect(r).toMatchObject({
      ok: true,
      context: {
        keyId: KEY_ID,
        tenantId: TENANT,
        accountName: "Miguel – Supervisor",
        role: "viewer",
        scopes: ["shipments:read", "clients:read"],
      },
      rate: { limit: 60, remaining: 59, resetAt: RESET },
    });
    expect(llamadas).toContainEqual({ tipo: "eq", arg: ["key_hash", HASH] });
    expect(JSON.stringify(llamadas)).not.toContain(TOKEN);
    expect(llamadas).toContainEqual({
      tipo: "rpc",
      arg: ["api_key_consume", { p_key_id: KEY_ID, p_limit: 60 }],
    });
  });

  it("llave desconocida o revocada: 401", async () => {
    const desconocida = await autenticarSolicitud(request(`Bearer ${TOKEN}`), fakeDb({ fila: null }).client);
    expect(desconocida).toMatchObject({ ok: false, status: 401 });

    const revocada = await autenticarSolicitud(
      request(`Bearer ${TOKEN}`),
      fakeDb({ fila: { ...filaBase, revoked_at: "2026-12-20T00:00:00Z" } }).client,
    );
    expect(revocada).toMatchObject({ ok: false, status: 401 });
  });

  it("rol distinto de viewer o sin scopes: 403", async () => {
    const rol = await autenticarSolicitud(
      request(`Bearer ${TOKEN}`),
      fakeDb({ fila: { ...filaBase, api_role: "admin" } }).client,
    );
    expect(rol).toMatchObject({ ok: false, status: 403 });

    const sinScopes = await autenticarSolicitud(
      request(`Bearer ${TOKEN}`),
      fakeDb({ fila: { ...filaBase, api_scopes: [] } }).client,
    );
    expect(sinScopes).toMatchObject({ ok: false, status: 403 });

    const scopeProhibido = await autenticarSolicitud(
      request(`Bearer ${TOKEN}`),
      fakeDb({ fila: { ...filaBase, api_scopes: ["billing:read", "nomina:read"] } }).client,
    );
    expect(scopeProhibido).toMatchObject({ ok: false, status: 403 });
  });

  it("solo conserva scopes conocidos (un scope colado se ignora)", async () => {
    const { client } = fakeDb({ fila: { ...filaBase, api_scopes: ["clients:read", "billing:read"] } });
    const r = await autenticarSolicitud(request(`Bearer ${TOKEN}`), client);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.context.scopes).toEqual(["clients:read"]);
  });

  it("límite superado: 429 con Retry-After", async () => {
    const { client } = fakeDb({
      fila: filaBase,
      consumo: [{ allowed: false, remaining: 0, reset_at: RESET }],
    });
    const r = await autenticarSolicitud(request(`Bearer ${TOKEN}`), client);
    expect(r).toMatchObject({ ok: false, status: 429 });
    if (!r.ok) {
      expect(r.headers?.["Retry-After"]).toBeDefined();
      expect(Number(r.headers?.["Retry-After"])).toBeGreaterThanOrEqual(1);
    }
  });

  it("error de lectura o del RPC: falla cerrado con 503", async () => {
    const lectura = await autenticarSolicitud(
      request(`Bearer ${TOKEN}`),
      fakeDb({ errorLectura: { message: "db caída" } }).client,
    );
    expect(lectura).toMatchObject({ ok: false, status: 503 });

    const consumo = await autenticarSolicitud(
      request(`Bearer ${TOKEN}`),
      fakeDb({ fila: filaBase, errorConsumo: { message: "rpc caída" } }).client,
    );
    expect(consumo).toMatchObject({ ok: false, status: 503 });
  });

  it("el límite de la fila se acota a 1..600 antes de pedir el RPC", async () => {
    const { client, llamadas } = fakeDb({ fila: { ...filaBase, api_rate_limit_per_minute: 9999 } });
    const r = await autenticarSolicitud(request(`Bearer ${TOKEN}`), client);
    expect(r.ok).toBe(true);
    expect(llamadas).toContainEqual({
      tipo: "rpc",
      arg: ["api_key_consume", { p_key_id: KEY_ID, p_limit: 600 }],
    });
  });

  it("sin allowlist configurada no filtra por IP", async () => {
    const { client } = fakeDb({ fila: filaBase });
    const r = await autenticarSolicitud(
      request(`Bearer ${TOKEN}`, { "x-forwarded-for": "198.51.100.9" }),
      client,
    );
    expect(r.ok).toBe(true);
  });

  it("con allowlist: admite solo la IP permitida y deniega antes de tocar la base", async () => {
    vi.stubEnv("DTD_API_ALLOWED_IPS", "203.0.113.7, 10.0.0.0/8");
    vi.stubEnv("REQUEST_IP_HEADER", "x-real-ip");

    const permitido = fakeDb({ fila: filaBase });
    const ok = await autenticarSolicitud(
      request(`Bearer ${TOKEN}`, { "x-real-ip": "203.0.113.7" }),
      permitido.client,
    );
    expect(ok.ok).toBe(true);

    const bloqueado = fakeDb({ fila: filaBase });
    const no = await autenticarSolicitud(
      request(`Bearer ${TOKEN}`, { "x-real-ip": "198.51.100.9" }),
      bloqueado.client,
    );
    expect(no).toMatchObject({ ok: false, status: 403 });
    expect(bloqueado.llamadas).toEqual([]);

    // El x-forwarded-for del cliente no manda cuando el proxy fija x-real-ip.
    const spoof = fakeDb({ fila: filaBase });
    const rSpoof = await autenticarSolicitud(
      request(`Bearer ${TOKEN}`, { "x-forwarded-for": "203.0.113.7", "x-real-ip": "198.51.100.9" }),
      spoof.client,
    );
    expect(rSpoof).toMatchObject({ ok: false, status: 403 });
  });

  it("allowlist: cabecera configurada ausente o vacía deniega antes de consultar (sin fallback)", async () => {
    vi.stubEnv("DTD_API_ALLOWED_IPS", "203.0.113.7");
    vi.stubEnv("REQUEST_IP_HEADER", "cf-connecting-ip");

    const headersList: Record<string, string>[] = [
      {},
      { "cf-connecting-ip": "" },
      { "cf-connecting-ip": "   " },
      { "x-forwarded-for": "203.0.113.7" },
      { "x-real-ip": "203.0.113.7" },
    ];
    for (const headers of headersList) {
      const fake = fakeDb({ fila: filaBase });
      const r = await autenticarSolicitud(request(`Bearer ${TOKEN}`, headers), fake.client);
      expect(r, JSON.stringify(headers)).toMatchObject({ ok: false, status: 403 });
      expect(fake.llamadas, JSON.stringify(headers)).toEqual([]);
    }
  });

  it("allowlist mal configurada (sin header confiable o sin reglas) falla cerrado con 503", async () => {
    vi.stubEnv("DTD_API_ALLOWED_IPS", "203.0.113.7");
    vi.stubEnv("REQUEST_IP_HEADER", "");
    const sinHeader = fakeDb({ fila: filaBase });
    const r1 = await autenticarSolicitud(
      request(`Bearer ${TOKEN}`, { "x-forwarded-for": "203.0.113.7" }),
      sinHeader.client,
    );
    expect(r1).toMatchObject({ ok: false, status: 503 });
    expect(sinHeader.llamadas).toEqual([]);

    vi.stubEnv("REQUEST_IP_HEADER", "x-real-ip");
    vi.stubEnv("DTD_API_ALLOWED_IPS", "no-es-ip");
    const sinReglas = fakeDb({ fila: filaBase });
    const r2 = await autenticarSolicitud(
      request(`Bearer ${TOKEN}`, { "x-real-ip": "203.0.113.7" }),
      sinReglas.client,
    );
    expect(r2).toMatchObject({ ok: false, status: 503 });
  });
});
