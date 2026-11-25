"use client";

import styles from "./PanelesProveedor.module.css";

/**
 * Drawer de alta/edición de proveedor CN (suppliers_cn) desde el Studio
 * (2026-07-12 — revierte el "cero writes" de SDD-0057 Slice C, pedido
 * explícito del founder).
 *
 * Alta: el operador ELIGE el cliente dueño (ClientCombobox) y, a medida que
 * escribe el nombre, ve los proveedores QUE YA TIENE ESE CLIENTE (barra de
 * búsqueda anti-duplicado) — puede usar uno existente en vez de crear otro.
 * Edición: el cliente queda fijo (no se reasigna un proveedor de dueño).
 */

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/app/studio/_components/ui/ToastProvider";
import { Aviso } from "@/app/studio/_components/ui/Aviso";
import { ConfirmDialog } from "@/app/studio/_components/ui/ConfirmDialog";
import {
  DrawerShell,
  DrawerFooter,
} from "@/app/studio/_components/ui/drawer/DrawerShell";
import { ClientCombobox } from "@/app/studio/_components/ui/ClientCombobox";
import type { ClientSearchHit } from "@/lib/studio/client-search-action";
import {
  createStudioSupplierAction,
  updateStudioSupplierAction,
  type StudioSupplierActionState,
} from "../actions";
import type { SupplierRow } from "./ProveedoresClient";

