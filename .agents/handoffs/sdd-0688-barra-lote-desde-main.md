# Handoff · SDD-0688 · Barra de acciones por lote desde main (fase 14)

Fecha: 2026-11-30 · Worker (subagente) encargado por Dir_DTD · Estado: implementado, sin push ni PR.

- Worktree: `C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a448043435f402790`
- Rama: `SoftAgentes/0688-barra-lote-desde-main`, creada desde `origin/main` `c985dabc7` (incluye #830, corte de Operación). Sin `fetch`.
- Fuente: cadena `5227e7bb2` (base `fc36b40c5`).
- Spec: `docs/specs/0688-rebrand-simetria-pantallas/spec.md` §24.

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
- `docs/specs/0688-rebrand-simetria-pantallas/spec.md` (§24) y este handoff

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

## Correcciones de la revisión independiente

Sobre `fa05f4799`. `actions.ts`, la validación del servidor y la regla de filas no cambian.

- **MEDIA · Despacho, resultado viejo** (`DispatchClient.tsx`). El resultado de `useActionState` lleva la clave `envio` del envío que lo pidió. La clave sube al abrir el panel y cuando el usuario cambia la selección (marcar, limpiar, cantidad), salvo con un envío en curso, cuyo resultado tiene que verse al llegar. Solo se pinta el resultado con la clave vigente, así que el éxito o el error de un lote no aparece al abrir otro. Sin efectos: la clave cambia en manejadores. `CreateOdDrawer.tsx` no cambia: recibe el resultado ya filtrado.
- **MEDIA · CN, aviso fijo** (`AlmacenCnClient.tsx`). Botón «Cerrar aviso» (`type="button"`, `aria-label`, 32×32 px mínimo) que hace `setFeedback(null)`. El padre cuenta las veces que el usuario empieza una selección desde cero (marcar con cero marcadas); la barra borra el aviso cuando cambia esa cuenta. Los recortes del servidor no cuentan, y durante un envío el aviso ya está vacío, así que el resultado que llega después se ve. No se borra por tiempo. Clave nueva `warehouse_cn.bulk.dismiss_feedback` en `lib/i18n/es-VE/warehouse.ts` («Cerrar aviso») y `zh-CN` («关闭提示», pendiente de revisión nativa como el resto del archivo).
- **BAJA · Cola QR, panel que se cierra en pleno envío** (`QrQueueClient.tsx`, `BatchPrintDrawer.tsx`). La acción sube del panel a `QrQueueClient` para saber si hay envío en curso. Con `isPending` la selección no se poda ni el panel se cierra; al terminar se poda. Si hay un resultado de esta apertura (error u éxito), el panel sigue abierto aunque no queden órdenes, con el envío deshabilitado (0 órdenes), para que el error se lea. Cada apertura lleva su clave, como en Despacho.
- **BAJA · Despacho, texto de `JSON.parse`**. Si no se puede leer la selección: «No se pudo leer la selección; no se envió nada. Vuelve a intentarlo.». El fallo del servidor conserva «No se pudo confirmar la creación…».

Pruebas nuevas (escritas, NO EJECUTADAS):
- Despacho: «tras un éxito, otra selección y su panel no muestran el resultado anterior»; «un error de lectura de la selección dice que no se envió nada».
- CN: «el aviso del lote se cierra con su botón y no se borra solo»; «empezar otra selección borra el aviso del lote anterior».
- Cola QR: «con el envío en curso un refresco que vacía la selección no cierra el panel y el error se ve»; «el error de un envío anterior no aparece al abrir el panel para otro lote».

Riesgos: la acción de Cola QR ahora vive en el cliente padre (el panel recibe `state`, `formAction`, `isPending`); la clave usa el cierre del último render, que es la acción que `useActionState` toma al despachar en React 19. Allowlist añadida: `cola-qr/_components/BatchPrintDrawer.tsx`, `lib/i18n/{es-VE,zh-CN}/warehouse.ts`.

## Pendientes de esta tarea

- Push y PR por el carril con revisión previa (decide el Director).
- Correr las pruebas nuevas en CI.

## FUERA DE ALCANCE DETECTADO

- La barra no dice explícitamente «N marcadas quedaron fuera»: lo dice con la cuenta y los códigos. Un aviso explícito pediría claves nuevas en `lib/i18n` es-VE y zh-CN.
- `NewReceiptDrawer.tsx`: guarda de reentrada `if (registroEnCurso.current) return;` de la cadena, sin traer (es la recepción, no el lote).
- `BatchPrintDrawer.tsx`: el plural arma «ordenes» sin tilde («Imprimir 2 ordenes», «2 ordenes a procesar»); también «Marcalas» con voseo en el párrafo del panel.
