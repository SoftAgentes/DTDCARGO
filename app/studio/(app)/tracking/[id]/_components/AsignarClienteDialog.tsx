"use client";

/**
 * Ventana flotante de «Asignar cliente» y «Pasar a otro cliente» (SDD-0645,
 * SDD-0662, asignación rápida).
 *
 *   1. busca el cliente nuevo con `ClientCombobox` (cédula, nombre o Shipping Mark);
 *   2. al elegirlo, pide la vista previa a la RPC de la 0551 (qué se mueve o qué
 *      lo bloquea), sin escribir;
 *   3. pide el motivo y guarda.
 *
 * Asignación rápida (embarque en el comodín DTD-0000, `sinCliente`): el motivo
 * se elige con un clic entre opciones listas («Otro» abre el texto libre) y el
 * botón dice «Guardar». Con una `cola` de varios embarques sin cliente aparece
 * «Guardar y siguiente»: guarda y pasa al próximo sin cerrar la ventana.
 *
 * Pasar un embarque que ya tiene dueño sigue pidiendo el motivo escrito y
 * confirma con el Shipping Mark nuevo en el botón. El modo rápido no lo decide
 * la prop: lo decide la vista previa (`previa.oldMarkbox`). Si otra persona
 * asignó el embarque mientras la cola estaba abierta, la ventana lo dice y pide
 * el motivo escrito. La base repite el candado.
 *
 * SDD-0725 · si el cliente es nuevo y no está registrado, el operador lo crea
 * en la misma ventana con el alta breve (tipo, nombre y documento opcional).
 * Se reusa `createClientAction`; el cliente creado queda seleccionado y sigue
 * la vista previa. El alta breve no manda email, así que no invita al Portal:
 * eso se hace después desde la ficha.
 */

import ejemplos from "./ShipmentExamples.module.css";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClientCombobox } from "@/app/studio/_components/ui/ClientCombobox";
import { ActionButton } from "@/app/studio/_components/ui/ActionButton";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { useDialogA11y } from "@/app/studio/_components/ui/drawer/useDialogA11y";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import type { ClientSearchHit } from "@/lib/studio/client-search-action";
import {
  DOC_KIND_OPTIONS,
  type ClientActionState,
  type ClientDocKind,
} from "@/lib/studio/client-types";
import {
  textosAvisos,
  textosBloqueos,
  textosMovidos,
  textosPortal,
  type ReasignarResultado,
} from "@/lib/studio/reasignar-embarque";
import {
  createClientForAssignmentAction,
  previewReassignShipmentClient,
  reassignShipmentClient,
} from "../actions";
import { esSinCliente } from "./sin-cliente";

const MAX_MOTIVO = 1000;

const ESTILO_ERROR_CAMPO = {
  font: "500 11px/1.3 var(--f-sans)",
  color: "var(--danger)",
  margin: "var(--s-1) 0 0",
};

/** Motivos listos de la asignación rápida. Van a la bitácora tal cual. */
export const MOTIVOS_ASIGNAR = [
  "Cliente identificado",
  "Etiqueta legible en el almacén",
  "Confirmado por el cliente",
] as const;
const OTRO = "Otro";

export interface EmbarqueEnCola {
  id: string;
  code: string;
}

