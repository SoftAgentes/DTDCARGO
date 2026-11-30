# Handoff · SDD-0688 corte 12 · Clientes desde main

Rama `SoftAgentes/0688-clientes-desde-main` (base `8d9e834f7` + `27d762aea`). Sin push ni PR. Pruebas no ejecutadas (PC sin turno): validación = CI.

## Hecho
Ver adenda §18 de la spec 0688 (allowlist). Solo UI de `app/studio/(app)/clientes`. Main no tocó esa carpeta después de `fc36b40c5`: 0669, 0712 y 0715 intactas.

## Dejado como en main
- Cifras 0687: `[markbox]/estado-de-cuenta/page.tsx` y sus pruebas, `ClientAccountHeader.test.tsx`.
- Consultas, acciones, permisos y campos mostrados: sin cambios.

## Pendiente de esta tarea (otros cortes)
- 8 `loading.tsx` de Clientes: requieren `PresentacionCarga` en `(app)/layout.tsx`.
- `ClientDrawer.tsx` completo (pie con `DrawerFooter` ampliado, aviso de alta con advertencia, rastro con filtros, `useSearchParams`) y su prueba: requiere `DrawerFooter` con `className`, `destructiveAction`, `primaryAction`. Aquí solo `tamano="sm"` y clases.
- `FusionPanel`: falta `className` en `DrawerFooter`; `.studio-client-footer` en el CSS queda sin uso hasta entonces.

## FUERA DE ALCANCE DETECTADO
- Ninguno nuevo.

## Riesgos CI
- `ClientsClient.*.test.tsx` ahora mockean `usePathname` (lo usa `useRowHighlight`); `ClientDetailContent` ahora importa `CopiarCodigo` (pruebas `ficha-cliente-page` y `panel-routes` no ejecutadas).
- Documental: spec §18; sin registro de componentes nuevo.

## Correcciones de la revisión independiente
- `ShippingMarkChip.tsx`: se retiró lo relativo a Escape (listener con modal superior, `stopPropagation`, foco al disparador y `data-escape-owner`); el Escape queda como en la base. Se conservan el foco al cancelar la edición y los ajustes de reflujo.
- `ShippingMarkChip.escape.test.tsx` borrado: sus dos casos (Escape del chip y modal superior) dependen del cambio de `useDialogA11y`, que no está en este corte.
- Spec 0688 §18: allowlist corregida (sin esa prueba ni el Escape del chip).

## Pendiente de esta tarea (corrección)
- El Escape del chip (cerrar solo el elemento superior, `data-escape-owner`) y su prueba van con el corte de base de paneles (`useDialogA11y`).
- Reglas CSS sin uso hasta el corte del pie de panel: `.studio-client-footer` y `.studio-client-gps` en `clientes-paneles.css`.

## FUERA DE ALCANCE DETECTADO (corrección)
- Ninguno nuevo.
