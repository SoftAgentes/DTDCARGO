// @vitest-environment node
/**
 * Anti-drift de RBAC · POR ACCIÓN — SDD-0085, rehecho en SDD-0500.
 *
 * Toda server action del Studio debe apoyarse en un guard de `rbac-guard.ts`
 * como backstop server-side, porque las actions son invocables directo como un
 * endpoint (el sidebar y `requireModuleView` sólo cubren la UI).
 *
 * ## Qué medía antes y por qué no servía
 *
 * La versión anterior hacía `GUARDS.some((g) => src.includes(g))` sobre el
 * archivo entero. Eso fallaba en tres sentidos independientes, cada uno
 * suficiente por sí solo (ver `docs/engineering/project-rules.md` §«Contratos
 * que miden el comportamiento, no el texto», caso 1):
 *
 *   1. **Por archivo, no por acción.** Un archivo con siete acciones gateadas y
 *      una abierta contiene la cadena y pasaba. Así `contabilidad/actions.ts`
 *      estuvo en verde con `setClosingDateAction` abierta adentro (SDD-0498).
 *   2. **Sólo abría `actions.ts` exacto.** Los 19 `<algo>-actions.ts` del Studio
 *      no los miraba nadie: ahí vivía el borrado sin gate de
 *      `tracking/[id]/document-actions.ts`, que sacaba el objeto del bucket.
 *   3. **Guard EN el archivo, no ANTES de la escritura.** Un `moduleEditDenial`
 *      en la acción de al lado ya daba verde.
 *
 * ## Qué mide ahora
 *
 * `scanActionsFile` (`__tests__/rbac-action-scan.ts`) parsea el AST de cada
 * archivo y exige, POR ACCIÓN EXPORTADA, dos cosas que fallan por caminos
 * distintos:
 *
 *   A. un guard incondicional domina el PRIMER acceso a datos;
 *   B. si la acción escribe, un guard de EDICIÓN domina la PRIMERA escritura.
 *
 * «Incondicional» es literal: un guard dentro de un `if`, de un `catch`, de un
 * bucle, de un callback o detrás de un `&&` no cuenta, porque no domina. El
 * analizador tiene su propia batería de casos infelices en
 * `rbac-action-scan.test.ts` — un detector sin sus propias pruebas es otra cosa
 * que nadie está midiendo.
 *
 * ## Las dos listas, y por qué son dos
 *
 * Poner el contrato estricto deja en rojo 39 acciones ajenas a la tarea que lo
 * escribió. Bajar la exigencia «hasta que se arregle todo» sería volver al
 * contrato que no medía, así que entran con lista explícita — y en DOS, porque
 * significan cosas distintas y se vacían distinto:
 *
 *   · `EXCEPCIONES` — el candado existe y está verificado, sólo que no es uno de
 *     los nombres que el analizador reconoce (la RPC lo hace, es la sesión del
 *     propio usuario, delega en otra acción gateada…). No se espera que se
 *     vacíen.
 *   · `DEUDA` — falta el gate, o hay uno artesanal más débil que el central.
 *     Cada entrada dice QUÉ se observó, no una justificación inventada. Esta
 *     lista está para vaciarse.
 *
 * **Lo que ninguna de las dos permite es una acción NUEVA sin candado**, que es
 * el 80 % del valor: nace roja y hay que defenderla por escrito en una PR.
 *
 * ## Cómo se arregla un rojo
 *
 * Agregá el guard al tope de la acción. Si de verdad no lo necesita, documentá
 * la excepción acá con su razón, y mantené la lista CORTA — cada entrada es una
 * excepción de seguridad que alguien debería poder defender en un review.
 *
 * ⚠️ **No muevas una entrada de `DEUDA` a `EXCEPCIONES` para que pase.** Si
 * elegís mal el gate, una tarea de seguridad AMPLÍA permisos, que es el error
 * más caro de acá: SDD-0498 lo esquivó por poco al ver que meter dos puertas
 * admin-only en la matriz de módulos las habría abierto a accounting, commercial
 * y marketing de refilón.
 */
import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { scanActionsFile } from "./__tests__/rbac-action-scan";
import { listarArchivosDeActions, rutaRelativa } from "./__tests__/rbac-action-files";

/**
 * ⏱️ I/O-BOUND: este contrato RECORRE EL ÁRBOL DE ARCHIVOS del repo y parsea 73
 * módulos con el compilador de TypeScript.
 *
 * Aislado corre en ~1 s. Pero la suite tiene varios contratos que hacen lo mismo
 * y vitest los reparte en paralelo sobre cientos de archivos de test:
 * compitiendo por el mismo disco, la lectura se va a decenas de segundos y
 * expira contra el `testTimeout` global de 20 s. Falla un conjunto DISTINTO cada
 * corrida — la firma de la contención, no de una regresión.
 *
 * Los dos rojos de este contrato NO son el mismo y confundirlos es cómo se
 * pierde: el de CONTENIDO (una acción sin candado, o una entrada obsoleta) es el
 * hallazgo; el de TIEMPO es contención de la máquina y se resuelve corriendo con
 * la máquina quieta, nunca saltando la prueba ni relajando su tope.
 *
 * El timeout se sube ACÁ y no en `vitest.config.ts` a propósito: subirlo global
 * relajaría los otros ~5.000 tests, donde 20 s ya es señal de que algo va mal.
 */
vi.setConfig({ testTimeout: 120_000 });

/** Clave: `<ruta relativa a app/studio/(app)>::<acción>`. */
type Lista = Record<string, string>;

/**
 * Acciones cuyo candado EXISTE y se verificó, pero no con un nombre que el
 * analizador reconozca. No se espera que esta lista se vacíe.
 */
