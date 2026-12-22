/**
 * SDD-0733 · el cobro manual tolera el código histórico de recibo
 * (`R-AAAA-NNNN`) y el nuevo con sigla configurable (`PREFIJO-NNNN`).
 */
import { describe, expect, it } from "vitest";
import { comprobarConstancia } from "../cobro-manual-sesion";

const clave = { version: 1 as const, id: "11111111-2222-4333-8444-555555555555" };
const factura = { id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", codigo: "NT-0017" };
const base = {
  request_id: clave.id,
  invoice_id: factura.id,
  invoice_code: factura.codigo,
  receipt_id: "99999999-8888-4777-8666-555555555555",
  receipt_state: "active",
};

describe("SDD-0733 · comprobarConstancia con códigos de recibo viejos y nuevos", () => {
  it.each(["R-2026-0100", "RC-0042", "COB-7"])("acepta %s", (receipt_code) => {
    expect(comprobarConstancia({ ...base, receipt_code }, clave, factura)).toEqual({
      id: base.receipt_id,
      codigo: receipt_code,
      estado: "active",
    });
  });

  it.each(["INVALIDO", "R-2026-1", "X-INVALIDO"])("rechaza %s", (receipt_code) => {
    expect(comprobarConstancia({ ...base, receipt_code }, clave, factura)).toBeNull();
  });
});
