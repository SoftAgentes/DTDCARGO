import { describe, expect, it } from "vitest";
import { clasificarCobertura, filtrarCobertura, resumirCobertura, cotejarPadron, type EmbarqueCobertura, type DocumentoCobertura } from "./container-coverage";
const envio = (id: string, extra: Partial<EmbarqueCobertura> = {}): EmbarqueCobertura => ({ id, code: `E-${id}`, tenant_id: "t", client_markbox: "DTD-1", client_name: "Cliente ficticio", status: "in_transit", ...extra });
const doc = (id: string, extra: Partial<DocumentoCobertura> = {}): DocumentoCobertura => ({ id, tenant_id: "t", invoice_code: `F-${id}`, status: "borrador", ...extra });
const clasificar = (embarques: EmbarqueCobertura[], documentos: DocumentoCobertura[], extra = {}) => clasificarCobertura({ tenantId: "t", embarques, documentos, vinculos: [], documentosCompletos: true, ...extra });
describe("cobertura documental por contenedor", () => {
  it("padrón manual: 111 originales + un adicional; ausencia no inventa embarque", () => {
    const filas = clasificar(Array.from({ length: 112 }, (_, n) => envio(String(n))), []);
    const texto = Array.from({ length: 111 }, (_, n) => `E-${n}`).join("\n");
    const cotejo = cotejarPadron(filas, texto);
    expect(cotejo).toMatchObject({ esperados: 111, ausentes: 0, adicionales: 1, cubiertos: 0 });
    expect(cotejo.filas.filter((f) => f.origen === "original")).toHaveLength(111);
    const faltante = cotejarPadron(filas.filter((f) => f.shipmentCode !== "E-0"), texto);
    expect(faltante).toMatchObject({ esperados: 111, ausentes: 1, adicionales: 1 });
    expect(faltante.filas).toHaveLength(111);
  });
  it("padrón rechaza vacío, duplicados, datos ajenos a códigos y topes", () => {
    for (const texto of [" ", "E-1\nE-1", "Nombre Apellido", "E-1\n".repeat(5001), "A".repeat(250001)]) expect(() => cotejarPadron([], texto)).toThrow();
  });
  it("cuadra 86 solo borrador + 2 otro vigente + 24 sin documento; 18 provisionales se cruzan", () => {
    const embarques = Array.from({ length: 112 }, (_, n) => envio(String(n), { client_markbox: n >= 94 ? "DTD-0000" : "DTD-1", origen: n === 111 ? "adicional" : "original" }));
    const documentos = Array.from({ length: 88 }, (_, n) => doc(String(n), { shipment_id: String(n), status: n < 86 ? "borrador" : "emitida" }));
    const filas = clasificar(embarques, documentos);
    expect(resumirCobertura(filas)).toEqual({ total: 112, solo_borrador: 86, otro_vigente: 2, sin_documento: 24, conflicto: 0, no_verificable: 0, provisionales: 18 });
    expect(filas.filter((f) => f.origen === "original")).toHaveLength(111);
    const filtradas = filtrarCobertura(filas, { cobertura: "sin_documento", marca: "provisional" });
    expect(resumirCobertura(filtradas).total).toBe(18);
    expect(new Set(filas.map((f) => f.shipmentId)).size).toBe(112);
  });
  it("deduplica tres vínculos del mismo documento y una factura compartida cubre dos embarques", () => {
    const filas = clasificar([envio("1"), envio("2"), envio("1")], [doc("a", { shipment_id: "1", lines: [{ shipmentCode: "E-1" }, { shipmentCode: "E-2" }] })], { vinculos: [{ tenant_id: "t", invoice_id: "a", shipment_id: "1" }] });
    expect(filas).toHaveLength(2);
    expect(filas.map((f) => f.cobertura)).toEqual(["solo_borrador", "solo_borrador"]);
    expect(filas[0].documentos).toHaveLength(1);
  });
  it("anulada/borrada no cubren; reemisión viva sí", () => {
    const filas = clasificar([envio("1")], [doc("old", { shipment_id: "1", status: "anulada" }), doc("deleted", { shipment_id: "1", deleted_at: "2026-01-01" }), doc("new", { shipment_id: "1", status: "pagada" })]);
    expect(filas[0].cobertura).toBe("otro_vigente"); expect(filas[0].documentos.map((d) => d.id)).toEqual(["new"]);
  });
  it("dos documentos vivos son conflicto aunque uno sea borrador", () => {
    expect(clasificar([envio("1")], [doc("a", { shipment_id: "1" }), doc("b", { shipment_id: "1", status: "emitida" })])[0].cobertura).toBe("conflicto");
  });
  it("código ambiguo no atribuye líneas a los dos embarques", () => {
    const filas = clasificar([envio("1", { code: "E-igual" }), envio("2", { code: "E-igual" })], [doc("a", { lines: [{ shipmentCode: "E-igual" }] })]);
    expect(filas.map((f) => f.cobertura)).toEqual(["conflicto", "conflicto"]);
    expect(filas.every((f) => f.documentos.length === 0)).toBe(true);
  });
  it("empresa ajena, cancelados y vínculos de otro tenant no cruzan", () => {
    const filas = clasificar([envio("1"), envio("2", { tenant_id: "otra" }), envio("3", { status: "cancelled" })], [doc("a", { tenant_id: "otra", shipment_id: "1" }), doc("b")], { vinculos: [{ tenant_id: "otra", invoice_id: "b", shipment_id: "1" }] });
    expect(filas).toHaveLength(1); expect(filas[0].cobertura).toBe("sin_documento");
  });
  it("lectura parcial, permiso ausente y estado desconocido nunca acreditan cero documentos", () => {
    expect(clasificar([envio("1")], [], { documentosCompletos: false })[0].cobertura).toBe("no_verificable");
    expect(clasificar([envio("1")], [doc("a", { shipment_id: "1", status: "desconocido" })])[0].cobertura).toBe("no_verificable");
    expect(clasificar([envio("1")], [doc("a", { shipment_id: "1" })], { documentosCompletos: false })[0].cobertura).toBe("no_verificable");
  });
  it("distingue sin marca/provisional/con marca; no inventa padrón", () => {
    const filas = clasificar([envio("1", { client_markbox: null }), envio("2", { client_markbox: " dtd-0000 " }), envio("3", { client_markbox: "DTD-00001" })], []);
    expect(filas.map((f) => f.marca)).toEqual(["sin_marca", "provisional", "con_marca"]);
    expect(filas.every((f) => f.origen === "sin_cotejar")).toBe(true);
    expect(filtrarCobertura(filas, { cliente: "DTD-0000" })).toHaveLength(1);
    expect(filtrarCobertura(filas, { origen: "original" })).toEqual([]);
  });
});