const EXCEPCIONES: Lista = {
  // SDD-0071 §15. La 0584 limita esta consulta a la empresa activa y comprueba
  // la vista con pago_previo.actor(false). El analizador clasifica toda RPC como
  // escritura. Abajo se comprueba el orden y en Tesorería se prueba el permiso
  // antes de consultar, la denegación sin acceso y la llamada única permitida.
  "tesoreria/pagos-previos-actions.ts::listarPagosPrevios":
    "SDD-0071 §15. moduleViewDenial de treasury precede la lectura paginada. La única RPC, list_purchase_payment_requests, consulta solicitudes de la empresa sin mutarlas.",
  "tesoreria/pagos-previos-actions.ts::consultarPagoPrevio":
    "SDD-0071 §15. moduleViewDenial de treasury precede la consulta por intento. Solo list_purchase_payment_requests recupera la constancia sin ejecutar ni contabilizar el pago.",
  // SDD-0712 · Las dos LEEN: `moduleViewDenial(supabase, "clients")` va al tope y domina todo. Lo único que el
  // analizador cuenta como escritura son las RPC `client_search_for_merge` y `client_merge_preview` (migr 0572),
  // declaradas `stable`: PostgreSQL no les deja escribir. El contrato las ejercita y la prueba estática comprueba
  // que la migración no trae INSERT, UPDATE ni DELETE fuera de la fusión. Las dos repiten rol y tenant.
  "clientes/merge-actions.ts::searchClientsForMergeAction":
    "SDD-0712: gate de vista `clients` al tope; la única «escritura» es una RPC `stable` de la 0572 que solo busca y repite rol y tenant.",
  "clientes/merge-actions.ts::previewMergeAction":
    "SDD-0712: gate de vista `clients` al tope; la única «escritura» es una RPC `stable` de la 0572 que solo arma la vista previa y repite rol y tenant.",
  // SDD-0571 · Las dos LEEN: `moduleViewDenial(supabase, "cn")` va al tope y
  // domina todo. Lo único que el analizador cuenta como escritura es
  // `rpc("congelar_tarifa_recepcion")` con `p_dry_run = true`, que NO escribe:
  // la RPC (migr 0496) devuelve la fila calculada antes de cualquier UPDATE o
  // INSERT, sin bloquear filas, y su contrato lo afirma («la vista previa no
  // escribe»). La RPC además repite el candado de rol (admin, operations,
  // warehouse, support, accounting) y de tenant.
  "cn/rate-snapshot-actions.ts::loadRateDrawerAction":
    "SDD-0571: gate de vista `cn` al tope; la única «escritura» es la RPC en p_dry_run, que no escribe (contrato 0496: «la vista previa no escribe») y repite rol y tenant.",
  "cn/rate-snapshot-actions.ts::previewRateAction":
    "SDD-0571: gate de vista `cn` al tope; la RPC va con p_dry_run=true (freezeRpcArgs(input, true)), no escribe y repite rol y tenant.",

  // SDD-0606 · Las dos tocan SÓLO la fila propia de `user_profiles`, y sólo la
  // columna `discord_user_id`. No hay módulo que pedir: es el perfil de cada
  // quien. El candado es `getStudioAccess` al tope —miembro ACTIVO, falla
  // cerrado ante `disabled_at`— y el `.eq("user_id", acceso.userId)` sobre la
  // sesión. Verificado, no supuesto: `usuarios/__tests__/discord-user-id.test.ts`
  // mide que sin membresía activa no se lee ni se escribe y que el filtro lleva
  // el usuario de la sesión; el contrato de la migr 0514 mide en PostgreSQL que
  // un usuario no puede cambiar el ID de otro.
  "usuarios/actions.ts::getMyDiscordUserIdAction":
    "SDD-0606: lee el ID de Discord PROPIO. `getStudioAccess` al tope (miembro activo) y `.eq(\"user_id\", acceso.userId)`; medido en `usuarios/__tests__/discord-user-id.test.ts`.",
  "usuarios/actions.ts::saveMyDiscordUserIdAction":
    "SDD-0606: guarda o quita el ID de Discord PROPIO. `getStudioAccess` al tope (miembro activo), formato validado antes de tocar la base y `.eq(\"user_id\", acceso.userId)`; medido en `usuarios/__tests__/discord-user-id.test.ts` y en el contrato de la migr 0514.",

  "actions.ts::signOut":
    "Cierra la sesión del PROPIO usuario (`supabase.auth.signOut()`); no hay privilegio de módulo que pedir.",

  "debug/actions.ts::recheckAllAction":
    "Re-corre los health checks del panel de diagnóstico; no muta datos de negocio.",

  "admin/feature-flags/actions.ts::toggleFeatureFlagAction":
    "Gatea con `platformAdminDenial` (SDD-0355; SDD-0633 distingue «no eres superadministrador» de «no se pudo comprobar»), que es MÁS estricto que cualquier guard de la matriz: exige `is_platform_admin()`, no `admin` del tenant; authenticated la ejecuta desde la migr 0542. La policy `feature_flags_platform_admin_update` (migr 0355) NO es el control real: la escritura va por `audit_d1_execute` (migr 0289, DEFINER de postgres), que escribe como dueño y la policy no alcanza. El freno en la base es el disparador `feature_flags_exige_superadmin` (migr 0543, SDD-0634); mientras no esté aplicada, el bloqueo efectivo es esta guarda. (Las razones anteriores —«valida role==='admin' inline» y «el control real es la policy»— quedaron desactualizadas con la 0355 y con la 0289/0543.)",

  // Las cuatro del archivo comparten `requireAdmin`, que resuelve el rol con
  // `getStudioRole` → `getStudioAccess`, o sea CON el filtro `disabled_at` de la
  // 0200. SDD-0271 argumenta por escrito por qué es admin duro y no la matriz:
  // acá se decide a qué chat de Telegram llegan los avisos internos, y un
  // override por rol (SDD-0252) no debería poder abrirlo.
  "admin/alertas-telegram/actions.ts::createTelegramDestinationAction":
    "SDD-0271: `requireAdmin` exige `admin` duro vía `getStudioRole` (fail-closed a `disabled_at`). RLS admin-only por tenant en telegram_destinations / telegram_alert_routes (migr 0386).",
  "admin/alertas-telegram/actions.ts::regenerateTelegramLinkCodeAction":
    "SDD-0271: mismo `requireAdmin` del archivo; ver `createTelegramDestinationAction`.",
  "admin/alertas-telegram/actions.ts::toggleTelegramRouteAction":
    "SDD-0271: mismo `requireAdmin` del archivo; ver `createTelegramDestinationAction`.",
  "admin/alertas-telegram/actions.ts::deleteTelegramDestinationAction":
    "SDD-0271: mismo `requireAdmin` del archivo; ver `createTelegramDestinationAction`.",

  "dashboard/actions.ts::saveDashboardConfigAction":
    "SDD-0114: cada usuario edita SU PROPIA config de dashboard (fila `user_dashboard_prefs`, RLS por dueño). No muta datos de negocio ni de otros usuarios, y además filtra los ids con `canAccessModule` antes de persistir.",
  "dashboard/actions.ts::resetDashboardConfigAction":
    "SDD-0114: borra la config propia del usuario; ver `saveDashboardConfigAction`.",

  // SDD-0589 (paso 9.3) · Misma razón que el Dashboard: cada usuario guarda el
  // estado de SU guía. Un gate de módulo no aplica, porque la guía es de todo
  // Studio y cualquier usuario con acceso la ve.
  "_actions/guia-actions.ts::guardarEstadoGuiaAction":
    "SDD-0589: cada usuario guarda el estado de SU guía (fila `user_guide_prefs`, migr 0517). La RLS exige user_id = auth.uid() y un tenant del usuario con disabled_at null, y `validarEstadoGuia` descarta lo que no esté en el catálogo. No muta datos de negocio ni de otros usuarios.",

  // SDD-0714 · Vista y tema de la propia persona. No es un módulo: cualquier usuario
  // del Studio elige cómo ve la pantalla, así que un gate de módulo no aplica.
  "_actions/apariencia-actions.ts::guardarAparienciaAction":
    "SDD-0714: cada usuario guarda SU vista y SU tema en su propio `user_metadata.studio_apariencia`. El candado es la sesión: `auth.getUser()` válido antes de `auth.updateUser`, que solo escribe el usuario del JWT. `parseAparienciaGuardada` acepta solo valores del catálogo y descarta campos de más. No toca tablas, datos de negocio ni otros usuarios, y nada decide acceso con esa clave.",

  // SDD-0735 — Personalización del menú de acciones rápidas (fase 1). No es un
  // módulo ni muta datos de negocio: cada persona elige qué botones ve y qué
  // pantallas marca como favoritas en SU propio `user_metadata.studio_shortcuts`.
  // El candado es la sesión (`auth.getUser()` válido antes de `auth.updateUser`,
  // que solo escribe el usuario del JWT). `validarPreferenciasAccionesRapidas`
  // exige que `acciones` y `favoritos` sean arreglos de ids del catálogo sin
  // duplicados, y descarta campos de más (sólo devuelve esas dos claves). No
  // hay impacto de seguridad porque nada decide acceso con esa clave: el menú
  // se filtra siempre en servidor con `getStudioAccess`.
  "_actions/acciones-rapidas-actions.ts::guardarAccionesRapidasAction":
    "SDD-0735: cada usuario guarda SU selección/orden de botones y SUS pantallas favoritas en su propio `user_metadata.studio_shortcuts`. El candado es la sesión (`auth.getUser()` antes de `auth.updateUser`, que solo escribe el usuario del JWT); la validación estricta contra el catálogo rechaza ids desconocidos o duplicados y descarta campos de más, conservando sólo `acciones` y `favoritos`. No toca tablas, datos de negocio ni otros usuarios, y nada decide acceso con esa clave.",

  "naviera/tracking-plan-actions.ts::saveConsolidationTrackingPlan":
    "SDD-0721: Sam decidió que cualquier empleado activo edita el plan, no solo quien tiene edición de Naviera. `getStudioAccess` precede el primer acceso a datos y la acción exige rol, tenant y usuario antes de consultar el contenedor de ese tenant. La prueba `naviera/__tests__/tracking-plan-actions.test.ts` comprueba el rechazo sin membresía activa y el acceso de los siete roles; no se restringe por la matriz de módulos.",

  "bugs/actions.ts::markBugNotificationsReadAction":
    "Marca leídas las notificaciones PROPIAS: el update lleva `.eq(\"user_id\", userResp.user.id)` sobre la sesión, así que el alcance es el propio usuario.",
  "bugs/actions.ts::advanceBugStateAction":
    "El gate vive en la RPC `bug_advance_state`: lee `user_tenants` con `disabled_at is null` y exige `admin` para cambiar de estado (migr 0394, `:165-175`). SDD-0394 movió las transiciones a RPC-only justamente para cerrar el hueco de la policy.",
  "bugs/actions.ts::takeBugAction":
    "Misma RPC `bug_advance_state` que `advanceBugStateAction`; ver su entrada.",
  "bugs/actions.ts::replyBugMessageAction":
    "Bug Reporter abierto por diseño: cualquier miembro del staff responde en el hilo de un bug. La lectura de `user_tenants` NO es un gate — decide la ETIQUETA de autor (`admin` vs `user`), como ya anotó SDD-0498.",

  "mis-bugs/actions.ts::createBugAction":
    "Bugs propios del usuario: reportar está abierto por diseño a todo el staff.",

  // SDD-0624 · perfil PROPIO, alcance verificado leyendo el código y la base.
  "usuarios/actions.ts::updateMyProfileAction":
    "SDD-0624: sólo `update` de `user_profiles` con `.eq(\"user_id\", <auth.uid() de la sesión>)` (`usuarios/actions.ts`, updateMyProfileAction), y la policy `user_profiles_owner_update` (0019:360) exige `user_id = auth.uid()` en USING y WITH CHECK. No toca datos de negocio ni de otros usuarios.",
  "usuarios/actions.ts::updateMyPreferencesAction":
    "SDD-0624: mismo `update` propio de `user_profiles` y un `upsert` de `user_notification_prefs` con `user_id` = el de la sesión, que las policies owner de la 0028 (:682, :686) atan a `auth.uid()`.",
  "usuarios/actions.ts::linkTelegramAccountAction":
    "SDD-0624: pasa por `audit_d1_execute` ('notification_channel.link'), cuya única definición (0289:317-333) escribe sobre `user_id = v_actor_id` (auth.uid()), no sobre el target que mande el cliente.",
  "usuarios/actions.ts::unlinkTelegramAccountAction":
    "SDD-0624: `audit_d1_execute` ('notification_channel.unlink', 0289:335-348) actualiza la fila de `v_actor_id`; mismo alcance propio que el link.",

  "usuarios/actions.ts::sendAccessLinkBulkAction":
    "Delega ÍNTEGRAMENTE en `sendAccessLinkAction`, que lleva `moduleEditDenial(supabase, \"users\")` al tope (`:444`). El contrato no lo ve porque la delegación va dentro de un callback, y un guard dentro de un callback no domina EN GENERAL — la regla se conserva y la excepción se escribe acá.",
};

