"use client";

/**
 * FeriadoDrawer — agregar un feriado al calendario (SDD-0103 · Slice C).
 * Form HTML5 (form="id" + submit en el footer, sin requestSubmit). Solo alta:
 * los feriados se borran (soft-delete) desde la lista, no se editan en línea.
 */

import { useActionState, useEffect } from "react";
import {
  DrawerShell,
  DrawerFooter,
} from "@/app/studio/_components/ui/drawer/DrawerShell";
import { HOLIDAY_SCOPE_OPTIONS } from "@/lib/studio/nomina/attendance-types";
import type { NominaActionState } from "@/lib/studio/nomina/employee-types";
import { createHolidayAction } from "../actions";
import { Field, Row, ErrorBox } from "./form-bits";
import { submitKeepingDraft } from "@/lib/shared/submit-keeping-draft";
import { DateField } from "@/app/studio/_components/ui/DateField";
import { useNominaDraftGuard } from "./useNominaDraftGuard";

const FORM_ID = "feriado-form";
const initial: NominaActionState = {};

export function FeriadoDrawer({ onClose }: { onClose: () => void }) {
  const [state, formAction, isPending] = useActionState(createHolidayAction, initial);
  const draft = useNominaDraftGuard(onClose, isPending);

  useEffect(() => {
    if (state.ok) draft.finish();
  }, [state.ok, draft.finish]);

  return (
    <DrawerShell
      title="Nuevo feriado"
      subtitle="Nacional VE o propio de la empresa"
      onClose={draft.requestClose}
      pending={isPending}
      width={520}
    >
      <form
        ref={draft.formRef}
        id={FORM_ID}
        onSubmit={submitKeepingDraft(formAction, isPending)}
        style={{
          flex: 1,
          overflow: "auto",
          padding: "20px 22px",
          display: "flex",
          flexDirection: "column",
          gap: "var(--s-4)",
        }}
      >
        <Field label="Nombre del feriado" error={state.fieldErrors?.label} required>
          <input
            name="label"
            type="text"
            className="studio-input"
            maxLength={120}
            placeholder="Día del Trabajador"
            required
          />
        </Field>

        <Row>
          <Field label="Fecha" error={state.fieldErrors?.holiday_date} required>
            <DateField name="holiday_date" required />
          </Field>
          <Field label="Alcance" error={state.fieldErrors?.scope}>
            <select name="scope" className="studio-input" defaultValue="nacional">
              {HOLIDAY_SCOPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
        </Row>

        {state.error && <ErrorBox>{state.error}</ErrorBox>}
      </form>

      <DrawerFooter
        formId={FORM_ID}
        onClose={draft.requestClose}
        isPending={isPending}
        canSubmit
        submitLabel="Agregar feriado"
      />
      {draft.dialog}
    </DrawerShell>
  );
}
