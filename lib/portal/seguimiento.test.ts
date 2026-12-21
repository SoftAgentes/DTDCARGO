// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  applyPlanEtaToGroups,
  groupTrackByContainer,
  groupCountLabel,
  type TrackItem,
} from "@/lib/portal/seguimiento";
import type { ShipmentConsolidation } from "@/lib/portal/consolidation-queries";

/**
 * Agrupación de "Seguimiento total" por contenedor (SDD-0170). Todo puro: entra
 * la lista de envíos en camino + el mapa de consolidación, sale la lista de
 * grupos ya ordenada.
 */

function item(id: string, code: string, progress: number): TrackItem {
  return { id, code, progress, statusLabel: "En tránsito", route: "Yiwu → Valencia" };
}

function cons(
  consolidationId: string,
  over: Partial<ShipmentConsolidation> = {},
): ShipmentConsolidation {
  return {
    consolidationId,
    ref: `CONS-${consolidationId}`,
    containerNo: null,
    pol: null,
    pod: null,
    eta: null,
    ...over,
  };
}

describe("groupTrackByContainer", () => {
  it("junta en UN grupo las compras del mismo contenedor", () => {
    const track = [item("s1", "DTD-1", 55), item("s2", "DTD-2", 55)];
    const map = { s1: cons("c1"), s2: cons("c1") };

    const groups = groupTrackByContainer(track, map);

    expect(groups).toHaveLength(1);
    expect(groups[0].kind).toBe("consolidado");
    expect(groups[0].items.map((i) => i.code)).toEqual(["DTD-1", "DTD-2"]);
  });

  it("nunca usa el nº de contenedor ni la ref del consolidado como rótulo", () => {
    const map = {
      s1: cons("c1", { containerNo: "DTDU-472816", ref: "CONS-0042" }),
      s2: cons("c1", { containerNo: "DTDU-472816", ref: "CONS-0042" }),
    };
    const groups = groupTrackByContainer(
      [item("s1", "DTD-1", 55), item("s2", "DTD-2", 55)],
      map,
    );
    expect(groups[0].label).toBe("Tu carga");
    expect(groups[0].labelIsContainer).toBe(false);
    expect(JSON.stringify(groups)).not.toContain("DTDU-472816");
    expect(JSON.stringify(groups)).not.toContain("CONS-0042");
  });

  it("un envío sin consolidación sale como grupo de uno", () => {
    const groups = groupTrackByContainer([item("s9", "DTD-9", 35)], {});
    expect(groups).toHaveLength(1);
    expect(groups[0].kind).toBe("solo");
    expect(groups[0].key).toBe("solo:s9");
    expect(groups[0].label).toBe("DTD-9");
  });

  it("una sola compra dentro de un contenedor NO se rotula 'consolidado'", () => {
    // Existe la fila de consolidación pero no hay nada que agrupar.
    const groups = groupTrackByContainer([item("s1", "DTD-1", 55)], { s1: cons("c1") });
    expect(groups[0].kind).toBe("solo");
    expect(groupCountLabel(groups[0])).toBeNull();
  });

  it("el progreso del grupo es el MENOR de sus envíos", () => {
    // Van en la misma caja: no prometemos el avance del más adelantado.
    const track = [item("s1", "DTD-1", 75), item("s2", "DTD-2", 35)];
    const map = { s1: cons("c1"), s2: cons("c1") };
    expect(groupTrackByContainer(track, map)[0].progress).toBe(35);
  });

  it("ordena por progreso desc y desempata por rótulo", () => {
    const track = [
      item("s1", "DTD-1", 20),
      item("s2", "DTD-2", 80),
      item("s3", "DTD-3", 80),
    ];
    const groups = groupTrackByContainer(track, {});
    expect(groups.map((g) => g.label)).toEqual(["DTD-2", "DTD-3", "DTD-1"]);
  });

  it("arma la ruta del zarpe y cae a la del envío si no hay", () => {
    const conRuta = groupTrackByContainer([item("s1", "DTD-1", 55)], {
      s1: cons("c1", { pol: "Ningbo", pod: "Puerto Cabello" }),
    });
    expect(conRuta[0].route).toBe("Ningbo → Puerto Cabello");

    // POL sin POD = media ruta: no se inventa, se usa la del envío.
    const sinRuta = groupTrackByContainer([item("s1", "DTD-1", 55)], {
      s1: cons("c1", { pol: "Ningbo" }),
    });
    expect(sinRuta[0].route).toBe("Yiwu → Valencia");
  });

  it("propaga la ETA del zarpe al grupo", () => {
    const groups = groupTrackByContainer([item("s1", "DTD-1", 55)], {
      s1: cons("c1", { eta: "2026-08-14" }),
    });
    expect(groups[0].eta).toBe("2026-08-14");
  });

  it("mezcla consolidados y sueltos sin perder envíos", () => {
    const track = [
      item("s1", "DTD-1", 55),
      item("s2", "DTD-2", 55),
      item("s3", "DTD-3", 90),
    ];
    const groups = groupTrackByContainer(track, { s1: cons("c1"), s2: cons("c1") });

    expect(groups).toHaveLength(2);
    const total = groups.reduce((n, g) => n + g.items.length, 0);
    expect(total).toBe(3);
  });

  it("lista vacía → sin grupos", () => {
    expect(groupTrackByContainer([], {})).toEqual([]);
  });
});

