# SDD-0688 F9 · Guardar Plan y objetivo táctil

## OBJETIVO ORIGINAL

Task task_94c6615bdcb2, dispatch ctx_45cfd816363a; owner a4fef794-3154-4630-a7c9-b419f76f1e59; Director 14b98827-b1e5-41f3-aee0-c72c837f96fc. Hijo propio `f9-tracking-guardar-plan-0688`, rama SoftAgentes/f9-tracking-guardar-plan-0688, base exacta 98722b087faf10e558376479047db5633488cc2f. Guard OK; claim inicial con prefijo rechazado, segundo con UUID adquirido exit 0 antes de escribir. Allowlist única: este handoff; evidencia externa en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_94c6615bdcb2/`.

## COMPLETADO

Resultado focal positivo de Guardar Plan a 320 y 390 con transporte ficticio; dictamen **parcial** para la regla compuesta, sin cuota nueva. F9 85 residuales / 0 créditos / 2 obligaciones y catálogo de prueba 55/30 son contexto recibido del encargo, no una corrida nueva ni autoridad. Se leyeron checklist-y-color, spec y los cuatro handoffs asignados. A11Y-01 aprobada v1.1: mínimo 24 o separación equivalente, estándar interno 32 escritorio/44 touch; exige además teclado, foco, anuncios, reflow y otras comprobaciones no cubiertas íntegramente aquí. BTN-01 aprobada v1.3: consecuencia, jerarquía, bloqueo de repetición y targets internos; alcanza Studio/Portal, no otorga aprobación automática por geometría. No se atribuye incumplimiento ni conformidad a un radio de esquina.

### Procedencia y vigencia

`history.json` sella archivos físicos de los cuatro antecedentes y `history-audit.json` confirma todos intactos. No faltan esas cuatro carpetas; sí limita el manifiesto del banco reciente: solo declara tres inputs por ejecutarse desde staging externo. Se corrigió esa limitación con `staging-audit.json`: 89 archivos físicos cotejados por bytes con Git HEAD, todos iguales, incluido StatusIcon, fuentes y configuración. El primer build falló por ese StatusIcon omitido en el manifiesto heredado; se extrajo de Git antes de construir, sin cambiar producto.

Comparación con clausuras publicadas de 83 archivos: respecto a task_1db7 y task_141005 difieren solo ShipmentEditing.module.css y Migas.module.css; respecto a task_692c solo Migas. Datos y Plan coinciden en esas clausuras. El CSS actual SHA256 c042ba0b8efba5eecc60bf0789c57ad6327db3dbb62b95ee4d1553af093c88c4 coincide con cf357ffd del último banco; no coincide con el CSS previo a los cinco resets. Firma recibida de fila50 9725fe7161affb1cb9d33b8f conservada en regla exacta; sin ejecutar scanner ni reclamar nuevas huellas de gate. La clausura transitiva causal antigua completa sigue sin estar publicada: no se reconstruye por inferencia.

`pipeline.json`: tres locks iguales, proveedor de lectura rebrand-qa-gate-reparado, PostCSS 8.5.23 / Tailwind 4.3.5 existentes. globals.css compilado mediante configuración de app, studio.css/tokens y módulos reales; fuentes locales Nunito Sans, Sora, JetBrains Mono cargadas (`resultado.json#/fonts`). Banco TSX heredado intacto, dobles de servidor y CSP; builder modificado solo externamente para Git/staging y promesa diferida de Plan. `banco-manifest.json` no sustituye el inventario físico de 89 archivos. Sin instalación ni cambios a node_modules preexistente.

### Consecuencia Guardar Plan

`resultado.json#/cycles/0` y `/1` (320/390). CDP Input.dispatchTouchEvent con pointerdown isTrusted y pointerType touch, documento activo. Se editan los controles reales mediante eventos de Playwright. Payload efectivamente recibido por el doble: id ficha-ficticia, planning_version 1, planning_timezone America/Caracas, planning_reason «Cambio ficticio de itinerario»; fechas UTC 2026-12-01T14:30:00.000Z, 2026-12-02T16:00:00.000Z y 2026-12-03T19:00:00.000Z. Los datetime locales sin name se convierten a hidden ISO; no se inventan campos locales en payload.

Una llamada mientras la promesa está retenida; segundo toque confiable en Guardando no añade acción. Fieldset disabled real. Respuesta error: alerta enfocada y motivo/fechas conservados. Reintento emite segunda llamada con versión 1; ok ficticio cierra editor, anuncia Plan guardado y devuelve foco a Editar plan. Reapertura muestra versión 2 y fechas conservadas. Cancelar un motivo nuevo devuelve foco al disparador; reapertura vacía el motivo y conserva plan guardado. Fuente del contrato: ShipmentPlanPanel.tsx, savedPlan incrementa la versión y mantiene values locales, onSubmit/sending bloquean repetición, useLayoutEffect restaura foco. **No hay relectura de Datos ni navegación/revalidación necesaria en este consumidor.** No se acredita escritura DB, validación real del servidor, persistencia tras recargar ni navegación real. Adaptador next/navigation es simulado.

