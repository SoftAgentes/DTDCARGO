# sdd-0688-esqueleto-carga-v2 — esqueleto de carga sin cambiar códigos HTTP

## OBJETIVO ORIGINAL
Encargo del Director (Dir_DTD), 2026-11-30: rehacer la fase 12 de la 0688 (esqueleto de carga) tras CHANGES REQUESTED al primer intento `ec08f96ca` (sin fusionar). El primer intento envolvía `children` del layout del Studio en `PresentacionCarga`, que los metía en un `<Suspense fallback={null}>`: todo `redirect()`/`notFound()` de módulos pasaba de 307/404 a 200 con redirección en el cliente. Lo mismo hace un `loading.tsx` con la página de su segmento y los segmentos de abajo.

- Worktree: `C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a9912a983dcb5a4da`.
- Rama: `SoftAgentes/0688-esqueleto-carga-v2`, desde `origin/main` = `c985dabc7`. Sin fetch, push ni PR.

## COMPLETADO
- `PresentacionCarga` sin `Suspense` ni `use()`: el mínimo visible del esqueleto se sostiene ocultando el contenido con `display: none` (sigue montado). Prueba existente intacta y una nueva: lo que suspende dentro del ámbito llega al límite de afuera.
- Layout: `<PresentacionCarga>{children}</PresentacionCarga>` en `.studio-content`. Hace falta: `CargaVisible` nace con `visibility: hidden` y solo el ámbito lo presenta; sin él, el `loading.tsx` no se ve.
- `loading.tsx` solo en `dashboard` y `tracking/nuevo` (2 de 21).
- Contrato nuevo `app/studio/(app)/__tests__/esqueleto-carga-contrato.test.tsx` con análisis en `esqueleto-carga-analisis.ts` (sin JSX, se puede correr con `node`). Adenda §22 en la spec 0688.

Tabla (rastreo del análisis, verificado con `node` sobre el árbol):

| Segmento | Gate de vista | redirect/notFound/forbidden por debajo | Decisión |
|---|---|---|---|
| dashboard | ninguno (todos los roles) | no | entra |
| tracking/nuevo | `tracking/layout.tsx` (fuera) | no | entra |
| tracking | layout (fuera) + página | `requireModuleView` en page; `notFound` en `[id]` | fuera |
| tracking/[id] | `tracking/layout.tsx` | `notFound` en page | fuera |
| clientes | layout + página | `requireModuleView` en page; `ClientDetailContent`, `notFound`, alias con `redirect` | fuera |
| clientes/[markbox] | `clientes/layout.tsx` | `ClientDetailContent` (`redirect`/`notFound`); `notFound` en estado de cuenta | fuera |
| clientes/[markbox]/estado-de-cuenta | layout + `requireModuleView("invoices")` en page | `notFound` | fuera |
| clientes/duplicados, migrar-legado, registros-link | layout + página | `requireModuleView` en page (redundante) | fuera |
| clientes/ficha/[markbox] (alias) | página | `redirect` | fuera |
| clientes/@ficha | página del slot | `requireModuleView` + `ClientDetailContent` | fuera |
| cn, crm | solo la página | `requireModuleView` | fuera |
| cobranzas | layout + página | `requireModuleView` en page; `redirect` en recibo | fuera |
| cobranzas/recibo/[code] | layout + página | `redirect("/studio/login")` | fuera |
| embarques | layout + página | `requireModuleView` en page; alias y slot | fuera |
| embarques/@ficha | página del slot | `requireModuleView` + `ClientDetailContent` | fuera |
| embarques/ficha-cliente/[markbox] (alias) | página | `redirect` | fuera |
| facturacion | layout + página | `requireModuleView` en page; `notFound` en `[code]` | fuera |
| facturacion/[code] | layout + página | `notFound` | fuera |

## VALIDACIÓN
- `pnpm install`, verify, build, vitest, lint, typecheck: NO EJECUTADO (PC con poca memoria, sin turno). La validación es el CI.
- Análisis del contrato ejecutado con `node` (type stripping) sobre el árbol real y sobre árboles ficticios: PASÓ (2 entran, 19 fuera con su motivo; mutantes de página, hija dinámica, slot, layout hijo, helper, componente, acciones de servidor y comentarios dan lo esperado; el layout real da `null` y los dos mutantes de `Suspense` se detectan).
- Prueba de `PresentacionCarga`: no corrida; el razonamiento frame a frame del caso «conserva el skeleton hasta --dur» da el mismo resultado sin `Suspense`.

## PENDIENTES DE ESTA TAREA
- CI y revisión independiente. Carril: lo decide `scripts/carril.mjs` (toca el layout del Studio, no permisos).
- Comprobar en la revisión, con un servidor, que una ruta sin acceso responde 307 y `/studio/tracking/<id inexistente>` 404 con la rama.

## FUERA DE ALCANCE DETECTADO
- Para que más módulos tengan esqueleto: mover la puerta de `cn` y `crm` a un `layout.tsx`, quitar el `requireModuleView` redundante de las páginas con layout que ya lo exige, y llevar los `notFound()`/`redirect()` de las páginas dinámicas a un layout del segmento. Toca permisos: corte aparte con revisión previa.
- `rbac-view-guard.test.ts` acepta puertas en la página; si se mueven a layouts, revisar ese contrato.

## HANDOFF AL DIRECTOR
Riesgos para el CI: el contrato lee el árbol por texto (regex de imports y un lector mínimo de JSX para el layout); tiende al falso positivo (cualquier `redirect(` en un archivo alcanzado cuenta). Límites: no ve `import()` dinámico, y en el layout solo mira el archivo que cada envoltorio importa (no sigue re-exports como `@/lib/i18n`). `PresentacionCarga.test.tsx` y el contrato nunca corrieron en Vitest sobre esta rama. Impacto documental: spec 0688 §22.
