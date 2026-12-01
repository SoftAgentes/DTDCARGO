import { redirect } from "next/navigation";
import { createClient } from "@/lib/db/server";
import { createAdminClient } from "@/lib/db/admin";
import { getPortalClientPrincipal, getProfileCompleteness } from "@/lib/portal/portal-queries";
import { isModuleLocked } from "@/lib/portal/verify-gate";
import { soporteCasosEncendido } from "@/lib/portal/soporte-casos/interruptor";

/**
 * La puerta de las pantallas de casos (SDD-0719 §4.8): «Nuevo caso» y el detalle.
 *
 * Solo existen con `soporte_casos` encendido. Apagado, o con Soporte cerrado por el gate de
 * verificación (SDD-0169), mandan a `/portal/soporte`, que es quien pinta lo que toca: la
 * pantalla de siempre o el gate. Así, con el interruptor apagado, estas rutas no muestran
 * nada nuevo.
 */
export async function entradaDeCasos() {
  const sesion = await createClient();
  const principal = await getPortalClientPrincipal(sesion);
  if (!principal) redirect("/entrar");

  const perfil = await getProfileCompleteness(sesion).catch(() => null);
  if (perfil && isModuleLocked("soporte", perfil)) redirect("/portal/soporte");

  const admin = createAdminClient();
  if (!(await soporteCasosEncendido(admin, principal.tenantId))) redirect("/portal/soporte");

  return { sesion, admin, principal };
}
