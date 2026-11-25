# SDD-0688 F5 · encabezados de Nómina y TMS

Owner 34876d20-c4e3-4976-b92e-f5dcc360d98d; task_eebf618c2d7d / ctx_1472c3b1ccba.
Hijo nomina-tms-0688-encabezados-f5, rama SoftAgentes/nomina-tms-0688-encabezados-f5.
Base 13f4609161a26886b906058b885028f445072037. Compuesto F11 cerrado e intacto.

## OBJETIVO ORIGINAL
Migrar exclusivamente los dos encabezados de listado a EncabezadoPagina proposed existente, sin extender API ni tocar ficha, consultas, permisos o TmsHeaderActions. Conservar copy completo y cuatro estados de acción con parámetros originales.

## ALLOWLIST F5 PREVIA
- app/studio/(app)/nomina/page.tsx
- app/studio/(app)/tms/page.tsx
- scripts/fixtures/nomina-tms-encabezados-source.ts
- scripts/nomina-tms-encabezados-fixture.mjs
- app/studio/_components/ui/nomina-tms-encabezados.test.tsx
- docs/specs/0688-rebrand-simetria-pantallas/assets/nomina-tms-encabezados/ (recibo y capturas propios)
- docs/specs/0688-rebrand-simetria-pantallas/spec.md
- Este handoff.

## COMPLETADO
Dos consumidores migrados, sin cambios de API compartida. TMS conserva el span y toda su bajada; TmsHeaderActions se pasa como acciones sin modificarlo. Nómina conserva su texto completo y su punto final. Toda la lógica anterior al return y el contenido posterior al encabezado permanecen intactos.

Fixture preparado: extracción AST del JSX real para no ejecutar las páginas servidor ni importar sus consultas. No se duplica el copy del producto para representar el encabezado. Comparación base/candidata con 90 observaciones por versión: cinco escenarios (Nómina y cuatro acciones TMS), 1280/390/320, claro/oscuro y comfortable/compact/ultra. CSS y fuentes locales reales; servidor loopback con allowlist exacta de HTML, bundle, dos CSS y dos fuentes; 404 por defecto y red externa bloqueada. Router reemplazado únicamente por registro en memoria.

## VALIDACIÓN
- PASÓ: 15/15 pruebas en un archivo, Vitest 5.1.0, maxWorkers=1, exit 0, 4,49 s. JSX extraído de cada página real, EncabezadoPagina y TmsHeaderActions reales; sin montaje de clientes/listas o ejecución de páginas servidor. Verifica un h1 del encabezado y cero h1 adicionales en cada page, copy completo, cuatro estados, incidencia disabled con tooltip, Tab/Enter y todos los parámetros con scroll:false.
- PASÓ: tipos focales TS 6.0.3 de ambas páginas, prueba y extractor con dependencias reales, exit 0; setup de Vitest y declaración ambiental server-only únicamente en configuración temporal. No se sustituyen tipos de dominio.
- PASÓ: lint del alcance, cápsula, registro CMP-01, índice de docs y diff --check, exit 0.
- PASÓ: inventario AST de los mismos 700 TSX del Director (excluye tests): 93→91 literales y 7→9 adopciones, delta -2/+2. Las dos filas originales y huella del inventario se conservan en el recibo propio.
- PASÓ: bundle --prepare, sin navegador ni servidor.
- PASÓ: banco serial Chromium sobre 17884a303, exit 0, 90 observaciones base + 90 candidata. Tres anchos, dos temas y tres densidades; títulos y bajadas coinciden íntegros en los 90 pares. Sin desbordamiento ni recorte de h1/p/botones en base o candidata. Incidencias permanece disabled con tooltip y fuera del recorrido Tab; las otras tres acciones reciben Tab/Enter y preservan tab/shipment/q/pagina, sustituyen solo view y conservan scroll:false, con una llamada al router ficticio.
- Medición real de densidad: título 30/26/24 px y bajada 13/12/12 px (comfortable/compact/ultra), fuente Sora local. El encabezado de TMS se parte sin recorte a 320 y la acción baja de línea; la bajada completa de Nómina sigue visible. Capturas comparativas propias y reportes en assets/nomina-tms-encabezados.
- Límite visual: las capturas se tomaron después de cambiar data-theme, sin esperar explícitamente el final de la transición de body definida en tokens.css. Sirven para contenido/reflujo y teclado; no acreditan igualdad del fondo estabilizado ni auditoría de contraste. No se retocaron imágenes ni se abrieron procesos extra para aparentar esa cobertura.
- PASÓ: cotejo de alcance, ambos archivos idénticos a base fuera del JSX de encabezado y su import; TmsHeaderActions conserva blob exacto. Esta es autorrevisión, no revisión independiente.
- NO EJECUTADO: verify/build general, zoom nativo, lector de pantalla y revisión independiente.

## COMMITS
Producto, prueba y fixture: 17884a3039422da42b9c8f8fd44ec85575771b28. Recibo documental posterior en la misma rama; no cambia fuentes probadas.

## PR / BRANCH
Rama propia local; sin push, PR, integración o publicación.

## PENDIENTES DE ESTA TAREA
Implementación y banco asignados completados. Revisión independiente pendiente para el Director; no se pide a otro Worker desde esta tarea. Su revisión debe conservar los límites de contraste, zoom y DOM de clientes/listas no montados; no se declara aceptación global ni promoción de EncabezadoPagina.

## FUERA DE ALCANCE DETECTADO
Pull ff-only del cerebro falla por divergencia; historia preservada, sin rebase ni publicación de notas. Ficha de empleado y compuesto F11 excluidos.

## HANDOFF AL DIRECTOR
CMP-01: adopción proposed asignada por el usuario, sin promoción. VIS-01/VIS-02 y A11Y-01 se verifican en el alcance; permisos/consultas/escrituras no aplican al delta. Datos ficticios en memoria y red externa bloqueada; no acceso a expedientes ni servicios reales. Verify general y revisión independiente separados de la evidencia focal.

Turno tomado únicamente después del cierre físico de Calendario msg_d1b3b4428493 (tab cerrada, PID 36892 terminado, puerto 4897 libre). Ambos bancos propios finalizaron con browser.close y server.close esperados; runner exit 0. Cesión efectiva a F12 ctx_9c2756024169 mediante msg_06750a788461, copia a Dirección msg_05be86934288. Sin más procesos propios ni verify general. SDD y handoff actualizados; no se cambia el estado global de la spec.
