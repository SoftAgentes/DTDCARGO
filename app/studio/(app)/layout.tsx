/**
 * Layout autenticado del Studio · Shell v1 (SDD-0007).
 *
 * Provee Sidebar agrupado oscuro + Topbar sticky con search/theme/user menu.
 * Auth guard server-side: el proxy.ts filtra SESIÓN; acá además se exige
 * membership activa en user_tenants (sesión del portal ≠ acceso al Studio).
 *
 * i18n: resuelve locale y region UNA vez por request leyendo
 * user_tenants.region + user_profiles.locale + Accept-Language. El
 * LocaleProvider client maneja el override URL `?lang=cn|es`.
 */

import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth/session";
import { configuracionPractica } from "@/lib/studio/practica/config";
import { createClient } from "@/lib/db/server";
import { listFeatureFlags } from "@/lib/studio/feature-flags-queries";
import { countActiveAlerts } from "@/lib/studio/expense-alerts-queries";
import { listNotificationsForUser } from "@/lib/studio/bug-queries";
import { listNoLeidasBandeja, type ConversacionNoLeida } from "@/lib/studio/chatwoot/conversations-queries";
import type { BugNotification } from "@/lib/studio/bug-types";
import { resolveLocale } from "@/lib/i18n/resolve-server";
import { LocaleProvider } from "@/lib/i18n";
import { StudioSidebar } from "./_components/StudioSidebar";
import { StudioTopbar } from "./_components/StudioTopbar";
import { ROLE_LABELS } from "@/lib/studio/user-types";
import { AparienciaUsuario } from "../_components/AparienciaUsuario";
import { aparienciaDeMetadata } from "../_components/apariencia-usuario";
import { getStudioAccess } from "@/lib/studio/rbac-guard";
import { accionesRapidasDisponibles } from "@/lib/studio/acciones-rapidas/acceso";
import { leerPreferenciasAccionesRapidas } from "@/lib/studio/acciones-rapidas/preferencias";
import { WiringProvider } from "../_components/wiring/WiringProvider";
import { ToastProvider } from "../_components/ui/ToastProvider";
import { BugFABButton } from "../_components/bug-reporter/BugFABButton";
import { BugTechCaptureProvider } from "../_components/bug-reporter/BugTechCaptureProvider";
import { Suspense } from "react";
import { DeniedToast } from "./_components/DeniedToast";
import { GuiaStudio } from "../_components/guia/GuiaStudio";
import { leerEstadoGuia } from "@/lib/studio/guia/estado-queries";
import { leerActualizaciones } from "@/lib/studio/actualizaciones/registro";
import { listarReportes } from "@/lib/studio/reportes/catalogo-reportes";
import { cargarMemoriasAction } from "./reportes-memorizados/actions";
import {
  actorDe,
  construirIndice,
  facetasPermitidasPara,
  type ContextoIndice,
} from "@/lib/studio/busqueda/indice";

