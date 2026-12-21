/**
 * SDD-0719 §4.3 · Las rutas del depósito las arma el servidor, y solo con identificadores.
 */
import { describe, expect, it } from "vitest";
import {
  archivoIdDe,
  carpetaDefinitiva,
  carpetaPendiente,
  carpetaPendientesDelCliente,
  esUuid,
  nombreDeObjeto,
} from "../rutas";

const T = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const C = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const I = "11111111-2222-4333-8444-555555555555";
const A = "99999999-2222-4333-8444-555555555555";

describe("rutas del depósito", () => {
  it("la carpeta pendiente lleva el tenant, el cliente y el intento", () => {
    expect(carpetaPendiente({ tenantId: T, clienteId: C, intento: I })).toBe(`${T}/pendientes/${C}/${I}`);
    expect(carpetaPendientesDelCliente({ tenantId: T, clienteId: C })).toBe(`${T}/pendientes/${C}`);
  });

  it("la definitiva es la de la spec: {tenant}/{hilo}/{mensaje}/{archivo}.{ext}", () => {
    const carpeta = carpetaDefinitiva({ tenantId: T, hiloId: C, mensajeId: I });
    expect(carpeta).toBe(`${T}/${C}/${I}`);
    expect(`${carpeta}/${nombreDeObjeto(A, "jpg")}`).toBe(`${T}/${C}/${I}/${A}.jpg`);
  });

  it("nada que no sea un uuid entra en una ruta: ni puntos, ni barras, ni la ruta de otro", () => {
    const malos = ["..", "../otro", `${T}/../${T}`, "", "pendientes", `${C}/${I}`, `${T} `];
    for (const malo of malos) {
      expect(esUuid(malo)).toBe(false);
      expect(() => carpetaPendiente({ tenantId: T, clienteId: C, intento: malo })).toThrow("ruta_invalida");
      expect(() => carpetaPendiente({ tenantId: T, clienteId: malo, intento: I })).toThrow("ruta_invalida");
      expect(() => carpetaDefinitiva({ tenantId: T, hiloId: malo, mensajeId: I })).toThrow("ruta_invalida");
      expect(() => nombreDeObjeto(malo, "jpg")).toThrow("ruta_invalida");
    }
    expect(() => nombreDeObjeto(A, "jpg/../x")).toThrow("ruta_invalida");
    expect(() => nombreDeObjeto(A, "")).toThrow("ruta_invalida");
  });

  it("el identificador del archivo se lee del nombre del objeto, o no se lee", () => {
    expect(archivoIdDe(`${A}.jpg`)).toBe(A);
    expect(archivoIdDe(`${A}.mov`)).toBe(A);
    expect(archivoIdDe(A)).toBeNull();
    expect(archivoIdDe("foto.jpg")).toBeNull();
    expect(archivoIdDe(`${A}.demasiadolarga`)).toBeNull();
    expect(archivoIdDe(I)).toBeNull();
  });
});
