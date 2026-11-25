import React from "react";
import { createRoot } from "react-dom/client";
import { ShipmentDataPanel as DatosDespues } from "@/app/studio/(app)/tracking/[id]/_components/ShipmentDataPanel";
import { ShipmentPlanPanel as PlanDespues } from "@/app/studio/(app)/tracking/[id]/_components/ShipmentPlanPanel";
// @ts-expect-error Módulo virtual: fuente exacta de git 76e1566cd, resuelta por el generador.
import { ShipmentDataPanel as DatosAntes } from "fixture:antes-datos";
// @ts-expect-error Módulo virtual: fuente exacta de git 76e1566cd, resuelta por el generador.
import { ShipmentPlanPanel as PlanAntes } from "fixture:antes-plan";
import { casosFicha } from "./ficha-registros";
import "@/app/studio/studio.css";
import "./ficha-comparacion.css";

declare global { interface Window { fichaConfig: { lado: "antes" | "despues"; caso: string; tema: string; vista: string; zoom: string }; } }
const config = window.fichaConfig;
const caso = casosFicha[config.caso] ?? casosFicha.lectura;
document.documentElement.dataset.theme = config.tema;
document.documentElement.dataset.density = config.vista;
document.body.style.zoom = config.zoom;
const Datos = config.lado === "antes" ? DatosAntes : DatosDespues;
const Plan = config.lado === "antes" ? PlanAntes : PlanDespues;
createRoot(document.getElementById("root")!).render(
  <main className="studio-sys fixture-contenido">
    <section className="fixture-panel" aria-label="Panel de datos"><Datos {...caso} /></section>
    <section className="fixture-panel" aria-label="Panel de plan"><Plan shipment={caso.shipment} canEdit={caso.canEdit} /></section>
    <label className="studio-label">Destino local para probar copia con teclado
      <textarea id="copia-local" className="studio-input" aria-label="Destino local de copia" />
    </label>
  </main>,
);