### Objetivo causal y receptor

`resultado.json#/geometry` contiene regla CSSOM completa, media, cajas antes/omitir/restaurar, hit testing, contorno y ancestros con overflow/clipPath y rectángulos. Una sola regla exacta min-height 44px; no se modifica regla rival. Select Plan: 320 coarse y 390 coarse 44→36→44; 601 fine 36→36→36; 601 coarse 44→36→44; 390 fine 44→36→44. Los dos últimos separan los brazos de la media: breakpoint fino basta, coarse funciona fuera del breakpoint.

En ambos anchos touch se recibe SELECT en punto interior fuera del centro (x+10,y+10), con pointerdown confiable real; otros puntos muestreados en el lado derecho reciben SELECT. Negativo reversible overlay 8×8: mismo punto devuelve negative, retirarlo SELECT. Esquina inferior derecha a 1px devuelve FIELDSET con radius 7px. El antecedente task_1db7 ya acredita barrido 8×8, contraste radio 0/restauración y recepción touch de esa esquina; se conserva su alcance, sin repetirlo. No hay evidencia de overlay ajeno en las pilas nuevas. Esto describe puntos y contorno, **no todos los píxeles** del rectángulo ni interior del picker nativo. Clips efectivos dependen de la cadena de ancestros registrada; no se supone ausencia universal de recorte.

Correspondencia de brazos, cotejada con importadores reales (solo Datos y Plan): (1) `.section > button.studio-btn` disparador Editar en lectura; (2) `.section .fields :is(button.studio-btn,.studio-input)` inputs/textarea/select y Guardar/Cancelar, además destino en Datos; (3) `.section .destination button` destino Datos, solapado con (2); (4) `.categories label` seis radios Datos; (5) `.gpsHead a` GPS Datos. Plan no monta (3–5). Mapa CSSOM nuevo de Plan en `geometry/arms`; evidencia anterior de Datos/lectura/radios/destino/GPS/cancelación sigue vigente con fuentes del consumidor iguales y diferencias CSS delimitadas. Los brazos no son nodos únicos sumables. (1–2) reciben evidencia focal de acción, pendiente y recuperación; (3–5) conservan recepción histórica, sin nueva consecuencia de negocio. Ningún brazo acredita rectángulo íntegro universal; no se justifica cuota de toda la regla.

## VALIDACIÓN

PASÓ focal: build offline, 2 ciclos, 5 contrastes geométricos, 14 gestos CDP confiables, cotejo físico Git, restauración de regla, tres locks, fuentes cargadas, cero pageerrors y cero solicitudes externas registradas; diff --check. NO EJECUTADO por encargo: verify, CI, scanner/gate nuevo, servicios, DB, PR, push, publicación. Documento activo y foco DOM registrados; no se afirma revisión visual del anillo ni lector de pantalla. Tema claro y densidad compacta del fixture; no cubre todos los temas, densidades, zoom ni dispositivo físico.

Preflight ram.json: ~8.3 GiB disponibles; processes.json muestra servidores AKX e ITS, sin carga DTD de pruebas identificada. Una ventana headless local, cinco contextos secuenciales dentro del mismo browser, cerrados en finally. Sin servidor propio; CSP connect-src/form-action none, routing intercepta solicitudes ajenas y enlaces, window.open bloqueado. Browser cerrado, sus PID ausentes y junction propia retirada: cierre.json. Recibos e instrumentos sellados en evidencia.sha256.json.

## COMMITS / PR / BRANCH

Un commit local exclusivo de este handoff; SHA en worker_done. Sin PR/push/merge/publicación. Base de producto intacta.

## PENDIENTES DE ESTA TAREA

Revisión del Director. Fila50 sigue parcial por límites por brazo y superficie íntegra no demostrada; no cierra F9 ni SDD. Autoridad nula, catálogo y cuotas intactos.

## FUERA DE ALCANCE DETECTADO

Pull ff-only de dtd-cerebro abortó por divergencia; leídos índice y página de medición. Sin reparación ni nota: allowlist exclusiva y prohibición explícita de push. No se transformó conocimiento en norma.

## HANDOFF AL DIRECTOR

Revisar resultado.json, staging-audit.json, history-audit.json, pipeline.json y cierre.json junto al sello. Impacto documental limitado a este archivo; sin cambios normativos. Claim liberado y árbol limpio comprobados tras commit, recibo por worker_done.
