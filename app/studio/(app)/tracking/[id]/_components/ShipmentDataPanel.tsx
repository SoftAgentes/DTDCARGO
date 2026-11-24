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

import { useActionState, useState } from "react";
import styles from "./ShipmentExamples.module.css";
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

export function ShipmentDataPanel({
  shipment,
  canEdit = false,
  nombresOcultos = false,
  enContenedor = false,
  puedeCorregir = false,
}: {
  shipment: Shipment;
  canEdit?: boolean;
  nombresOcultos?: boolean;
  /** SDD-0673: en un contenedor, peso y CBM se cambian con «Corregir medidas». */
  enContenedor?: boolean;
  puedeCorregir?: boolean;
}) {
  const action = (
    nombresOcultos ? updateShipmentSinUbicacion : updateShipment
  ).bind(null, shipment.id);
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [showChangeDest, setShowChangeDest] = useState(false);
  const canChangeDest = !TERMINAL_STATUSES.includes(shipment.status);

  // Dirty state — solo cuenta los campos editables.
  // client_name y client_markbox NO se chequean: son readonly (vienen de BD externa).
  const [dirty, setDirty] = useState(false);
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
      <dl aria-label="Identidad del cliente" className={styles.lecturas}>
        {!nombresOcultos && (
          <div>
            <dt className="studio-label">Cliente</dt>
            <dd className="t-dato" style={{ margin: 0 }}>
              {esSinCliente(shipment.client_markbox)
                ? "Sin cliente asignado"
                : shipment.client_name?.trim() ? shipment.client_name : "Nombre no registrado"}
            </dd>
          </div>
        )}
        <div>
          <dt className="studio-label">Shipping Mark</dt>
          <dd className="t-dato" style={{ margin: 0, fontFamily: "var(--f-mono)" }}>
            {shipment.client_markbox?.trim() ? shipment.client_markbox : "Sin Shipping Mark"}
          </dd>
        </div>
      </dl>
      {nombresOcultos && (
        <p className="studio-label">
          Por privacidad, el nombre del cliente no se muestra en tu región.
        </p>
      )}

  </>);

  const medidas = (
        <dl aria-label="Medidas del embarque" className={styles.lecturas}>
          <div>
            <dt className="studio-label">Peso</dt>
            <dd className="t-dato" style={{ margin: 0 }}>
              {shipment.weight_kg == null ? "Sin dato" : `${formatoPeso.format(shipment.weight_kg === 0 ? 0 : shipment.weight_kg)} kg`}
            </dd>
          </div>
          <div>
            <dt className="studio-label">Volumen</dt>
            <dd className="t-dato" style={{ margin: 0 }}>
              {shipment.volume_m3 == null ? "Sin dato" : formatCbm(shipment.volume_m3, { unit: true })}
            </dd>
          </div>
        </dl>
  );

  if (!canEdit) {
    const datos = [
      ["Origen", shipment.origin],
      ["Destino", shipment.destination],
      ...(showGps ? [["GPS destino", shipment.destination_gps]] : []),
      ...(showVehicle ? [
        ["Categoría vehículo", VEHICLE_CATEGORY_OPTIONS.find((o) => o.value === shipment.vehicle_category)?.label ?? shipment.vehicle_category],
        ["Modelo vehículo", shipment.vehicle_model],
      ] : []),
      ["Notas", shipment.notes],
    ];
    return (
      <section aria-label="Datos del envío">
        <div className="studio-eyebrow">Datos del envío</div>
        {identidad}
        <dl aria-label="Datos del embarque" className={styles.lecturas}>
          {datos.map(([etiqueta, valor]) => (
            <div key={etiqueta}>
              <dt className="studio-label">{etiqueta}</dt>
              <dd className="t-dato" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{valor?.trim() ? valor : "Sin dato"}</dd>
            </div>
          ))}
        </dl>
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
    <form action={formAction} onChange={checkDirty}>
      <div className="studio-eyebrow" style={{ marginBottom: 14 }}>
        Datos del envío
      </div>

      {identidad}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 14,
          marginBottom: showGps || showGpsReservado ? 8 : 14,
        }}
      >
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
        <div>
          <label
            className="studio-label"
            htmlFor="destination"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span>Destino</span>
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
          </label>
          <input
            id="destination"
            name="destination"
            className="studio-input"
            defaultValue={shipment.destination ?? ""}
          />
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
        <div
          style={{
            padding: "12px 14px",
            background: "var(--success-bg)",
            border: "1px dashed var(--success)",
            borderRadius: 8,
            marginBottom: 14,
          }}
        >
          <label
            className="studio-label"
            htmlFor="destination_gps"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span>📍 GPS destino {isTerrestre && <span style={{ color: "var(--ink-soft)", fontWeight: 500 }}>(recomendado)</span>}</span>
            {gpsMapsUrl && (
              <a
                href={gpsMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  font: "600 10.5px/1 var(--f-sans)",
                  color: "var(--success)",
                  textDecoration: "none",
                  letterSpacing: "0.04em",
                  textTransform: "none",
                }}
              >
                Abrir en Google Maps ↗
              </a>
            )}
          </label>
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

      {enContenedor ? (
        medidas
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 14,
            marginBottom: 14,
          }}
        >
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
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 14,
            marginBottom: 14,
          }}
        >
          <div>
            <label className="studio-label" htmlFor="vehicle_category">
              Categoría vehículo
              {shipment.shipment_service === "transporte_terrestre" && (
                <span style={{ color: "var(--danger)", marginLeft: 6 }}>*</span>
              )}
            </label>
            <select
              id="vehicle_category"
              name="vehicle_category"
              className="studio-input"
              defaultValue={shipment.vehicle_category ?? ""}
            >
              <option value="">— Sin especificar —</option>
              {VEHICLE_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {state.fieldErrors?.vehicle_category && (
              <p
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
      )}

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
        <p
          style={{
            color: "var(--danger)",
            font: "500 12px/1.4 var(--f-sans)",
            marginBottom: 10,
          }}
        >
          {state.error}
        </p>
      )}
      {state.ok && !dirty && (
        <p
          style={{
            color: "var(--success)",
            font: "500 12px/1.4 var(--f-sans)",
            marginBottom: 10,
          }}
        >
          Cambios guardados ✓
        </p>
      )}

      <button
        type="submit"
        className="studio-btn studio-btn-primary"
        disabled={!dirty || isPending}
        style={{ opacity: !dirty || isPending ? 0.6 : 1 }}
      >
        {isPending ? "Guardando…" : "Guardar cambios"}
      </button>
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
