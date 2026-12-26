"use server";

/**
 * Server actions de Reportes Memorizados (SDD-0762).
 *
 * Toda mutación y lectura pasa por el almacén del servidor con la sesión del
 * usuario (RLS) y el `ActorMemoria` resuelto en servidor: sin `puedeVerReportes`
 * o `puedeEditar` vigentes, el almacén rechaza la operación. El cliente nunca
 * envía tenant ni propietario; salen de la sesión.
 *
 * Cada acción lleva además el candado de `rbac-guard.ts` al tope, antes de
 * crear/leer el almacén: `moduleViewDenial` para la lectura y
 * `moduleEditDenial` para las mutaciones (módulo `reports`). La regla de
 * lectura de dinero sigue en `actorMemoriasDeSesion` (fail-closed).
 */

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/db/server";
import { moduleEditDenial, moduleViewDenial } from "@/lib/studio/rbac-guard";
import {
  crearAlmacenServidor,
  type EstadoMemoriasServidor,
  type ResultadoCarpetaServidor,
  type ResultadoEstadoServidor,
  type ResultadoMemoriaServidor,
  type EntradaAcceso,
} from "@/lib/studio/reportes-memorizados/almacen-servidor";
import { crearPuenteSupabase } from "@/lib/studio/reportes-memorizados/almacen-supabase";
import type { CambiosMemoria } from "@/lib/studio/reportes-memorizados/almacen";
import { actorMemoriasDeSesion } from "@/lib/studio/reportes-memorizados/sesion-servidor";
import type { EntradaMemoria } from "@/lib/studio/reportes-memorizados/tipos";

export type ResultadoCargaMemorias =
  | { ok: true; estado: EstadoMemoriasServidor }
  | { ok: false; error: string };

function mensaje(error: unknown, respaldo: string): string {
  return error instanceof Error && error.message ? error.message : respaldo;
}

type ClienteSesion = Awaited<ReturnType<typeof createClient>>;

async function preparar(supabase: ClienteSesion) {
  const actor = await actorMemoriasDeSesion(supabase);
  if (!actor) return null;
  return { actor, almacen: crearAlmacenServidor(crearPuenteSupabase(supabase)) };
}

export async function cargarMemoriasAction(): Promise<ResultadoCargaMemorias> {
  try {
    const supabase = await createClient();
    const denial = await moduleViewDenial(supabase, "reports");
    if (denial) return { ok: false, error: denial };
    const ctx = await preparar(supabase);
    if (!ctx) return { ok: false, error: "Sesión no válida." };
    const estado = await ctx.almacen.cargar(ctx.actor);
    return { ok: true, estado };
  } catch (error) {
    return { ok: false, error: mensaje(error, "No se pudieron cargar los reportes memorizados.") };
  }
}

export async function crearMemoriaAction(entrada: EntradaMemoria): Promise<ResultadoMemoriaServidor> {
  try {
    const supabase = await createClient();
    const denial = await moduleEditDenial(supabase, "reports");
    if (denial) return { ok: false, error: denial };
    const ctx = await preparar(supabase);
    if (!ctx) return { ok: false, error: "Sesión no válida." };
    const resultado = await ctx.almacen.crear(entrada, ctx.actor);
    if (resultado.ok) revalidatePath("/studio/reportes-memorizados");
    return resultado;
  } catch (error) {
    return { ok: false, error: mensaje(error, "No se pudo guardar el reporte memorizado.") };
  }
}

export async function editarMemoriaAction(
  id: string,
  cambios: CambiosMemoria,
): Promise<ResultadoMemoriaServidor> {
  try {
    const supabase = await createClient();
    const denial = await moduleEditDenial(supabase, "reports");
    if (denial) return { ok: false, error: denial };
    const ctx = await preparar(supabase);
    if (!ctx) return { ok: false, error: "Sesión no válida." };
    const resultado = await ctx.almacen.editar(id, cambios, ctx.actor);
    if (resultado.ok) revalidatePath("/studio/reportes-memorizados");
    return resultado;
  } catch (error) {
    return { ok: false, error: mensaje(error, "No se pudo actualizar el reporte memorizado.") };
  }
}

export async function renombrarMemoriaAction(
  id: string,
  nombre: string,
): Promise<ResultadoMemoriaServidor> {
  try {
    const supabase = await createClient();
    const denial = await moduleEditDenial(supabase, "reports");
    if (denial) return { ok: false, error: denial };
    const ctx = await preparar(supabase);
    if (!ctx) return { ok: false, error: "Sesión no válida." };
    const resultado = await ctx.almacen.renombrar(id, nombre, ctx.actor);
    if (resultado.ok) revalidatePath("/studio/reportes-memorizados");
    return resultado;
  } catch (error) {
    return { ok: false, error: mensaje(error, "No se pudo renombrar el reporte memorizado.") };
  }
}

