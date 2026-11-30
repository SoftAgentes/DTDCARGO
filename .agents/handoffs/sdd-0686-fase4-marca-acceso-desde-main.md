# Handoff · SDD-0686 fase 4, marca y acceso (corte 8 desde main)

Rama: `SoftAgentes/0686-fase4-marca-acceso-desde-main` (base `origin/main` 89f2694dc). Sin push ni PR.

## Hecho

Se trajeron de la cadena `5227e7bb2` (base `fc36b40c5`) solo cambios de color y estilo de la fase 4. Se verificó que `main` no tocó esos archivos desde `fc36b40c5`. Allowlist real en la spec 0686, sección «Fase 4 · corte desde main» (23 archivos).

- Back: `back.css` nuevo, layout, sidebar, dashboard y login (clases en lugar de estilos en línea; sin cambio de lógica).
- Acceso `/entrar`: tokens de acción en lugar de vino; prueba de contrato nueva.
- CBM estudio, etiquetas (Back y Portal), bitácora impresa, PDF de importación de documentos.
- Noticias: `MarkdownLite`, `RouteIdeaPanel`, `StepIndicator` y solo los colores de `Step3Article`.
- `globals.css`: solo `.f2chip`, `.f2seal` y `.f2-hero .top .chips`.

## Cambios de lógica detectados y revertidos

- `app/globals.css`: los bloques de `--portal-nav-*` dependen de `PortalSidebar.tsx`, que mezcla lógica (`onCloseMobile(event)`, `aria-label`, visibilidad del aside). No entran; sin ellos el menú queda como en main.
- `Step3Article.tsx`: se descartó el cableado de `NoticiasActions.css`, `studio-btn-*`, `aria-busy`, `data-accion` y el envoltorio de tokens; solo se aplicaron colores y se quitó un `opacity`.
- Acceso y login: sin cambios de lógica. En `EntrarForm.tsx` solo se retiraron `opacity-60` de estados deshabilitados, ya cubiertos por `cursor-wait`.

## Validación

- `pnpm install`, `pnpm verify`, build, vitest: NO EJECUTADO (orden del encargo; poca memoria, sin turno). La validación será el CI.
- Lectura de cada diff contra main: PASÓ.
- Pruebas añadidas: `rebrand-acceso-0686`, `papel-bd076` (etiquetas), `shipping-box-label-papel`, bloque BD-076 de `reports.test.ts`.

## Pendientes de esta tarea

- CI en verde sobre la cabeza exacta; después, revisión independiente (el carril lo decide `scripts/carril.mjs`; hay `app/entrar`, acceso: probable revisión previa).

## Riesgos para el CI

- `app/entrar/__tests__/rebrand-acceso-0686.test.tsx` lee `app/entrar/[code]/page.tsx` y exige `color: "var(--color-wine-text)"` y el texto «DTD Cargo · Portal del cliente»; ambos existen en main según el mapa, pero no se ejecutó.
- Las pruebas usan `DOMParser` (entorno jsdom).

## FUERA DE ALCANCE DETECTADO

- Correos y `*-notify`, `mail-signature-render`, `recuperar/actions` (otra PR).
- Menú del Portal: `PortalSidebar.tsx`, `PortalSidebar.test.tsx`, `PortalDashboardNorte` y variables `--portal-nav-*` en `globals.css`.
- PDF de factura y estado de cuenta (`lib/studio/pdf/*`): BD-076 mezclado con formato de cifras 0687 (`es-VE`); su prueba `papel-bd076.test.ts` espera `USD 984,25`.
- `app/marca` (`<a>` a `Link`, no es color), y la capa de botones de Noticias (`NoticiasActions.css`, `Step3Article.css`, `PublishModal`, `Step0-2`, etc.) que pertenece a la 0688.
- `app/portal/_components/__tests__/InvoiceRow.test.tsx` e `importes-transferidos.test.tsx`: 0687.

## Impacto documental

Spec 0686 actualizada con la sección del corte. Sin otros documentos.
