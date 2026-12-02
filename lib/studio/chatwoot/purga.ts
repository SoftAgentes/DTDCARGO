import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { ChatwootConfig } from "./config";
import { borrarUsuario, listarMiembrosCuenta } from "./platform-api";

/**
 * Purga por plazo de la Bandeja (SDD-0585, paso 2.7), en el cron
 * `chatwoot-reintentos`, con el patrón de E10 (`purgarEnrutamientoChatwoot`).
 * Plazos: propuesta del Director del 2026-10-30, sin objeción de Sam.
 *
 *  - `purgarBandejaChatwoot`: eventos del webhook «procesado» y «descartado» de
 *    más de 90 días, y conversaciones sin actividad en 12 meses (0508,
 *    `chatwoot_purgar_bandeja`).
 *  - `purgarBajasVencidas`: borra de Chatwoot el usuario de un agente dado de
 *    baja hace más de 12 meses (0508, `chatwoot_bajas_vencidas`). Candados: nunca
 *    el usuario de servicio, nunca uno que esté en la cuenta o tenga un vínculo
 *    (alguien lo volvió a dar de alta). Sin la lista de la cuenta no se borra nadie.
 *
 * Sin la 0508 las dos responden `omitido`. Nunca lanzan. Los logs llevan códigos.
 */

const FUNCION_AUSENTE = new Set(["PGRST202", "42883", "PGRST205", "42P01"]);

export type ResultadoPurgaBandeja = { eventos: number; conversaciones: number } | { omitido: true };

export async function purgarBandejaChatwoot(admin: SupabaseClient): Promise<ResultadoPurgaBandeja> {
  const { data, error } = await admin.rpc("chatwoot_purgar_bandeja");
  if (error) {
    if (!FUNCION_AUSENTE.has(error.code ?? "")) console.warn(`[chatwoot-purga] bandeja: ${error.code ?? "sin código"}`);
    return { omitido: true };
  }
  const fila = (Array.isArray(data) ? data[0] : data) as { eventos?: unknown; conversaciones?: unknown } | null;
  return { eventos: Number(fila?.eventos ?? 0), conversaciones: Number(fila?.conversaciones ?? 0) };
}

export type ResultadoPurgaBajas =
  | { borrados: number; conservados: number; ajenos: number; fallidos: number }
  | { omitido: true };

export async function purgarBajasVencidas(
  admin: SupabaseClient,
  cfg: ChatwootConfig | null,
  servicioId: number | null,
): Promise<ResultadoPurgaBajas> {
  if (!cfg) return { omitido: true };
  const { data, error } = await admin.rpc("chatwoot_bajas_vencidas");
  if (error) {
    if (!FUNCION_AUSENTE.has(error.code ?? "")) console.warn(`[chatwoot-purga] bajas: ${error.code ?? "sin código"}`);
    return { omitido: true };
  }
  const vencidas = ((data ?? []) as { tenant_id: string; chatwoot_user_id: number }[]).filter(
    (v) => Number.isInteger(v.chatwoot_user_id) && v.chatwoot_user_id > 0,
  );
  const resultado = { borrados: 0, conservados: 0, ajenos: 0, fallidos: 0 };
  if (vencidas.length === 0) return resultado;

  const cuenta = await listarMiembrosCuenta(cfg);
  const ids = vencidas.map((v) => v.chatwoot_user_id);
  const { data: vinculos, error: errorVinculos } = await admin
    .from("chatwoot_agent_links")
    .select("chatwoot_user_id")
    .in("chatwoot_user_id", ids);
  if (!cuenta.ok || errorVinculos) {
    console.warn(`[chatwoot-purga] bajas sin comprobar: ${cuenta.ok ? (errorVinculos?.code ?? "sin código") : cuenta.error}`);
    resultado.fallidos = vencidas.length;
    return resultado;
  }
  const enCuenta = new Set(cuenta.data.map((m) => m.userId));
  const vinculados = new Set(((vinculos ?? []) as { chatwoot_user_id: number }[]).map((v) => v.chatwoot_user_id));

  for (const v of vencidas) {
    const id = v.chatwoot_user_id;
    if (id === servicioId || enCuenta.has(id) || vinculados.has(id)) {
      // Volvió a la cuenta o a Studio: la baja ya no vale.
      await borrarFila(admin, v.tenant_id, id);
      resultado.conservados += 1;
      continue;
    }
    const r = await borrarUsuario(id, cfg);
    if (!r.ok && r.error === "no_autorizado") {
      // No lo creó la Platform App (vínculo manual a un usuario ajeno): Studio no
      // lo puede borrar. Se borra a mano desde el superadmin (runbook de agentes).
      await borrarFila(admin, v.tenant_id, id);
      resultado.ajenos += 1;
      continue;
    }
    if (!r.ok && r.error !== "no_encontrado") {
      console.warn(`[chatwoot-purga] no se pudo borrar el usuario: ${r.error}`);
      resultado.fallidos += 1;
      continue;
    }
    await borrarFila(admin, v.tenant_id, id);
    resultado.borrados += 1;
  }
  return resultado;
}