describe("SDD-0730 · ETA del plan manual en el agrupado", () => {
  it("reemplaza la ETA del zarpe por la del plan en el grupo del contenedor", () => {
    const groups = groupTrackByContainer(
      [item("s1", "DTD-1", 55), item("s2", "DTD-2", 55)],
      {
        s1: cons("c1", { eta: "2027-03-01" }),
        s2: cons("c1", { eta: "2027-03-01" }),
      },
    );
    const [grupo] = applyPlanEtaToGroups(groups, {
      s1: "2026-12-25T12:00:00.000Z",
      s2: "2026-12-25T12:00:00.000Z",
    });
    expect(grupo.eta).toBe("2026-12-25T12:00:00.000Z");
  });

  it("un envío suelto con contenedor y plan recibe su ETA; uno sin plan conserva la del zarpe", () => {
    const conPlan = groupTrackByContainer([item("s1", "DTD-1", 55)], {
      s1: cons("c1", { eta: "2027-03-01" }),
    });
    expect(
      applyPlanEtaToGroups(conPlan, { s1: "2026-12-25T12:00:00.000Z" })[0].eta,
    ).toBe("2026-12-25T12:00:00.000Z");

    const sinPlan = groupTrackByContainer([item("s2", "DTD-2", 55)], {
      s2: cons("c2", { eta: "2027-03-01" }),
    });
    expect(applyPlanEtaToGroups(sinPlan, {})[0].eta).toBe("2027-03-01");
  });

  it("un plan cuya fecha ya venció deja el grupo sin ETA en vez de mostrar la del zarpe", () => {
    const groups = groupTrackByContainer([item("s1", "DTD-1", 55)], {
      s1: cons("c1", { eta: "2027-03-01" }),
    });
    const [grupo] = applyPlanEtaToGroups(groups, { s1: null });
    expect(grupo.eta).toBeNull();
  });

  it("la ETA de un envío no se filtra a otro grupo", () => {
    const groups = groupTrackByContainer(
      [item("s1", "DTD-1", 55), item("s2", "DTD-2", 80)],
      {
        s1: cons("c1", { eta: "2027-03-01" }),
        s2: cons("c2", { eta: "2027-04-01" }),
      },
    );
    const salida = applyPlanEtaToGroups(groups, { s1: "2026-12-25T12:00:00.000Z" });
    const g1 = salida.find((g) => g.items[0].id === "s1")!;
    const g2 = salida.find((g) => g.items[0].id === "s2")!;
    expect(g1.eta).toBe("2026-12-25T12:00:00.000Z");
    expect(g2.eta).toBe("2027-04-01");
  });

  it("estados mixtos: manda el envío menos avanzado, sin depender del orden alfabético", () => {
    // DTD-A va primero alfabéticamente y está en aduana (sin ETA de puerto);
    // DTD-B está en tránsito (con ETA). El grupo debe tomar la del menos
    // avanzado (DTD-B, progress 55), no la del primero por código.
    const groups = groupTrackByContainer(
      [item("s-a", "DTD-A", 75), item("s-b", "DTD-B", 55)],
      {
        "s-a": cons("c1", { eta: "2027-03-01" }),
        "s-b": cons("c1", { eta: "2027-03-01" }),
      },
    );
    expect(groups[0].items.map((i) => i.code)).toEqual(["DTD-A", "DTD-B"]);

    const salida = applyPlanEtaToGroups(groups, {
      "s-a": null,
      "s-b": "2026-12-25T12:00:00.000Z",
    });
    expect(salida[0].eta).toBe("2026-12-25T12:00:00.000Z");
  });

  it("estados mixtos: si todos los envíos con plan están vencidos, el grupo queda sin ETA", () => {
    const groups = groupTrackByContainer(
      [item("s-a", "DTD-A", 75), item("s-b", "DTD-B", 55)],
      {
        "s-a": cons("c1", { eta: "2027-03-01" }),
        "s-b": cons("c1", { eta: "2027-03-01" }),
      },
    );
    const salida = applyPlanEtaToGroups(groups, { "s-a": null, "s-b": null });
    expect(salida[0].eta).toBeNull();
  });

  it("estados mixtos: a igual avance desempata el código del envío", () => {
    const groups = groupTrackByContainer(
      [item("s-b", "DTD-B", 55), item("s-a", "DTD-A", 55)],
      {
        "s-a": cons("c1", { eta: "2027-03-01" }),
        "s-b": cons("c1", { eta: "2027-03-01" }),
      },
    );
    const salida = applyPlanEtaToGroups(groups, {
      "s-a": "2026-12-25T12:00:00.000Z",
      "s-b": "2026-12-26T12:00:00.000Z",
    });
    expect(salida[0].eta).toBe("2026-12-25T12:00:00.000Z");
  });
});

describe("groupCountLabel", () => {
  it("cuenta las compras del contenedor", () => {
    const groups = groupTrackByContainer(
      [item("s1", "DTD-1", 55), item("s2", "DTD-2", 55), item("s3", "DTD-3", 55)],
      { s1: cons("c1"), s2: cons("c1"), s3: cons("c1") },
    );
    expect(groupCountLabel(groups[0])).toBe("3 compras en este contenedor");
  });
});
