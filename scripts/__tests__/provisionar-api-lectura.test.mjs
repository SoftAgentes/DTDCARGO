// @vitest-environment node
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  NOMBRE_POR_DEFECTO,
  SCOPES_PERMITIDOS,
  contenidoEnv,
  ejecutar,
  generarLlave,
  parseArgs,
  validarPlan,
} from "../provisionar-api-lectura.mjs";

const TENANT = "33333333-3333-4333-8333-333333333333";
const temporales = [];

afterEach(() => {
  for (const dir of temporales.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("SDD-0720 · provisionar cuenta de servicio de lectura", () => {
  it("genera llaves dtd_ro_ de 48 hex y su hash SHA-256 sin exponerlas en el plan", () => {
    const llave = generarLlave();
    expect(llave.token).toMatch(/^dtd_ro_[0-9a-f]{48}$/);
    expect(llave.keyPrefix).toBe(llave.token.slice(0, 16));
    expect(llave.keyHash).toMatch(/^[0-9a-f]{64}$/);
    expect(llave.keyHash).not.toContain(llave.token);
  });

  it("rechaza scopes fuera de la lista (facturación, nómina, admin) y rpm inválido", () => {
    for (const scope of ["billing:read", "accounting:read", "nomina:read", "admin"]) {
      expect(() =>
        validarPlan({
          nombre: NOMBRE_POR_DEFECTO,
          salida: join(tmpdir(), "x.env"),
          url: "https://dtdcargo.com",
          tenant: TENANT,
          scopes: [scope],
          rpm: 60,
        }),
      ).toThrow(/Scopes no permitidos/);
    }
    expect(() =>
      validarPlan({
        nombre: NOMBRE_POR_DEFECTO,
        salida: join(tmpdir(), "x.env"),
        url: "https://dtdcargo.com",
        tenant: TENANT,
        scopes: SCOPES_PERMITIDOS,
        rpm: 601,
      }),
    ).toThrow(/rpm/);
  });

  it("no permite guardar la credencial dentro del repositorio", () => {
    expect(() =>
      validarPlan(
        {
          nombre: NOMBRE_POR_DEFECTO,
          salida: "./miguel.env",
          url: "https://dtdcargo.com",
          tenant: TENANT,
          scopes: SCOPES_PERMITIDOS,
          rpm: 60,
        },
        process.cwd(),
      ),
    ).toThrow(/dentro del repositorio/);
  });

  it("parsea argumentos y usa el nombre y scopes por defecto", () => {
    const plan = parseArgs(["--salida", "/tmp/fuera.env", "--en-seco"]);
    expect(plan.nombre).toBe(NOMBRE_POR_DEFECTO);
    expect(plan.nombre).toBe("Miguel – Supervisor");
    expect(plan.scopes).toEqual(SCOPES_PERMITIDOS);
    expect(plan.enSeco).toBe(true);
    expect(plan.rpm).toBe(60);
  });

  it("ejecutar crea la fila viewer con hash (no token) y escribe el .env fuera del repo sin imprimir la llave", async () => {
    const dir = mkdtempSync(join(tmpdir(), "api-lectura-"));
    temporales.push(dir);
    const salida = join(dir, "miguel-api.env");
    const llamadas = [];
    const fetchImpl = async (url, init = {}) => {
      llamadas.push({ url: String(url), method: init.method, body: init.body ? JSON.parse(init.body) : null });
      const responder = (status, data) =>
        new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
      if (String(url).includes("/rest/v1/tenants")) return responder(200, [{ id: TENANT }]);
      if (String(url).includes("/rest/v1/api_keys")) {
        return responder(201, [{ id: "key-1", ...(init.body ? JSON.parse(init.body) : {}) }]);
      }
      return responder(404, {});
    };

    const r = await ejecutar(
      {
        nombre: NOMBRE_POR_DEFECTO,
        salida,
        url: "https://dtdcargo.com/",
        tenant: "",
        scopes: [...SCOPES_PERMITIDOS],
        rpm: 60,
        rotar: false,
        enSeco: false,
      },
      {
        cwd: process.cwd(),
        env: { SUPABASE_URL: "https://supabase.dtdcargo.com", SUPABASE_SERVICE_ROLE_KEY: "sr-test" },
        fetchImpl,
      },
    );

    expect(r.id).toBe("key-1");
    expect(r.salida).toBe(salida);
    expect(r.baseUrl).toBe("https://dtdcargo.com/api/v1");
    expect(JSON.stringify(r)).not.toMatch(/dtd_ro_[0-9a-f]{48}/);

    const contenido = readFileSync(salida, "utf8");
    const token = /DTD_API_KEY=(dtd_ro_[0-9a-f]{48})/.exec(contenido)?.[1];
    expect(token).toBeTruthy();
    expect(contenido).toContain("DTD_API_BASE_URL=https://dtdcargo.com/api/v1");

    const insert = llamadas.find((l) => l.method === "POST");
    expect(insert.body).toMatchObject({
      tenant_id: TENANT,
      name: "Miguel – Supervisor",
      api_role: "viewer",
      api_scopes: [...SCOPES_PERMITIDOS],
      api_rate_limit_per_minute: 60,
    });
    expect(insert.body.key_prefix).toBe(token.slice(0, 16));
    expect(insert.body.key_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(insert.body)).not.toContain(token);
  });

  it("contenidoEnv deja una sola llave y sin saltos raros", () => {
    const texto = contenidoEnv({
      baseUrl: "https://dtdcargo.com",
      token: `dtd_ro_${"a".repeat(48)}`,
      nombre: NOMBRE_POR_DEFECTO,
      fecha: "2026-12-20T00:00:00.000Z",
    });
    expect(texto).toContain("DTD_API_BASE_URL=https://dtdcargo.com/api/v1");
    expect(texto).toContain(`DTD_API_KEY=dtd_ro_${"a".repeat(48)}`);
    expect(texto.endsWith("\n")).toBe(true);
  });

  it("--en-seco no escribe ni llama a la red", async () => {
    const dir = mkdtempSync(join(tmpdir(), "api-lectura-seco-"));
    temporales.push(dir);
    let llamo = false;
    const salida = join(dir, "no-existe.env");
    const r = await ejecutar(
      {
        nombre: NOMBRE_POR_DEFECTO,
        salida,
        url: "https://dtdcargo.com",
        tenant: TENANT,
        scopes: [...SCOPES_PERMITIDOS],
        rpm: 60,
        rotar: false,
        enSeco: true,
      },
      {
        cwd: process.cwd(),
        env: {},
        fetchImpl: async () => {
          llamo = true;
          throw new Error("no debe llamar");
        },
      },
    );
    expect(r.enSeco).toBe(true);
    expect(llamo).toBe(false);
    expect(existsSync(salida)).toBe(false);
  });
});
