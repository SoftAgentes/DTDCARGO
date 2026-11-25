"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/app/studio/_components/ui/ConfirmDialog";

/** Piloto F11: incluye el texto visible de DateField, no solo su ISO oculto. */
function snapshot(form: HTMLFormElement) {
  return JSON.stringify(Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    'input:not([type="hidden"]):not([type="submit"]):not([type="button"]), textarea, select[name]',
  )).map(control => [
    control.name || control.id,
    control instanceof HTMLInputElement && (control.type === "checkbox" || control.type === "radio")
      ? control.checked
      // Los campos de texto de estos dos formularios se normalizan con trim en el servidor.
      // La fecha visible no tiene name y conserva incluso la entrada incompleta.
      : control.name ? control.value.trim() : control.value,
  ]));
}

/** Solo estos dos formularios; sin listeners globales ni almacenamiento de borradores. */
export function useNominaDraftGuard(onClose: () => void, pending: boolean) {
  const formRef = useRef<HTMLFormElement>(null);
  const initial = useRef<string | null>(null);
  const closed = useRef(false);
  const [confirming, setConfirming] = useState(false);
  useLayoutEffect(() => {
    if (initial.current === null && formRef.current) initial.current = snapshot(formRef.current);
  }, []);

  const finish = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    onClose();
  }, [onClose]);
  const requestClose = () => {
    if (pending || closed.current) return;
    if (formRef.current && snapshot(formRef.current) !== initial.current) setConfirming(true);
    else finish();
  };
  const dialog = <ConfirmDialog
    open={confirming}
    danger
    initialFocus="safe"
    title="Descartar cambios sin guardar"
    message="Tienes cambios sin guardar. Si descartas, se perderán."
    confirmLabel="Descartar cambios"
    cancelLabel="Seguir editando"
    pending={pending}
    onCancel={() => setConfirming(false)}
    onConfirm={() => { setConfirming(false); finish(); }}
  />;
  return { formRef, requestClose, finish, dialog };
}
