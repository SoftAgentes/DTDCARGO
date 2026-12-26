/**
 * Resolución del actor de Reportes Memorizados en el servidor (SDD-0762).
 *
 * Única fuente para página, server actions y buscador: parte de
 * `getStudioAccess` (membership activa, rol, overrides y grants), suma el
 * nombre visible del perfil para el historial y el catálogo real de reportes
 * permitidos. Fail-closed: sin sesión, tenant o lectura de dinero devuelve
 * `null`.
 */

import type { createClient } from "@/lib/db/server";
import { getStudioAccess } from "@/lib/studio/rbac-guard";
import { listarReportes } from "@/lib/studio/reportes/catalogo-reportes";
import { esReporteDefValido } from "@/lib/studio/busqueda/contrato-catalogo";
import { actorReportesDeSesion } from "./actor";
import type { ActorMemoria } from "./tipos";

type ClienteSesion = Awaited<ReturnType<typeof createClient>>;

export async function actorMemoriasDeSesion(supabase: ClienteSesion): Promise<ActorMemoria | null> {
  const acceso = await getStudioAccess(supabase);
  if (!acceso.userId || !acceso.tenantId) return null;

  const { data: perfil } = await supabase
    .from("user_profiles")
    .select("first_name, last_name")
    .eq("user_id", acceso.userId)
    .maybeSingle<{ first_name: string | null; last_name: string | null }>();
  const nombrePerfil = [perfil?.first_name, perfil?.last_name].filter(Boolean).join(" ").trim();
  const { data: authData } = await supabase.auth.getUser();
  const correo = authData.user?.email ?? "";
  const autor = nombrePerfil || (correo ? correo.split("@")[0] : "") || "Usuario";

  let crudos: ReturnType<typeof listarReportes> = [];
  try {
    crudos = listarReportes();
  } catch {
    crudos = [];
  }
  const validos = crudos.filter(esReporteDefValido);

  return actorReportesDeSesion({
    usuarioId: acceso.userId,
    tenantId: acceso.tenantId,
    role: acceso.role,
    overrides: acceso.overrides,
    grants: acceso.grants,
    autor,
    ...(validos.length > 0 ? { reportesPermitidos: validos.map((r) => r.id) } : {}),
  });
}
