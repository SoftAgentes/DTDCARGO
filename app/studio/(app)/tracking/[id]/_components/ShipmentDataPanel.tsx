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
 *    y se leen como texto, sin cambios en su asignación.
 *  - deleted_at: solo via boton "Eliminar envio".
 *
 * SDD-0531 · con `nombresOcultos` (región China, no admin) el envío llega sin
 * nombre del cliente ni ubicación de entrega: no se pintan esos campos y el
 * formulario guarda por `updateShipmentSinUbicacion`, que conserva la ubicación
 * en el servidor en vez de pisarla con el campo vacío.
 */

import { startTransition, useActionState, useId, useLayoutEffect, useRef, useState } from "react";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { AccessReadingBoundary } from "./AccessReadingBoundary";
import editing from "./ShipmentEditing.module.css";
import { updateShipment, type ActionState } from "../actions";
import { updateShipmentSinUbicacion } from "../datos-reservados-actions";
import { leerDatosEnvio, type LecturaDatosEnvio } from "../datos-lectura-actions";
import { NumericInput } from "@/app/studio/_components/ui/NumericInput";
import { formatCbm } from "@/lib/shared/cbm";
import { DECIMALES_POR_MODO } from "@/lib/shared/cifras";
import {
  VEHICLE_CATEGORY_OPTIONS,
  type Shipment,
  type ShipmentStatus,
} from "@/lib/studio/shipment-types";
import { ChangeDestinationModal } from "./ChangeDestinationModal";

const initialState: ActionState = {};
// Mismo formato de lectura que NumericInput para peso; no interpreta entradas.
const formatoPeso = new Intl.NumberFormat("es-VE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: DECIMALES_POR_MODO.medida,
  useGrouping: "always",
});

const TERMINAL_STATUSES: ShipmentStatus[] = ["delivered", "cancelled"];
const DATA_FIELDS = [
  "origin", "destination", "destination_gps", "vehicle_category",
  "vehicle_model", "notes", "weight_kg", "volume_m3",
] as const;
const READ_FIELDS = [...DATA_FIELDS, "status", "shipment_service"] as const;

type DataProps = {
  shipment: Shipment;
  canEdit?: boolean;
  nombresOcultos?: boolean;
  enContenedor?: boolean;
  puedeCorregirMedidas?: boolean;
};

type Relectura =
  | { fase: "inicial" | "pendiente" | "leyendo" }
  | { fase: "error"; error: string }
  | { fase: "lista"; datos: LecturaDatosEnvio };

function cambiaronDatos(
  anterior: LecturaDatosEnvio,
  posterior: Shipment,
  { nombresOcultos, enContenedor }: Pick<DataProps, "nombresOcultos" | "enContenedor">,
) {
  return READ_FIELDS.some(campo => {
    if (nombresOcultos && campo === "destination_gps") return false;
    if (enContenedor && (campo === "weight_kg" || campo === "volume_m3")) return false;
    return anterior[campo] !== posterior[campo];
  });
}

export function ShipmentDataPanel(props: DataProps) {
  // Cambiar envío, permiso o frontera de privacidad invalida el borrador. Una
  // actualización ordinaria de props conserva lo escrito hasta Cancelar.
  return <AccessReadingBoundary canEdit={!!props.canEdit}><DataSection key={`${props.shipment.id}:${!!props.canEdit}:${!!props.nombresOcultos}:${!!props.enContenedor}`} {...props} /></AccessReadingBoundary>;
}

