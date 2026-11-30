# SDD-0688 · Tracking, presentación restante (desde main)

- **Owner:** Worker `worker-0688-tracking-residuo` (encargo de Dir_DTD, 2026-11-30)
- **Ruta:** `C:\Users\hailu\Desktop\Developer\DTDCARGO\.claude\worktrees\agent-a78ebeb39ccb3ad3b`
- **Rama:** `SoftAgentes/0688-tracking-residuo-desde-main`, desde `origin/main` `c985dabc7` (sin fetch)
- **SDD:** 0688, adenda §23 de `docs/specs/0688-rebrand-simetria-pantallas/spec.md`
- **Permisos:** commits locales; sin push, sin PR, sin `pnpm`/vitest/build (PC sin turno). Validación: CI.

## Objetivo

Traer de la cadena `5227e7bb2` (base `fc36b40c5`) solo la presentación de Tracking que #816 no cubrió, sin tocar la lógica que #816 reimplementó.

## Medición (M)

`git diff --stat origin/main 5227e7bb2 -- 'app/studio/(app)/tracking' 'lib/studio/tracking*'`: 33 archivos, +1215/−315; `lib/studio/tracking*` sin diferencias. Fuera de los hunks listados abajo, los archivos de producto de la cadena son idénticos a main, y las dependencias de las pruebas (`Aviso`, `ActionButton`, `ClientCombobox`, `Ficha`, `Migas`, `CopiarCodigo`, `AsistenteBorrado`, `ConfirmDialog`, `cbm.ts`) tienen el mismo blob. `useDialogA11y`/`DrawerShell` solo difieren en cosas ajenas (Escape de Shipping Mark; main ya acepta `initialFocusRef`). `cifras.ts` solo añade funciones en la cadena.

Tras aplicar, `git diff 5227e7bb2` en producto de Tracking muestra solo lo excluido (b/c/loading), y `FooterActions`, `ChangeDestinationModal` y `StateActionsPanel` quedan idénticos a la cadena.

## Clasificación

**(a) Presentación: entra**
- `Ficha` en `ShipmentDataPanel` y `ShipmentPlanPanel` (se retira `LecturaSeccion` y `.reading`).
- `ShipmentExamples.module.css` y su clase en 11 campos de 7 componentes; 7 `placeholder` más cortos y genéricos.
- Razones de botón deshabilitado con `aria-describedby` en Carga (corregir/partir), Footer (cancelar/eliminar) y Reasignar (pasar); `Aviso id`; clase de la razón de Guardar.
- `FooterActions`: `initialFocusRef` en lugar de `autoFocus`.
- `CargaDelEmbarque.module.css`: reflujo de los modales; `tabIndex={-1}` en el diálogo.
- `ShipmentHeader`: `Migas` («Tracking / código») en vez de «Volver al listado» y `CopiarCodigo` del código del envío.

**(b) Lógica: fuera (manda main/#816)**
- Retiro de `AccessReadingBoundary` y del foco al error de relectura.
- `puedeCorregirMedidas` → `puedeCorregir` y orden de imports en `page.tsx`.
- `cliente-identidad.ts`, refactor de `ClienteDelEmbarque`, «Sin cliente asignado» / «Nombre no registrado» y el nuevo texto de ayuda de identidad (también lo exige `ocultar-nombres-cn` de main).
- `ReassignClientPanel`: guarda `solicitudRef`, reinicio del motivo, botón «Revisar el cliente», try/catch y escritura tardía.
- Pruebas: `reasignar-orden`, `tracking-permiso-efectivo`, cambios en `ocultar-nombres-cn`, `datos-reservados-actions`, `datos-lectura-actions`, `shipment-edicion-explicita`, `permiso-ficha-page`, bloque de identidad de `shipment-data-panel-cifras`.

**(c) Cifras 0687: fuera** — `fmtNumeroPantalla` en `fmtKg`/`fmtCajas` de `CargaDelEmbarque`.

**Otros fuera:** los tres `loading.tsx` (el layout aún no envuelve `PresentacionCarga`, igual que en los cortes 12, 13 y de Operación).

Cuánto queda fuera (M, `git diff --stat 5227e7bb2` en producto): 14 archivos, +69/−100, todo (b), (c) o `loading.tsx`.

## Privacidad (revisar-datos-ve: no aplica captura nueva)

`Ficha` recibe los mismos pares ya filtrados por #816 (GPS solo si `!nombresOcultos`; medidas igual que antes). Las razones son textos genéricos sin nombres, GPS, peso ni código. `CopiarCodigo` copia `shipment.code`, que ya se muestra; su `aria-label` es «Copiar envío». Ningún campo oculto pasa a `title`, `aria-*`, `data-*` ni portapapeles.

## Pruebas traídas

Nuevas (de la cadena): `ficha-consumidores`, `shipment-form-states` (ambas con `puedeCorregirMedidas`), `tracking-labels`, `tracking-encabezados-render`, `carga-razones`, `tracking-razones-resto`, `footer-retorno-foco`. `ficha-consumidores` y `tracking-encabezados-render` importan `registroFicha` de `scripts/fixtures/tracking-edicion-registro.ts` (ya en main, idéntico al `ficha-registros.ts` de la cadena, que no se trae). Añadido: bloque «medidas de lectura en contenedor» en `shipment-data-panel-cifras.test.tsx`. Ninguna prueba de #816 se toca.

## Validación

- `git diff --check`: PASÓ.
- vitest, lint, tipos, build, `pnpm verify`, `docs:check`, `sdd:check`, `governance:check`: NO EJECUTADO (encargo sin turno; valida el CI).

## Riesgos para el CI (I)

- Pruebas de foco de `footer-retorno-foco` con `userEvent` real: dependen de `useDialogA11y` de main, que difiere de la cadena solo en el Escape de Shipping Mark.
- `tracking-encabezados-render` hace SSR de `ShipmentHeader` con `next/link` real dentro de `Migas`.
- Las fichas de gobernanza de `Ficha`, `Migas` y `CopiarCodigo` siguen con `consumers: []`, como en los cortes de Clientes, Embarques y Cotizador.

## Impacto documental

Adenda §23 en la spec 0688. Sin cambios en documentos canónicos ni en el registro de componentes.

## PENDIENTES DE ESTA TAREA

- CI verde en la cabeza de la PR (cuando el Director publique la rama).
- Recorrido visual claro/oscuro del detalle de Tracking (A11Y-01, VIS-01).

## FUERA DE ALCANCE DETECTADO

- La lógica de la cadena que quedó fuera (sección b) puede tener mejoras reales (p. ej. la guarda de solicitudes concurrentes en Reasignar); si se quiere, va en un corte con revisión previa.
- `loading.tsx` de Tracking: esperan al corte que envuelva `(app)/layout.tsx` en `PresentacionCarga`.
