import { describe, expect, it } from "vitest";
import {
  anuncioDe,
  buscar,
  coincidir,
  normalizar,
  terminosDe,
  tramosDe,
} from "../coincidencia";

describe("coincidencia del buscador universal", () => {
  it("normaliza mayúsculas y acentos", () => {
    expect(normalizar("Posición IVA · Diésel")).toBe("posicion iva · diesel");
    expect(terminosDe("  Estado   de RESULTADOS ")).toEqual(["estado", "de", "resultados"]);
    expect(terminosDe("mes mes anterior")).toEqual(["mes", "anterior"]);
  });

  it("busca por descarte: todas las palabras, en cualquier orden, aunque no se escriban las tildes", () => {
    const elemento = {
      titulo: "Posición IVA",
      detalle: "Contabilidad y fiscal · formal",
      claves: ["posicion-iva", "/studio/reportes/posicion-iva"],
    };
    expect(coincidir(elemento, terminosDe("iva posicion"))).not.toBeNull();
    expect(coincidir(elemento, terminosDe("POSICION"))).not.toBeNull();
    expect(coincidir(elemento, terminosDe("posicion inexistente"))).toBeNull();
  });

  it("ubica códigos escritos de corrido y alias en claves", () => {
    const reporte = {
      titulo: "P&L por contenedor",
      detalle: "Logística y rentabilidad · formal",
      claves: ["pl-contenedor", "plcontenedor", "rentabilidad", "contenedor"],
    };
    expect(coincidir(reporte, terminosDe("pl-contenedor"))).not.toBeNull();
    expect(coincidir(reporte, terminosDe("plcontenedor"))).not.toBeNull();
    expect(coincidir(reporte, terminosDe("rentabilidad"))).not.toBeNull();
  });

  it("marca los tramos que coinciden para resaltar el resultado", () => {
    const elemento = { titulo: "Reportes memorizados", detalle: "Vistas guardadas" };
    const c = coincidir(elemento, terminosDe("memo"))!;
    expect(c).not.toBeNull();
    expect(c.titulo.some((t) => t.marca && t.texto === "memo")).toBe(true);
    expect(tramosDe("Reportes", new Set([0, 1]))).toEqual([
      { texto: "Re", marca: true },
      { texto: "portes", marca: false },
    ]);
  });

  it("ordena por grupos, respeta el máximo por grupo y anuncia la cantidad", () => {
    const grupos = [
      {
        id: "navegacion",
        elementos: [
          { titulo: "Reportes", detalle: "FINANZAS" },
          { titulo: "Reportes memorizados", detalle: "Vistas guardadas" },
        ],
      },
      {
        id: "acciones",
        elementos: [{ titulo: "Abrir reportes", detalle: "Pantalla existente" }],
      },
    ];
    const h = buscar(grupos, "reportes", 1);
    expect(h.grupos.map((g) => g.grupo.id)).toEqual(["navegacion", "acciones"]);
    expect(h.grupos[0].coincidencias).toHaveLength(1);
    expect(h.grupos[0].total).toBe(2);
    expect(h.visibles).toBe(2);
    expect(anuncioDe(h, "reportes")).toContain("3 resultados");
    expect(anuncioDe({ visibles: 0, total: 0 }, "zzz")).toContain("Sin resultados");
  });
});