export function AsignarClienteDialog({
  cola,
  sinCliente,
  onClose,
  puedeCrearCliente = false,
}: {
  /** El primero es el embarque que se abre; los demás, los siguientes sin cliente. */
  cola: EmbarqueEnCola[];
  /** El embarque está en el comodín: asignación rápida. */
  sinCliente: boolean;
  onClose: () => void;
  /**
   * SDD-0725/0740 · sólo ofrece «+ Crear cliente nuevo» quien tiene permiso de
   * edición de Clientes, decidido en el servidor. La acción repite el candado.
   */
  puedeCrearCliente?: boolean;
}) {
  const verbo = sinCliente ? "Asignar cliente" : "Pasar a otro cliente";
  const router = useRouter();
  const toast = useToast();
  const [idx, setIdx] = useState(0);
  const [query, setQuery] = useState("");
  const [cliente, setCliente] = useState<ClientSearchHit | null>(null);
  const [previa, setPrevia] = useState<ReasignarResultado | null>(null);
  const [opcion, setOpcion] = useState<string>(sinCliente ? MOTIVOS_ASIGNAR[0] : OTRO);
  const [motivoLibre, setMotivoLibre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [noDisponible, setNoDisponible] = useState(false);
  const [cargando, startPreview] = useTransition();
  const [guardando, setGuardando] = useState(false);
  // Freno síncrono. `guardando` se fija dentro de la transición de ActionButton y
  // React no lo pinta hasta que la acción termina: el ref es lo que frena el
  // segundo guardado y el cierre (fondo, Escape, Cancelar) a mitad de guardar.
  const guardandoRef = useRef(false);
  // Mismo freno para el alta breve del cliente (SDD-0725): el botón de crear no
  // puede disparar dos altas ni la ventana cerrarse a mitad de la petición.
  const altaRef = useRef(false);
  const [enAlta, setEnAlta] = useState(false);
  const [altaDocKind, setAltaDocKind] = useState<ClientDocKind>("persona");
  const [altaNombre, setAltaNombre] = useState("");
  const [altaDoc, setAltaDoc] = useState("");
  const [altaError, setAltaError] = useState<string | null>(null);
  const [altaFieldErrors, setAltaFieldErrors] = useState<
    NonNullable<ClientActionState["fieldErrors"]>
  >({});
  const [altaOcupada, setAltaOcupada] = useState(false);
  const cerrar = () => {
    if (!guardandoRef.current && !altaRef.current) onClose();
  };
  const [anuncio, setAnuncio] = useState("");

  const embarque = cola[idx];
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogA11y(panelRef, {
    onClose: cerrar,
    pending: cargando || guardando || altaOcupada,
    enabled: true,
  });

  // Al pasar al siguiente, el foco vuelve al buscador (el combobox se remonta).
  const primerRender = useRef(true);
  useEffect(() => {
    if (primerRender.current) {
      primerRender.current = false;
      return;
    }
    document.getElementById("reasignar-cliente")?.focus();
  }, [idx]);

  // Al abrir el alta breve, el foco va al nombre.
  useEffect(() => {
    if (enAlta) document.getElementById("reasignar-nuevo-nombre")?.focus();
  }, [enAlta]);

  const limpiarCliente = () => {
    setQuery("");
    setCliente(null);
    setPrevia(null);
    setError(null);
  };

  const elegir = (hit: ClientSearchHit) => {
    setCliente(hit);
    setQuery(`${hit.markbox} · ${hit.name}`);
    setPrevia(null);
    setError(null);
    startPreview(async () => {
      const res = await previewReassignShipmentClient(embarque.id, hit.id);
      if (res.ok) {
        setPrevia(res.resultado);
      } else {
        setError(res.error);
        setNoDisponible(res.noDisponible === true);
      }
    });
  };

  const abrirAlta = () => {
    setAltaNombre(cliente ? "" : query.trim());
    if (cliente) {
      setQuery("");
      setCliente(null);
      setPrevia(null);
      setError(null);
    }
    setAltaDoc("");
    setAltaDocKind("persona");
    setAltaError(null);
    setAltaFieldErrors({});
    setEnAlta(true);
  };

  const volverABuscar = () => {
    if (altaRef.current) return;
    setEnAlta(false);
    setAltaError(null);
    setAltaFieldErrors({});
    setTimeout(() => document.getElementById("reasignar-cliente")?.focus(), 0);
  };

  /**
   * Crea el cliente con el alta canónica y lo deja elegido para la vista previa.
   * Devuelve `{ error }` si falla; el mensaje lo pinta ActionButton vía
   * `onError` y los errores de campo quedan debajo de cada input.
   */
  const crearCliente = async (): Promise<{ error?: string } | void> => {
    if (altaRef.current) return;
    const nombre = altaNombre.trim();
    if (!nombre) {
      const msg = altaDocKind === "empresa" ? "Indica la razón social." : "Indica el nombre.";
      setAltaFieldErrors({ name: msg });
      return { error: msg };
    }
    altaRef.current = true;
    setAltaOcupada(true);
    setAltaError(null);
    setAltaFieldErrors({});
    try {
      const fd = new FormData();
      fd.set("doc_kind", altaDocKind);
      fd.set("name", nombre);
      fd.set("tier", "regular");
      const doc = altaDoc.trim();
      if (doc) fd.set("rif", doc);
      const res = await createClientForAssignmentAction(fd);
      if (!res.ok) {
        if (res.fieldErrors) setAltaFieldErrors(res.fieldErrors);
        const msg =
          res.error ??
          Object.values(res.fieldErrors ?? {}).find((v) => !!v) ??
          "No se pudo crear el cliente.";
        return { error: msg };
      }
      if (!res.createdClient) {
        return {
          error:
            "El cliente se creó, pero no pudimos seleccionarlo. Búscalo por su nombre o Shipping Mark.",
        };
      }
      const creado = res.createdClient;
      setEnAlta(false);
      setAltaNombre("");
      setAltaDoc("");
      setAnuncio(`Cliente ${creado.markbox} creado.`);
      toast.success(`Cliente ${creado.markbox} creado`);
      elegir(creado);
      return;
    } catch {
      return { error: "No se pudo crear el cliente. Intenta de nuevo." };
    } finally {
      altaRef.current = false;
      setAltaOcupada(false);
    }
  };

  // Rápido solo si la base confirma que el embarque sigue en el comodín. Antes
  // de la vista previa, el título sigue a la prop; los botones esperan.
  const rapido = sinCliente && !!previa && esSinCliente(previa.oldMarkbox);
  const yaTieneDueno = sinCliente && !!previa && !esSinCliente(previa.oldMarkbox);
  const siguiente = rapido ? cola[idx + 1] : undefined;
  const motivo = rapido && opcion !== OTRO ? opcion : motivoLibre;
  const bloqueos = previa ? textosBloqueos(previa.blockers) : [];
  const movidos = previa ? textosMovidos(previa.moved) : [];
  const avisos = previa ? textosAvisos(previa.warnings) : [];
  const portal = previa ? textosPortal(previa.portal) : [];
  const motivoOk = motivo.trim().length >= 4 && motivo.trim().length <= MAX_MOTIVO;
  const listo = !!cliente && !!previa && previa.outcome === "preview" && motivoOk && !cargando && !guardando;

  const razon = noDisponible && error ? null
    : guardando ? "Guardando…"
    : cargando ? "Espera a que termine la revisión del cliente."
    : noDisponible ? "Esta acción todavía no está disponible."
    : !cliente ? "Elige el cliente de la lista antes de continuar."
    : !previa ? "Revisa el resultado para el cliente elegido antes de continuar."
    : previa.outcome !== "preview" ? "Resuelve los bloqueos indicados antes de continuar."
    : !motivoOk ? "Escribe un motivo de 4 a 1000 caracteres para continuar." : null;
  const descripcion = noDisponible && error ? "reasignar-error" : razon ? "reasignar-final-razon" : undefined;

  /** Guarda el embarque actual. Devuelve el error o `null` si quedó guardado. */
  const guardar = async (): Promise<{ error: string } | null> => {
    if (!cliente) return { error: "Elige un cliente de la lista." };
    // Un solo guardado a la vez entre los dos botones.
    if (guardandoRef.current) return { error: "Ya se está guardando." };
    guardandoRef.current = true;
    setGuardando(true);
    try {
      const res = await reassignShipmentClient(embarque.id, cliente.id, motivo);
      if (!res.ok) return { error: res.error };
      if (res.resultado.outcome !== "reassigned") {
        setPrevia(res.resultado);
        return { error: "Algo cambió y ahora no se puede. Revisa los motivos." };
      }
      toast.success(
        rapido
          ? `Embarque ${embarque.code} asignado a ${res.resultado.newMarkbox}`
          : `Embarque ${embarque.code} pasado a ${res.resultado.newMarkbox}`,
      );
      router.refresh();
      return null;
    } finally {
      guardandoRef.current = false;
      setGuardando(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "var(--scrim)",
        backdropFilter: "var(--scrim-blur)",
        display: "grid",
        placeItems: "center",
        zIndex: 50,
        padding: 16,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !cargando) cerrar();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reasignar-titulo"
        tabIndex={-1}
        style={{
          background: "var(--bg-surface)",
          borderRadius: 10,
          border: "1px solid var(--border)",
          padding: 24,
          width: "100%",
          maxWidth: 520,
          maxHeight: "calc(100vh - 32px)",
          overflowY: "auto",
          boxShadow: "var(--shadow-lg)",
          display: "grid",
          gap: "var(--s-4)",
        }}
      >
        <div>
          <h2 id="reasignar-titulo" className="studio-display" style={{ fontSize: 18, margin: 0 }}>
            {verbo}
          </h2>
          <p style={{ font: "400 13px/1.5 var(--f-sans)", color: "var(--ink-soft)", margin: "6px 0 0" }}>
            {sinCliente ? (
              <>
                El embarque <strong style={{ fontFamily: "var(--f-mono)" }}>{embarque.code}</strong> está en
                DTD-0000. Elige su dueño y guarda: se mueven con él sus recepciones, su consolidación, sus
                documentos y sus avisos pendientes.
              </>
            ) : (
              <>
                El embarque <strong style={{ fontFamily: "var(--f-mono)" }}>{embarque.code}</strong> conserva su
                código. Se mueven con él sus recepciones del Almacén CN, su factura en borrador, su
                consolidación, sus documentos y sus avisos pendientes.
              </>
            )}
          </p>
        </div>

        {enAlta ? (
          <div style={{ display: "grid", gap: "var(--s-3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--s-2)", flexWrap: "wrap" }}>
              <div className="studio-eyebrow">Cliente nuevo</div>
              <span style={{ font: "500 11.5px/1.4 var(--f-sans)", color: "var(--ink-soft)" }}>
                Shipping Mark automático
              </span>
            </div>

            <div>
              <span className="studio-label" id="reasignar-nuevo-tipo">
                Tipo de cliente
              </span>
              <div
                role="group"
                aria-labelledby="reasignar-nuevo-tipo"
                style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 4 }}
              >
                {DOC_KIND_OPTIONS.map((opt) => {
                  const active = altaDocKind === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setAltaDocKind(opt.value);
                        setAltaError(null);
                        setAltaFieldErrors((fe) => ({ ...fe, rif: undefined }));
                      }}
                      disabled={altaOcupada}
                      className="studio-btn studio-btn-sm"
                      style={{
                        justifyContent: "center",
                        border: `1px solid ${active ? "var(--ink)" : "var(--border)"}`,
                        background: active ? "color-mix(in srgb, var(--ink) 8%, transparent)" : "var(--bg-surface)",
                        color: active ? "var(--ink)" : "var(--ink-soft)",
                        fontWeight: active ? 700 : 500,
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="studio-label" htmlFor="reasignar-nuevo-nombre">
                {altaDocKind === "empresa" ? "Razón social" : "Nombre"}{" "}
                <span style={{ color: "var(--ink-soft)" }}>*</span>
              </label>
              <input
                id="reasignar-nuevo-nombre"
                name="nombre-cliente-nuevo"
                type="text"
                className="studio-input"
                value={altaNombre}
                onChange={(e) => {
                  setAltaNombre(e.target.value);
                  setAltaError(null);
                  setAltaFieldErrors((fe) => ({ ...fe, name: undefined }));
                }}
                disabled={altaOcupada}
                required
                autoComplete="off"
                placeholder={altaDocKind === "empresa" ? "Inversiones Demo, C.A." : "Juan Pérez"}
                aria-invalid={altaFieldErrors.name ? true : undefined}
                aria-describedby={altaFieldErrors.name ? "reasignar-nuevo-nombre-error" : undefined}
              />
              {altaFieldErrors.name && (
                <p id="reasignar-nuevo-nombre-error" style={ESTILO_ERROR_CAMPO}>
                  {altaFieldErrors.name}
                </p>
              )}
            </div>

            <div>
              <label className="studio-label" htmlFor="reasignar-nuevo-doc">
                {altaDocKind === "empresa" ? "RIF" : "Cédula"}{" "}
                <span style={{ color: "var(--ink-soft)", fontWeight: 500 }}>(opcional)</span>
              </label>
              <input
                id="reasignar-nuevo-doc"
                name="documento-cliente-nuevo"
                type="text"
                className="studio-input studio-input-mono"
                value={altaDoc}
                onChange={(e) => {
                  setAltaDoc(e.target.value);
                  setAltaError(null);
                  setAltaFieldErrors((fe) => ({ ...fe, rif: undefined }));
                }}
                disabled={altaOcupada}
                autoComplete="off"
                placeholder={altaDocKind === "empresa" ? "J-12345678-9" : "V-12345678"}
                aria-invalid={altaFieldErrors.rif ? true : undefined}
                aria-describedby={
                  altaFieldErrors.rif ? "reasignar-nuevo-doc-error" : "reasignar-nuevo-doc-ayuda"
                }
              />
              {altaFieldErrors.rif && (
                <p id="reasignar-nuevo-doc-error" style={ESTILO_ERROR_CAMPO}>
                  {altaFieldErrors.rif}
                </p>
              )}
              {!altaFieldErrors.rif && (
                <p
                  id="reasignar-nuevo-doc-ayuda"
                  style={{ font: "500 11px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: "4px 0 0" }}
                >
                  {altaDocKind === "empresa"
                    ? "Formato: J-12345678-9 (RIF jurídico o gubernamental)."
                    : "Formato: V-12345678 (cédula V o E) o P-A1234567 (pasaporte)."}
                </p>
              )}
            </div>

            <p style={{ font: "500 11.5px/1.45 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
              Se crea sin acceso al Portal; podrás completar sus datos e invitarlo después desde su ficha.
            </p>

            {altaError && !altaFieldErrors.name && !altaFieldErrors.rif && (
              <Aviso id="reasignar-alta-error" tono="error" compacto>
                {altaError}
              </Aviso>
            )}
          </div>
        ) : (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--s-2)", flexWrap: "wrap", marginBottom: 4 }}>
              <label className="studio-label" htmlFor="reasignar-cliente" style={{ margin: 0 }}>
                Cliente nuevo
              </label>
              {puedeCrearCliente && (
                <button
                  type="button"
                  className="studio-btn studio-btn-ghost studio-btn-xs"
                  onClick={abrirAlta}
                  disabled={noDisponible || cargando || guardando}
                >
                  + Crear cliente nuevo
                </button>
              )}
            </div>
            <ClientCombobox
              key={embarque.id}
              id="reasignar-cliente"
              value={query}
              onManualChange={(text) => {
                setQuery(text);
                setCliente(null);
                setPrevia(null);
                setError(null);
              }}
              onSelect={elegir}
              disabled={noDisponible}
            />
          </div>
        )}

        <p
          role="status"
          aria-live="polite"
          style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", margin: 0 }}
        >
          {anuncio}
        </p>

        {yaTieneDueno && previa && (
          <Aviso tono="atencion" compacto>
            {embarque.code} ya tiene cliente ({previa.oldMarkbox}). Pasarlo a otro pide el motivo escrito.
          </Aviso>
        )}

        {cargando && (
          <p role="status" style={{ font: "400 13px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: 0 }}>
            Revisando qué se mueve…
          </p>
        )}

        {error && (
          <Aviso id="reasignar-error" tono={noDisponible ? "info" : "error"} compacto>
            {error}
          </Aviso>
        )}

        {previa && bloqueos.length > 0 && (
          <Aviso tono="atencion" titulo="No se puede pasar todavía">
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {bloqueos.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </Aviso>
        )}

        {previa && previa.outcome === "preview" && (
          <Aviso tono="info" titulo={`Se pasa de ${previa.oldMarkbox ?? "sin Shipping Mark"} a ${previa.newMarkbox}`}>
            {movidos.length > 0 ? <>También se mueven: {movidos.join(", ")}.</> : <>Solo se mueve el embarque.</>}{" "}
            {previa.oldMarkbox ?? "El cliente actual"} dejará de verlo en el Portal y {previa.newMarkbox} lo verá.
          </Aviso>
        )}

        {previa && previa.outcome === "preview" && portal.length > 0 && (
          <p style={{ font: "400 13px/1.5 var(--f-sans)", color: "var(--ink)", margin: 0 }}>
            {previa.newMarkbox} va a ver en el Portal: {portal.join(", ")}. Revisa que nada sea solo del cliente
            actual.
          </p>
        )}

        {previa && previa.outcome === "preview" && avisos.length > 0 && (
          <Aviso tono="atencion" titulo="Antes de facturar" compacto>
            {avisos.join(" ")}
          </Aviso>
        )}

        {previa && previa.outcome === "preview" && rapido && (
          <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
            <legend className="studio-label">Motivo</legend>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s-2)" }}>
              {[...MOTIVOS_ASIGNAR, OTRO].map((m) => (
                <button
                  key={m}
                  type="button"
                  className="studio-chip"
                  aria-pressed={opcion === m}
                  data-activo={opcion === m}
                  onClick={() => setOpcion(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {previa && previa.outcome === "preview" && (!rapido || opcion === OTRO) && (
          <div>
            <label className="studio-label" htmlFor="reasignar-motivo">
              {rapido ? "Otro motivo" : "Motivo"}
            </label>
            <textarea
              id="reasignar-motivo"
              className={`studio-input ${ejemplos.ejemplo}`}
              rows={3}
              maxLength={MAX_MOTIVO}
              value={motivoLibre}
              onChange={(e) => setMotivoLibre(e.target.value)}
              placeholder="Ej.: ajuste de asignación"
              aria-describedby="reasignar-motivo-ayuda"
              style={{ width: "100%", resize: "vertical" }}
            />
            <p
              id="reasignar-motivo-ayuda"
              style={{ font: "400 11px/1.4 var(--f-sans)", color: "var(--ink-soft)", margin: "4px 0 0" }}
            >
              De 4 a {MAX_MOTIVO} caracteres · {motivoLibre.trim().length}/{MAX_MOTIVO}. Queda en la bitácora: no
              escribas datos personales (nombres, cédula, teléfono ni dirección).
            </p>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--s-3)", flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
            <button
              type="button"
              className="studio-btn studio-btn-ghost studio-btn-sm"
              onClick={cerrar}
              disabled={guardando || altaOcupada}
            >
              {sinCliente && idx > 0 ? "Cerrar" : "Cancelar"}
            </button>
            {enAlta && (
              <button
                type="button"
                className="studio-btn studio-btn-ghost studio-btn-sm"
                onClick={volverABuscar}
                disabled={altaOcupada}
              >
                Volver a buscar
              </button>
            )}
          </div>
          <div style={{ display: "flex", gap: "var(--s-2)", flexWrap: "wrap" }}>
            {enAlta ? (
              <ActionButton
                variant="primary"
                size="sm"
                idleLabel="Crear cliente"
                loadingLabel="Creando…"
                successLabel={null}
                aria-describedby={
                  altaError && !altaFieldErrors.name && !altaFieldErrors.rif
                    ? "reasignar-alta-error"
                    : undefined
                }
                onAction={crearCliente}
                onError={setAltaError}
              />
            ) : (
              <>
                <ActionButton
                  variant={siguiente ? "ghost" : "primary"}
                  size="sm"
                  idleLabel={rapido || (sinCliente && !previa) ? "Guardar" : previa ? `Pasar a ${previa.newMarkbox}` : "Pasar"}
                  loadingLabel={rapido ? "Guardando…" : "Pasando…"}
                  successLabel={null}
                  disabled={!listo}
                  aria-describedby={descripcion}
                  onAction={async () => {
                    const fallo = await guardar();
                    if (fallo) return fallo;
                    onClose();
                  }}
                  onError={setError}
                />
                {siguiente && (
                  <ActionButton
                    variant="primary"
                    size="sm"
                    idleLabel="Guardar y siguiente"
                    loadingLabel="Guardando…"
                    successLabel={null}
                    disabled={!listo}
                    aria-describedby={descripcion}
                    onAction={async () => {
                      const fallo = await guardar();
                      if (fallo) return fallo;
                      limpiarCliente();
                      setAnuncio(`Guardado. Ahora: embarque ${siguiente.code}.`);
                      setIdx((i) => i + 1);
                    }}
                    onError={setError}
                  />
                )}
              </>
            )}
          </div>
        </div>
        {sinCliente && cola.length > 1 && !yaTieneDueno && (
          <p className="studio-ficha-embarque-carga-nota" style={{ margin: 0 }}>
            {cola[idx + 1]
              ? `Sigue ${cola[idx + 1].code} · quedan ${cola.length - idx - 1} sin cliente después de este.`
              : "Es el último sin cliente de la lista."}
          </p>
        )}
        {!enAlta && razon && (
          <p id="reasignar-final-razon" className="studio-ficha-embarque-carga-nota">{razon}</p>
        )}
      </div>
    </div>
  );
}
