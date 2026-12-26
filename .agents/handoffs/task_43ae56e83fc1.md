# DTD-AGT-038 · Diseño y pruebas de navegación de Finanzas sin rótulo Tesorería

## IDENTIFICACIÓN

- Objetivo original: quitar «Tesorería» como rótulo de menú sin borrar CxP, pagos, pagos previos, proveedores, bancos ni guardas; ubicar Rendiciones (SDD-0069) en Centro de reportes; documentar el mapa sin duplicados y probar rutas reales y permisos. Sin implementar la maqueta master global.
- Owner: Orca session `orca_session_id:8b9a6ddf-3c9b-4243-9463-480d82fb3f38`.
- Task ID / Dispatch: `task_43ae56e83fc1` / `ctx_c12273c523df`.
- Worktree: `C:/Users/hailu/Desktop/Developer/Orca/DTDCARGO/amberjack`.
- Rama: `SoftAgentes/dtd-agt-038-menu` (sin upstream, sin push).
- Base verificada: `origin/main` = `8c7390ce0`; rama creada/alineada a esa base; árbol limpio al iniciar.
- Estado de tarea: lista-para-revision.
- SDD: NO reservada. `pnpm sdd:next` falló con `ENOENT: no such file or directory, stat 'C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a4522bb7f0ad5dce3'` (worktree registrado y ausente en el inventario compartido). Por el runbook, inventario incompleto no anuncia número libre: no se inventó número ni se tocó otro worktree. Queda pendiente que Dirección asigne/reserve la SDD y agregue la allowlist cuando el inventario vuelva a estar completo.

## COMPLETADO · MAPA DE MENÚ PROPUESTO Y APLICADO

Mismo grupo `FINANZAS` y mismos padres; sin entradas duplicadas ni rutas nuevas:

- **Facturación y cobro**: Facturación `/studio/facturacion` · Cobranzas `/studio/cobranzas` (sin cambios).
- **Gastos y caja**:
  - Gastos `/studio/gastos` (guard `expenses`), conserva su badge de alertas.
  - Cuentas por pagar `/studio/tesoreria` — reemplaza el rótulo de menú «Tesorería» (nuevo campo `menuLabel`; el módulo sigue siendo `treasury` con `label: "Tesorería"` para RBAC/accesos). La página conserva sus 4 pestañas: **Cuentas por pagar** (con «+ Nueva CxP» y pago desde `BillDrawer`), **Pagos** (historial de órdenes y remesas), **Pagos previos** y **Proveedores**; y el selector de cuentas de caja/banco (`listCashAccounts`) del pago. Guard `requireModuleView("treasury")` intacto; enlaces existentes de ficha de OC `/studio/tesoreria?tab=previos&cxp=…`, libro control y documentos siguen iguales.
  - Financiero China `/studio/financiero-china` (admin-only, sin cambios).
  - Rendiciones ya no aparece en este grupo; su acceso pasa a Centro de reportes (abajo).
- **Contabilidad y fiscal**: Contabilidad `/studio/contabilidad` (incluye **Bancos / conciliación** en `?tab=conciliacion`, ruta existente y guard `accounting`) · Fiscal `/studio/fiscal`. No se duplica una entrada de menú para la pestaña: se evita apuntar dos veces al mismo módulo.
- **Análisis**: Dirección `/studio/direccion` · Costing & Margen `/studio/costing` · **Centro de reportes** `/studio/reportes` (rótulo de menú actualizado; página existente). El reporte formal **Conciliación bancaria** `/studio/reportes/conciliacion-bancaria` sigue dentro del catálogo.
- **Personal**: Nómina `/studio/nomina`.
- **Centro de reportes** gana una tarjeta **Informes a la Operadora** con **Rendiciones** → `/studio/rendiciones`, solo si `canAccessModule(role, "renditions", overrides, grants)` y `isPlatformAdmin(supabase)` (mismo gate que la página: admin + superadmin de plataforma). No entra al catálogo de 35 reportes ni altera sus conteos.
- **Rendiciones (SDD-0069)**: `hidden: true` en `modules.ts` pero conserva `adminOnly: true`, `id: "renditions"`, ruta `/studio/rendiciones`, `requireModuleView("renditions")`, comprobación `link.role !== "admin"`, `ROLE_MODULE_ACCESS.renditions = []`, `ADMIN_ONLY_MODULES` y `SUPERADMIN_ONLY_MODULES`; no se tocó su lógica contable, emisión snapshot (`emitRenditionAction`) ni anulación (`voidRenditionAction`). Copy: «Informe quincenal a la Operadora» (no caja chica).

No se implementó la maqueta master global; no se tocaron DB, migraciones, server actions de negocio, cálculos ni RBAC.