/**
 * SDD-0719 §4.3 y §4.9: la conservación de los archivos de los casos y la limpieza del depósito
 * `soporte-adjuntos`, en el mismo cron. Acotada por corrida; cada paso sigue aunque otro falle.
 *
 *   1. `soporte_casos_purgar_vacios` (0576): mensajes de un caso sin texto y sin archivos, a las 24 h.
 *   2. `soporte_adjuntos_vencidos`: los archivos de más de 12 meses. Se borran sus objetos por la API
 *      de Storage y, solo si eso salió bien, `soporte_adjuntos_sellar` les pone `purged_at`. La fila
 *      queda: el portal muestra «Archivo vencido».
 *   3. `soporte_adjuntos_por_barrer`: objetos sin fila y sin cambios en 24 h (`pendientes/`,
 *      `revision/` y huérfanos). Justo antes de borrar, `soporte_adjuntos_siguen_sobrando` vuelve a
 *      aplicar la regla y solo se borra lo que sigue sobrando.
 *
 * Sin la 0576 responde `omitido`. Nunca lanza. En los logs, solo códigos: ni rutas ni nombres.
 */
export const TOPE_VENCIDOS_POR_CORRIDA = 100;
export const TOPE_BARRIDO_POR_CORRIDA = 200;
const DEPOSITO_SOPORTE = "soporte-adjuntos";

export type ResultadoPurgaSoporte =
  | { vacios: number; vencidos: number; barridos: number; fallidos: number }
  | { omitido: true };

export async function purgarSoporteCasos(admin: SupabaseClient): Promise<ResultadoPurgaSoporte> {
  const r = { vacios: 0, vencidos: 0, barridos: 0, fallidos: 0 };

  // 1. Mensajes vacíos.
  const vacios = await admin.rpc("soporte_casos_purgar_vacios", {});
  if (vacios.error) {
    if (FUNCION_AUSENTE.has(vacios.error.code ?? "")) return { omitido: true };
    console.warn(`[soporte-purga] vacios: ${vacios.error.code ?? "sin código"}`);
    r.fallidos += 1;
  } else {
    r.vacios = Number(vacios.data ?? 0);
  }

  // 2. Archivos de más de 12 meses: primero el objeto, después el sello.
  const vencidos = await admin.rpc("soporte_adjuntos_vencidos", { p_limite: TOPE_VENCIDOS_POR_CORRIDA });
  if (vencidos.error) {
    console.warn(`[soporte-purga] vencidos: ${vencidos.error.code ?? "sin código"}`);
    r.fallidos += 1;
  } else {
    const filas = ((vencidos.data ?? []) as { adjunto_id: string; ruta: string }[]).filter((f) => f.adjunto_id && f.ruta);
    if (filas.length > 0) {
      const borrado = await borrarObjetos(admin, filas.map((f) => f.ruta));
      if (!borrado) {
        r.fallidos += 1;
      } else {
        const sello = await admin.rpc("soporte_adjuntos_sellar", { p_ids: filas.map((f) => f.adjunto_id) });
        if (sello.error) {
          console.warn(`[soporte-purga] sellar: ${sello.error.code ?? "sin código"}`);
          r.fallidos += 1;
        } else {
          r.vencidos = Number(sello.data ?? 0);
        }
      }
    }
  }

  // 3. Lo que sobra en el depósito.
  const barrer = await admin.rpc("soporte_adjuntos_por_barrer", { p_limite: TOPE_BARRIDO_POR_CORRIDA });
  if (barrer.error) {
    console.warn(`[soporte-purga] barrer: ${barrer.error.code ?? "sin código"}`);
    r.fallidos += 1;
  } else {
    const listadas = ((barrer.data ?? []) as { ruta: string }[]).map((f) => f.ruta).filter(Boolean);
    if (listadas.length > 0) {
      // Justo antes de borrar se vuelve a preguntar (revisión de la #872): lo que en el medio se movió
      // o se registró ya no sobra.
      const siguen = await admin.rpc("soporte_adjuntos_siguen_sobrando", { p_rutas: listadas });
      if (siguen.error) {
        console.warn(`[soporte-purga] siguen: ${siguen.error.code ?? "sin código"}`);
        r.fallidos += 1;
      } else {
        const rutas = ((siguen.data ?? []) as unknown[]).map((v) => String(v)).filter(Boolean);
        if (rutas.length > 0) {
          if (await borrarObjetos(admin, rutas)) r.barridos = rutas.length;
          else r.fallidos += 1;
        }
      }
    }
  }
  return r;
}

/** Borra objetos del depósito por la API de Storage. Borrar uno que ya no está no es un error. */
async function borrarObjetos(admin: SupabaseClient, rutas: string[]): Promise<boolean> {
  try {
    const { error } = await admin.storage.from(DEPOSITO_SOPORTE).remove(rutas);
    if (error) {
      console.warn(`[soporte-purga] depósito: ${(error as { statusCode?: string }).statusCode ?? error.name ?? "error"}`);
      return false;
    }
    return true;
  } catch (e) {
    console.warn(`[soporte-purga] depósito: ${e instanceof Error ? e.name : "error"}`);
    return false;
  }
}

async function borrarFila(admin: SupabaseClient, tenantId: string, chatwootUserId: number): Promise<void> {
  const { error } = await admin
    .from("chatwoot_agent_bajas")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("chatwoot_user_id", chatwootUserId);
  if (error) console.warn(`[chatwoot-purga] no se pudo borrar la fila de la baja: ${error.code ?? "sin código"}`);
}