/**
 * Acciones a las que les FALTA el candado, o tienen uno artesanal más débil que
 * el central. Cada entrada dice qué se observó. Esta lista está para vaciarse.
 *
 * Tres familias, y conviene no confundirlas al priorizar:
 *
 *   · **gate artesanal fail-closed** — resuelve por `getStudioAccess` (o sea CON
 *     `disabled_at`) pero decide a mano con `canAccessModule(role, MODULE)` sin
 *     pasarle los overrides. Es más débil que `moduleViewDenial` en tres cosas:
 *     ignora los desvíos por rol de SDD-0252 (una REVOCACIÓN por override no se
 *     respeta), el alcance de almacén y el segundo candado de superadministrador.
 *     No es un agujero abierto; es defensa en profundidad incompleta.
 *   · **sólo sesión** — comprueba `auth.getUser()` y nada más: cualquier miembro
 *     del tenant pasa, sin importar su rol.
 *   · **sin candado de aplicación** — la RLS es lo único que queda.
 *
 * NINGUNA de estas se verificó contra producción; lo que se cita son los
 * archivos del repo.
 */
const DEUDA: Lista = {
  // SDD-0624 (2026-11-11) vació esta lista salvo las tres de tarifas, que son
  // de la SDD-0622 (permisos por persona, tablas comerciales). Las del perfil
  // propio pasaron a EXCEPCIONES con el alcance verificado; el resto tiene ya
  // su gate central.

  // SDD-0622 sacó las tres de tarifas que quedaban
  // (`cotizador::lookupSuggestedRate`, `tracking/[id]::lookupRateForNewDestination`
  // y `tarifas::previewRatesImportAction`): cada una tiene ya su gate central.
  // La lista queda vacía; una entrada nueva exige defenderla por escrito.
};

const listaDe = (clave: string): "EXCEPCIONES" | "DEUDA" | null =>
  clave in EXCEPCIONES ? "EXCEPCIONES" : clave in DEUDA ? "DEUDA" : null;

