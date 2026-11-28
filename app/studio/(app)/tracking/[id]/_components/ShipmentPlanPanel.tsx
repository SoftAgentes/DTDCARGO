"use client";

import { startTransition, useActionState, useLayoutEffect, useRef, useState } from "react";
import { AccessReadingBoundary } from "./AccessReadingBoundary";
import editing from "./ShipmentEditing.module.css";
import type { Shipment } from "@/lib/studio/shipment-types";
import { updateShipmentPlan, type ActionState } from "../actions";
import { Aviso } from "@/app/studio/_components/ui/Aviso";

const ZONES = [
  ["America/Caracas", "Venezuela · America/Caracas"],
  ["Asia/Shanghai", "China · Asia/Shanghai"],
  ["UTC", "UTC"],
] as const;

function partsInZone(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "00";
  return `${value("year")}-${value("month")}-${value("day")}T${value("hour")}:${value("minute")}`;
}

function localInZoneToIso(value: string, timeZone: string): string {
  if (!value) return "";
  const [date, clock] = value.split("T");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = clock.split(":").map(Number);
  const desired = Date.UTC(year, month - 1, day, hour, minute);
  let guess = desired;
  for (let index = 0; index < 2; index += 1) {
    const observed = partsInZone(new Date(guess), timeZone);
    const [observedDate, observedClock] = observed.split("T");
    const [oy, om, od] = observedDate.split("-").map(Number);
    const [oh, omin] = observedClock.split(":").map(Number);
    guess += desired - Date.UTC(oy, om - 1, od, oh, omin);
  }
  return new Date(guess).toISOString();
}

type PlanProps = { shipment: Shipment; canEdit: boolean };
const PLAN_DATES = ["planned_departure_at", "planned_arrival_at", "planned_delivery_at"] as const;
type PlanValues = Pick<Shipment, typeof PLAN_DATES[number] | "planning_timezone" | "planning_version">;

function planFromShipment(shipment: Shipment): PlanValues {
  return {
    planning_version: shipment.planning_version,
    planning_timezone: shipment.planning_timezone,
    planned_departure_at: shipment.planned_departure_at,
    planned_arrival_at: shipment.planned_arrival_at,
    planned_delivery_at: shipment.planned_delivery_at,
  };
}

export function ShipmentPlanPanel(props: PlanProps) {
  return <AccessReadingBoundary canEdit={!!props.canEdit}><PlanSection key={`${props.shipment.id}:${props.canEdit}`} {...props} /></AccessReadingBoundary>;
}

function PlanSection(props: PlanProps) {
  const [draft, setDraft] = useState<Shipment | null>(null);
  const [plan, setPlan] = useState(() => ({
    received: props.shipment,
    values: planFromShipment(props.shipment),
  }));
  const [message, setMessage] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const returnFocus = useRef(false);
  if (props.shipment !== plan.received) {
    setPlan({
      received: props.shipment,
      values: props.shipment.planning_version >= plan.values.planning_version
        ? planFromShipment(props.shipment) : plan.values,
    });
  }
  const shipment = { ...props.shipment, ...plan.values };
  useLayoutEffect(() => {
    if (draft) editor.current?.querySelector<HTMLSelectElement>("select")?.focus();
    else if (returnFocus.current) { returnFocus.current = false; trigger.current?.focus(); }
  }, [draft]);
  const close = () => { returnFocus.current = true; setDraft(null); };
  const savedPlan = (fd: FormData) => {
    // update_shipment_plan incrementa exactamente una vez la versión enviada.
    const values: PlanValues = {
      ...planFromShipment(shipment),
      planning_version: Number(fd.get("planning_version")) + 1,
      planning_timezone: String(fd.get("planning_timezone")),
    };
    for (const field of PLAN_DATES) values[field] = String(fd.get(field) ?? "") || null;
    setPlan(current => current.values.planning_version >= values.planning_version
      ? current : { ...current, values });
    setMessage("Plan guardado.");
    close();
  };
  return <section className={editing.section} aria-label="Sección del plan">
    {!draft && props.canEdit && <button ref={trigger} type="button" className="studio-btn studio-btn-primary studio-btn-sm" onClick={() => { setMessage(""); setDraft(shipment); }}>Editar plan</button>}
    <div ref={editor}><PlanContent key={draft ? "editor" : "lectura"} shipment={draft ?? shipment} canEdit={!!draft && props.canEdit} onCancel={close} onSaved={savedPlan} /></div>
    <p role="status" className={editing.status}>{message}</p>
  </section>;
}

