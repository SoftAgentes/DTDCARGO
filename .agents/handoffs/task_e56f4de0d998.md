# Identidad de símbolos y receptores rest · preparación

Task `task_e56f4de0d998`, dispatch `ctx_7d13bca92a42`, owner/sesión `b56d38bb-b014-407d-9e63-d3922830fd68`. Rama `SoftAgentes/rebrand-rest-identidad-simbolos`, hijo nuevo Orca desde `077a17d657da412d4f79c8cd11357619a1eebaa9`; guard y claim propios. Alcance metodológico QA de SDD-0688, sin producto o configuración.

## OBJETIVO ORIGINAL Y ALCANCE EXACTO

Cerrar únicamente las tres inferencias falsas reproducidas por `ctx_c52324925200`. Allowlist: scripts/qa/encabezados.mts, scripts/qa/encabezados-casos.mts, docs/specs/0688-rebrand-simetria-pantallas/encabezados-contrato.md, su spec.md y handoff/recibo de esta tarea. Matriz, manifiesto de 90 identidades, certificado, producto, loader SSR Link, import Dashboard y configuraciones permanecen intactos.

Las exenciones de hooks React y helper de flags comparan la identidad del símbolo vinculado en el alcance de la llamada con la declaración esperada del módulo. El binder usa el mismo AST, sin libs, resolución de imports o ejecución de código. La ausencia de símbolo, sombra, declaraciones ambiguas o reasignación conserva unknown. No se certifica una función por el nombre textual.

Los receptores se desenvuelven a través de paréntesis, aserciones de tipo, non-null y satisfies. Una escritura/delete con receptor no modelado que aún refiere a rest conserva opacidad; no se evalúan expresiones arbitrarias para certificarlo. Se preservan todos los negativos anteriores y se añaden los tres contrastes del revisor más equivalentes mínimos de alias/parámetro, bloque const, envoltorios TS, coma y escritura envuelta. Si hay unknown debe aparecer RENDER_REQUERIDO; si se resuelve debe coincidir con SSR y rechazar pérdida/duplicación.

## BASELINE OBSERVABLE

Se copió byte por byte el focal original: SHA-256 `65AF4EDD4FC122AEA10E57424196F0F9C2A5B4250669F9FBD81A39C0BE801B0C`. Su salida original exit 0 confirma tres falsos verdes porque sus aserciones caracterizan la regresión: SSR 1→2, 1→2 y 1→0, AST un título/sin unknown/gate vacío en 077a17d65. No se presenta ese 0 como aceptación.

La adaptación externa conserva fixtures, SSR y carga del detector por Git; solo parametriza SHA y cambia el oráculo para exigir rechazo. En la misma base sale 1 y registra tres falsos verdes. Ambos logs y ambos scripts se conservan en LOCALAPPDATA/DTD-rebrand-evidencia/task_e56f4de0d998. No se modifica el focal ajeno.

## ESTADO ANTES DE LA MATRIZ FINAL

Preparado, sin aceptación nueva todavía. Ventana ligera asignada; recursos iniciales 10.027.980 KiB libres, sin cargas focales propias previas. Lock del hijo/proveedor/.pnpm idéntico SHA-256 FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D. Sin instalación. Se fijará commit de fuentes limpio antes de focal candidato y matriz final serial Node/Dashboard/render Tracking/tipos/lint, con recibo por denominador y sin sumar solapados.

## LÍMITES Y PENDIENTES

No se cambia manifiesto/certificado ni se suprime unknown; el positivo real Tracking y el unknown histórico ShipmentHeader deben conservarse. No es análisis universal de alias/datos ni prueba de Next/browser/foco. Sin verify, producto, configuración global, servicios, DB, push, PR o publicación. Relectura independiente e integración pendientes. El cerebro compartido volvió a rechazar pull --ff-only por divergencia, sin reescribir historia.
