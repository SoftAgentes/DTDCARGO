/**
 * /studio/conversaciones — Bandeja unificada de atención al cliente (SDD-0056 · Fase 1).
 *
 * KPIs + grid 360px|1fr (lista filtrable | hilo). Fetch server (conversaciones +
 * agentes asignables + tenant para el filtro Realtime). El detalle del hilo
 * (mensajes + contexto del cliente) lo carga el cliente vía
 * /api/studio/conversaciones cuando se selecciona (lazy, no N+1 en el server).
 */

import { redirect } from "next/navigation";
import { RUTA_BANDEJA } from "@/lib/studio/crm-acceso";
import { leerAccesoCrm } from "@/lib/studio/crm-acceso-server";
import { CrmCabecera, CrmPestanas } from "../crm/_components/CrmPestanas";
import { pestanasCrm } from "../crm/_components/kommo-tabs.shared";
import { createClient } from "@/lib/db/server";
import { listFeatureFlags } from "@/lib/studio/feature-flags-queries";
import { moduleViewDenial, requireModuleView } from "@/lib/studio/rbac-guard";
import { canEditModule } from "@/lib/studio/rbac";
import {
  computeConversationKpis,
  listAssignableAgents,
  listConversations,
} from "@/lib/studio/conversaciones/conversations-queries";
import { trabaPortal } from "@/lib/studio/chatwoot/portal-solo-lectura";
import { ConversacionesClient } from "./_components/ConversacionesClient";
import { GenerateDigestsPanel } from "./_components/GenerateDigestsPanel";

export const metadata = { title: "CRM · Soporte" };

export default async function ConversacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  // Deep-link al hilo (SDD-0148 #1): el aviso de Telegram trae `?c=<id>` → la
  // bandeja abre directo en esa conversación.
  const { c: initialSelectedId } = await searchParams;

  const acceso = await leerAccesoCrm();
  // Los identificadores históricos de los avisos no son los de Chatwoot.
  if (!initialSelectedId && acceso.bandeja) redirect(RUTA_BANDEJA);

  const role = await requireModuleView("conversaciones");
  const canGenerateDigests = canEditModule(role, "conversaciones");

  const supabase = await createClient();

  const { data: link } = await supabase
    .from("user_tenants")
    .select("tenant_id")
    .maybeSingle<{ tenant_id: string }>();
  const tenantId = link?.tenant_id ?? null;

  // SDD-0586 1c-1: con `chatwoot_portal` encendido, los hilos del portal se responden desde la
  // Bandeja de Chatwoot. Se calcula una vez por tenant; las acciones lo vuelven a comprobar.
  // SDD-0586 1c-1b: «Responder en la Bandeja →» solo si se puede entrar a la Bandeja: las dos
  // capas de su layout, el rol (requireModuleView) y el flag `chatwoot_inbox` (requireFeatureEnabled).
  const [conversations, kpis, agents, trabaPortalTenant, denialBandeja, flags] = await Promise.all([
    listConversations(supabase),
    computeConversationKpis(supabase),
    listAssignableAgents(supabase),
    trabaPortal(supabase, tenantId),
    moduleViewDenial(supabase, "bandeja"),
    listFeatureFlags(supabase),
  ]);

  return (
    <div style={{ maxWidth: 1480 }}>
      <CrmCabecera bajada="Soporte del portal" />
      <CrmPestanas
        pestanas={pestanasCrm({ embudos: acceso.embudos, bandeja: false, soporte: true })}
        activa="soporte"
      />
      {canGenerateDigests && <GenerateDigestsPanel />}

      <ConversacionesClient
        conversations={conversations}
        kpis={kpis}
        agents={agents}
        tenantId={tenantId}
        initialSelectedId={initialSelectedId ?? null}
        trabaPortal={trabaPortalTenant}
        puedeVerBandeja={!denialBandeja && flags.chatwoot_inbox === true}
      />
    </div>
  );
}