export default async function StudioAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();
  if (!user) redirect("/studio/login");

  // Build SHA del deploy (Vercel inyecta VERCEL_GIT_COMMIT_SHA en build time).
  // NEXT_PUBLIC_BUILD_SHA permite override manual. Local: undefined.
  const buildSha =
    process.env.NEXT_PUBLIC_BUILD_SHA ??
    process.env.VERCEL_GIT_COMMIT_SHA ??
    null;

  // Cargar profile real del user logueado para alimentar el ProfileModal
  // del topbar (WiringProvider). Si la row no existe todavía, defaults nulos.
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("user_profiles")
    .select(
      "first_name, last_name, phone, locale, timezone, operating_lat, operating_lng, telegram_chat_id, telegram_username",
    )
    .eq("user_id", user.id)
    .maybeSingle<{
      first_name: string | null;
      last_name: string | null;
      phone: string | null;
      locale: string | null;
      timezone: string | null;
      operating_lat: number | null;
      operating_lng: number | null;
      telegram_chat_id: string | null;
      telegram_username: string | null;
    }>();

  // Resolver la región del user via user_tenants.region (migración 0052).
  // Un user puede estar en N tenants — para V1 tomamos el primero (suficiente
  // mientras el Studio sea single-tenant por sesión; cuando haya tenant
  // switcher, leer del switcher activo).
  // select("*") a propósito: warehouse_scope (migr 0202) puede no existir aún
  // → la query no rompe y el scope degrada a 'all' (SDD-0139).
  const { data: tenantLink } = await supabase
    .from("user_tenants")
    .select("*")
    .eq("user_id", user.id)
    .is("disabled_at", null)
    .limit(1)
    .maybeSingle<{
      tenant_id: string;
      region: string | null;
      role: string | null;
      warehouse_scope?: string | null;
    }>();

  // ── GATE de membresía (2026-07-03) ────────────────────────────────
  // Sesión válida ≠ acceso al Studio: el portal cliente comparte el mismo
  // Supabase Auth, así que un cliente logueado pasaba el proxy (solo chequea
  // sesión) y renderizaba el shell del ERP con sidebar vacío. Sin membership
  // ACTIVA en user_tenants no hay Studio — mismo patrón que
  // requireAnyBackRole() en el Back. Cliente del portal → su portal;
  // cualquier otra sesión sin rol (incluye desactivados, SDD-0139) → home.
  if (!tenantLink) {
    const { data: portalClientId } = await supabase.rpc("get_portal_client_id");
    redirect(portalClientId ? "/portal" : "/");
  }

  // Rol, scope, overrides y grants salen de la MISMA resolución que usan los
  // gates server-side (`getStudioAccess`, SDD-0498/SDD-0622). El sidebar y el
  // menú de acciones rápidas (SDD-0735) sólo esconden/ofertan lo que el rol
  // real permite; el gate duro sigue en cada page/action.
  const acceso = await getStudioAccess(supabase);
  const role = acceso.role;
  const warehouseScope = acceso.warehouseScope;
  const roleModuleOverrides = acceso.overrides;
  const myModuleGrants = acceso.grants;

  // Resolver locale activo. El override URL `?lang=` se aplica client-side
  // en LocaleProvider.
  const { locale, region } = await resolveLocale({
    userProfileLocale: profile?.locale ?? null,
    userTenantRegion: tenantLink?.region ?? null,
  });

  const practica = configuracionPractica();
  const profileInitial = {
    origenPractica: role && practica?.modo === "origen" ? practica.prueba : undefined,
    email: user.email ?? "",
    firstName: profile?.first_name ?? null,
    lastName: profile?.last_name ?? null,
    phone: profile?.phone ?? null,
    locale: profile?.locale ?? null,
    timezone: profile?.timezone ?? null,
    operatingLat: profile?.operating_lat ?? null,
    operatingLng: profile?.operating_lng ?? null,
    telegramChatId: profile?.telegram_chat_id ?? null,
    telegramUsername: profile?.telegram_username ?? null,
    telegramBotUsername: process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? null,
    // SDD-0738: versiones diarias del repo, ya agrupadas por día y tipo.
    actualizaciones: leerActualizaciones(),
  };

  // Feature flags del tenant (Tier 1.2). El sidebar los usa para esconder
  // módulos que el tenant no quiere ver (ej: seniat OFF, no-olvidar OFF, etc.).
  // Si falla, cae a defaults del handoff v1.7.
  // En paralelo: count de alertas de gastos activas (badge sidebar · RLS
  // ya lo scopea al tenant y al rol — un VE no-accounting ve 0).
  const [
    featureFlags,
    expenseAlertCount,
    initialNotifications,
    bandejaNoLeidas,
    estadoGuia,
  ] = await Promise.all([
    listFeatureFlags(supabase),
    countActiveAlerts(supabase),
    // Campanita in-app (SDD-0036 Fase 5): outbox del user, RLS lo scopea a
    // auth.uid(). Best-effort — un fallo no debe tumbar el shell.
    listNotificationsForUser(supabase, user.id, { limit: 20 }).catch(
      () => [] as BugNotification[],
    ),
    // Badge de la Bandeja de Chatwoot (SDD-0585, E2-D21). RLS scopea al tenant;
    // el sidebar solo lo pinta si el item se ve. Best-effort.
    tenantLink?.tenant_id
      ? listNoLeidasBandeja(supabase, tenantLink.tenant_id).catch(() => [] as ConversacionNoLeida[])
      : Promise.resolve([] as ConversacionNoLeida[]),
    // Estado de la guía por usuario (SDD-0589, 9.3). Nunca lanza: sin la 0517
    // devuelve null y la guía sigue como en 9.2.
    leerEstadoGuia(supabase, user.id),
  ]);

  // SDD-0735: acciones rápidas y favoritos filtrados en servidor por rol,
  // overrides, grants, scope y feature flags. Las preferencias guardadas sólo
  // ordenan/eligen dentro de lo disponible; nunca conceden acceso.
  const accionesRapidas = {
    ...accionesRapidasDisponibles(acceso, featureFlags),
    preferenciasIniciales: leerPreferenciasAccionesRapidas(user.user_metadata),
  };

  // SDD-0761 + SDD-0760: índice del Buscador Universal resuelto en servidor con
  // los mismos permisos del sidebar/acciones, alimentado por el catálogo REAL
  // de Reportes (`listarReportes`). El índice filtra con `puedeVerReporte`
  // (fail-closed: módulo reports + lectura de dinero cuando aplica).
  const contextoBusqueda: ContextoIndice = {
    usuarioId: user.id,
    tenantId: tenantLink.tenant_id,
    role,
    warehouseScope,
    overrides: roleModuleOverrides,
    grants: myModuleGrants,
    flags: featureFlags,
    catalogo: { listarReportes },
  };
  const buscador = {
    indiceBase: construirIndice(contextoBusqueda),
    facetasPermitidas: facetasPermitidasPara(contextoBusqueda),
    actor: actorDe(contextoBusqueda),
    // SDD-0762: el grupo Memorizados se carga del servidor al abrir el buscador.
    cargarMemorias: cargarMemoriasAction,
  };

  return (
    <LocaleProvider locale={locale} region={region}>
      <ToastProvider>
        <WiringProvider profileInitial={profileInitial} buildSha={buildSha}>
          {/* SDD-0714: vista y tema guardados en la cuenta (user_metadata). */}
          <AparienciaUsuario guardada={aparienciaDeMetadata(user.user_metadata)} />
          <div
            style={{
              display: "flex",
              minHeight: "100vh",
              // Fondo de página con glow tonal sutil (BD-034 · --grad-page) en vez
              // de plano. Incluye --bg-base como capa base, así que no cambia el color.
              background: "var(--grad-page)",
              color: "var(--ink)",
            }}
          >
            <StudioSidebar
              featureFlags={featureFlags}
              expenseAlertCount={expenseAlertCount}
              bandeja={{ tenantId: tenantLink?.tenant_id ?? null, initial: bandejaNoLeidas }}
              role={role}
              warehouseScope={warehouseScope}
              overrides={roleModuleOverrides}
              grants={myModuleGrants}
            />

            <main
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                minWidth: 0,
              }}
            >
              <StudioTopbar
                userEmail={user.email ?? ""}
                displayName={[profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || null}
                roleLabel={role ? (ROLE_LABELS[role] ?? null) : null}
                userId={user.id}
                initialNotifications={initialNotifications}
                accionesRapidas={accionesRapidas}
                buscador={buscador}
              />
              {/* El tope de ancho vive en `.studio-content` (studio.css) para que una
                  pantalla que lo pide (SDD-0648: Embudos del CRM) use todo el ancho. */}
              {/* El padding (incluido el margen móvil), el tope de ancho y el
                  centrado viven en `.studio-content` (studio.css). */}
              <div className="studio-content" style={{ flex: 1 }}>
                {children}
              </div>
            </main>
          </div>

          {/* Bug Reporter · SDD-0036 · la captura técnica corre siempre; el FAB
              queda OCULTO por defecto (se enciende con Alt+B). El modal lo
              hostea WiringProvider · entrada canónica = menú de perfil. */}
          <BugTechCaptureProvider />
          <BugFABButton />
          {/* RBAC: aviso cuando requireModuleView redirige por falta de acceso. */}
          <Suspense fallback={null}>
            <DeniedToast />
          </Suspense>
          {/* Guía «Antes en Kommo → Ahora aquí» · SDD-0589 (9.2 a 9.5). */}
          <Suspense fallback={null}>
            <GuiaStudio estadoInicial={estadoGuia} rol={role} />
          </Suspense>
        </WiringProvider>
      </ToastProvider>
    </LocaleProvider>
  );
}