describe("RBAC anti-drift · por acción (SDD-0085 · SDD-0500)", () => {
  const archivos = listarArchivosDeActions();
  const reportes = archivos.flatMap((file) => {
    const rel = rutaRelativa(file);
    return scanActionsFile(readFileSync(file, "utf8"), rel).map((r) => ({ rel, r }));
  });

  /**
   * Los totales van APARTE del veredicto por acción y a propósito. Si alguien
   * «arregla» un rojo moviendo una acción de un archivo a otro, el veredicto
   * vuelve a cuadrar y el total no. Dos aserciones que fallan por caminos
   * distintos valen más que una más estricta.
   */
  // SDD-0507 sumó `clientes/adjuntos-actions.ts` con una sola acción,
  // `firmarAdjuntoAction`, que pasa el veredicto por acción sin entrar en
  // ninguna de las dos listas (gate de vista `clients` antes de firmar).
  // SDD-0522 sumó `embarques/actions.ts` (74 → 75, exactos 54 → 55) con
  // `deleteShipmentsAction`, que llama a `capabilityDenial(…, "delete_shipments")`
  // antes de tocar nada y pasa el veredicto sin entrar en ninguna lista.
  // SDD-0531 sumó `tracking/[id]/datos-reservados-actions.ts` (75 → 76, con
  // prefijo 20 → 21) con una sola acción, `updateShipmentSinUbicacion`.
  // SDD-0571 sumó `cn/rate-snapshot-actions.ts` (76 → 77, con prefijo 21 → 22):
  // la tarifa congelada por recepción.
  // SDD-0585 sumó `bandeja/actions.ts` (77 → 78, exactos 55 → 56): la Bandeja
  // de Chatwoot.
  // SDD-0587 (paso 6.3) sumó `crm/tarjeta-actions.ts` (78 → 79, con prefijo
  // 22 → 23): el tablero de los dos embudos y la ficha de la tarjeta.
  // SDD-0588 sumó `admin/actualizaciones/actions.ts` (79 → 80, exactos 56 → 57):
  // las versiones de Chatwoot.
  // SDD-0589 (9.3) sumó `_actions/guia-actions.ts` (80 → 81, con prefijo 23 → 24):
  // el estado de la guía por usuario.
  // SDD-0625 sumó `marketing/noticias-web/publicadas/actions.ts` (81 → 82, exactos
  // 57 → 58): corregir, retirar y volver a publicar noticias del sitio.
  // SDD-0626 (Paso 3b) sumó `admin/oficina-virtual/actions.ts` (82 → 83, exactos 58 → 59): la revisión de Sam de los
  // borradores del agente.
  // SDD-0652 fase 2 sumó `nomina/empleados/[codigo]/actions.ts` (83 → 84, exactos
  // 59 → 60): enlace, foto y revelado de la cuenta en la ficha del empleado.
  // SDD-0650 F2 sumó `clientes/conversaciones-actions.ts` (84 → 85, con prefijo 24 → 25): unir y quitar un chat
  // de la ficha.
  // SDD-0676 sumó `bandeja/vincular-actions.ts` (85 → 86, con prefijo 25 → 26): buscar un cliente y vincularle el
  // chat desde la Ficha DTD.
  // SDD-0674 sumó `embarques/facturar-actions.ts` (86 → 87, con prefijo 26 → 27): «Facturar» del contenedor 64.
  // SDD-0704 F1-A sumó `admin/ia/actions.ts` (87 → 88, exactos 60 → 61): la pantalla «IA» del superadministrador.
  // SDD-0714 sumó `_actions/apariencia-actions.ts` (88 → 89, con prefijo 27 → 28): la vista y el tema del usuario.
  // SDD-0688 sumó `tracking/[id]/datos-lectura-actions.ts` (89 → 90, con prefijo 28 → 29):
  // `leerDatosEnvio` relee Datos con vista y edición de Tracking antes de consultar.
  // SDD-0718 sumó `embarques/preorden-actions.ts` (90 → 91, con prefijo 29 → 30): leer, guardar y crear la
  // pre-orden desde la previsualización de «Facturar».
  // SDD-0071 §15 suma tesoreria/pagos-previos-actions.ts (91 → 92, con prefijo 30 → 31).
  // SDD-0718 agrega facturacion/catalogo-actions.ts, con el mismo permiso de edición de la nota.
  // SDD-0721 suma naviera/tracking-plan-actions.ts (93 → 94, con prefijo 32 → 33):
  // seguimiento manual editable por cualquier empleado activo.
  // SDD-0727 suma `inventario/catalogo/actions.ts` (94 → 95, exactos 61 → 62): la ficha
  // completa del catálogo en Inventario, con el mismo gate de edición de Facturación.
  // SDD-0735 suma `_actions/acciones-rapidas-actions.ts` (95 → 96, con prefijo 33 → 34):
  // la personalización del menú de acciones rápidas en el metadata propio (EXCEPCIONES).
  // SDD-0753 suma `reportes/presupuesto/actions.ts` (96 → 97, exactos 62 → 63): la
  // captura e importación del presupuesto de la Fase 4. El prefijo se mantiene en 34.
  it("la superficie escaneada es la esperada (97 archivos, no sólo los `actions.ts`)", () => {
    const exactos = archivos.filter((f) => f.endsWith(`${"/"}actions.ts`) || f.endsWith("\\actions.ts"));
    const conPrefijo = archivos.length - exactos.length;
    expect({ total: archivos.length, exactos: exactos.length, conPrefijo }).toEqual({
      total: 98,
      exactos: 64,
      conPrefijo: 34,
    });
  });

  // SDD-0513 sumó `operarios/actions.ts::generateOperarioPinAction` (428 → 429):
  // restablece el PIN con uno sorteado en el servidor y llama a
  // `moduleEditDenial(supabase, "operarios")` antes de sortear; pasa el
  // veredicto por acción sin entrar en ninguna de las dos listas.
  // SDD-0515 sumó `operarios/actions.ts::viewOperarioPinAction` (429 → 430):
  // «Ver PIN» llama a `moduleEditDenial(supabase, "operarios")` antes de leer
  // nada, y la RPC repite el candado con la matriz y audita en su transacción;
  // pasa el veredicto por acción sin entrar en ninguna de las dos listas.
  // SDD-0522 (430 → 431): suma `embarques/actions.ts::deleteShipmentsAction` y
  // cambia `cn/actions.ts::softDeleteReceiptAction` (UPDATE por RLS, gate de
  // edición de `cn`, sin UI) por `deleteReceiptsAction` (capability
  // `delete_warehouse_receipts` y la RPC de la 0476). Las dos nuevas llaman a
  // `capabilityDenial` antes de tocar nada.
  // SDD-0531 sumó `tracking/[id]/datos-reservados-actions.ts::updateShipmentSinUbicacion`
  // (431 → 432): guarda los datos del envío conservando la ubicación para quien
  // no puede verla; llama a `moduleEditDenial(supabase, "tracking")` antes de
  // leer nada y delega la escritura en `updateShipment`, que repite el candado.
  // SDD-0537 sumó `admin/carrier-actions.ts::bulkUpdateTariffPricesAction`
  // (432 → 433): cambio en lote del tarifario de transportistas; llama a
  // `resolveTenantAdmin` → `tenantAdminGate` antes de leer nada (el patrón del
  // resto del archivo) y la RLS de 0330 repite el candado de admin vivo.
  // SDD-0560 sumó `embarques/actions.ts::leerPlanDeBorradoAction` y
  // `embarques/actions.ts::ejecutarPasoDeBorradoAction` (433 → 435): el
  // asistente de borrado. Las dos llaman a `capabilityDenial(…,
  // "delete_shipments")` antes de leer nada y pasan el veredicto por acción sin
  // entrar en ninguna lista; cada paso delega en la acción de su módulo, que
  // repite su propio candado.
  // SDD-0566 sumó `contabilidad/actions.ts::setClosingModeAction`,
  // `fijarSuperclaveAction` y `restablecerSuperclaveAction` (435 → 438): el modo
  // del cierre y la superclave. Las tres llaman a `tenantAdminGate` antes de
  // tocar nada, como `setClosingDateAction`; la RLS admin-only de 0133
  // (accounting_settings) y las RPC de 0493 (`cierre_es_admin`) repiten el candado.
  // SDD-0571 sumó las seis de `cn/rate-snapshot-actions.ts` (438 → 444):
  // `freezeRateAction` y `freezePendingRatesAction` con `moduleEditDenial(…, "cn")`
  // al tope; `freezeElevatedRateAction` y `previewElevatedRateAction` con
  // `capabilityDenial(…, "fix_frozen_rate")` al tope (la vía excepcional de
  // accounting y admin, sin tocar la matriz de `cn`); y `loadRateDrawerAction`
  // y `previewRateAction`, de lectura con gate de vista, en EXCEPCIONES por la
  // RPC en p_dry_run. La RPC de la 0496 repite rol y tenant en todas.
  // SDD-0585 sumó las tres de `bandeja/actions.ts` (444 → 447):
  // `pedirEnlaceSso` lleva `moduleViewDenial(supabase, "bandeja")` al tope
  // (lee el vínculo propio y solo escribe la cookie de la marca), y
  // `vincularAgente` y `desvincularAgente` llaman a `tenantAdminGate` antes de
  // leer nada; la RLS de 0503 repite el candado de admin del tenant.
  // SDD-0585 (paso 2.3) sumó `bandeja/actions.ts::reconciliarBandeja` (447 → 448):
  // `moduleViewDenial(supabase, "bandeja")` al tope; lee el vínculo propio y escribe
  // solo por la RPC `chatwoot_registrar_evento` (0504, únicamente service_role) en el
  // tenant de la sesión, con lo que el propio agente ve en Chatwoot.
  // SDD-0585 (paso 2.4) sumó `bandeja/actions.ts::pedirFichaDtd` (448 → 449):
  // `moduleViewDenial(supabase, "bandeja")` al tope; lee con el cliente de sesión
  // y escribe solo por `aplicarConversacion` (la RPC de 0504, únicamente
  // service_role), igual que `reconciliarBandeja`.
  // SDD-0585 (paso 2.5) sumó `bandeja/actions.ts::altaAgente` (449 → 450):
  // `tenantAdminGate` antes de leer nada; lee con service_role el miembro, su
  // correo y los overrides del MISMO tenant, y escribe el vínculo con el cliente
  // de sesión (la RLS de 0503 repite el candado de admin).
  // SDD-0587 (paso 6.3) sumó las seis de `crm/tarjeta-actions.ts` (450 → 456):
  // `moverTarjetaAction`, `agregarNotaTarjetaAction`, `agregarTareaTarjetaAction`,
  // `completarTareaTarjetaAction` y `cambiarDuenoTarjetaAction` llaman a
  // `moduleEditGate(supabase, "kommo")` antes de tocar nada, y
  // `cargarFichaTarjetaAction` a `moduleViewDenial(supabase, "kommo")`; las seis
  // exigen además el rol de `crm_puede_usar()` (admin o commercial), que la RLS
  // y la RPC `crm_mover_etapa` de la 0506 repiten.
  // SDD-0588 sumó `admin/actualizaciones/actions.ts::revisarVersionesAhora` y
  // `::pedirActualizacion` (456 → 458): `tenantAdminGate` antes de leer nada; la
  // revisión la escribe service_role (como el cron) y el pedido el cliente de
  // sesión (la RLS de 0507 repite admin, tenant y requested_by = auth.uid()).
  // SDD-0588 (paso 3.4) sumó `::analizarConIa` (458 → 459): `tenantAdminGate`
  // antes de leer nada; solo analiza el salto que muestra la última revisión del
  // tenant y el informe lo escribe service_role (la 0509 no da INSERT a authenticated).
  // SDD-0589 (paso 9.3) sumó `_actions/guia-actions.ts::guardarEstadoGuiaAction`
  // (459 → 460), en EXCEPCIONES (17 → 18) con la razón del Dashboard: guarda la
  // fila propia del usuario y la RLS de la 0517 lo repite.
  // SDD-0606 sumó `usuarios/actions.ts::getMyDiscordUserIdAction` y
  // `::saveMyDiscordUserIdAction` (460 → 462): perfil propio, miembro activo por
  // `getStudioAccess`; van en EXCEPCIONES (18 → 20) con su verificación.
  // SDD-0586 (10.5, PR 1b) sumó `bandeja/actions.ts::destrabarPortal` (462 → 463):
  // `tenantAdminGate` antes de leer nada; escribe solo por la RPC
  // `chatwoot_portal_destrabar` (0520) con el cliente de sesión, que repite el admin
  // del tenant (`is_tenant_admin`) y toma el tenant de la sesión.
  // SDD-0625 sumó `marketing/noticias-web/publicadas/actions.ts::guardarEdicion`,
  // `::retirarNoticia` y `::volverAPublicar` (463 → 466): las tres pasan por
  // `gateAdmin`, que llama a `tenantAdminGate` y después comprueba el flag
  // `marketing_news` antes de leer o escribir nada. Pasan el veredicto por acción
  // sin entrar en ninguna lista. `guardarEdicion` escribe con el cliente de sesión
  // (la policy de UPDATE de 0055 repite admin y tenant); retiro y vuelta, por las
  // RPC `news_retirar` y `news_volver_a_publicar` (0518), que repiten `is_tenant_admin`.
  // SDD-0627 sumó `naviera/actions.ts::ensayarAvisosZarpe` (466 → 467): ensayo en
  // seco del aviso `carga_en_camino`. `moduleEditDenial("naviera")` antes de leer
  // nada (sólo valida antes que el id no venga vacío); comprueba con el cliente de
  // sesión que el contenedor sea del tenant y después sólo LEE con el admin,
  // scopeado a ese tenant y contenedor. No escribe: devuelve conteos.
  // SDD-0631 sumó `tesoreria/actions.ts::linkBillCost` (467 → 468): liga, cambia
  // o quita el contenedor/embarque de una CxP. `moduleEditDenial(supabase,
  // "treasury")` al tope, antes de leer o escribir (treasury = accounting + admin
  // en `rbac.ts`); escribe con el cliente de sesión y la policy de UPDATE de
  // `supplier_bills` (0470) repite accounting/admin y tenant. Pasa el veredicto
  // por acción sin entrar en ninguna lista; el trigger de la 0536 repite el
  // same-tenant del contenedor y del embarque.
  // SDD-0630 sumó `cobranzas/actions.ts::getPendingPaymentReports` (468 → 469):
  // solo LEE. `moduleViewDenial(supabase, "collections")` va al tope, antes de
  // leer nada, como `getReceivableHistory`; la lectura de `payment_reports` usa el
  // cliente de sesión, así que la RLS de la tabla repite el tenant. Pasa el
  // veredicto por acción sin entrar en ninguna lista.
  // SDD-0622 sumó `usuarios/actions.ts::grantUserModuleAction`,
  // `::revokeUserModuleGrantAction` y `::listUserAccessActivityAction` (469 → 472):
  // `tenantAdminGate` antes de leer o escribir nada; escriben SOLO por las RPC
  // de la 0538 (`studio_grant_user_module`, `studio_revoke_user_module_grant`),
  // que repiten el rol admin de la base. La bitácora NO la limita la RLS: desde
  // la 0270 authenticated no la lee, así que `listUserAccessActivityAction` lee
  // con el cliente de servicio después de `moduleViewDenial("users")` y
  // `tenantAdminGate`, comprueba en `user_tenants` que la persona sea del tenant
  // de la sesión y filtra fijo por ese `tenant_id`, el `entity_type` y el
  // `entity_id`, con columnas y tope fijos (`usuarios/__tests__/actividad-acceso.test.ts`).
  // SDD-0645 sumó `tracking/[id]/actions.ts::previewReassignShipmentClient` y
  // `::reassignShipmentClient` (472 → 474): pasar un embarque a otro cliente. Las
  // dos llaman a `capabilityDenial(supabase, "reassign_shipment_owner")` antes de
  // leer nada y escriben sólo por la RPC `reassign_shipment_client` (0551), que
  // repite operations/commercial/admin activo y el tenant de la sesión.
  // SDD-0646 sumó `clientes/actions.ts::registrationLinkAction` y
  // `::markRegistrationReviewedAction` (474 → 476): `moduleEditDenial(supabase,
  // "clients")` al tope, antes de leer o escribir; escriben SOLO por las RPC de la
  // 0552 (`portal_registration_link_create`, `portal_registration_link_mark_reviewed`),
  // que repiten en la base los roles admin/commercial/operations y el tenant.
  // SDD-0652 F1 sumó `nomina/actions.ts::getEmployeeEditViewAction` (476 → 477):
  // solo lee. `moduleViewDenial(supabase, "nomina")` al tope, después
  // `getFichaEmpleadoAccess` (rol admin/accounting activo, que deja fuera al
  // acceso extra) y la ficha se devuelve solo si es del tenant de esa membresía,
  // con la cuenta enmascarada. La RLS de Nómina (0160) repite el candado de rol.
  // SDD-0626 (Paso 3b) sumó `admin/oficina-virtual/actions.ts::revisarBorradorAction` (477 → 478): `moduleEditDenial(supabase,
  // "admin")` y `platformAdminDenial` antes de leer nada; escribe SOLO por la RPC `office_revisar_borrador` (0549), que
  // repite `is_platform_admin()`.
  // SDD-0626 (0558) sumó `admin/oficina-virtual/actions.ts::registrarCierreAction` (478 → 479): los mismos dos candados al tope
  // y escribe SOLO por la RPC `office_registrar_cierre` (0558), que repite `is_platform_admin()`; revisarBorradorAction
  // pasa a `office_revisar_borrador_v2`.
  // SDD-0652 fase 2 sumó seis (479 → 485):
  //  · `nomina/actions.ts::getRegistrationReviewAction`: solo lee. `moduleViewDenial`
  //    al tope, después `getFichaEmpleadoAccess`; devuelve los datos de una
  //    solicitud PENDIENTE del tenant de la membresía, con la cuenta enmascarada.
  //  · `nomina/empleados/[codigo]/actions.ts::linkEmployeeUserAction`,
  //    `::unlinkEmployeeUserAction`, `::uploadEmployeePhotoAction`,
  //    `::removeEmployeePhotoAction` y `::revealBankAccountAction`:
  //    `moduleEditDenial(supabase, "nomina")` al tope, después
  //    `getFichaEmpleadoAccess` (enlazar y quitar el enlace, solo admin), y la
  //    escritura va SOLO por las RPC de la migración 0555, que repiten en la base
  //    el rol, la membresía única y el tenant y dejan el evento en la misma
  //    transacción. La subida al bucket privado va después de leer la ficha en
  //    el tenant de la membresía.
  // SDD-0646 (D-1, opción C) sumó `clientes/actions.ts::resendEmailCheckAction` (485 → 486):
  // `moduleEditDenial(supabase, "clients")` al tope; después la RPC `portal_email_check_prepare`
  // (0559) repite en la base los roles admin/commercial/operations y el tenant; service_role entra
  // recién después de las dos, para pasar la cuenta a su dirección interna y emitir el enlace.
  // SDD-0650 F2 sumó `clientes/conversaciones-actions.ts::unirChatAction` y `::quitarUnionAction` (486 → 488):
  // `moduleEditGate(supabase, "bandeja")` al tope y el tenant dueño de la cuenta de Chatwoot; escriben SOLO por las
  // RPC `chatwoot_unir_contacto_manual` y `chatwoot_quitar_union` (0554, solo service_role), llamadas con el cliente
  // de servicio después del candado, que vuelven a comprobar al actor, el tenant y la ficha, y auditan.
  // SDD-0676 sumó `bandeja/vincular-actions.ts::buscarClientesParaVincular` y `::vincularContactoDeConversacion`
  // (488 → 490): `moduleEditGate(supabase, "bandeja")` al tope y, después, el módulo encendido, el módulo Clientes y
  // el tenant dueño de la cuenta de Chatwoot. Buscar lee con el cliente de sesión (RLS de `clients`). Vincular escribe
  // SOLO por la RPC `chatwoot_vincular_contacto` (solo service_role), llamada con el cliente de servicio después de los
  // candados, que vuelve a comprobar al actor, el tenant y la ficha, y audita.
  // SDD-0673 sumó cinco en `tracking/[id]/actions.ts` (490 → 495):
  // `::previewCorrectShipmentMeasures`, `::correctShipmentMeasures`, `::previewSplitShipment` y
  // `::splitShipment` llaman a `capabilityDenial(supabase, "correct_shipment_measures" | "split_shipment")`
  // antes de leer nada y escriben SOLO por las RPC `correct_shipment_measures` y `split_shipment` (0563),
  // que repiten operations/admin activo y el tenant de la sesión. `::updateShipmentGroupReference`
  // llama a `moduleEditDenial(supabase, "tracking")` al tope y escribe una sola columna nota por la RLS.
  // SDD-0674 sumó `embarques/facturar-actions.ts::facturarExc0674Action` (495 → 496):
  // `moduleEditDenial(supabase, "invoices")` al tope y después `rolFacturaExc0674` (solo accounting y
  // admin; Sam, 2026-11-18). Escribe SOLO por la RPC `exc0674_facturar` (0564, security definer), que
  // repite en la base el rol, el tenant y la lista transitoria y deja el evento en la misma transacción.
  // El cliente de servicio se usa después, solo para el correo.
  // SDD-0690 sumó `embarques/facturar-actions.ts::emitirPreordenesExc0674Action` (496 → 497): los mismos
  // candados al tope (`moduleEditDenial(supabase, "invoices")` y `rolFacturaExc0674`). Escribe SOLO por la
  // RPC `exc0674_emitir_borradores` (0569, security definer), que repite rol, tenant, lista transitoria y
  // estado `borrador`, y deja el evento en la misma transacción. El cliente de servicio, solo para el correo.
  // SDD-0704 F1-A sumó `admin/ia/actions.ts::guardarTopeAction`, `quitarTopeAction`, `guardarCuentaAction`,
  // `guardarModeloAction` y `quitarModeloAction` (497 → 502): `moduleEditDenial(supabase, "admin")` al tope, luego
  // `platformAdminDenial` y la reautenticación con contraseña si afloja el freno. Escriben SOLO por las RPC de la 0570
  // (security definer), que repiten superadministrador, tenant, motivo y barrera, y dejan el evento `ia_config`.
  // SDD-0704 F1-B sumó `admin/ia/actions.ts::guardarCadenaAction` (502 → 503): los mismos candados al tope
  // (`moduleEditDenial(supabase, "admin")` y `platformAdminDenial`). Escribe SOLO por la RPC `ia_guardar_cadena`
  // (0571, security definer), que repite superadministrador, tenant y motivo, y deja el evento `ia_config`.
  // SDD-0712 cambió `clientes/merge-actions.ts` (503 → 505): sale `mergeClientsAction` y entran tres.
  // `searchClientsForMergeAction` y `previewMergeAction` solo leen: `moduleViewDenial(supabase, "clients")` al tope.
  // `mergeClientsManualAction` escribe: `moduleEditDenial(supabase, "clients")` y además exige admin, operaciones o
  // comercial (Sam, 2026-11-23). Las tres van por RPC de la 0572 (security definer) que repiten rol y tenant.
  // SDD-0714 sumó `_actions/apariencia-actions.ts::guardarAparienciaAction` (505 → 506), en EXCEPCIONES:
  // la sesión válida es su candado antes de `updateUser` (ver su entrada).
  // SDD-0735 sumó `_actions/acciones-rapidas-actions.ts::guardarAccionesRapidasAction` (536 → 537), en
  // EXCEPCIONES: misma naturaleza propia que la apariencia (ver su entrada).
  // SDD-0688: `tracking/[id]/datos-lectura-actions.ts::leerDatosEnvio` (506 → 507).
  // El analizador reconoce moduleViewDenial/moduleEditGate antes del primer SELECT,
  // sin escrituras; no requiere una entrada en EXCEPCIONES ni en DEUDA.
  // SDD-0718 sumó `embarques/preorden-actions.ts::leerPreordenesExc0674Action`, `guardarPreordenExc0674Action` y
  // `crearPreordenExc0674Action` (507 → 510): las tres llaman a `moduleEditDenial(supabase, "invoices")` y a
  // `rolFacturaExc0674` (accounting y admin) antes de leer o escribir. Guardar y crear escriben SOLO por
  // `updateInvoice` y `createInvoice` de Facturación, que repiten su candado y van por la RLS de `invoices`;
  // ninguna emite. Pasan el veredicto por acción sin entrar en EXCEPCIONES ni en DEUDA.
  // SDD-0626 (botón de pausa) sumó `admin/oficina-virtual/actions.ts::cambiarPausaAction` (510 → 511): los mismos dos
  // candados al tope (`moduleEditDenial(supabase, "admin")` y `platformAdminDenial`) y escribe SOLO por la RPC
  // `office_cambiar_pausa` (0541), con la sesión del usuario, que repite `is_platform_admin()` y exige el motivo.
  // Adenda propuesta SDD-0488 (511 → 517): `getManualCollectionIdentity`, `getManualCollectionReceipt`
  // y `getManualCollectionBalance` en Cobranzas y Facturación, con gate de vista de su módulo.
  // `registerCollection` y `registerPayment` conservan el gate de edición antes del adaptador.
  // SDD-0488, 0581 (517 → 519): `recoverManualCollectionEntry` de ambos módulos
  // exige moduleEditGate antes de recuperar el asiento del recibo, sin registrar otro cobro.
  it("el inventario de acciones exportadas no se mueve en silencio", () => {
    // SDD-0071 §15. Siete acciones de pagos previos (519 → 526).
    // SDD-0718. Consulta, cuentas y alta del catálogo (526 → 529).
    // SDD-0721. Guardar el plan manual de seguimiento (529 → 530).
    // SDD-0725. Crear cliente desde «Asignar cliente» (530 → 531).
    // SDD-0727. Lista, cuentas, guardado y activación del catálogo en Inventario (531 → 535).
    // SDD-0728. Guardar prefijo/relleno de numeración de notas de entrega (535 → 536):
    // `admin/numbering-actions.ts::updateInvoiceNumberingAction` llama a
    // `moduleEditDenial(supabase, "admin")` antes de leer/escribir y además exige
    // `getStudioAccess(...).role === "admin"`; la RPC 0601 revalida admin activo
    // del tenant y audita el cambio en la misma transacción.
    // SDD-0735. Guardar la personalización del menú de acciones rápidas (537).
    // SDD-0753. Captura e importación del presupuesto en Reportes (537 → 540):
    // `reportes/presupuesto/actions.ts` exporta tres acciones nuevas
    // (`guardarPresupuestoLineaAction`, `eliminarPresupuestoLineaAction` e
    // `importarPresupuestoCsvAction`); las tres llevan `moduleEditGate(supabase,
    // "accounting")` al tope antes de leer o escribir y pasan el veredicto por
    // acción sin entrar en EXCEPCIONES ni en DEUDA.
    // SDD-0761/0762 suma `reportes-memorizados/actions.ts` con once acciones
    // (540 -> 551): `cargarMemoriasAction` lee con `moduleViewDenial(supabase,
    // "reports")` al tope y las diez mutaciones llevan
    // `moduleEditDenial(supabase, "reports")` antes de tocar datos; todas pasan
    // el veredicto por accion sin entrar en EXCEPCIONES ni en DEUDA.
    expect(reportes.length).toBe(551);
  });

  it("el tamaño de las dos listas está congelado", () => {
    // Bajar estos números es progreso y hay que actualizarlos; subirlos exige
    // defender por escrito cada entrada nueva en una PR.
    // SDD-0624: DEUDA 24 → 3 (17 con gate central; las 4 del perfil propio,
    // verificadas, a EXCEPCIONES 20 → 24). Quedan las 3 de tarifas (SDD-0622).
    expect({
      excepciones: Object.keys(EXCEPCIONES).length,
      deuda: Object.keys(DEUDA).length,
    // SDD-0622 sacó de DEUDA `cotizador::lookupSuggestedRate` (ver Cotizador),
    // `tracking/[id]::lookupRateForNewDestination` (editar Tracking + ver
    // Cotizador) y `tarifas::previewRatesImportAction` (editar Tarifas): 3 → 0.
    // SDD-0712: EXCEPCIONES 24 → 26. Las dos acciones nuevas de `clientes/merge-actions.ts` solo leen
    // (búsqueda y vista previa) por RPC `stable` de la 0572, con `moduleViewDenial` al tope; el analizador
    // cuenta toda RPC como escritura. Defendidas en la PR y en la entrada de cada una.
    // SDD-0714: EXCEPCIONES 26 → 27. `guardarAparienciaAction` escribe solo el metadata propio con sesión
    // válida; no hay módulo que gatear. Defendida en la PR #802 y en su entrada.
    // SDD-0071 §15. Dos lecturas por RPC en Tesorería (27 → 29).
    // SDD-0721: el plan manual usa membresía activa, no la matriz de Naviera (29 → 30).
    // SDD-0735: EXCEPCIONES 30 → 31. `guardarAccionesRapidasAction` escribe solo el metadata propio
    // con sesión válida; no hay módulo que gatear. Defendida en su entrada y en la SDD-0735.
    }).toEqual({ excepciones: 31, deuda: 0 });
  });

  it("las tres acciones de catálogo pasan por el permiso de edición de Facturación", () => {
    const catalogo = reportes.filter(({ rel }) => rel === "facturacion/catalogo-actions.ts");
    expect(catalogo.map(({ r }) => r.name).sort()).toEqual(["crearItemVenta", "cuentasDeVenta", "leerCatalogo"]);
    for (const { r } of catalogo) {
      expect(r.gated, r.name).toBe(true);
      expect(r.editGuard?.name, r.name).toBe("moduleEditGate");
    }
  });

  it("SDD-0727 · las cuatro acciones del catálogo de Inventario llevan el mismo gate", () => {
    const catalogo = reportes.filter(({ rel }) => rel === "inventario/catalogo/actions.ts");
    expect(catalogo.map(({ r }) => r.name).sort()).toEqual([
      "cambiarActivoItem", "cuentasDelCatalogo", "guardarItem", "listarCatalogo",
    ]);
    for (const { r } of catalogo) {
      expect(r.gated, r.name).toBe(true);
      expect(r.editGuard?.name, r.name).toBe("moduleEditGate");
    }
  });

  it("SDD-0753 · las tres acciones de presupuesto llevan el gate de edición de Contabilidad", () => {
    const presupuesto = reportes.filter(({ rel }) => rel === "reportes/presupuesto/actions.ts");
    expect(presupuesto.map(({ r }) => r.name).sort()).toEqual([
      "eliminarPresupuestoLineaAction",
      "guardarPresupuestoLineaAction",
      "importarPresupuestoCsvAction",
    ]);
    for (const { r } of presupuesto) {
      expect(r.gated, r.name).toBe(true);
      expect(r.guard?.name, r.name).toBe("moduleEditGate");
      expect(r.editGuard?.name, r.name).toBe("moduleEditGate");
    }
  });

  it("SDD-0761/0762: las acciones de reportes memorizados llevan candado antes de tocar datos", () => {
    const memorizados = reportes.filter(({ rel }) => rel === "reportes-memorizados/actions.ts");
    expect(memorizados.map(({ r }) => r.name).sort()).toEqual([
      "cargarMemoriasAction",
      "compartirMemoriaAction",
      "crearCarpetaAction",
      "crearMemoriaAction",
      "duplicarMemoriaAction",
      "editarMemoriaAction",
      "eliminarCarpetaAction",
      "eliminarMemoriaAction",
      "renombrarCarpetaAction",
      "renombrarMemoriaAction",
      "revocarAccesoAction",
    ]);
    for (const { r } of memorizados) {
      expect(r.gated, r.name).toBe(true);
      expect(r.guard?.name, r.name).toBe(
        r.name === "cargarMemoriasAction" ? "moduleViewDenial" : "moduleEditDenial",
      );
    }
    const lectura = memorizados.find(({ r }) => r.name === "cargarMemoriasAction")?.r;
    expect(lectura?.guard?.clase).toBe("view");
    expect(lectura?.editGuard).toBeNull();
    for (const { r } of memorizados) {
      if (r.name === "cargarMemoriasAction") continue;
      expect(r.guard?.clase, r.name).toBe("edit");
      expect(r.editGuard?.name, r.name).toBe("moduleEditDenial");
    }
  });

  const previos = reportes.filter(({ rel }) => rel === "tesoreria/pagos-previos-actions.ts");
  const lecturas = [
    ["listarPagosPrevios", "leerLista"],
    ["consultarPagoPrevio", "consultar"],
  ] as const;

  it("Pagos previos conserva dos consultas y cinco acciones con permiso de edición", () => {
    const edicion = ["contextoPagoPrevio", "decidirPagoPrevio", "ejecutarPagoPrevio",
      "regularizarPagoPrevio", "solicitarPagoPrevio"];
    expect(previos.map(({ r }) => r.name).sort()).toEqual([...lecturas.map(([nombre]) => nombre), ...edicion].sort());
    for (const { r } of previos) {
      if (!edicion.includes(r.name)) continue;
      expect(r.gated).toBe(true);
      expect(r.editGuard?.name).toBe("moduleEditGate");
    }
  });

  it.each(lecturas)("%s comprueba la vista antes de la RPC de consulta", (nombre, helper) => {
    const r = previos.find(({ r }) => r.name === nombre)?.r;
    if (!r?.guard || !r.firstAccess) throw new Error(`Falta el permiso o la consulta de ${nombre}`);
    expect(r.guard).toMatchObject({ name: "moduleViewDenial", clase: "view", viaHelper: null });
    expect(r.guard.pos).toBeLessThan(r.firstAccess.pos);
    expect(r.firstAccess.label).toBe(`${helper}→rpc("list_purchase_payment_requests")`);
    expect(r.firstWrite).toEqual(r.firstAccess);
    expect(r.editGuard).toBeNull();
  });

  for (const { rel, r } of reportes) {
    const clave = `${rel}::${r.name}`;
    it(`${clave} tiene un candado antes de tocar datos`, () => {
      const lista = listaDe(clave);

      if (!r.gated && !lista) {
        throw new Error(
          `${clave} (línea ${r.line}) ${r.problem}.\n` +
            `Agregá un guard de rbac-guard al TOPE de la acción, o —si de verdad no lo ` +
            `necesita— documentá la excepción en EXCEPCIONES / DEUDA de este archivo, con ` +
            `su motivo escrito. Una acción nueva no puede nacer sin candado.`,
        );
      }
      if (r.gated && lista) {
        throw new Error(
          `${clave} ya está gateada (${r.guard?.name} en la línea ${r.guard?.line}) → ` +
            `quitá su entrada obsoleta de ${lista}. Si era DEUDA, es una deuda pagada.`,
        );
      }
    });
  }

  it("ninguna entrada de las listas apunta a una acción que ya no existe", () => {
    const vivas = new Set(reportes.map(({ rel, r }) => `${rel}::${r.name}`));
    const huerfanas = [...Object.keys(EXCEPCIONES), ...Object.keys(DEUDA)].filter(
      (k) => !vivas.has(k),
    );
    expect(huerfanas).toEqual([]);
  });

  it("toda entrada lleva un motivo escrito, no un placeholder", () => {
    const flojas = Object.entries({ ...EXCEPCIONES, ...DEUDA })
      .filter(([, motivo]) => motivo.trim().length < 40)
      .map(([clave]) => clave);
    expect(flojas).toEqual([]);
  });
});
