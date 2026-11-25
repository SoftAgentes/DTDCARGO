"use client";

/**
 * Panel de datos editables del envio.
 *
 * Form con campos editables del envio. Boton "Guardar cambios"
 * se habilita solo si hay cambios pendientes (dirty state).
 *
 * Campos NO editables (read-only):
 *  - code: trazabilidad externa (BL, AWB).
 *  - shipment_service: cambia la matriz de estados aplicables.
 *  - status: se modifica via StateActionsPanel.
 *  - client_name + client_markbox: vienen de la base de clientes externa
 *    y se leen como texto. La asignación se gestiona en la cabecera canónica.
 *  - deleted_at: solo via boton "Eliminar envio".
 *
 * SDD-0531 · con `nombresOcultos` (región China, no admin) el envío llega sin
 * nombre del cliente ni ubicación de entrega: no se pintan esos campos y el
 * formulario guarda por `updateShipmentSinUbicacion`, que conserva la ubicación
 * en el servidor en vez de pisarla con el campo vacío.
 */

import { startTransition, useActionState, useLayoutEffect, useRef, useState } from "react";
import { Ficha } from "@/app/studio/_components/ui/Ficha";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import styles from "./ShipmentExamples.module.css";
import editing from "./ShipmentEditing.module.css";
import { updateShipment, type ActionState } from "../actions";
import { updateShipmentSinUbicacion } from "../datos-reservados-actions";
import { NumericInput } from "@/app/studio/_components/ui/NumericInput";
import { formatCbm } from "@/lib/shared/cbm";
import { DECIMALES_POR_MODO } from "@/lib/shared/cifras";
import {
  VEHICLE_CATEGORY_OPTIONS,
  type Shipment,
  type ShipmentStatus,
} from "@/lib/studio/shipment-types";
import { esSinCliente } from "./cliente-identidad";
import { ChangeDestinationModal } from "./ChangeDestinationModal";

const initialState: ActionState = {};
// Mismo formato de lectura que NumericInput para peso; no interpreta entradas.
const formatoPeso = new Intl.NumberFormat("es-VE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: DECIMALES_POR_MODO.medida,
  useGrouping: "always",
});

const TERMINAL_STATUSES: ShipmentStatus[] = ["delivered", "cancelled"];

type DataProps = {
  shipment: Shipment;
  canEdit?: boolean;
  nombresOcultos?: boolean;
  enContenedor?: boolean;
  puedeCorregir?: boolean;
};

export function ShipmentDataPanel(props: DataProps) {
  // Cambiar envío, permiso o frontera de privacidad invalida el borrador. Una
  // actualización ordinaria de props conserva lo escrito hasta Cancelar.
  return <DataSection key={`${props.shipment.id}:${!!props.canEdit}:${!!props.nombresOcultos}:${!!props.enContenedor}`} {...props} />;
}

function DataSection(props: DataProps) {
  const [draft, setDraft] = useState<Shipment | null>(null);
  const [saved, setSaved] = useState<{ base: Shipment; value: Shipment } | null>(null);
  const [message, setMessage] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const returnFocus = useRef(false);
  const shipment = saved?.base === props.shipment ? saved.value : props.shipment;
  useLayoutEffect(() => {
    if (draft) editor.current?.querySelector<HTMLElement>("input:not([type=hidden]),textarea,select")?.focus();
    else if (returnFocus.current) { returnFocus.current = false; trigger.current?.focus(); }
  }, [draft]);
  const close = () => { returnFocus.current = true; setDraft(null); };
  const savedData = (fd: FormData) => {
    // Solo refleja el dato confirmado en lectura hasta recibir props revalidadas;
    // los campos normalizados de NumericInput y la acción mantienen su contrato.
    const value = { ...shipment };
    for (const key of ["origin", "destination", "destination_gps", "vehicle_category", "vehicle_model", "notes"] as const) {
      if (fd.has(key)) Object.assign(value, { [key]: String(fd.get(key) ?? "").trim() || null });
    }
    for (const key of ["weight_kg", "volume_m3"] as const) {
      if (!props.enContenedor && fd.has(key)) value[key] = String(fd.get(key)).trim() === "" ? null : Number(fd.get(key));
    }
    setSaved({ base: props.shipment, value }); setMessage("Datos guardados."); close();
  };
  return <section className={editing.section} aria-label="Sección de datos">
    {!draft && props.canEdit && <button ref={trigger} type="button" className="studio-btn studio-btn-primary studio-btn-sm" onClick={() => { setMessage(""); setDraft(shipment); }}>Editar datos</button>}
    <div ref={editor}>
      <DataContent key={draft ? "editor" : "lectura"} {...props} shipment={draft ? {...draft, status: props.shipment.status, client_name: props.shipment.client_name, client_markbox: props.shipment.client_markbox} : shipment} canEdit={!!draft && props.canEdit} onCancel={close} onSaved={savedData} />
    </div>
    <p role="status" className={editing.status}>{message}</p>
  </section>;
}

