# QA conjunta · Noticias F4

## OBJETIVO ORIGINAL
Reunir f31a4cbd28c3c5275856c9d42c8157e0acb40036 desde e4a9e8168f83dad8f3deee2e1c78a4fc3cac0e0a por merge normal. Owner 50114a64-b830-43fd-b352-02f14811a1c4; rama SoftAgentes/rebrand-validacion-conjunta y raíz de los handoffs previos. Árbol inicial limpio y claim propio. Recibido APPROVED independiente f31a sobre 7243, con P2 inactivos resuelto.

## COMPLETADO
Merge cb4936ed0. Único conflicto: apéndice final de SDD-0688. Se conservaron íntegros los apartados previos (Academia, Tracking, Clientes) y se añadió Noticias con allowlist y notas correctivas, UTF-8 sin BOM. SDD-0686 permanece idéntica a e4a9e8168; conserva Noticias/contraste, fichas y foco arribo anteriores. No se aplicó ours/theirs ni se reimplementó producto.

Seis blobs de producto idénticos a f31a y a sourceEquivalenceToHead de revalidacion-head.json: NoticiasActions.css, Step0Brief, Step1Headlines, Step2Outlines, Step3Article.css y Step3Article.tsx. Handoff 0688-noticias-botones íntegro, pruebas y recibos previos conservados. Diff del merge frente a base: exactamente esas seis rutas, spec 0688 y recibo de origen.

## VALIDACIÓN
`node scripts/qa-noticias-f4-recibo.cjs` PASÓ. Es validación propia de evidencia ya medida, sin ejecutar navegador: comprueba seis blobs actuales y siete hashes SHA-256 de los artefactos del recibo exacto. Comprueba casos en ambos temas: Brief durante carga con una sola solicitud, disabled/aria-busy y recuperación; artículo de 440 palabras sin marcador habilitado, mismo artículo con VERIFICAR bloqueado; ocho opciones inactivas oscuras presentes en las mediciones. Mínimo inactivas oscuro del recibo 6,86:1; 76 hojas de texto de opciones, mínimo conjunto 4,68:1; 14 casos de estados y 60 muestras de contraste de controles, mínimo 4,68:1.

Evidencia externa: %LOCALAPPDATA%/DTD-rebrand-evidencia/0688-noticias-botones/, especialmente revalidacion-head.json, options-final.json, disabled-local.json, disabled-contrast.json y bytes-local.json. disabled-local.json conserva SHA base 53324fe16 porque se midió el árbol antes de commit; el recibo final declara testsRunOnWorkingTreeThenCommitted y vincula explícitamente los seis blobs a f31a y los siete artefactos por hash. Se comprobó esa cadena, sin presentar la base antigua del JSON como cabeza final.

PASÓ docs:check (697 specs), governance:check (29 políticas), diff --check y comparación de SDD-0686 sin diferencias. No nueva corrida de navegador sobre el conjunto, no /ui-check completo, no servicios. Se reutiliza la evidencia ya medida por identidad de producto, como autorizó el encargo. La hoja global del conjunto incorpora fichas de un corte previo: la evidencia reutilizada no demuestra visualmente todo posible cruce CSS del conjunto.

PASÓ nuevamente `node scripts/qa-rebrand-procedencia.cjs`, todas las cabezas previas más f31a; extras limitados a los handoffs propios, banco Escape y scripts QA. Salida guardada en %TEMP%/rebrand-noticias-f4-procedencia.json. Comparación final de seis rutas de producto y recibo contra f31a: sin diferencias, árbol limpio antes del cierre documental.

## RECEPCIÓN ADICIONAL · CONTACTO
Mensaje Director msg_7b6dd91705e3, evidencia independiente sobre e4a9e8168: %LOCALAPPDATA%/DTD-rebrand-evidencia/0686-contacto-director/e4a9e8168/resultado.json y PNG 320/390/1200 (existencia del JSON y SHA comprobadas). Según recepción: componente y fragmento reales SSR, CSS/tokens/fuentes del repo, Tab 5/5 con aro de 3 px por ancho, contraste conservador mínimo 5,12:1 contra paradas del degradado y relleno, cero controles recortados. No es observación propia de GUI; sin envío, analytics, hidratación ni navegación WhatsApp. Contacto no cambia aquí ni se declara cerrada la fase.

## COMMITS / PR / BRANCH
Merge local cb4936ed0 y cierre QA propio posterior; SHA final comunicado al coordinador. Script general de procedencia actualizado para Noticias F4, con comparaciones explícitas de sus seis rutas contra fuente aprobada. Sin push/PR/main, instalación o producción.

## PENDIENTES DE ESTA TAREA
Otros grupos Noticias siguen pendientes según inventario del recibo: detector, SEO, cabecera, edición y modales; no se cierra fase 4 ni módulo completo. Menú Portal falta por cabeza aprobada. Verify/build general esperan relevo expreso. Recorrido real del orquestador y servicios, lector de pantalla y revisión humana no realizados aquí.

## FUERA DE ALCANCE DETECTADO
dtd-cerebro pull --ff-only sigue fallando por divergencia; no se modificó historia ni se publicó nada. No se repararon fallos ajenos ni se ampliaron autorizaciones.

## HANDOFF AL DIRECTOR
Composición local reproducible con recibo verificado y límites explícitos. Impacto documental: conservación de specs, informe propio y dos scripts QA; no reglas nuevas. Claim se libera al terminar; no integración de release.
