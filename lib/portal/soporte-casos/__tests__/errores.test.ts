/**
 * SDD-0719 · Los códigos SC001 a SC004 de la 0574, dichos al cliente.
 */
import { describe, expect, it } from "vitest";
import { COPY } from "../copy";
import { avisoAlCrear, avisoAlResponder, codigoDeError, esSoportePorCasos } from "../errores";

describe("codigoDeError", () => {
  it("reconoce los cuatro códigos de casos por su SQLSTATE", () => {
    expect(codigoDeError({ code: "SC001", message: "SOPORTE_CASOS_APAGADO" })).toBe("apagado");
    expect(codigoDeError({ code: "SC002", message: "SOPORTE_POR_CASOS" })).toBe("por_casos");
    expect(codigoDeError({ code: "SC003", message: "CASO_CERRADO_FUERA_DE_PLAZO" })).toBe("fuera_de_plazo");
    expect(codigoDeError({ code: "SC004", message: "CASO_NO_ENCONTRADO" })).toBe("no_encontrado");
  });

  it("las validaciones (22023) se distinguen por su clave", () => {
    expect(codigoDeError({ code: "22023", message: "CASO_SIN_INTENTO" })).toBe("sin_intento");
    expect(codigoDeError({ code: "22023", message: "CASO_TITULO_INVALIDO" })).toBe("titulo");
    expect(codigoDeError({ code: "22023", message: "CASO_TIPO_INVALIDO" })).toBe("tipo");
    expect(codigoDeError({ code: "22023", message: "CASO_DESCRIPCION_INVALIDA" })).toBe("descripcion");
    expect(codigoDeError({ code: "22023", message: "CASO_MENSAJE_VACIO" })).toBe("mensaje_vacio");
    expect(codigoDeError({ code: "22023", message: "CASO_MENSAJE_LARGO" })).toBe("mensaje_largo");
    expect(codigoDeError({ code: "22023", message: "otra cosa" })).toBe("otro");
  });

  it("42501 es la sesión; lo demás, incluido nada, es «otro»", () => {
    expect(codigoDeError({ code: "42501", message: "No autorizado" })).toBe("sesion");
    expect(codigoDeError({ code: "23505", message: "x" })).toBe("otro");
    expect(codigoDeError(null)).toBe("otro");
    expect(codigoDeError(undefined)).toBe("otro");
  });
});

describe("lo que lee el cliente", () => {
  it("SC001 al crear y al responder: no está disponible, recarga", () => {
    expect(avisoAlCrear("apagado")).toEqual({ error: COPY.errores.apagado });
    expect(avisoAlResponder("apagado")).toEqual({ error: COPY.errores.apagado });
  });

  it("SC002: «Ahora Soporte funciona por casos»", () => {
    expect(esSoportePorCasos({ code: "SC002", message: "SOPORTE_POR_CASOS" })).toBe(true);
    expect(esSoportePorCasos({ code: "SC001" })).toBe(false);
    expect(esSoportePorCasos(null)).toBe(false);
    expect(COPY.errores.porCasos).toBe("Ahora Soporte funciona por casos");
    expect(COPY.errores.porCasosRecarga.startsWith("Ahora Soporte funciona por casos")).toBe(true);
  });

  it("SC003: ya no recibe respuestas, crea uno nuevo", () => {
    expect(avisoAlResponder("fuera_de_plazo")).toEqual({ error: COPY.errores.fueraDePlazo });
    expect(COPY.errores.fueraDePlazo).toContain("7 días");
  });

  it("SC004: la misma respuesta para «no existe» y «no es tuyo»", () => {
    expect(avisoAlResponder("no_encontrado")).toEqual({ error: COPY.errores.noEncontrado });
  });

  it("las validaciones van al campo que toca", () => {
    expect(avisoAlCrear("titulo").fieldErrors).toHaveProperty("title");
    expect(avisoAlCrear("tipo").fieldErrors).toHaveProperty("claim_type");
    expect(avisoAlCrear("descripcion").fieldErrors).toHaveProperty("description");
    expect(avisoAlResponder("mensaje_vacio").fieldErrors).toHaveProperty("body");
    expect(avisoAlResponder("mensaje_largo").fieldErrors).toHaveProperty("body");
  });

  it("ningún aviso muestra el texto crudo de la base", () => {
    for (const aviso of [
      avisoAlCrear("otro"),
      avisoAlResponder("otro"),
      avisoAlCrear("sesion"),
      avisoAlResponder("sin_intento"),
    ]) {
      expect(JSON.stringify(aviso)).not.toMatch(/CASO_|SOPORTE_|SC00/);
    }
  });
});
