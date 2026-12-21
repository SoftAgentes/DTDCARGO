# SDD-0688 · aviso de cambios sin guardar, piloto en Nómina (desde main)

Rama: `SoftAgentes/0688-aviso-sin-guardar-desde-main`, desde `origin/main` (`c985dabc7`). Worktree propio, sin push ni PR.
Origen: commit `59c16c0ba` de la cadena `5227e7bb2`, aplicado a mano sobre la versión actual de main.

## Hecho
- `useNominaDraftGuard.tsx` (hook local, tal cual la cadena) y su cableado en `FeriadoDrawer` y `PuestoDrawer` (`requestClose` en X, velo, Escape y Cancelar; `finish` en éxito y en la eliminación de Puesto; `{draft.dialog}` hermano del form).
- `borradores-piloto.test.tsx` de la cadena: cubre sin cambios cierra directo, con cambios confirma, descartar cierra una sola vez, «Seguir editando» conserva lo escrito y el foco, guardar con éxito no pregunta, Escape con la confirmación abierta solo la cierra.
- Adenda §22 en la spec 0688 con la allowlist.
- `DrawerShell`, `useDialogA11y` y `ConfirmDialog` sin cambios (main ya trae `isTopmostDialog`).

## Validación
NO EJECUTADO: vitest, lint, tipos, verify, build, docs:check y sdd:check (PC con poca memoria, sin turno). La prueba viene de la cadena (107/107 allí con suites vecinas) y no se corrió sobre main; el CI es la primera ejecución.

## Riesgos para el CI
- La prueba se escribió contra la cadena con `width`; main usa `tamano`, no afecta al comportamiento.
- Selectores por nombre accesible («Cerrar», «Puesto activo», «Alcance», «Fecha»): si algo difiere en main, falla ahí.

## Pendientes de esta tarea
Revisión independiente y CI en verde (carril con revisión previa: cambia el cierre de formularios de nómina).

## FUERA DE ALCANCE DETECTADO
- Atrás del navegador, recarga y cambio de ruta no se interceptan.
- `c6da60c02` (aviso en proveedor) sigue sin traer.