function DataContent({
  shipment,
  canEdit = false,
  nombresOcultos = false,
  enContenedor = false,
  puedeCorregir = false,
  onCancel,
  onSaved,
}: DataProps & { onCancel: () => void; onSaved: (fd: FormData) => void }) {
  const action = (
    nombresOcultos ? updateShipmentSinUbicacion : updateShipment
  ).bind(null, shipment.id);
  const sending = useRef(false);
  const [state, formAction, isPending] = useActionState(async (previous: ActionState, fd: FormData) => {
    try {
      const result = await action(previous, fd);
      if (result.ok) onSaved(fd);
      return result;
    } catch { return { error: "No pudimos guardar. Intenta de nuevo." }; }
    finally { sending.current = false; }
  }, initialState);
  const [showChangeDest, setShowChangeDest] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (state.error) errorRef.current?.focus(); }, [state]);
  const canChangeDest = !TERMINAL_STATUSES.includes(shipment.status);

  // Dirty state — solo cuenta los campos editables.
  // client_name y client_markbox NO se chequean: son readonly (vienen de BD externa).
  const [dirty, setDirty] = useState(false);
  const razonGuardar = isPending ? "Espera a que terminen de guardarse los cambios."
    : !dirty ? "No hay cambios para guardar." : null;
  const checkDirty = (e: React.FormEvent<HTMLFormElement>) => {
    const form = e.currentTarget;
    const fd = new FormData(form);
    const changed =
      (fd.get("origin") ?? "") !== (shipment.origin ?? "") ||
      (fd.get("destination") ?? "") !== (shipment.destination ?? "") ||
      (fd.get("destination_gps") ?? "") !== (shipment.destination_gps ?? "") ||
      (!enContenedor && String(fd.get("weight_kg") ?? "") !== String(shipment.weight_kg ?? "")) ||
      (!enContenedor && String(fd.get("volume_m3") ?? "") !== String(shipment.volume_m3 ?? "")) ||
      (fd.get("vehicle_category") ?? "") !== (shipment.vehicle_category ?? "") ||
      (fd.get("vehicle_model") ?? "") !== (shipment.vehicle_model ?? "") ||
      (fd.get("notes") ?? "") !== (shipment.notes ?? "");
    setDirty(changed);
  };

  const isTerrestre = shipment.shipment_service === "transporte_terrestre";
  const showVehicle = isTerrestre || shipment.vehicle_category;
  // El selector anterior iniciaba en la opción vacía si el valor no era canónico.
  const vehicleCategory = VEHICLE_CATEGORY_OPTIONS.find((option) => option.value === shipment.vehicle_category);
  const showGps = !nombresOcultos && (isTerrestre || shipment.destination_gps);
  const showGpsReservado = nombresOcultos && isTerrestre;

  // Si hay GPS, intentamos detectar si es link o lat,long para mostrar el boton
  // "Abrir en Google Maps" con el href apropiado.
  const gpsValue = shipment.destination_gps ?? "";
  const gpsIsUrl = /^https?:\/\//i.test(gpsValue);
  const gpsMapsUrl = gpsIsUrl
    ? gpsValue
    : gpsValue.trim()
      ? `https://maps.google.com/?q=${encodeURIComponent(gpsValue.trim())}`
      : null;

  const identidad = (<>
      <Ficha nombre="Identidad del cliente" pares={[
        ...(!nombresOcultos ? [{
          etiqueta: "Cliente",
          valor: esSinCliente(shipment.client_markbox)
            ? "Sin cliente asignado"
            : shipment.client_name?.trim() ? shipment.client_name : "Nombre no registrado",
        }] : []),
        { etiqueta: "Shipping Mark", valor: shipment.client_markbox?.trim() ? shipment.client_markbox : "Sin Shipping Mark", monoespaciado: true },
      ]} />
      {nombresOcultos && (
        <p className="studio-label">
          Por privacidad, el nombre del cliente no se muestra en tu región.
        </p>
      )}

  </>);

  const medidas = (
    <Ficha nombre="Medidas del embarque" pares={[
      { etiqueta: "Peso", valor: shipment.weight_kg == null ? "Sin dato" : `${formatoPeso.format(shipment.weight_kg === 0 ? 0 : shipment.weight_kg)} kg` },
      { etiqueta: "Volumen", valor: shipment.volume_m3 == null ? "Sin dato" : formatCbm(shipment.volume_m3, { unit: true }) },
    ]} />
  );

  if (!canEdit) {
    const datos: Array<[etiqueta: string, valor?: string | null]> = [
      ["Origen", shipment.origin],
      ["Destino", shipment.destination],
    ];
    if (showGps) datos.push(["GPS destino", shipment.destination_gps]);
    if (showVehicle) datos.push(
      ["Categoría vehículo", vehicleCategory?.label ?? shipment.vehicle_category],
      ["Modelo vehículo", shipment.vehicle_model],
    );
    datos.push(["Notas", shipment.notes]);
    return (
      <section aria-label="Datos del envío">
        <div className="studio-eyebrow">Datos del envío</div>
        {identidad}
        <Ficha nombre="Datos del embarque" pares={datos.map(([etiqueta, valor]) => ({
          etiqueta, valor: valor?.trim() ? valor : "Sin dato", multilinea: true,
        }))} />
        {medidas}
        {showGpsReservado && <p className="studio-label">La ubicación de entrega no se muestra en tu región.</p>}
      </section>
    );
  }

  return (
    <>
    {/* Sin `noValidate` (SDD-0687): un peso o CBM rechazado por NumericInput (por
        ejemplo «1,234.5») marca el campo inválido y el navegador bloquea el
        envío; con `noValidate` el oculto viajaba vacío y la acción guardaba null. */}
    <form onSubmit={(event) => {
      event.preventDefault();
      if (!canEdit || isPending || sending.current || !event.currentTarget.reportValidity()) return;
      sending.current = true;
      const fd = new FormData(event.currentTarget);
      startTransition(() => formAction(fd));
    }} onChange={checkDirty}>
      <fieldset className={editing.fields} disabled={isPending}>
      <div className="studio-eyebrow" style={{ marginBottom: 14 }}>
        Datos del envío
      </div>

      {identidad}

      <h3 className={editing.heading}>Recorrido</h3>
      <div className={editing.grid}>
        <div>
          <label className="studio-label" htmlFor="origin">
            Origen
          </label>
          <input
            id="origin"
            name="origin"
            className="studio-input"
            defaultValue={shipment.origin ?? ""}
          />
        </div>
        <div className={editing.destination}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "var(--s-2)",
            }}
          >
            <label className="studio-label" htmlFor="destination">Destino</label>
          </div>
          <input id="destination" name="destination" className="studio-input" defaultValue={shipment.destination ?? ""} />
            {canChangeDest && (
              <button
                type="button"
                onClick={() => setShowChangeDest(true)}
                style={{
                  font: "600 10px/1 var(--f-sans)",
                  color: "var(--accion-text)",
                  background: "transparent",
                  border: 0,
                  cursor: "pointer",
                  letterSpacing: "0.02em",
                  textTransform: "none",
                  padding: 0,
                }}
                title="Cambia el destino del envío y registra el cobro en el timeline"
              >
                Cambiar destino →
              </button>
            )}
        </div>
      </div>

      {/* SDD-0531: la ubicación existe pero no se muestra; al guardar se conserva. */}
      {showGpsReservado && (
        <p
          style={{
            padding: "12px 14px",
            background: "var(--bg-elevated)",
            border: "1px dashed var(--border)",
            borderRadius: 8,
            margin: "0 0 14px",
            font: "500 12px/1.4 var(--f-sans)",
            color: "var(--ink-soft)",
          }}
        >
          La ubicación de entrega no se muestra en tu región. Se conserva tal
          cual al guardar.
        </p>
      )}

      {/* GPS destino — solo terrestre o si ya tiene valor */}
      {showGps && (
        <div className={editing.gps}>
          <div className={editing.gpsHead}>
            <label className="studio-label" htmlFor="destination_gps"><span>GPS destino {isTerrestre && <span style={{ color: "var(--ink-soft)", fontWeight: 500 }}>(recomendado)</span>}</span></label>
            {gpsMapsUrl && (
              <a
                href={gpsMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir en Google Maps ↗
              </a>
            )}
          </div>
          <input
            id="destination_gps"
            name="destination_gps"
            className={`studio-input ${styles.ejemplo}`}
            defaultValue={shipment.destination_gps ?? ""}
            placeholder="Coordenadas o enlace de Maps"
            autoComplete="off"
          />
        </div>
      )}

      <h3 className={editing.heading}>Medidas</h3>
      {enContenedor ? (
        medidas
      ) : (
        <div className={editing.grid}>
          <div>
            <label className="studio-label" htmlFor="weight_kg">
              Peso
            </label>
            <NumericInput
              id="weight_kg"
              name="weight_kg"
              type="weight"
              min={0}
              defaultValue={shipment.weight_kg ?? null}
            />
          </div>
          <div>
            <label className="studio-label" htmlFor="volume_m3">
              Volumen
            </label>
            <NumericInput
              id="volume_m3"
              name="volume_m3"
              type="volume"
              min={0}
              defaultValue={shipment.volume_m3 ?? null}
            />
          </div>
        </div>
      )}
      {enContenedor && puedeCorregir && (
        <p
          style={{
            font: "500 11px/1.4 var(--f-sans)",
            color: "var(--ink-soft)",
            margin: "-6px 0 14px",
          }}
        >
          Este embarque va en un contenedor: el peso y el CBM se cambian con «Corregir medidas», arriba, para que
          cuadren también el contenedor y la recepción del Almacén CN.
        </p>
      )}

      {showVehicle && (
        <>
        <h3 className={editing.heading}>Vehículo</h3>
        <div className={editing.grid}>
          <div>
            <fieldset className={editing.categories} aria-invalid={!!state.fieldErrors?.vehicle_category} aria-describedby={state.fieldErrors?.vehicle_category ? "vehicle-category-error" : undefined}>
            <legend className="studio-label">
              Categoría vehículo
              {shipment.shipment_service === "transporte_terrestre" && (
                <span style={{ color: "var(--danger)", marginLeft: 6 }}>*</span>
              )}
            </legend>
              {[{ value: "", label: "— Sin especificar —" }, ...VEHICLE_CATEGORY_OPTIONS].map((opt) => (
                <label key={opt.value}>
                  <input type="radio" name="vehicle_category" value={opt.value} defaultChecked={(vehicleCategory?.value ?? "") === opt.value} />
                  <span>{opt.label}</span>
                </label>
              ))}
            </fieldset>
            {state.fieldErrors?.vehicle_category && (
              <p
                id="vehicle-category-error"
                style={{
                  color: "var(--danger)",
                  font: "500 11px/1.3 var(--f-sans)",
                  marginTop: 4,
                }}
              >
                {state.fieldErrors.vehicle_category}
              </p>
            )}
          </div>
          <div>
            <label className="studio-label" htmlFor="vehicle_model">
              Modelo vehículo (opcional)
            </label>
            <input
              id="vehicle_model"
              name="vehicle_model"
              className={`studio-input ${styles.ejemplo}`}
              defaultValue={shipment.vehicle_model ?? ""}
              placeholder="Ej. Ford 350"
            />
          </div>
        </div>
        </>
      )}

      <h3 className={editing.heading}>Notas</h3>
      <div style={{ marginBottom: 14 }}>
        <label className="studio-label" htmlFor="notes">
          Notas
        </label>
        <textarea
          id="notes"
          name="notes"
          className="studio-input"
          rows={3}
          defaultValue={shipment.notes ?? ""}
          style={{ resize: "vertical" }}
        />
      </div>

      {state.error && (
        <Aviso tono="error" compacto ref={errorRef} tabIndex={-1}>{state.error}</Aviso>
      )}
      <footer className={editing.footer}>
      <p className={editing.help}>Guarda los datos editables de este envío. No cambia su código, servicio, estado ni cliente.</p>
      <div className={editing.actions}>
      <button
        type="submit"
        className="studio-btn studio-btn-primary"
        disabled={!dirty || isPending}
        aria-describedby={razonGuardar ? "datos-guardar-razon" : undefined}
        style={{ opacity: !dirty || isPending ? 0.6 : 1 }}
      >
        {isPending ? "Guardando…" : "Guardar"}
      </button>
      <button type="button" className="studio-btn studio-btn-ghost" disabled={isPending} onClick={onCancel}>Cancelar</button>
      </div>
      {razonGuardar && <p id="datos-guardar-razon" className="studio-ficha-embarque-carga-nota">{razonGuardar}</p>}
      </footer>
      </fieldset>
    </form>
    {showChangeDest && (
      <ChangeDestinationModal
        shipment={shipment}
        onClose={() => setShowChangeDest(false)}
      />
    )}
    </>
  );
}