function DataSection({ shipment: recibido, ...props }: DataProps) {
  const [draft, setDraft] = useState<Shipment | null>(null);
  const [filas, setFilas] = useState(() => ({ observada: recibido, baseInicial: recibido }));
  const [relectura, setRelectura] = useState<Relectura>({ fase: "inicial" });
  const intentoActivo = useRef<{ inicio: Shipment; invalidado: boolean } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const actualizar = useRef<HTMLButtonElement>(null);
  const estadoId = useId();
  const readError = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (relectura.fase === "error") readError.current?.focus(); }, [relectura]);
  const editor = useRef<HTMLDivElement>(null);
  const returnFocus = useRef(false);
  const focusAfterRead = useRef(false);

  if (filas.observada !== recibido) {
    // La fecha solo ordena las props antes del primer guardado.
    const aceptarBaseInicial = relectura.fase === "inicial" &&
      !(Date.parse(recibido.updated_at) < Date.parse(filas.baseInicial.updated_at));
    setFilas({
      observada: recibido,
      baseInicial: aceptarBaseInicial ? recibido : filas.baseInicial,
    });
    // Una prop discrepante puede invalidar la base, pero ninguna prop la acredita.
    if (relectura.fase === "lista" && cambiaronDatos(relectura.datos, recibido, props)) {
      setRelectura({ fase: "pendiente" });
    }
  }
  const shipment = relectura.fase === "inicial" ? filas.baseInicial
    : relectura.fase === "lista" ? { ...recibido, ...relectura.datos }
      : recibido;
  const awaitingRow = relectura.fase !== "inicial" && relectura.fase !== "lista";
  const reading = relectura.fase === "leyendo";
  const message = reading ? "Actualizando datos…"
    : awaitingRow ? "Actualización de la ficha pendiente."
      : relectura.fase === "lista" ? "Datos actualizados." : "";

  useLayoutEffect(() => {
    const intento = intentoActivo.current;
    if (intento && cambiaronDatos(intento.inicio, recibido, props)) intento.invalidado = true;
  }, [recibido, props]);
  useLayoutEffect(() => () => { intentoActivo.current = null; }, []);

  useLayoutEffect(() => {
    if (draft) editor.current?.querySelector<HTMLElement>("input:not([type=hidden]),textarea,select")?.focus();
    else if (returnFocus.current) { returnFocus.current = false; trigger.current?.focus(); }
  }, [draft]);
  useLayoutEffect(() => {
    if (relectura.fase !== "lista" || !focusAfterRead.current) return;
    focusAfterRead.current = false;
    if (draft) editor.current?.querySelector<HTMLElement>("input:not([type=hidden]),textarea,select")?.focus();
    else trigger.current?.focus();
  }, [draft, relectura.fase]);

  const [showSaved, setShowSaved] = useState(false);
  const close = () => { returnFocus.current = true; setDraft(null); };
  const savedData = () => {
    setShowSaved(true);
    setRelectura({ fase: "pendiente" });
    close();
  };

  const actualizarDatos = async () => {
    if (!props.canEdit || !awaitingRow || intentoActivo.current) return;
    const intento = { inicio: recibido, invalidado: false };
    intentoActivo.current = intento;
    setRelectura({ fase: "leyendo" });
    try {
      const resultado = await leerDatosEnvio(recibido.id, {
        nombresOcultos: !!props.nombresOcultos,
        enContenedor: !!props.enContenedor,
      });
      if (intentoActivo.current !== intento) return;
      if (intento.invalidado) {
        setRelectura({ fase: "error", error: "Los datos cambiaron durante la lectura. Actualiza los datos de nuevo." });
      } else if (!resultado.ok) {
        setRelectura({ fase: "error", error: resultado.error });
      } else {
        focusAfterRead.current = document.activeElement === actualizar.current;
        setShowSaved(false);
        setRelectura({ fase: "lista", datos: resultado.datos });
      }
    } catch {
      if (intentoActivo.current === intento) {
        setRelectura({ fase: "error", error: "No pudimos actualizar los datos. Intenta de nuevo." });
      }
    } finally {
      if (intentoActivo.current === intento) intentoActivo.current = null;
    }
  };

  return <section className={editing.section} aria-label="Sección de datos">
    {!draft && props.canEdit && <button ref={trigger} type="button" className="studio-btn studio-btn-primary studio-btn-sm" onClick={() => setDraft(shipment)}>Editar datos</button>}
    <div ref={editor}>
      <DataContent
        key={draft ? "editor" : "lectura"}
        {...props}
        shipment={draft ?? shipment}
        serverShipment={shipment}
        awaitingRow={awaitingRow}
        canEdit={!!draft && props.canEdit}
        onCancel={close}
        onSaved={savedData}
      />
    </div>
    {awaitingRow && props.canEdit && (
      <button
        ref={actualizar}
        type="button"
        className="studio-btn studio-btn-ghost studio-btn-sm"
        aria-disabled={reading}
        aria-busy={reading}
        aria-describedby={estadoId}
        onClick={actualizarDatos}
      >
        Actualizar datos
      </button>
    )}
    <p id={estadoId} role="status" className={editing.status}>{showSaved ? "Datos guardados. " : ""}{message}</p>
    {relectura.fase === "error" && <Aviso tono="error" compacto ref={readError} tabIndex={-1}>{relectura.error}</Aviso>}
  </section>;
}