function PlanContent({
  shipment,
  canEdit,
  onCancel,
  onSaved,
}: PlanProps & {onCancel: () => void; onSaved: (fd: FormData) => void}) {
  const action = updateShipmentPlan.bind(null, shipment.id);
  const sending = useRef(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(async (previous, fd) => {
    try {
      const result = await action(previous, fd);
      if (result.ok) onSaved(fd);
      return result;
    } catch { return {error: "No pudimos guardar la planificación."}; }
    finally { sending.current = false; }
  }, {});
  const errorRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (state.error) errorRef.current?.focus(); }, [state]);
  const [timezone, setTimezone] = useState(shipment.planning_timezone);
  const [departure, setDeparture] = useState(
    shipment.planned_departure_at ? partsInZone(new Date(shipment.planned_departure_at), timezone) : "",
  );
  const [arrival, setArrival] = useState(
    shipment.planned_arrival_at ? partsInZone(new Date(shipment.planned_arrival_at), timezone) : "",
  );
  const [delivery, setDelivery] = useState(
    shipment.planned_delivery_at ? partsInZone(new Date(shipment.planned_delivery_at), timezone) : "",
  );

  if (!canEdit) {
    const zona = shipment.planning_timezone;
    const fechas: Array<[string, string | null | undefined]> = [
      ["Salida planificada", shipment.planned_departure_at],
      ["Llegada planificada", shipment.planned_arrival_at],
      ["Entrega planificada", shipment.planned_delivery_at],
    ];
    return (
      <section aria-label="Plan operativo">
        <div className="studio-eyebrow">Plan operativo</div>
        <LecturaSeccion nombre="Plan operativo" pares={[
          { etiqueta: "Zona horaria", valor: ZONES.find(([value]) => value === zona)?.[1] ?? zona },
          ...fechas.map(([etiqueta, valor]) => ({
            etiqueta,
            valor: valor ? new Intl.DateTimeFormat("es-VE", { timeZone: zona, dateStyle: "short", timeStyle: "short" }).format(new Date(valor)) : "Sin dato",
          })),
        ]} />
      </section>
    );
  }

  return (
    <form onSubmit={(event) => {
      event.preventDefault();
      if (!canEdit || pending || sending.current || !event.currentTarget.reportValidity()) return;
      sending.current = true;
      const fd = new FormData(event.currentTarget);
      startTransition(() => formAction(fd));
    }}>
      <fieldset className={editing.fields} disabled={pending}>
      <div className="studio-eyebrow" style={{ marginBottom: 6 }}>Plan operativo</div>
      <p style={{ color: "var(--ink-soft)", font: "500 12px/1.5 var(--f-sans)", margin: "0 0 14px" }}>
        Fechas previstas; los hitos reales del timeline no se modifican.
      </p>
      <input type="hidden" name="planning_version" value={shipment.planning_version} />
      <input type="hidden" name="planned_departure_at" value={localInZoneToIso(departure, timezone)} />
      <input type="hidden" name="planned_arrival_at" value={localInZoneToIso(arrival, timezone)} />
      <input type="hidden" name="planned_delivery_at" value={localInZoneToIso(delivery, timezone)} />
      <h3 className={editing.heading}>Fechas previstas</h3>
      <label className="studio-label" htmlFor="planning_timezone">Zona horaria</label>
      <select
        id="planning_timezone"
        name="planning_timezone"
        className="studio-input"
        value={timezone}
        onChange={(event) => setTimezone(event.target.value)}
        disabled={!canEdit}
        style={{ marginBottom: 12 }}
      >
        {ZONES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      {[
        ["planned_departure_local", "Salida planificada", departure, setDeparture],
        ["planned_arrival_local", "Llegada planificada", arrival, setArrival],
        ["planned_delivery_local", "Entrega planificada", delivery, setDelivery],
      ].map(([id, label, value, setter]) => (
        <div key={id as string} style={{ marginBottom: 12 }}>
          <label className="studio-label" htmlFor={id as string}>{label as string}</label>
          <input
            id={id as string}
            className="studio-input"
            type="datetime-local"
            value={value as string}
            onChange={(event) => (setter as (next: string) => void)(event.target.value)}
            disabled={!canEdit}
          />
        </div>
      ))}
      {canEdit && (
        <>
          <h3 className={editing.heading}>Por qué cambia el plan</h3>
          <label className="studio-label" htmlFor="planning_reason">Motivo de planificación o cambio</label>
          <input id="planning_reason" name="planning_reason" className="studio-input" minLength={4} required placeholder="Ej. cambio de itinerario" style={{ marginBottom: 12 }} />
          <p className={editing.help}>Mínimo 4 caracteres. No incluyas datos personales.</p>
          {state.error && (
            <div style={{ marginBottom: 12 }}>
              <Aviso tono="error" compacto ref={errorRef} tabIndex={-1}>{state.error}</Aviso>
            </div>
          )}
          <footer className={editing.footer}>
          <p className={editing.help}>Guarda las fechas previstas y el motivo del cambio. Los hitos reales del timeline no se modifican.</p>
          <div className={editing.actions}>
          <button type="submit" className="studio-btn studio-btn-primary studio-btn-sm" disabled={pending}>
            {pending ? "Guardando…" : "Guardar"}
          </button>
          <button type="button" className="studio-btn studio-btn-ghost studio-btn-sm" disabled={pending} onClick={onCancel}>Cancelar</button>
          </div>
          </footer>
        </>
      )}
      </fieldset>
    </form>
  );
}

// Lectura semántica local; no incorpora la pila visual del rebrand.
function LecturaSeccion({ nombre, pares }: { nombre: string; pares: Array<{ etiqueta: string; valor: string; monoespaciado?: boolean; multilinea?: boolean }> }) {
  return <dl aria-label={nombre} className={editing.reading}>{pares.map(({etiqueta,valor,monoespaciado}) => <div key={etiqueta}><dt>{etiqueta}</dt><dd className={monoespaciado ? "studio-input-mono" : undefined}>{valor}</dd></div>)}</dl>;
}