## ARCHIVOS

- `lib/studio/modules.ts`: campo `menuLabel`; `treasury` → rótulo de menú «Cuentas por pagar»; `renditions` oculto del menú; `reports` → rótulo de menú «Centro de reportes».
- `app/studio/(app)/_components/StudioSidebar.tsx`: usa `menuLabel` en hoja abierta y lista flotante cerrada.
- `app/studio/(app)/reportes/page.tsx` y `.../_components/CentroReportes.tsx`: acceso admin-only a Rendiciones con gate de módulo + plataforma.
- `lib/studio/busqueda/indice.ts`: alias de búsqueda para Cuentas por pagar/Centro de reportes.
- Pruebas: `app/studio/(app)/_components/__tests__/navegacion-tesoreria.test.tsx` (nueva, 10 casos), `StudioSidebar-cerrado-flotante.test.tsx`, `reportes/__tests__/centro-reportes-page.test.tsx`.
- `docs/actualizaciones/2026-12-26.json` versión `2026.12.26.5` y su prueba en `lib/studio/actualizaciones/__tests__/actualizaciones.test.ts`.

## VALIDACIÓN REAL

- PASÓ: `pnpm test` focal 5 archivos — 5/5 archivos, 109 pruebas (navegación, sidebar cerrado/flotante, centro-reportes componente y página, actualizaciones).
- PASÓ: `pnpm test` relacionados 9 archivos — 9/9 archivos, 151 pruebas (rbac, sidebar tooltip/CRM, AccesoPanel, MapaAcceso, catálogo Faro, búsqueda índice/integración, PermissionsSection).
- PASÓ: `pnpm test "app/studio/(app)/_components/__tests__/navegacion-tesoreria.test.tsx"` tras corrección de tipos — 1/1 archivo, 10 pruebas.
- PASÓ: `pnpm typecheck`.
- PASÓ: ESLint focal (`pnpm exec eslint` sobre los 9 archivos TS/TSX tocados).
- PASÓ: `pnpm docs:check` (742 specs).
- PASÓ: `pnpm sdd:check` (742 specs, 580 migraciones, sin repetidos).
- PASÓ: `pnpm governance:check` (29 políticas, cápsula vigente).
- PASÓ: `git diff --check`.
- FALLÓ: `pnpm sdd:next` (y `node scripts/next-number.mjs --no-fetch`) por ENOENT del worktree ausente indicado arriba; no se creó número de SDD.
- NO EJECUTADO: `pnpm verify`, build completo, e2e, pruebas con Supabase/producción, por alcance focal de diseño/navegación y regla de no tocar datos reales; el CI lo cubrirá en la PR.

## COMMITS

- `daf59000e` — `feat(studio): DTD-AGT-038 menú Finanzas sin rótulo Tesorería y Rendiciones en Centro de reportes` (producto, pruebas, actualizaciones).
- Commit que contiene este documento — handoff durable.

## PR / BRANCH

Sin push, PR, merge ni despliegue, por instrucción. Rama local `SoftAgentes/dtd-agt-038-menu` en el worktree amberjack.

## PENDIENTES DE ESTA TAREA

- Revisión de Sam/Dirección del mapa de menú propuesto.
- Asignar/reservar SDD nueva cuando el inventario esté completo (worktree ausente `.claude/worktrees/agent-a4522bb7f0ad5dce3` bloquea `pnpm sdd:next`) y agregar addendum/allowlist si Dirección lo exige.
- Aplicar la maqueta master global solo si Sam la aprueba (fuera de alcance).

## FUERA DE ALCANCE DETECTADO

- El inventario global de SDD/migraciones falla por un worktree registrado y ausente ajeno; requiere que Dirección lo resuelva sin borrar trabajo de otras sesiones.
- Copy histórico que aún menciona «Tesorería» en enlaces/mensajes internos (p. ej. PoDrawer «Ver pagos previos en Tesorería», libro diario «Anúlala desde Tesorería», guía del asistente): no se cambió porque no es rótulo de menú y tocarlo afecta pruebas/contracts de otras áreas; queda para revisión de copy si Sam lo pide.
- «Bancos/conciliación» no tiene módulo propio: sigue como pestaña de Contabilidad (`?tab=conciliacion`) y reporte formal del catálogo; crear un módulo/ruta dedicada sería otro alcance con RBAC/migración.

## HANDOFF A DIRECCIÓN

Revisar mapa de menú y el acceso admin-only de Rendiciones en Centro de reportes; confirmar si se requiere SDD nueva (bloqueada por inventario incompleto) y allowlist. No hay sesiones consumidoras de esta rama; ownership permanece en la sesión Worker. Sin push ni PR.
