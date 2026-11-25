# SDD-0688 · composición Nómina y F11

Owner 34876d20-c4e3-4976-b92e-f5dcc360d98d; task_068acc7963b9. Hijo nomina-0688-composicion-f11; rama SoftAgentes/nomina-0688-composicion-f11-local.

## OBJETIVO ORIGINAL
Componer por merge normal el recibo tamaños ec1d71460 (producto 23f451a76) y F11 8c26d5266, como asignó Director msg_abcaaf8993bc. Preservar tamaños/pies, detección de cambios efectivos y retorno de foco.

## COMPLETADO
Merge 01c453399 sin conflictos. Comparación con F11: Feriado y Puesto difieren exclusivamente en width→tamano sm/md. Hook y test de guarda son blobs idénticos al padre F11. Comparación con tamaños: únicamente delta de guarda esperado, sin cambios adicionales de pie, acción ni permiso. Inventario de tamaños conserva 18/18.

## VALIDACIÓN
Cotejo contra ambos padres: PASÓ, evidencia-nomina/composicion-f11.json. Contratos focales solapados: PASÓ exit 0 sobre 01c453399, 109/109 casos en cinco archivos, 42,95 s, Vitest 5.1.0, maxWorkers=1. Se ejecutaron borradores-piloto, conservar-lo-escrito, ConfirmDialog, DateField y paneles-tamanos-pies. Tres avisos act ya presentes en DateField, sin ocultar ni cambiar tests. Sin navegador para esta composición.

## COMMITS
Merge de producto 01c453399; recibo documental posterior.

## PR / BRANCH
SoftAgentes/nomina-0688-composicion-f11-local; sin push, PR, merge a main o despliegue. Orca resolvió --base-branch HEAD contra su referencia global fc36b40c5; el árbol recién creado y limpio se puso en rama nueva propia desde ec1d71460 antes de reclamar y componer. No se mezcló fc36b40c5 ni se alteró ninguna rama anterior.

## PENDIENTES DE ESTA TAREA
Ningún contrato ligero asignado pendiente. Navegador de la composición y verify general NO EJECUTADOS; se entregan como límites al Director.

## FUERA DE ALCANCE DETECTADO
Navegación exterior y demás limitaciones de F11 permanecen en task_4432c875d054.md. Esta composición no amplía la cobertura del navegador ya registrada para tamaños.

## HANDOFF AL DIRECTOR
Allowlist de esta composición: merge de padres autorizados; recibo composicion-f11.json y este handoff. Sin ajustes manuales del producto. Para cerrar evidencia nativa de la combinación se requiere abrir Feriado y Puesto nuevo/edición, confirmar cambios reales y reversión sin confirmación, Escape/X/velo/Cancelar, seguir editando y retorno al campo, Tab/ShiftTab entre confirmación y formulario, respuesta en memoria con éxito/error/rechazo y 320/390/escritorio. NO EJECUTADO aquí; conservar la reserva y relevo de /entrar. Verify/build general solo integrador. No expedientes, PII, envs, red ni mutaciones reales.

Focal cerrado y margen comunicado al integrador ctx_e3ce457687f9 mediante msg_96f2ab8436c2. Solo documentación posterior al SHA probado; fuentes de producto idénticas. Se corrige codificación de recibos propios generados por un pipe de PowerShell; no cambia producto, pruebas ni las métricas originales.