export function SupplierDrawer({
  supplier,
  allSuppliers,
  onClose,
}: {
  /** Presente = editar; ausente = alta nueva. */
  supplier?: SupplierRow;
  /** Todos los proveedores del tenant ya cargados (para la búsqueda anti-duplicado). */
  allSuppliers: SupplierRow[];
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const editing = !!supplier;

  const [clientMarkbox, setClientMarkbox] = useState(
    supplier?.client_markbox ?? "",
  );
  const [clientLabel, setClientLabel] = useState(
    supplier?.client_markbox ?? "",
  );
  const [name, setName] = useState(supplier?.name ?? "");
  const [city, setCity] = useState(supplier?.city ?? "");
  const [wechat, setWechat] = useState(supplier?.wechat ?? "");
  const [contact, setContact] = useState(supplier?.contact ?? "");
  const [notes, setNotes] = useState(supplier?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<StudioSupplierActionState["fieldErrors"]>({});
  const [uncertain, setUncertain] = useState(false);
  const uncertainRef = useRef(false);
  const [attemptClient, setAttemptClient] = useState(clientMarkbox);
  const [reviewSource, setReviewSource] = useState<SupplierRow[] | null>(null);
  const [confirmRetry, setConfirmRetry] = useState(false);
  const refreshedList = reviewSource !== null && allSuppliers !== reviewSource;
  const closed = useRef(false);
  const submitting = useRef(false);
  const lastField = useRef<HTMLElement | null>(null);
  // Los controles son de estado, sin name: comparar lo que se guardaría,
  // no FormData ni el texto transitorio de búsqueda del cliente.
  const draft = JSON.stringify([clientMarkbox, name.trim(), city.trim(), wechat.trim(), contact.trim(), notes.trim()]);
  const [initialDraft] = useState(draft);
  const finish = () => {
    if (closed.current) return;
    closed.current = true;
    onClose();
  };
  const requestClose = () => {
    if (submitting.current || closed.current) return;
    if (draft !== initialDraft) setConfirming(true);
    else finish();
  };
  const keepEditing = () => {
    setConfirming(false);
    // Tras desmontar ConfirmDialog y su restauración de foco, volver al campo.
    requestAnimationFrame(() => {
      if (lastField.current?.isConnected) lastField.current.focus();
    });
  };

  // Proveedores que YA tiene este cliente (dedup mientras se escribe el nombre).
  const similar = useMemo(() => {
    if (editing || !clientMarkbox || name.trim().length < 2) return [];
    const q = name.trim().toLowerCase();
    return allSuppliers
      .filter(
        (s) =>
          s.client_markbox === clientMarkbox &&
          s.name.toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [allSuppliers, clientMarkbox, name, editing]);

  const canSubmit = name.trim().length > 0 && (editing || clientMarkbox !== "");
  const markUncertain = () => {
    uncertainRef.current = true;
    setUncertain(true);
    setReviewSource(null);
    setError("No recibimos una confirmación del guardado. Puede haberse aplicado. Tus cambios se conservaron; revisa la lista actualizada antes de decidir otro intento.");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || submitting.current || closed.current || uncertainRef.current) return;
    submitting.current = true;
    setAttemptClient(clientMarkbox);
    setError(null);
    setFieldErrors({});
    setPending(true);

    const payload = {
      name: name.trim(),
      city: city.trim() || null,
      wechat: wechat.trim() || null,
      contact: contact.trim() || null,
      notes: notes.trim() || null,
    };

    let r: StudioSupplierActionState;
    try {
      r = editing
        ? await updateStudioSupplierAction(supplier!.id, payload)
        : await createStudioSupplierAction({ clientMarkbox, ...payload });

    } catch {
      markUncertain();
      return;
    } finally {
      submitting.current = false;
      setPending(false);
    }
    if (r.resultado === "incierto") {
      markUncertain();
      return;
    }
    if (r.error || Object.values(r.fieldErrors ?? {}).some(Boolean)) {
      setError(r.error ?? "Revisa los campos indicados. Tus cambios se conservaron.");
      setFieldErrors(r.fieldErrors ?? {});
      return;
    }
    if (r.ok !== true) {
      markUncertain();
      return;
    }
    toast.success(editing ? "Proveedor actualizado" : "Proveedor creado");
    finish();
    router.refresh();
  };

  return (
    <DrawerShell
      title={editing ? `#${supplier!.supplier_seq} · ${supplier!.name}` : "Nuevo proveedor"}
      subtitle={
        editing
          ? `Cliente ${supplier!.client_markbox}`
          : "A nombre de un cliente — igual que si lo registrara desde su portal"
      }
      onClose={requestClose}
      pending={pending}
      tamano="sm"
    >
      <form className={styles.formulario}
        id="studio-supplier-form"
        onSubmit={handleSubmit}
        onFocusCapture={(e) => {
          if (e.target instanceof HTMLElement && e.target.matches("input, textarea")) lastField.current = e.target;
        }}
        style={{
          flex: 1,
          overflow: "auto",
          padding: "20px 22px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {error && (
          <Aviso tono="error" compacto>
            {error}
          </Aviso>
        )}
        {Object.values(fieldErrors ?? {}).some(Boolean) && (
          <ul aria-label="Campos por corregir" style={{ margin: 0 }}>
            {Object.entries(fieldErrors ?? {}).map(([field, message]) => message && (
              <li key={field} id={`ssd-${field}-error`}>{message}</li>
            ))}
          </ul>
        )}
        {uncertain && (
          <section aria-label="Revisar resultado del guardado">
            <button type="button" className="studio-btn studio-btn-ghost" onClick={() => {
              setReviewSource(allSuppliers);
              router.refresh();
            }}>Actualizar lista de proveedores</button>
            {reviewSource !== null && <>
              <p role="status">{refreshedList
                ? `Lista actualizada recibida para el cliente ${attemptClient}. Compara los datos; un nombre igual no confirma el resultado de este intento.`
                : "Se solicitó actualizar la lista. Otro intento sigue bloqueado hasta recibirla."}</p>
              {refreshedList && <>
                <ul aria-label="Proveedores del cliente del intento">
                  {allSuppliers.filter(s => s.client_markbox === attemptClient).map(s => (
                    <li key={s.id}>#{s.supplier_seq} · {s.name}{s.city ? ` · ${s.city}` : ""}{s.wechat ? ` · ${s.wechat}` : ""}{s.contact ? ` · ${s.contact}` : ""}{s.notes ? ` · ${s.notes}` : ""}</li>
                  ))}
                </ul>
                {allSuppliers.every(s => s.client_markbox !== attemptClient) && <p>No hay proveedores en esta lista para ese cliente.</p>}
                <button type="button" className="studio-btn studio-btn-ghost" onClick={() => setConfirmRetry(true)}>Revisé la lista; decidir otro intento</button>
              </>}
            </>}
            <p>Puedes seguir editando o cerrar este borrador sin repetir el guardado.</p>
          </section>
        )}

        {!editing && (
          <div>
            <label className="studio-label" htmlFor="ssd-client">
              Cliente dueño del proveedor
            </label>
            <ClientCombobox
              id="ssd-client"
              value={clientLabel}
              onManualChange={(text) => {
                setClientLabel(text);
                setClientMarkbox("");
              }}
              onSelect={(hit: ClientSearchHit) => {
                setClientLabel(`${hit.markbox} · ${hit.name}`);
                setClientMarkbox(hit.markbox);
              }}
              placeholder="Cédula, nombre o Shipping Mark del cliente…"
              required
            />
            {clientLabel && !clientMarkbox && (
              <p
                style={{
                  font: "500 11px/1.4 var(--f-sans)",
                  color: "var(--danger)",
                  margin: "5px 0 0",
                }}
              >
                Elige un cliente de la lista — el proveedor necesita un dueño real.
              </p>
            )}
          </div>
        )}

        <div>
          <label className="studio-label" htmlFor="ssd-name">
            Nombre del proveedor
          </label>
          <input
            id="ssd-name"
            type="text"
            className="studio-input"
            placeholder="Ej. Guangzhou Textile Co"
            value={name}
            aria-invalid={!!fieldErrors?.name}
            aria-describedby={fieldErrors?.name ? "ssd-name-error" : undefined}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        {similar.length > 0 && <ProveedoresParecidos similar={similar} />}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))", gap: 10 }}>
          <div>
            <label className="studio-label" htmlFor="ssd-city">
              Ciudad <span style={{ color: "var(--ink-soft)" }}>(opcional)</span>
            </label>
            <input
              id="ssd-city"
              type="text"
              className="studio-input"
              placeholder="Ej. Yiwu"
              value={city}
              aria-invalid={!!fieldErrors?.city}
              aria-describedby={fieldErrors?.city ? "ssd-city-error" : undefined}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
          <div>
            <label className="studio-label" htmlFor="ssd-wechat">
              WeChat <span style={{ color: "var(--ink-soft)" }}>(opcional)</span>
            </label>
            <input
              id="ssd-wechat"
              type="text"
              className="studio-input"
              placeholder="WeChat ID o número"
              value={wechat}
              aria-invalid={!!fieldErrors?.wechat}
              aria-describedby={fieldErrors?.wechat ? "ssd-wechat-error" : undefined}
              onChange={(e) => setWechat(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="studio-label" htmlFor="ssd-contact">
            Otro contacto{" "}
            <span style={{ color: "var(--ink-soft)" }}>
              (teléfono, Alibaba, email — opcional)
            </span>
          </label>
          <input
            id="ssd-contact"
            type="text"
            className="studio-input"
            value={contact}
            aria-invalid={!!fieldErrors?.contact}
            aria-describedby={fieldErrors?.contact ? "ssd-contact-error" : undefined}
            onChange={(e) => setContact(e.target.value)}
          />
        </div>

        <div>
          <label className="studio-label" htmlFor="ssd-notes">
            Notas internas{" "}
            <span style={{ color: "var(--ink-soft)" }}>(opcional)</span>
          </label>
          <textarea
            id="ssd-notes"
            className="studio-input"
            rows={2}
            style={{ resize: "vertical", height: "auto", paddingTop: 8 }}
            value={notes}
            aria-invalid={!!fieldErrors?.notes}
            aria-describedby={fieldErrors?.notes ? "ssd-notes-error" : undefined}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </form>

      <DrawerFooter
        formId="studio-supplier-form"
        onClose={requestClose}
        isPending={pending}
        canSubmit={canSubmit && !uncertain}
        submitLabel={editing ? "Guardar cambios" : "Crear proveedor"}
        pendingLabel="Guardando…"
      />
      <ConfirmDialog
        open={confirmRetry}
        danger
        initialFocus="safe"
        title="Decidir otro intento"
        message={editing
          ? "El guardado anterior puede haberse aplicado. Revisa los datos antes de repetir. Habilita otro intento solo si comprobaste que hace falta; no se enviará automáticamente."
          : "El guardado anterior puede haberse aplicado. Aunque hayas revisado la lista, repetir puede crear un duplicado. Habilita otro intento solo si comprobaste que hace falta; no se enviará automáticamente."}
        confirmLabel="Habilitar otro intento"
        cancelLabel="Mantener bloqueado"
        onCancel={() => setConfirmRetry(false)}
        onConfirm={() => {
          uncertainRef.current = false;
          setUncertain(false);
          setReviewSource(null);
          setConfirmRetry(false);
          setError(null);
        }}
      />
      <ConfirmDialog
        open={confirming}
        danger
        initialFocus="safe"
        title="Descartar cambios sin guardar"
        message="Tienes cambios sin guardar. Si descartas, se perderán."
        confirmLabel="Descartar cambios"
        cancelLabel="Seguir editando"
        pending={pending}
        onCancel={keepEditing}
        onConfirm={() => { setConfirming(false); finish(); }}
      />
    </DrawerShell>
  );
}

/**
 * Proveedores que ya tiene el cliente, mientras se escribe el nombre.
 * La franja lleva solo el título fijo: es región viva (`role="status"`) y la
 * lista cambia con cada tecla. La lista va fuera, como texto, para que el
 * lector no la relea entera en cada pulsación (revisión de la #547).
 */
export function ProveedoresParecidos({
  similar,
}: {
  similar: Pick<SupplierRow, "id" | "supplier_seq" | "name" | "wechat">[];
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--s-2)" }}>
      <Aviso tono="atencion" compacto>
        Este cliente ya tiene proveedores parecidos — revisa antes de crear
        otro:
      </Aviso>
      <ul
        style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 4 }}
      >
        {similar.map((s) => (
          <li
            key={s.id}
            style={{
              font: "500 12px/1.3 var(--f-sans)",
              color: "var(--ink-soft)",
            }}
          >
            #{s.supplier_seq} · {s.name}
            {s.wechat ? ` · WeChat ${s.wechat}` : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}
