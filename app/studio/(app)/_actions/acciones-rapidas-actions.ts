"use server";

/**
 * Preferencias del menú de acciones rápidas (SDD-0735, fase 1).
 *
 * Se escriben en `user_metadata.studio_shortcuts` de la propia persona con
 * `auth.updateUser({ data })`: GoTrue mezcla las claves de `data`, así que las
 * demás claves del metadata no se tocan. Sin migración y sin tabla nueva.
 *
 * `user_metadata` lo puede escribir la propia persona, así que aquí sólo van
 * preferencias de pantalla (ids del catálogo). Nada del sistema decide acceso
 * con esta clave: el menú se filtra siempre en el servidor con el rol real,
 * overrides, grants, scope y feature flags.
 *
 * La validación es estricta contra el catálogo: cualquier id desconocido o
 * duplicado, o una forma inválida, se rechaza sin escribir. Los campos de más
 * se descartan y sólo se guardan `acciones` y `favoritos`; no hay impacto de
 * seguridad porque esta clave no decide acceso.
 */

import { createClient } from "@/lib/db/server";
import {
  ACCIONES_RAPIDAS_METADATA_KEY,
  validarPreferenciasAccionesRapidas,
  type PreferenciasAccionesRapidas,
} from "@/lib/studio/acciones-rapidas/preferencias";

export type GuardarAccionesRapidasResultado = { ok: true } | { error: string };

export async function guardarAccionesRapidasAction(
  entrada: PreferenciasAccionesRapidas,
): Promise<GuardarAccionesRapidasResultado> {
  const valor = validarPreferenciasAccionesRapidas(entrada);
  if (!valor) return { error: "Las acciones rápidas no son válidas." };

  const supabase = await createClient();
  const { data: userResp } = await supabase.auth.getUser();
  if (!userResp.user) return { error: "Inicia sesión primero." };

  const { error } = await supabase.auth.updateUser({
    data: { [ACCIONES_RAPIDAS_METADATA_KEY]: valor },
  });
  if (error) return { error: "No se pudo guardar en tu usuario." };
  return { ok: true };
}
