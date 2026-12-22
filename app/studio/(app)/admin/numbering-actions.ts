"use server";

/**
 * Server actions de "Numeración & legal" (SDD-0122, SDD-0728, SDD-0733, admin
 * only).
 *
 * Cubre lo editable: leyendas legales del pie del documento (texto de pie +
 * T&C) y sigla/relleno del correlativo de cada tipo de documento implementado.
 * El guardado usa la RPC admin-only `update_document_numbering_settings`, que
 * revalida admin activo del tenant y audita atómicamente el cambio.
 */

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/db/server";
import { executeD1Operation } from "@/lib/studio/audit/d1-access-config-adapters";
import { validateDocumentNumberingInput } from "@/lib/studio/document-numbering";
import { getStudioAccess, moduleEditDenial } from "@/lib/studio/rbac-guard";
import {
  validateLegalLegendsInput,
  type NumberingActionState,
} from "@/lib/studio/numbering-types";

export async function updateLegalLegendsAction(
  _prev: NumberingActionState,
  formData: FormData,
): Promise<NumberingActionState> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "admin");
  if (denial) return { error: denial };

  const { input, error } = validateLegalLegendsInput(formData);
  if (error) return { error };

  try {
    await executeD1Operation(supabase, {
      operationType: "numbering.legal_legend_update",
      input: {
        footer: input!.footer,
        terms: input!.terms,
      },
    });
  } catch {
    return { error: "No se pudo guardar la configuración legal." };
  }

  revalidatePath("/studio/admin");
  return { ok: true };
}

/**
 * Guarda sigla (prefijo) y relleno de un tipo de documento. Conserva el nombre
 * exportado de SDD-0728; el tipo viaja en `docType` (default `invoice`).
 */
export async function updateInvoiceNumberingAction(
  _prev: NumberingActionState,
  formData: FormData,
): Promise<NumberingActionState> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "admin");
  if (denial) return { error: denial };

  const { input, error } = validateDocumentNumberingInput(formData);
  if (error) return { error };

  // El tenant sale de la membresía activa de la sesión (la misma que usa el
  // gate); la RPC vuelve a validar que auth.uid() sea admin activo de ese
  // tenant, así un usuario multi-tenant no puede editar uno ajeno.
  const access = await getStudioAccess(supabase);
  if (access.role !== "admin" || !access.tenantId) {
    return { error: "No se pudo resolver el tenant del usuario." };
  }

  const { error: rpcError } = await supabase.rpc("update_document_numbering_settings", {
    p_tenant_id: access.tenantId,
    p_doc_type: input!.docType,
    p_prefix: input!.prefix,
    p_padding: input!.padding,
  });
  if (rpcError) {
    return {
      error:
        "No se pudo guardar la numeración del documento. Si la actualización del sistema está pendiente, intenta cuando termine.",
    };
  }

  revalidatePath("/studio/admin");
  return { ok: true };
}
