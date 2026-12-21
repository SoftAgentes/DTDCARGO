"use client";

import { useEffect, useState } from "react";
import type { DraftInvoiceLine, InvoiceCurrency } from "@/lib/studio/invoice-types";
import { tramoAplicado, type TarifaVolumen } from "@/lib/studio/tarifa-volumen";
import { leerCatalogo } from "../catalogo-actions";

/** Una nota guarda su precio ya aplicado. Solo el editor recupera la tabla para recalcular. */
export function useTarifasVolumen(filas: DraftInvoiceLine[], moneda: InvoiceCurrency) {
  const [consulta, guardar] = useState<{ moneda: InvoiceCurrency; tarifas: Map<string, TarifaVolumen> }>();
  // SDD-0727 · Los ítems de líneas existentes se piden por id para recuperar su
  // tarifa aunque estén inactivos o no se vendan; las líneas nuevas no los ven.
  const historicos = [...new Set(
    filas.filter(l => l.itemId && l.unit === "m³" && !l.tarifaVolumen).map(l => l.itemId!),
  )].sort();
  const clave = historicos.join(",");
  const consultar = historicos.length > 0;
  useEffect(() => {
    if (!consultar) return;
    let vigente = true;
    const tarifas = new Map<string, TarifaVolumen>();
    leerCatalogo(moneda, clave.split(",")).then(r => {
      if (r.ok) for (const item of r.dato) {
        if (item.unit === "m³") tarifas.set(item.id, { base: Number(item.price), tramos: item.tramos ?? [] });
      }
      if (vigente) guardar({ moneda, tarifas });
    }).catch(() => { if (vigente) guardar({ moneda, tarifas }); });
    return () => { vigente = false; };
  }, [consultar, moneda, clave]);

  const tarifas = consulta?.moneda === moneda ? consulta.tarifas : undefined;
  const lineas = filas.map(l => {
    if (!l.itemId || l.unit !== "m³") return l;
    const tarifaVolumen = l.tarifaVolumen ?? tarifas?.get(l.itemId);
    if (!tarifaVolumen) return l;
    // SDD-0726 · un precio ajustado por carga se conserva: solo la tarifa sugerida
    // se recalcula cuando la línea no tiene `precioManual`.
    if (l.precioManual) return { ...l, tarifaVolumen };
    const tramo = tramoAplicado(tarifaVolumen, Number(l.qty));
    return { ...l, tarifaVolumen, unitPrice: tramo ? String(tramo.precio) : "" };
  });
  const faltaTarifa = lineas.some(l => l.itemId && l.unit === "m³" && !l.tarifaVolumen);
  const aviso = !faltaTarifa ? null : tarifas
    ? "No se pudo comprobar la tarifa. Vuelve a seleccionar el ítem."
    : "Consultando tarifas por volumen…";
  return { lineas, aviso };
}