export async function duplicarMemoriaAction(id: string): Promise<ResultadoMemoriaServidor> {
  try {
    const supabase = await createClient();
    const denial = await moduleEditDenial(supabase, "reports");
    if (denial) return { ok: false, error: denial };
    const ctx = await preparar(supabase);
    if (!ctx) return { ok: false, error: "Sesión no válida." };
    const resultado = await ctx.almacen.duplicar(id, ctx.actor);
    if (resultado.ok) revalidatePath("/studio/reportes-memorizados");
    return resultado;
  } catch (error) {
    return { ok: false, error: mensaje(error, "No se pudo duplicar el reporte memorizado.") };
  }
}

export async function eliminarMemoriaAction(id: string): Promise<ResultadoEstadoServidor> {
  try {
    const supabase = await createClient();
    const denial = await moduleEditDenial(supabase, "reports");
    if (denial) return { ok: false, error: denial };
    const ctx = await preparar(supabase);
    if (!ctx) return { ok: false, error: "Sesión no válida." };
    const resultado = await ctx.almacen.eliminar(id, ctx.actor);
    if (resultado.ok) revalidatePath("/studio/reportes-memorizados");
    return resultado;
  } catch (error) {
    return { ok: false, error: mensaje(error, "No se pudo eliminar el reporte memorizado.") };
  }
}

export async function crearCarpetaAction(nombre: string): Promise<ResultadoCarpetaServidor> {
  try {
    const supabase = await createClient();
    const denial = await moduleEditDenial(supabase, "reports");
    if (denial) return { ok: false, error: denial };
    const ctx = await preparar(supabase);
    if (!ctx) return { ok: false, error: "Sesión no válida." };
    const resultado = await ctx.almacen.crearCarpeta(nombre, ctx.actor);
    if (resultado.ok) revalidatePath("/studio/reportes-memorizados");
    return resultado;
  } catch (error) {
    return { ok: false, error: mensaje(error, "No se pudo crear la carpeta.") };
  }
}

export async function renombrarCarpetaAction(
  id: string,
  nombre: string,
): Promise<ResultadoCarpetaServidor> {
  try {
    const supabase = await createClient();
    const denial = await moduleEditDenial(supabase, "reports");
    if (denial) return { ok: false, error: denial };
    const ctx = await preparar(supabase);
    if (!ctx) return { ok: false, error: "Sesión no válida." };
    const resultado = await ctx.almacen.renombrarCarpeta(id, nombre, ctx.actor);
    if (resultado.ok) revalidatePath("/studio/reportes-memorizados");
    return resultado;
  } catch (error) {
    return { ok: false, error: mensaje(error, "No se pudo renombrar la carpeta.") };
  }
}

export async function eliminarCarpetaAction(id: string): Promise<ResultadoEstadoServidor> {
  try {
    const supabase = await createClient();
    const denial = await moduleEditDenial(supabase, "reports");
    if (denial) return { ok: false, error: denial };
    const ctx = await preparar(supabase);
    if (!ctx) return { ok: false, error: "Sesión no válida." };
    const resultado = await ctx.almacen.eliminarCarpeta(id, ctx.actor);
    if (resultado.ok) revalidatePath("/studio/reportes-memorizados");
    return resultado;
  } catch (error) {
    return { ok: false, error: mensaje(error, "No se pudo eliminar la carpeta.") };
  }
}

export async function compartirMemoriaAction(
  id: string,
  entradas: readonly EntradaAcceso[],
): Promise<ResultadoEstadoServidor> {
  try {
    const supabase = await createClient();
    const denial = await moduleEditDenial(supabase, "reports");
    if (denial) return { ok: false, error: denial };
    const ctx = await preparar(supabase);
    if (!ctx) return { ok: false, error: "Sesión no válida." };
    const resultado = await ctx.almacen.compartir(id, entradas, ctx.actor);
    if (resultado.ok) revalidatePath("/studio/reportes-memorizados");
    return resultado;
  } catch (error) {
    return { ok: false, error: mensaje(error, "No se pudo compartir el reporte memorizado.") };
  }
}

export async function revocarAccesoAction(
  accesoId: string,
  motivo?: string,
): Promise<ResultadoEstadoServidor> {
  try {
    const supabase = await createClient();
    const denial = await moduleEditDenial(supabase, "reports");
    if (denial) return { ok: false, error: denial };
    const ctx = await preparar(supabase);
    if (!ctx) return { ok: false, error: "Sesión no válida." };
    const resultado = await ctx.almacen.revocarAcceso(accesoId, ctx.actor, motivo);
    if (resultado.ok) revalidatePath("/studio/reportes-memorizados");
    return resultado;
  } catch (error) {
    return { ok: false, error: mensaje(error, "No se pudo revocar la compartición.") };
  }
}
