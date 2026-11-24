# Corrección de revisión: edición efectiva en Tracking

## OBJETIVO ORIGINAL
CHANGES REQUESTED sobre 586c936cb: quien solo lee Tracking no debe encontrar formularios modificables en Datos ni Plan. Tarea task_2b4e39a4a38f, dispatch ctx_6dd1261da32c, sesión 113d04ce-5612-4dbc-852b-e0549620ffa2, owner codex-identidad-tracking. Worktree hijo rebrand-0688-identidad-tracking, rama SoftAgentes/rebrand-0688-identidad-tracking. SDD-0688 F8 y SDD-0603. Solo local, sin push/PR; turno pesado retenido por Tracking raíz.

## COMPLETADO
Spec actualizada antes de producto y allowlist acumulada ampliada, incluyendo el handoff task_c5fbd0187b3b omitido. page resuelve moduleEditGate para Datos y Plan: predicado idéntico a moduleEditDenial (overrides, grants y scope), más contexto de tenant activo. Sin tocar RBAC ni guards de acciones. La consulta de rol preexistente sigue para capacidades independientes; no se reinterpretan como permiso de módulo.

Datos sin edición retorna section y dl con identidad, origen/destino, GPS según visibilidad, categoría/modelo, notas y medidas con unidad. Sin form, inputs, select, textarea, botones, motivo ni instrucciones de edición. Plan sin edición retorna zona y fechas como lecturas; sin form ni campos ocultos. Con edición se conserva formulario original, nombres y validación; medidas en contenedor se leen y la vía de corrección sigue por capacidad propia en cabecera. El componente Datos falla cerrado si falta canEdit. Consumidores de pruebas existentes ahora declaran edición explícita.

Fixtures nuevos usan gates y matriz reales con DB ficticia: support, operations, override que quita edición, grants, scope cn/ve, membership inactiva y privacidad residual. Tracking no está en WAREHOUSE_SCOPED_MODULES: cn/ve no lo deniegan; no se inventó una restricción. Se comparte JSX de medidas para evitar diferencias entre modos.

## VALIDACIÓN
PASÓ: diff-check, docs:check y governance:check en el corte de edición. Con turno focal autorizado y lockfile idéntico al de rebrand-sistema-continuo, se archivó el commit eaf9154f734e6109b34db06f8221254bc1e0ed22 a temp y se ejecutó Vitest con configuración real, sin instalar, sin variables de DB y con un worker: 4 archivos y 38 pruebas pasaron (cifras, form-states, datos-reservados y tracking-permiso-efectivo). Evidencia privada local en LOCALAPPDATA/DTD-rebrand-evidencia/task_2b4e39a4a38f/vitest-eaf9154f7.log.

PASÓ Chromium contra fuentes de ese mismo SHA, con árbol estable: 24 escenarios (6 casos por 2 temas por 2 anchos: 375 y 1280), sin envío. Lectura de Datos y Plan sin form/inputs/select/textarea/botones, valores/unidades conservados, GPS/nombre reservados ausentes del HTML completo. Editor conserva dos formularios y nombres de medidas solo fuera de contenedor. Tab no entra en controles inexistentes en lectura y mantiene secuencia de editor; copia por selección de texto con evento interceptado sin alterar portapapeles. Marca larga hace reflujo. Cero pageerrors. JSON y capturas: LOCALAPPDATA/DTD-rebrand-evidencia/task_2b4e39a4a38f/browser/. Inspección visual directa de lectura-375-dark.png y editor-1280-light.png: pares claros sin cajón en lectura, formularios preservados para editor. UI-check: OK con pendiente de revisión independiente; no se evaluó la página autenticada completa ni servicios reales.

NO EJECUTADO: lint/tipos/verify/build completos, por turno fuerte retenido en raíz. Sin instalación. La prueba de permiso usa gate/matriz reales con DB ficticia; navegador recibe ese booleano como fixture y no prueba autenticación real. Components-check sigue sin dependencias en el hijo; no se modificó registro ni primitiva compartida.

## COMMITS
eaf9154f7: corrección de producto y regresiones. Commit posterior solo documental registra evidencia; el coordinador recibe HEAD final y puede revisar el diff completo. La comparación de fuentes de producto entre ambos commits debe ser vacía.

## PR / BRANCH
Solo rama hija local; sin push/PR ni producción.

## PENDIENTES DE ESTA TAREA
Revisión independiente sobre SHA final; checks completos de producto cuando raíz libere turno. Las regresiones focales y navegador del corte están ejecutados, sin equivaler a verify completo ni aceptación global de F8.

## FUERA DE ALCANCE DETECTADO
La lectura manual de rol y autorización de acciones independientes en la página se conserva. No se amplía este encargo a una refactorización general de RBAC.

## HANDOFF AL DIRECTOR
Implementación local y evidencia focal preparadas para nueva revisión independiente. Impacto documental en spec y este handoff; sin reglas ni promociones compartidas nuevas. Claim se libera al terminar; no publicar ni integrar.
