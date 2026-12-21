// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  evaluarOrigen,
  ipEnRegla,
  normalizarIp,
  parsearReglas,
} from "../ip-allowlist";

const headers = (h: Record<string, string> = {}) => new Headers(h);

describe("SDD-0720 · allowlist de IP de la API de lectura", () => {
  it("parsea IPv4, IPv6 y CIDR; ignora basura", () => {
    expect(parsearReglas("203.0.113.7, 10.0.0.0/8, 2001:db8::1, 2001:db8::/32")).toHaveLength(4);
    expect(parsearReglas("no-es-ip, 1.2.3.4/33, 2001:db8::/129, 1.2.3.4/8/2")).toEqual([]);
    expect(parsearReglas("")).toEqual([]);
  });

  it("normaliza IPv4 mapeada en IPv6 y rechaza invalidados", () => {
    expect(normalizarIp("::ffff:203.0.113.7")).toEqual({
      version: 4,
      valor: normalizarIp("203.0.113.7")?.valor,
    });
    expect(normalizarIp("256.1.1.1")).toBeNull();
    expect(normalizarIp("2001:db8:::1")).toBeNull();
    expect(normalizarIp("2001:db8::zzzz")).toBeNull();
  });

  it("compara IP exacta y CIDR en v4 y v6", () => {
    for (const [ip, regla, esperado] of [
      ["203.0.113.7", "203.0.113.7", true],
      ["203.0.113.8", "203.0.113.7", false],
      ["10.20.30.40", "10.0.0.0/8", true],
      ["11.0.0.1", "10.0.0.0/8", false],
      ["2001:db8:0:0:1::5", "2001:db8::/32", true],
      ["2001:db9::1", "2001:db8::/32", false],
      ["::ffff:10.1.2.3", "10.0.0.0/8", true],
      ["2001:db8::1", "0.0.0.0/0", false],
    ] as const) {
      const reglas = parsearReglas(regla);
      expect(reglas, regla).toHaveLength(1);
      expect(ipEnRegla(ip, reglas[0]), `${ip} en ${regla}`).toBe(esperado);
    }
  });

  it("sin DTD_API_ALLOWED_IPS no filtra", () => {
    expect(evaluarOrigen(headers(), {})).toBe("permitido");
  });

  it("configurada usa solo REQUEST_IP_HEADER y falla cerrado si no es confiable", () => {
    expect(
      evaluarOrigen(headers({ "cf-connecting-ip": "203.0.113.7" }), {
        DTD_API_ALLOWED_IPS: "203.0.113.7",
        REQUEST_IP_HEADER: "cf-connecting-ip",
      }),
    ).toBe("permitido");
    expect(
      evaluarOrigen(headers({ "cf-connecting-ip": "198.51.100.9" }), {
        DTD_API_ALLOWED_IPS: "203.0.113.7",
        REQUEST_IP_HEADER: "cf-connecting-ip",
      }),
    ).toBe("denegado");
    expect(
      evaluarOrigen(headers({ "x-real-ip": "203.0.113.7" }), {
        DTD_API_ALLOWED_IPS: "203.0.113.7",
        REQUEST_IP_HEADER: "",
      }),
    ).toBe("mal_configurado");
    expect(
      evaluarOrigen(headers({ "x-forwarded-for": "203.0.113.7" }), {
        DTD_API_ALLOWED_IPS: "203.0.113.7",
        REQUEST_IP_HEADER: "x-forwarded-for",
      }),
    ).toBe("mal_configurado");
    expect(
      evaluarOrigen(headers({ "cf-connecting-ip": "203.0.113.7" }), {
        DTD_API_ALLOWED_IPS: "203.0.113.7",
        REQUEST_IP_HEADER: "header con espacios",
      }),
    ).toBe("mal_configurado");
  });

  it("exclusiva: sin la cabecera configurada, vacía o con lista, deniega (no usa alternativas)", () => {
    const env = { DTD_API_ALLOWED_IPS: "203.0.113.7", REQUEST_IP_HEADER: "cf-connecting-ip" };
    expect(evaluarOrigen(headers({}), env)).toBe("denegado");
    expect(evaluarOrigen(headers({ "cf-connecting-ip": "   " }), env)).toBe("denegado");
    expect(evaluarOrigen(headers({ "cf-connecting-ip": "203.0.113.7, 10.0.0.1" }), env)).toBe("denegado");
    expect(evaluarOrigen(headers({ "x-forwarded-for": "203.0.113.7" }), env)).toBe("denegado");
    expect(evaluarOrigen(headers({ "x-real-ip": "203.0.113.7" }), env)).toBe("denegado");
    expect(evaluarOrigen(headers({ "cf-connecting-ip": "no-es-ip" }), env)).toBe("denegado");
  });

  it("configuración con cualquier entrada inválida es mal_configurado", () => {
    const env = { DTD_API_ALLOWED_IPS: "203.0.113.7, basura", REQUEST_IP_HEADER: "cf-connecting-ip" };
    expect(evaluarOrigen(headers({ "cf-connecting-ip": "203.0.113.7" }), env)).toBe("mal_configurado");
    expect(
      evaluarOrigen(headers({ "cf-connecting-ip": "203.0.113.7" }), {
        DTD_API_ALLOWED_IPS: "basura",
        REQUEST_IP_HEADER: "cf-connecting-ip",
      }),
    ).toBe("mal_configurado");
    expect(
      evaluarOrigen(headers({ "cf-connecting-ip": "203.0.113.7" }), {
        DTD_API_ALLOWED_IPS: "203.0.113.7",
        REQUEST_IP_HEADER: "cf connecting ip",
      }),
    ).toBe("mal_configurado");
  });
});
