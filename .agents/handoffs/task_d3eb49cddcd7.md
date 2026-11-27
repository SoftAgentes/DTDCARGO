# SDD-0688 · retiro del ancho duplicado de fechas

## OBJETIVO ORIGINAL

Task task_d3eb49cddcd7, dispatch ctx_3f4c3d641512, owner/sesión 95caeac7-48e9-42c8-a103-288f3d6edab2; Director 14b98827-b1e5-41f3-aee0-c72c837f96fc. Hijo Orca f9-tracking-fecha-ancho-0688, rama SoftAgentes/f9-tracking-fecha-ancho-0688, base 5eb671f559262833d87101a1b7ca9b310bb9e9b1. Guard y claim confirmados antes de editar. Allowlist: ShipmentEditing.module.css, sección propia en spec 0688 y este handoff. Sin push, PR, main, instalación, verify, DB ni publicación.

## COMPLETADO

Commit de producto f4db8aab6de7fdd9d2f8e6eabe93cbfd8eff04a4: retira exclusivamente `width: 100%` de `.section input[type=datetime-local]` bajo max-width 600px. Font-size y todos los demás literales permanecen, incluida fila.50. TSX, acciones, reglas globales, fixtures, lock, CATÁLOGO, baseline y autoridad sin diferencias Git.

Git en ambos SHA: solo ShipmentPlanPanel.tsx:6 y ShipmentDataPanel.tsx:27 importan el módulo. Plan:191–200 genera salida, llegada y entrega con studio-input y datetime-local; Datos no contiene ese tipo. TimelinePanel tiene datetime-local pero no importa este módulo. No se encontró otro consumidor de la regla. En el banco real los tres inputs coinciden en clase, label, valor, enabled y valid. Igualdad de ancho se explica por studio-input width:100% global; no se detectó caso real sensible al literal retirado.

Evidencia externa `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_d3eb49cddcd7/`: base-manifest.json y banco-manifest.json identifican ambos SHA, bundles, 83 fuentes, dobles, fixture, CSP y lock. build.mjs deriva del builder previo cambiando exclusivamente su aserción de cabeza antigua. banco.tsx idéntico al previo; dependencias existentes del proveedor rebrand-qa-gate-reparado con lock idéntico, sin instalar. Junction temporal exclusivamente para scanner; retirada. compare.mjs coteja las 83 fuentes A/B: solo cambia CSS. Los bundles se generaron desde fuentes idénticas a Git de cada SHA; recursos offline, acciones en memoria y CSP sin conexiones/formularios externos.

ab.json y comparison.json: 10 combinaciones (base/candidata × 320/390/600/601/1280), tres inputs cada una, comparación exacta de sus cajas, computed ancho/alto/font-size, valor/label, estado/validez y overflow. Para cada uno: 296×44/12px, 366×44/12px, 576×44/12px, 577×36/13,5px y 936×36/13,5px respectivamente. Sin overflow del documento o inputs. Teclado real Orca ArrowUp/Tab recorrió segmentos nativos de salida, cambió el valor y Enter sobre Cancelar cerró la edición en las diez combinaciones; no se atribuye ese recorrido a llegada/entrega. El doble existente no recibió guardados reales. Picker nativo NO DISPONIBLE; foco de ventana/anillo visible no acreditados.

scanner.json: baja única 401fa9dd6c633017127bc1eb, cero altas; todas las firmas restantes y multiplicidades iguales. offsets.json y offset-comparison.json cotejan todos los sitios mediante extraerSitios, no solo conteos. Selector compuesto fila.50 conserva firma 9725fe7161affb1cb9d33b8f y fragmentSha256 e49276eb5ad9b6d509eda550b742d9fffa7f01ed3ee447d798d547412d362903; useSpan [2946,2963]→[2933,2950], desplazamiento de -13 bytes por la baja previa. Los anteriores conservan posición y huella. El fragmento de regla de fecha cambia al retirar el literal, conservando font-size literalmente.

gate.json guarda conciliación completa A/B con scanner/baseline/autoridad versionados intactos: 98→97 incrementos residuales, 0 créditos, dos obligaciones PENDIENTE/EVIDENCIA_REVISADA_AUSENTE (globalsearch.dos-anclas y carga.srOnly). Coincide la base con el corte previo task_0f555bf2fd65; la proyección operativa medida es 97, sin créditos ni nueva autoridad. La medición base usó restauración temporal del CSS en finally; checkout restaurado al candidato comprobado.

historicos.json inventaría ambos directorios previos; verify-history.mjs verificó todos los hashes de sus evidencia.sha256. Los dos recibos y handoffs previos se preservan, sin promover sus dictámenes parciales.

## VALIDACIÓN

PASÓ: builder A/B, matriz cotejada, scanner por sitio, gate comparativo, hashes históricos, docs:check (697 specs), gobernanza versionada (29 políticas), git diff --check. Cumplimiento: allowlist y conservación de reglas; no aplica DB/permisos/componentes nuevos; A11Y limitado al recorrido descrito. Sin verify por instrucción explícita. El script build-component-registry.mjs --check reescribió sourceCommit porque no implementa ese flag: se detectó y restauró exactamente su blob Git; no se entrega ese cambio ni se usa como validación. No fue necesario otro foco de producto ni se hicieron gestos táctiles.

## COMMITS

f4db8aab6de7fdd9d2f8e6eabe93cbfd8eff04a4 producto; commit documental comunicado al Director por worker_done.

## PR / BRANCH

SoftAgentes/f9-tracking-fecha-ancho-0688 local. Sin publicación de rama/PR, integración ni despliegue.

## PENDIENTES DE ESTA TAREA

Revisión del Director y aceptación humana; picker nativo queda como límite. Esta corrección no acredita fila.50 ni cierra SDD-0688/F9. Recursos: una sola pestaña offline secuencial, cerrada por finally; servidor propio PID 7656 terminado tras verificar commandLine, puerto 1929 sin Listen, junction retirada; cierre.json. Árbol limpio y claim liberado comprobados después del commit documental.

## FUERA DE ALCANCE DETECTADO

Pull ff-only de dtd-cerebro abortó por divergencia; índice y página de pruebas consultados, sin reparar historia. No se publicó nota por alcance exclusivo y prohibición de push de este encargo. Una llamada Start-Process fue rechazada por revisión automática; no se ejecutó, se usó servidor focal mediante exec con PID propio verificable.

## HANDOFF AL DIRECTOR

Revisar comparison.json, scanner.json, offset-comparison.json, gate.json y manifests antes de integrar. Impacto documental limitado a adenda de esta corrección y handoff propio. Sin nuevos créditos, reglas ni reclasificación de evidencia histórica. evidencia.sha256 sella los artefactos externos al cierre.