import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CoberturaContenedor } from "./CoberturaContenedor";
import { clasificarCobertura } from "@/lib/studio/reports/container-coverage";
import type { ConsultaCobertura } from "@/lib/studio/reports/container-coverage-queries";
vi.mock("@/lib/i18n", () => ({ useT: () => (key: string) => key }));
const contenedor = { id: "c", ref: "DTD-CONSOL-0004", container_no: "TEST000001", notes: "Carga X · contenedor DTD #64 · DDP", nombre: "DDP 64" };
const datos = (): ConsultaCobertura => ({ contenedores: [contenedor,
    { id: "f", ref: "DTD-CONSOL-0003", container_no: "TEST000002", notes: "Carga X · contenedor DTD #63 · FCL", nombre: "FCL 63" }],
  seleccionado: contenedor, completo: true, documentosCompletos: true, extraidoEn: "2026-12-17T16:00:00Z", advertencias: ["Origen sin cotejar"],
  filas: clasificarCobertura({ tenantId: "t", documentosCompletos: true, documentos: [{ id: "f", tenant_id: "t", invoice_code: "F-001", shipment_id: "1", status: "borrador" }], vinculos: [],
    embarques: [{ id: "1", tenant_id: "t", code: "E-001", client_markbox: "DTD-1", client_name: "Cliente ficticio A", status: "in_transit" },
      { id: "2", tenant_id: "t", code: "E-002", client_markbox: "DTD-0000", client_name: "Provisional ficticio", status: "in_transit" }] }) });
describe("consulta visual sintética de cobertura", () => {
  it("el selector usa el número de embarque y no exhibe consolidación interna ni UUID", () => {
    render(<CoberturaContenedor datos={datos()} puedeEmbarques />);
    expect(screen.getByRole("option", { name: "DDP 64 · TEST000001" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "FCL 63 · TEST000002" })).toBeTruthy();
    expect(document.body.textContent).not.toContain("DTD-CONSOL");
  });

  it("filtra detalle y resumen juntos; clientes solo del seleccionado y sin comodín", () => {
    render(<CoberturaContenedor datos={datos()} puedeEmbarques />);
    expect(screen.getByRole("option", { name: "Cliente ficticio A · DTD-1" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: /Provisional ficticio/ })).toBeNull();
    fireEvent.change(screen.getByLabelText("Estado de marca"), { target: { value: "provisional" } });
    expect(screen.getByText(/1 de 2 embarques observados/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "E-001" })).toBeNull();
    expect(screen.getByRole("link", { name: "E-002" }).getAttribute("href")).toBe("/studio/tracking/2");
    fireEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    expect(screen.getByRole("link", { name: "F-001" }).getAttribute("href")).toBe("/studio/facturacion/F-001");
  });
  it("sin permiso de ficha no crea enlaces; muestra siguiente paso", () => {
    render(<CoberturaContenedor datos={datos()} puedeEmbarques={false} />);
    expect(screen.queryByRole("link", { name: "E-001" })).toBeNull();
    expect(screen.getByText("Asignar y verificar el Shipping Mark en el embarque")).toBeTruthy();
    expect(screen.getByText("Revisar el borrador, tarifa e impuestos antes de emitir")).toBeTruthy();
  });
  it("sin contenedor exige selección y no ofrece exportación", () => {
    render(<CoberturaContenedor datos={{ ...datos(), seleccionado: null, filas: [] }} puedeEmbarques />);
    expect(screen.getByText("Selecciona el contenedor que quieres consultar")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Descargar Excel filtrado" })).toBeNull();
  });
  it("vacío parcial no anuncia ausencia definitiva", () => {
    render(<CoberturaContenedor datos={{ ...datos(), completo: false, documentosCompletos: false, filas: [] }} puedeEmbarques />);
    expect(screen.getByText("Sin filas en la lectura incompleta")).toBeTruthy();
    expect(screen.getByText(/Una lectura incompleta no permite concluir/)).toBeTruthy();
  });
  it("padrón local aplica origen, valida duplicados y se retira sin persistencia", () => {
    render(<CoberturaContenedor datos={datos()} puedeEmbarques />);
    fireEvent.change(screen.getByLabelText("Códigos originales del contenedor"), { target: { value: "E-001\nE-001" } });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar padrón" }));
    expect(screen.getByText(/Hay códigos duplicados/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Códigos originales del contenedor"), { target: { value: "E-001\nE-ausente" } });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar padrón" }));
    expect(screen.getByText(/2 originales esperados · 1 originales cubiertos/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Grupo de origen"), { target: { value: "adicional" } });
    expect(screen.queryByRole("link", { name: "E-001" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retirar padrón" }));
    expect(screen.getByRole("link", { name: "E-001" })).toBeTruthy();
    expect((screen.getByLabelText("Códigos originales del contenedor") as HTMLTextAreaElement).value).toBe("");
  });
});
