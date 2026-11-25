# SDD-0688 F8 · Campo propuesto TMS

## OBJETIVO ORIGINAL
Extraer Campo mínimo proposed sobre helpers de Truck, Driver y Route según FRM-01, preservando NumericInput, nombres, payload, selección, borrador y foco; pruebas ligeras ahora, sin visual antes del build reservado.

## COMPLETADO
Owner/sesión c82e03b8-8fac-416c-895e-37751c55a9dd; Task task_9cebe30a55d5, Dispatch ctx_801b057ea228.
Hijo rebrand-0688-campo-tms, rama SoftAgentes/rebrand-0688-campo-tms, base 9d4a48a8ccac58f2d0b023bb7adacbe224c808c7. Raíz C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/rebrand-0688-campo-tms. Guard y claim adquiridos; Ficha 617a6bd54 intacta y proposed.
Inventario y API/allowlist en spec. Campo es estructura de label/ayuda/error con render prop al visible; no clona ni guarda valores. Truck/Route son dos módulos directos, Driver indirecto por helpers. NumericInput y useDialogA11y cumplen el contrato y no se editan.
Reglas reales: patente/nombre obligatorios, resto de helpers opcionales; Route embarque y dos paradas. IDs y aria en selección visible y paradas, sin modificar hidden/payload ni reordenar campos. Estilo de FieldError reutilizado con alias a CampoError.

## VALIDACIÓN
Dependencias offline congeladas del hijo propio (813 reutilizados, 0 descargas), sin copiar secretos. Primera tanda: 35/39; dos fallos por fixture usando gandola en vez de opción real Gandola, con acciones pendientes que afectaron pruebas posteriores. Segunda tanda: 4/7, ya demuestra reset de select a vacío después de acción. Se conservó borrador primero cancelando reset y luego reutilizando el helper vigente submitKeepingDraft en los tres formularios; tercera tanda 7/7, exit nativo 0. Se preservan logs de todas las tandas en .harness/progress/task_9cebe30a55d5/.
Cambio requerido para conservar selección: submitKeepingDraft(formAction, isPending) en onSubmit, conservando action. El helper global no se modifica. No cambia acción, validador, names ni opciones; state.ok sigue cerrando. Se añadió control de éxito y payload completo; corrida final PASÓ 51/51 en cinco archivos, exit nativo 0 en la primera solución; control final tras reutilizar helper en el apartado siguiente: Campo.tms, TruckDrawer.campos, useDialogA11y, component-registry y policy-registry. ESLint de Campo, tres drawers y dos pruebas PASÓ con exit nativo 0 y cero avisos. Tipos focales de Campo PASÓ sin diagnósticos; no equivale a typecheck global.
NO EJECUTADO visual/lector/zoom/contraste medido: turno visual solo después del build reservado. No afirmar cumplimiento completo de FRM-01: Campo refleja error externo; no crea validación live ni altera reglas.

## COMMITS
Commit selectivo local de esta entrega; consultar HEAD.

## PR / BRANCH
Sin push, PR, merge ni producción; rama indicada arriba.

## PENDIENTES DE ESTA TAREA
Aceptación visual y revisión independiente antes de canonical, con turno posterior al build reservado. La extracción y pruebas ligeras están listas; no se ejecutó build, verify ni typecheck global.

## FUERA DE ALCANCE DETECTADO
La fase global y ciclo completo FRM-01 no se cierran con esta extracción. No modificar validaciones de negocio ni helpers globales.

## HANDOFF AL DIRECTOR
Catálogo proposed, allowlist exacta y límites en spec. No se modifica Ficha. Evidencia DOM con acciones sintéticas no demuestra backend real ni lector manual.


### Cierre de gobernanza y límites
FRM-01 v1.1: cumplimiento acotado de etiqueta/obligatoriedad, ayuda/error y borrador; ciclo completo de validación live no cubierto porque no se cambian reglas de negocio. ERR-01: foco de primer error demostrado con DrawerShell/useDialogA11y reales. CMP-01 v1.1: proposed en dos módulos directos (Driver usa helper de Truck), sin promoción. A11Y-01: evidencia DOM/foco, no lector manual ni visual/contraste. No se cambian NumericInput, parser, useDialogA11y ni DrawerShell.
PASÓ docs:check (697 specs), governance:check (29), components:check (10) y registro derivado plugin; spec con allowlist exacta. Ficha/catálogo Ficha intactos respecto de base, permanecen proposed.
El pull ff-only de dtd-cerebro se detuvo por divergencia: no se alteró historia; conocimiento nuevo se deja como nota privada de buzón sin publicar dentro del alcance sin push.


### Control final con helper vigente
Se revisó submitKeepingDraft en el repositorio y se reutiliza en onSubmit de Truck, Driver y Route, manteniendo action para el contrato previo a hidratación. No se modificó el helper global ni se dejó onReset local. Tras ese cambio, Campo.tms PASÓ 8/8 con exit nativo 0 (incluye tres drawers, foco, selección, borrador, payload y éxito); ESLint de los tres drawers PASÓ exit nativo 0. Las otras cuatro suites ya habían pasado y no se editaron sus consumidores desde ese control. Total 51 casos únicos con evidencia favorable; no se atribuye una nueva corrida de cinco suites al cambio final.
Revisión de diff confirma sin cambios en NumericInput, parser/dominio tms-types, acciones, submitKeepingDraft, useDialogA11y, DrawerShell ni archivos/catálogo Ficha. La composición de controles/nombres y el orden de campos se conservan; se añade solo estructura Campo y asociaciones accesibles. No se inició navegador ni se tomó turno visual.
