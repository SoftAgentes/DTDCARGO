/**
 * "Seguimiento total" agrupado por CONTENEDOR (SDD-0170 · Norte `PortalAlertas`
 * vista `track`).
 *
 * Decisión del Norte que faltaba: *"Cuando varias compras viajan consolidadas, se
 * muestran como un solo seguimiento (agrupado por contenedor)."* Hasta acá el
 * portal pintaba una lista plana de envíos — el cliente con 4 compras en el mismo
 * contenedor veía 4 barras avanzando igual, sin saber que eran la misma caja.
 *
 * Todo puro: recibe los `TrackItem` que ya arma la página y el mapa de
 * consolidación resuelto por `consolidation-queries`. Sin DB, sin React.
 */

import type { ShipmentConsolidation } from "@/lib/portal/consolidation-queries";

/** Un envío en camino, tal como lo pinta el hub. */
export type TrackItem = {
  id: string;
  code: string;
  /** 0–100, derivado del status (computeProgress). */
  progress: number;
  statusLabel: string;
  route: string | null;
};

export type TrackGroup = {
  /** Clave estable para React: la consolidación, o el envío si viaja solo. */
  key: string;
  /** `consolidado` = 2+ compras en el mismo contenedor. */
  kind: "consolidado" | "solo";
  /** Rótulo principal: nº de contenedor › ref de consolidación › código del envío. */
  label: string;
  /** true si `label` es un nº de contenedor real (se muestra en mono). */
  labelIsContainer: boolean;
  /** Ruta marítima POL → POD, si la consolidación ya tiene zarpe. */
  route: string | null;
  eta: string | null;
  /** Avance del grupo: el MENOR de sus envíos (ver nota abajo). */
  progress: number;
  items: TrackItem[];
};

/**
 * Agrupa los envíos en camino por el contenedor en que viajan.
 *
 * Los envíos sin consolidación (todavía no asignados a un contenedor) salen como
 * grupos de uno — así la vista es uniforme y nunca se pierde un envío por falta
 * de dato.
 *
 * **Progreso del grupo = el mínimo de sus envíos.** Van todos en la misma caja,
 * así que en teoría comparten estado; cuando difieren es lag de carga de datos, y
 * en ese caso conviene quedarse corto antes que prometer un avance que la carga
 * más atrasada no tiene.
 *
 * Orden: por progreso descendente (lo que está por llegar primero, arriba) y
 * desempate por `label` para que la salida sea determinística.
 */
export function groupTrackByContainer(
  track: TrackItem[],
  consolidationByShipment: Record<string, ShipmentConsolidation>,
): TrackGroup[] {
  const byConsolidation = new Map<string, TrackItem[]>();
  const solos: TrackItem[] = [];

  for (const t of track) {
    const c = consolidationByShipment[t.id];
    if (!c) {
      solos.push(t);
      continue;
    }
    const list = byConsolidation.get(c.consolidationId);
    if (list) list.push(t);
    else byConsolidation.set(c.consolidationId, [t]);
  }

  const groups: TrackGroup[] = [];

  for (const [, items] of byConsolidation) {
    // SDD-0721: el grupo se identifica con el primer envío propio, no con el
    // contenedor; nunca muestra su número ni su referencia al cliente.
    const c = consolidationByShipment[items[0].id];
    groups.push({
      // SDD-0721: no mandamos el id de la consolidacion al navegador.
      key: `carga:${items[0].id}`,
      kind: items.length > 1 ? "consolidado" : "solo",
      label: items.length > 1 ? "Tu carga" : items[0].code,
      labelIsContainer: false,
      route: buildRoute(c.pol, c.pod) ?? items[0].route,
      eta: c.eta,
      progress: minProgress(items),
      items: [...items].sort((a, b) => a.code.localeCompare(b.code)),
    });
  }

  for (const t of solos) {
    groups.push({
      key: `solo:${t.id}`,
      kind: "solo",
      label: t.code,
      labelIsContainer: false,
      route: t.route,
      eta: null,
      progress: t.progress,
      items: [t],
    });
  }

  return groups.sort(
    (a, b) => b.progress - a.progress || a.label.localeCompare(b.label),
  );
}

/**
 * SDD-0730 - aplica la ETA del plan manual publicado a cada grupo del
 * seguimiento. `etaByShipment` solo trae entradas de envíos cuyo contenedor
 * tiene un plan publicado y aplicable; un valor `null` (fecha vencida o puerto
 * ya ocurrido) reemplaza la ETA del zarpe por "sin fecha" en vez de dejar una
 * fecha vieja. Los envíos sin entrada conservan exactamente la ETA anterior.
 *
 * Regla determinista para grupos con estados mixtos: manda el envío **menos
 * avanzado** del grupo (menor `progress`, el mismo criterio que el progreso
 * del grupo = mínimo); a igual avance desempata el código del envío. Si el
 * envío prioritario no tiene entrada de plan, se sigue con el siguiente en ese
 * orden. El resultado no depende del orden en que lleguen los envíos en el
 * arreglo; el código solo desempata cuando el avance coincide.
 */
export function applyPlanEtaToGroups(
  groups: TrackGroup[],
  etaByShipment: Readonly<Record<string, string | null | undefined>>,
): TrackGroup[] {
  return groups.map((group) => {
    const prioridad = [...group.items].sort(
      (a, b) => a.progress - b.progress || a.code.localeCompare(b.code),
    );
    for (const item of prioridad) {
      if (Object.prototype.hasOwnProperty.call(etaByShipment, item.id)) {
        return { ...group, eta: etaByShipment[item.id] ?? null };
      }
    }
    return group;
  });
}

function minProgress(items: TrackItem[]): number {
  return items.reduce((min, t) => (t.progress < min ? t.progress : min), 100);
}

/** `POL → POD`; null si falta alguno (no inventamos media ruta). */
function buildRoute(pol: string | null, pod: string | null): string | null {
  if (!pol || !pod) return null;
  return `${pol} → ${pod}`;
}

/** Copy del conteo: "3 compras en este contenedor". */
export function groupCountLabel(group: TrackGroup): string | null {
  if (group.kind !== "consolidado") return null;
  return `${group.items.length} compras en este contenedor`;
}
