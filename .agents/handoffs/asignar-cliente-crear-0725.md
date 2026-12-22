# Handoff · Crear cliente desde «Asignar cliente» (SDD-0725)

Estado: implementado en la rama `codex/asignar-cliente-crear-0725` (worktree `cambios-2`). Sin push ni PR: falta autorización de publicación.

## Pedido atendido

Retroalimentación sobre `/studio/embarques/ficha-cliente/DTD-0000`, campo `input#reasignar-cliente`: los clientes nuevos no aparecen en la búsqueda y el operador necesita crearlos ahí mismo para poder asignar el embarque. La invitación al Portal se ve después.

## Qué cambió

- `AsignarClienteDialog.tsx`:
  - Junto al campo «Cliente nuevo» hay una acción secundaria «+ Crear cliente nuevo».
  - Abre un alta breve en la misma ventana: tipo (persona/empresa), nombre o razón social obligatorio y cédula/RIF opcional. El nombre se rellena con lo escrito en el buscador si no había un cliente elegido.
  - Al crear, el cliente queda seleccionado (`Shipping Mark · nombre`), corre la vista previa de reasignación y sigue el flujo normal de motivo y guardar.
  - Errores de campo y del servidor se muestran en el formulario; no se selecciona nada ni se pide vista previa si falla.
  - Freno síncrono (`altaRef`) contra doble alta y contra cierre de la ventana a mitad de la petición. «Volver a buscar» conserva el texto escrito.
  - Nota visible: se crea sin acceso al Portal y se podrá completar e invitar después desde su ficha.
- `tracking/[id]/actions.ts`: `createClientForAssignmentAction` con guard de edición de Clientes; delega en el alta canónica.
- `clientes/actions.ts`: `createClientAction` devuelve `createdClient` (id, Shipping Mark, nombre, documento, `person_id`) además de `createdMarkbox`. Sin email no se dispara bienvenida ni `portal_invite_client`.
- `lib/studio/client-types.ts`: `CreatedClientSummary` y `createdClient` en `ClientActionState`.
- `ClientCombobox.tsx`: el mensaje sin coincidencias queda en «Sin coincidencias.» y deja de prometer un registro automático.
- `lib/studio/rbac-actions-guard.test.ts`: inventario de acciones 530 → 531 por la nueva acción gateada.

## Evidencia (real, de esta sesión)

| Comprobación | Resultado |
|---|---|
| `pnpm test` de `ReassignClientPanel.test.tsx`, `alta-devuelve-cliente.test.ts`, `ClientCombobox.test.tsx` | PASÓ — 3 archivos, 26 pruebas |
| `pnpm test` de `tracking/[id]`, `embarques`, `clientes`, `ClientCombobox`, `client-search-action` (`--maxWorkers=2`) | PASÓ — 71 archivos, 825 pruebas |
| `pnpm test lib/studio/rbac-actions-guard.test.ts --maxWorkers=1` | PASÓ — 1 archivo, 540 pruebas |
| `pnpm test app/studio/_components/__tests__ --maxWorkers=2` | PASÓ — 43 archivos, 547 pruebas |
| `pnpm test lib/studio/rbac.test.ts lib/studio/client-types.test.ts lib/studio/client-queries.test.ts` | PASÓ — 2 archivos, 58 pruebas |
| `pnpm typecheck` | PASÓ |
| `pnpm exec eslint` sobre los archivos tocados | PASÓ — 0 errores, 0 advertencias |
| `pnpm lint` completo | PASÓ — 0 errores, 57 advertencias preexistentes en archivos ajenos |
| `node scripts/check-build.mjs` (build de producción + postbuild) | PASÓ |
| `pnpm docs:check` | PASÓ — índice sincronizado con 703 specs |
| `pnpm sdd:check` | PASÓ — sin números repetidos |
| `pnpm governance:check` | PASÓ — 29 políticas, cápsula vigente |
| `pnpm components:check` | PASÓ — CMP-01 válido |
| `pnpm verify` completo (incluye e2e, SQL y schema-rebuild) | NO EJECUTADO — se corrieron sus pasos de producto por separado (lint, typecheck, pruebas, docs, numbering, governance, components y build). El cierre de CI queda para la PR. |

## Revisión de datos personales (acotada)

- Captura sólo nombre y documento opcional en `AsignarClienteDialog.tsx` (formulario de alta breve), por la misma `createClientAction` de `app/studio/(app)/clientes/actions.ts:110`; no agrega columnas, finalidad, destinatarios ni logs nuevos.
- Sin email no se llama `sendWelcomeEmail` ni `portal_invite_client` (`actions.ts:299` y siguientes): el alta breve no invita al Portal.
- No se escribe PII en la bitácora: el motivo de reasignación conserva su aviso de no escribir datos personales.

## Pendiente de esta tarea

- Publicar la rama / abrir PR cuando lo autorice el encargo (no se hizo push).
- Smoke visual con un usuario de Operaciones/Comercial sobre un embarque en `DTD-0000`: buscar un nombre inexistente, crear el cliente, ver la vista previa y guardar.
- Revisión de madrugada o revisión previa según carril: toca `clientes/actions.ts`, escritura de datos personales y permisos de sección; por `scripts/carril.mjs` debe ir por revisión previa.

## FUERA DE ALCANCE DETECTADO

- La nota del formulario dice que la invitación al Portal se hace después desde la ficha; el flujo de invitación posterior (email / link) queda en la ficha del cliente y no se cambió.
- No se puede dar de alta bajo un aliado desde esta ventana: se crea cliente directo de DTD. Si se necesita, es otra tarea con selector de aliado.
- Otras pantallas que usan `ClientCombobox` (cotizador, nuevo embarque, proveedores, actas) siguen sin alta rápida; sólo se corrigió el mensaje engañoso del desplegable.
