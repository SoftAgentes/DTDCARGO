# Handoff · SDD-0688 · Barra de acciones por lote desde main (fase 14)

Fecha: 2026-11-30 · Worker (subagente) encargado por Dir_DTD · Estado: implementado, sin push ni PR.

- Worktree: `C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a448043435f402790`
- Rama: `SoftAgentes/0688-barra-lote-desde-main`, creada desde `origin/main` `c985dabc7` (incluye #830, corte de Operación). Sin `fetch`.
- Fuente: cadena `5227e7bb2` (base `fc36b40c5`).
- Spec: `docs/specs/0688-rebrand-simetria-pantallas/spec.md` §22.

## Hecho

Medido con `git diff origin/main 5227e7bb2` sobre `cn/`, `cola-qr/` y `despacho/`: en `AlmacenCnClient.tsx`, `QrQueueClient.tsx`, `DispatchClient.tsx` y `CreateOdDrawer.tsx` la diferencia es solo la selección por lote (lo de presentación ya entró con #830), así que se tomó la versión de la punta de esos cuatro archivos y se revisó línea a línea. No hay pieza compartida nueva: la barra de CN es `BulkBar` local; Cola QR usa `BatchPrintDrawer` y Despacho `CreateOdDrawer`, ambos con `DrawerFooter` de main.

Ajustes a mano sobre la punta:
- `AlmacenCnClient.tsx`: la reserva de alto de la barra (`ResizeObserver`) sale si el entorno no lo tiene. Sin esto, `__tests__/AlmacenCnClient.borrado.test.tsx` de main (no simula `ResizeObserver`) rompería en jsdom.
- `AlmacenCnClient.test.ts`: en vez de quitar la aserción de la key, la cambia a `key={scope}` con `scope = params.toString()`.
- `seleccion-lote.test.tsx`: caso nuevo de doble envío en Cola QR (botón deshabilitado en curso, un segundo clic no llama de nuevo, ids `["B"]`).

## Comprobación de seguridad (lectura del código)

- **Filas que se envían.** En los tres módulos la selección efectiva es `marcadas ∩ filas que llegaron del servidor` (CN: `props.receipts`; Cola QR: `orders` pendientes y solo en pestaña «cola»; Despacho: `queue` con `boxes_total > 0`). «Marcar todas» usa las mismas filas visibles que main. Ningún camino agrega ids que el usuario no marcó; solo los quita. Las tres tablas pintan todas las filas recibidas (sin paginación ni filtro en el cliente), así que «recibida» = «visible».
- **Despacho.** `createDispatchOrderAction`, `validateCreateDispatchOrderInput` y `actions.ts` no cambian. El servidor ya hacía `Math.min(boxes_shipped, boxes_total)`; el recorte en pantalla repite esa regla para mostrar lo que el servidor hará, no la relaja. El envoltorio del cliente solo puede negarse a llamar al servidor (payload ≠ selección) o pasar el mismo `FormData` sin tocar.
- **Doble ejecución.** CN: `useTransition` + `busy` deshabilita todos los botones y guarda las funciones (`if (busy) return`). Cola QR y Despacho: `useActionState` con `DrawerFooter` deshabilitado mientras `isPending`; «Crear OD» de la barra también se deshabilita en curso.

## Allowlist real

- `app/studio/(app)/cn/_components/{AlmacenCnClient.tsx, AlmacenCnClient.test.ts}`, `app/studio/(app)/cn/_components/__tests__/AlmacenCnClient.seleccion.test.tsx`
- `app/studio/(app)/cola-qr/_components/QrQueueClient.tsx`, `app/studio/(app)/cola-qr/_components/__tests__/seleccion-lote.test.tsx`
- `app/studio/(app)/despacho/_components/{DispatchClient.tsx, CreateOdDrawer.tsx}`, `app/studio/(app)/despacho/_components/__tests__/DispatchClient.seleccion.test.tsx`
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md` (§22) y este handoff

## Comprobaciones

| Comprobación | Estado |
|---|---|
| `pnpm install`, `pnpm verify`, build, vitest, lint, tipos | NO EJECUTADO (PC sin memoria y sin turno, por encargo; validación en CI) |
| Pruebas de los casos pedidos: (a) ids exactos con filtro | Cubierto por diseño: CN «A+B→B: … recibe solo B», Cola QR «A→B por prioridad», Despacho «A+B→B … limita el formulario a B» |
| (b) ocultas no se envían y la barra lo dice | Cubierto por diseño: cuenta «1 seleccionadas» / «1 seleccionada» / «1 paquete seleccionados» y códigos del lote |
| (c) sin doble envío | Cubierto por diseño: CN «pending impide repetir pago», Despacho «pending del panel real bloquea repetir», Cola QR caso nuevo |

«Cubierto por diseño» = la prueba existe; no se ejecutó.

## Riesgos para el CI

- Las pruebas de la cadena son densas (rerender con promesas pendientes, `useOptimistic`); nunca corrieron sobre esta base. Si alguna falla, mirar primero diferencias de `DrawerShell`/`Aviso` entre main y la punta (main tiene `initialFocusRef`, la punta no).
- `setState` durante el render (patrón de la cadena para podar la selección): si ESLint de React 19 lo marca, se resuelve en la misma rama.
- La barra de CN ya no la colchonea un `div` de 96 px fijo, sino el alto medido.

## Pendientes de esta tarea

- Push y PR por el carril con revisión previa (decide el Director).

## FUERA DE ALCANCE DETECTADO

- La barra no dice explícitamente «N marcadas quedaron fuera»: lo dice con la cuenta y los códigos. Un aviso explícito pediría claves nuevas en `lib/i18n` es-VE y zh-CN.
- `NewReceiptDrawer.tsx`: guarda de reentrada `if (registroEnCurso.current) return;` de la cadena, sin traer (es la recepción, no el lote).
