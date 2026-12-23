/**
 * SDD-0743 · Guía de Embarques: el paso de crear un embarque describe el
 * botón vigente («Crear envío») y no conserva el texto obsoleto en mayúsculas.
 */
import { describe, expect, it } from "vitest";
import { GUIA_SHIPMENTS } from "../guias/shipments";

describe("SDD-0743 · copy vigente de la guía de Embarques", () => {
  it("la tarea crear-embarque nombra el CTA real y no el rótulo obsoleto", () => {
    const tarea = GUIA_SHIPMENTS.tareas.find((t) => t.id === "crear-embarque");
    expect(tarea).toBeDefined();
    const textos = [tarea!.titulo, ...tarea!.pasos.map((p) => p.texto), ...(tarea!.notas ?? [])];
    const texto = textos.join("\n");
    expect(texto).toContain("«Crear envío»");
    expect(texto).not.toContain("CREAR ENVÍO");
    expect(texto).not.toMatch(/CREAR ENVIO/i);
  });
});
