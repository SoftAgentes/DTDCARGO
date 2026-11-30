# Handoff · SDD-0688 fase 10 · Portal, botones y mensajes (desde main)

- **Owner:** Worker (subagente del encargo de Dir_DTD), claim `worker-0688-fase10-portal`.
- **Ruta:** `.claude/worktrees/agent-ae23ee64e3fd040af` · **Rama:** `SoftAgentes/0688-fase10-portal-desde-main` · **Base:** `origin/main` `c985dabc7` (sin fetch).
- **SDD:** 0688, fase 10 (§5, §11.3 opción 2). Adenda: spec §25.
- **Permisos:** commits locales. Sin push, PR, merge ni producción.

## Objetivo

Botones y mensajes del Portal con las reglas 1 a 9 (BTN-01 v1.3 y AVS-01 v1.1 en SDD-0165 §17). Las medidas no entran.

## Completado

- Inventario medido (spec §25): 0 `<button>` sin `type`; 4 envíos deshabilitados sin `aria-busy`; 2 botones sin candado de doble clic o sin «trabajando»; 6 avisos fuera de su lugar; 0 «OK» o «Aceptar». Reportar pago y Cancelar reporte ya cumplían.
- Perfil: candado con ref y `aria-busy` en Quitar foto, Quitar empresa y Cancelar solicitud. «Cancelar» espera mientras la acción trabaja. Los avisos quedan encima de sus botones. Copiar código sale de `49c5f6c19`: dice «Copiando…» y si el portapapeles falla deja el código para copiarlo a mano. «+ Agregar» pasa a «+ Agregar dirección» y el aviso de eliminar dirección queda encima.
- En el formulario de empresa, el aviso pasa de la cabecera a encima del pie.
- Inicio y Soporte: «Desactivar» pasa a «Desactivar notificaciones».
- Cotización y Avanzar estimado: el aviso queda encima del pie. Avanzar estimado lleva además `role="alert"`.
- Proveedores: `aria-busy` en «Sí, borrar».
- Academia: Marcar lección sale de `49c5f6c19`. Tiene candado con ref; si hay un corte, revierte y avisa encima del botón. Conserva el error que devuelve la acción.
- Pruebas: el contrato `app/portal/__tests__/botones-portal-contract.test.ts` y la prueba de comportamiento `app/portal/botones-doble-clic-0688.test.tsx`.

## Validación

- Contrato: PASÓ con un arnés de Node 26 (strip-types) que simula `describe`, `it` y `expect`. Sin vitest, por encargo. Da 14 de 14, mutantes incluidos. El primer intento encontró dos fallos del propio contrato: un `accept="image/*"` abría un comentario falso y se tragaba el código de `NewPurchaseForm`, y la comprobación «el Portal no importa del Studio» chocaba con `PortalPaymentConfirm`, que importa `ConfirmDialog`. Se corrigió el primero (con el mutante M2b) y se retiró la segunda.
- `git diff --check`: PASÓ.
- NO EJECUTADO, por encargo: PC sin turno, sin `node_modules` ni `pnpm`. Quedan sin correr vitest (las dos pruebas nuevas y las vecinas), lint, tipos, build y verify. La validación es el CI.

## Riesgos para el CI

- `botones-doble-clic-0688.test.tsx` supone que `onSubmit` con `preventDefault` corta la acción de un `<form action>` en React 19.3, y que dos `fireEvent.click` dentro de un mismo `act` llegan antes de que se pinte `disabled`.
- En Reportar pago, la prueba completa el `FileList` nativo y envía con `fireEvent.submit` (patrón de `payment-report-ui.test.tsx`), y espera que `request_id` y `report_id` viajen en el `FormData`.
- Lint de React Compiler: la ref que va como prop se llama `cancelSentRef` para que se trate como ref.

## Correcciones de la revisión independiente

- Merge de `origin/main` `04fb54a58`: el único conflicto fue la spec; la adenda de esta fase pasa de §22 a §25, después de las §22-§24 de `main`.
- Bloqueante · `botones-doble-clic-0688.test.tsx`, Reportar pago: `user.upload` solo no llega al `FormData` real en jsdom 29. Se copia el arreglo de `lib/portal/__tests__/payment-report-ui.test.tsx` (`fillForm`: se completa el `FileList` nativo y se comprueba `FormData.get("proof")`) y el envío va con `fireEvent.submit`. El doble clic se expresa como dos `fireEvent.submit` dentro de un mismo `act`; el candado que se mide es `busyRef` del componente. Se comprueba aparte que el botón es `type="submit"`.
- Menor · maquetación: `AdvanceToCotizacionButton` recupera `whitespace-nowrap` y `PortalPushOptIn` recupera `shrink-0` (y pierde el `text-right` agregado), como en `main`. La etiqueta no cambia en el primero; en el segundo, «Desactivar notificaciones» cabe sin cortarse, así que no hacía falta tocar medidas.
- Menor · `BillingIdentityCard` y `DataChangeEditor`: el aviso de error sale del bloque de confirmación y queda justo encima de él (sigue encima de los botones, regla 9), así sigue a la vista al pulsar Cancelar o «No, seguir esperando», como en `main`. Sin cambios de lógica.
- Validación: NO EJECUTADO por encargo (sin pruebas, build ni `pnpm`). Queda para el CI.

## Pendientes de esta tarea

- Que el CI corra las dos pruebas nuevas. Recorrido visual en claro y oscuro.
- Textos para que Sam los vea: tabla de §25.

## FUERA DE ALCANCE DETECTADO

- El vocabulario (Borrar, Nuevo caso, Reintentar, Comparar, Descargar / imprimir, Volver), más de tres acciones por grupo en Etiquetas y en la fila de dirección, el icono a la derecha en unas doce acciones y `truncate` o `nowrap` en el cromo. Todo queda listado en §25 como pendiente.
- `app/portal/__tests__/avisos-portal-contract.test.ts` usa el mismo quitacomentarios ingenuo (`/\/\*[\s\S]*?\*\//`). Hoy no le afecta, pero un `accept="image/*"` en una de sus 11 pantallas le escondería código.
- `PortalPaymentConfirm` importa `ConfirmDialog` del Studio desde el Portal. Parece una excepción vigente; no se tocó.

## Impacto documental

- Spec 0688, §25: allowlist, inventario, tabla de textos y pendientes.
- `PortalFieldError`: el comentario de `nivel="formulario"` ahora dice que va encima del pie.
- Sin cambios en políticas.
