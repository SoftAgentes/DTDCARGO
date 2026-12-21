"use server";

/**
 * Server actions de "Numeración & legal" (SDD-0122, SDD-0727, admin only).
 *
 * Cubre lo editable: las leyendas legales del pie del documento (texto de pie
 * + T&C) y el prefijo/relleno del correlativo de la nota de entrega. El
 * correlativo de notas de entrega usa una RPC admin-only con auditoría atómica;
 * los demás formatos siguen fijos por diseño.
 */

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/db/server";
import { executeD1Operation } from "@/lib/studio/audit/d1-access-config-adapters";
import { validateInvoiceNumberingInput } from "@/lib/studio/invoice-numbering";
import { moduleEditDenial } from "@/lib/studio/rbac-guard";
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

export async function updateInvoiceNumberingAction(
  _prev: NumberingActionState,
  formData: FormData,
): Promise<NumberingActionState> {
  const supabase = await createClient();
  const denial = await moduleEditDenial(supabase, "admin");
  if (denial) return { error: denial };

  const { input, error } = validateInvoiceNumberingInput(formData);
  if (error) return { error };

  const { error: rpcError } = await supabase.rpc("update_invoice_numbering_settings", {
    p_prefix: input!.prefix,
    p_padding: input!.padding,
  });
  if (rpcError) {
    return { error: "No se pudo guardar la numeración de notas de entrega." };
  }

  revalidatePath("/studio/admin");
  return { ok: true };
}