function DataContent({
  shipment,
  serverShipment,
  awaitingRow,
  canEdit = false,
  nombresOcultos = false,
  enContenedor = false,
  puedeCorregirMedidas = false,
  onCancel,
  onSaved,
}: DataProps & {
  serverShipment: Shipment;
  awaitingRow: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const action = (
    nombresOcultos ? updateShipmentSinUbicacion : updateShipment
  ).bind(null, shipment.id);
  const sending = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const openingValues = useRef<FormData | null>(null);
  const [categoryCorrected, setCategoryCorrected] = useState(false);
  useLayoutEffect(() => {
    if (formRef.current) openingValues.current = new FormData(formRef.current);
  }, []);
  const [state, formAction, isPending] = useActionState(async (previous: ActionState, fd: FormData) => {
    try {
      const result = await action(previous, fd);
      if (result.ok) onSaved();
      return result;
    } catch { return { error: "No pudimos guardar. Intenta de nuevo." }; }
    finally {
      setCategoryCorrected(false);
      sending.current = false;
    }
  }, initialState);
  const [showChangeDest, setShowChangeDest] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (state.error) errorRef.current?.focus(); }, [state]);
  const canChangeDest = !TERMINAL_STATUSES.includes(serverShipment.status);
  const categoryError = categoryCorrected ? undefined : state.fieldErrors?.vehicle_category;
  const categoryOnlyError = state.fieldErrors?.vehicle_category && Object.keys(state.fieldErrors).length === 1;
  const formError = categoryCorrected && categoryOnlyError ? undefined : state.error;

  // Dirty state — solo cuenta los campos editables.
  // client_name y client_markbox NO se chequean: son readonly (vienen de BD externa).
  const [dirty, setDirty] = useState(false);
  const guardarDisabled = !dirty || isPending || awaitingRow;
  const razonGuardar = isPending ? "Espera a que terminen de guardarse los cambios."
    : awaitingRow ? "Usa Actualizar datos para volver a guardar. Tu borrador se conserva aquí."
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
      <LecturaSeccion nombre="Identidad del cliente" pares={[
        ...(!nombresOcultos ? [{
          etiqueta: "Cliente",
          valor: serverShipment.client_name?.trim() ? serverShipment.client_name : "Sin dato",
        }] : []),
        { etiqueta: "Shipping Mark", valor: serverShipment.client_markbox?.trim() ? serverShipment.client_markbox : "Sin Shipping Mark", monoespaciado: true },
      ]} />
      <p className={editing.help}>{nombresOcultos ? "El Shipping Mark viene de la base de clientes — no se edita acá. Por privacidad, el nombre del cliente no se muestra en tu región." : "Cliente y Shipping Mark vienen de la base de clientes — no se editan acá."}</p>

  </>);

  const medidas = (
    <LecturaSeccion nombre="Medidas del embarque" pares={[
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
        <LecturaSeccion nombre="Datos del embarque" pares={datos.map(([etiqueta, valor]) => ({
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
    <form ref={formRef} onSubmit={(event) => {
      event.preventDefault();
      const initial = openingValues.current;
      if (!canEdit || awaitingRow || isPending || sending.current || !initial || !event.currentTarget.reportValidity()) return;
      const fd = new FormData(event.currentTarget);
      // La acción escribe la fila editable completa. Solo se actualiza el
      // payload intacto cuando llegó un valor vigente distinto del de apertura.
      for (const field of DATA_FIELDS) {
        if ((nombresOcultos && field === "destination_gps") ||
            (enContenedor && (field === "weight_kg" || field === "volume_m3"))) continue;
        if (serverShipment[field] !== shipment[field] && fd.get(field) === initial.get(field)) {
          fd.set(field, String(serverShipment[field] ?? ""));
        }
      }
      sending.current = true;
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
            className="studio-input"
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
      {enContenedor && puedeCorregirMedidas && (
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
            <fieldset className={editing.categories} aria-invalid={!!categoryError} aria-describedby={categoryError ? "vehicle-category-error" : undefined}>
            <legend className="studio-label">
              Categoría vehículo
              {shipment.shipment_service === "transporte_terrestre" && (
                <span style={{ color: "var(--danger)", marginLeft: 6 }}>*</span>
              )}
            </legend>
              {[{ value: "", label: "— Sin especificar —" }, ...VEHICLE_CATEGORY_OPTIONS].map((opt) => (
                <label key={opt.value}>
                  <input type="radio" name="vehicle_category" value={opt.value} defaultChecked={(vehicleCategory?.value ?? "") === opt.value} onChange={() => setCategoryCorrected(opt.value !== "")} />
                  <span>{opt.label}</span>
                </label>
              ))}
            </fieldset>
            {categoryError && (
              <p
                id="vehicle-category-error"
                style={{
                  color: "var(--danger)",
                  font: "500 11px/1.3 var(--f-sans)",
                  marginTop: 4,
                }}
              >
                {categoryError}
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
              className="studio-input"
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

      {formError && (
        <Aviso tono="error" compacto ref={errorRef} tabIndex={-1}>{formError}</Aviso>
      )}
      <footer className={editing.footer}>
      <p className={editing.help}>Guarda los datos editables de este envío. No cambia su código, servicio, estado ni cliente.</p>
      <div className={editing.actions}>
      <button
        type="submit"
        className="studio-btn studio-btn-primary"
        disabled={guardarDisabled}
        aria-describedby={razonGuardar ? "datos-guardar-razon" : undefined}
        style={{ opacity: guardarDisabled ? 0.6 : 1 }}
      >
        {isPending ? "Guardando…" : "Guardar"}
      </button>
      <button type="button" className="studio-btn studio-btn-ghost" disabled={isPending} onClick={onCancel}>Cancelar</button>
      </div>
      {razonGuardar && <p id="datos-guardar-razon" className={editing.help}>{razonGuardar}</p>}
      </footer>
      </fieldset>
    </form>
    {showChangeDest && (
      <ChangeDestinationModal
        shipment={serverShipment}
        onClose={() => setShowChangeDest(false)}
      />
    )}
    </>
  );
}

// Lectura semántica local; no incorpora la pila visual del rebrand.
function LecturaSeccion({ nombre, pares }: { nombre: string; pares: Array<{ etiqueta: string; valor: string; monoespaciado?: boolean; multilinea?: boolean }> }) {
  return <dl aria-label={nombre} className={editing.reading}>{pares.map(({etiqueta,valor,monoespaciado}) => <div key={etiqueta}><dt>{etiqueta}</dt><dd className={monoespaciado ? "studio-input-mono" : undefined}>{valor}</dd></div>)}</dl>;
}
