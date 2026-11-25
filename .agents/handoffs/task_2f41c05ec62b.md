# Ocho enlaces detectados por lint · implementación y evidencia

Task `task_2f41c05ec62b`, dispatch `ctx_10b9929a6314`, owner/sesión `68b503fc-b665-4998-a912-18a4e22931c7`.
Hijo `rebrand-0688-ocho-enlaces-lint`, rama `SoftAgentes/rebrand-0688-ocho-enlaces-lint`, base `dc2bacf5724fe75bffaa3732eb7d085a61d06f36`. Guard y claim propios comprobados. Alcance limitado a los ocho errores de `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_9ed6b885728f/lint-causas.json`.

Allowlist previa: los ocho archivos de producto del recibo, esta nota, adenda SDD-0688, `scripts/qa/ocho-enlaces-casos.json`, `scripts/qa/ocho-enlaces-lint.mjs` y `app/studio/_components/__tests__/ocho-enlaces-navegacion.test.tsx`. Sin cambios a config de lint ni a reglas globales/por archivo, acciones, guards, layouts o destinos.

Preparación inicial exclusivamente estática durante verify (histórica). Se pidió cesión directa a Despacho `ctx_f6edb7c6940e` por msg_880adb51096b; respondió msg_68a0ab80b6d2: esperaba verify y muestra de Tracking, sin cargas iniciadas. La tanda posterior y su cierre se registran al final. Sin servicios reales.

Hallazgo reportado antes de editar mediante msg_5ec450c34c51: el enlace de error de módulos a dashboard debe conservar recarga de documento para salir incluso si dashboard es el pathname que falló. Next instalado 16.4.6, `next/dist/client/components/error-boundary.js:66-94`, limpia error en getDerivedStateFromProps cuando cambia pathname; al mismo pathname lo conserva. Mantener anchor nativo con excepción de lint solo para esa línea, y el botón reset intacto. El resto usa Link sin prefetch con destinos/props idénticos.

## Revisión individual de href y contexto (estática)

| Archivo/origen | Destino literal | Propósito y comprobación |
|---|---|---|
| BrandGate | `/studio/login?next=/marca` | Entrada de equipo desde gate público; no inicia sesión por el enlace. LoginPage parsea next y lo entrega al formulario; proxy protege entrada de Studio y el layout autenticado exige usuario/membresía. Query íntegra; sin prefetch de auth ni cambios al código de acceso/lock/pending |
| Marca, acceso ERP | `/studio/marketing/hub` | Administración desde rama `acceso !== code`, conservada; la rama code mantiene form Salir. HUB exige requireModuleView(marketing) y las acciones conservan moduleEditDenial/RLS. Layout raíz común y layout Studio anidado, sin introducir autenticación por cliente |
| CreateOdDrawer, sin rutas | `/studio/admin/rutas` | Acceso a configuración desde estado sin rutas; AdminRoutesPage exige requireModuleView(admin-rutas) también en página para navegación parcial. Conserva texto/hub/condición, formulario y trap/cierre del drawer; no agrega onClick de cierre o submit |
| Despacho | `/studio/despacho/reglas` | Navegación explicativa a reglas; destino mantiene requireModuleView(despacho-rules). Sin cambiar filtros/selección/acciones |
| Error de módulos | `/studio/dashboard` | Salida robusta por documento, incluso mismo pathname fallido; anchor y callback reset originales. Solo excepción de regla en la línea del anchor, sin nueva lógica de recuperación |
| Evidencia Legal | `/studio/legal` | Retorno de expediente imprimible admin-only: requireModuleView(legal), usuario/tenant y rol admin conservados. Descarga JSON `/api/studio/legal/evidence/...` sigue siendo anchor con download independiente; data-print-hide y estilos intactos |
| Compras, Prealertas | `/studio/proveedores` | Ayuda contextual a prealertas de servicios; Proveedores exige requireModuleView(suppliers). No se altera destino aunque el copy use el nombre funcional; filtros, tabla y solo lectura intactos |
| Reportes, Fiscal | `/studio/fiscal` | Acceso a libros fiscales completos; Fiscal conserva requireModuleView(fiscal), usuario/tenant y permisos propios. No cambia configuración fiscal ni montos/periodos |

Ninguno de los siete enlaces ordinarios tiene acción de auth, download, target externo, onClick u otra mutación vinculada. Link conserva el anchor SSR con href, texto, title, clases y estilos; sin handlers propios ni scroll=false. Los permisos permanecen en servidor. No se declara probado login real, navegación Next autenticada, recuperación del navegador ni foco del shell tras una transición: la evidencia preparada es código, SSR y DOM sin router.

## Focal preparado antes del turno (histórico)

`scripts/qa/ocho-enlaces-lint.mjs` compara las ocho fuentes completas desde Git dc2bacf5 con el candidato usando configuración ESLint real. Guarda TODOS los mensajes y suppressedMessages, controles positivos Link y negativos anchor sin excepción por cada ruta, hashes y SHA; exige ocho diagnósticos previos, cero visibles posteriores y exactamente una supresión local documentada. La regla debe seguir detectando anchors sin excepción en las ocho rutas. No usa config alternativa ni desactiva archivo/global.

La suite `ocho-enlaces-navegacion.test.tsx` prepara ocho contrastes SSR con Next Link real sobre los elementos extraídos por AST de las fuentes reales, conservando atributos/texto frente a base; ocho casos Tab/Enter/clic modificado en fallback sin router; criterio real de ErrorBoundaryHandler instalado para pathname igual/distinto; boundary de producto real con reset/salida no interceptada; y conservación de descarga/gates Legal. No monta páginas que consultan DB ni pretende sustituir una navegación Next completa. Las tres comprobaciones adicionales y los dieciséis casos parametrizados aún no tienen resultado.

Pendiente único: cesión física efectiva del gate Despacho tras verify y Tracking; entonces ejecutar en serie contraste ESLint, suite focal y tipos/lint proporcionales con dependencias existentes compatibles, sin browser ni servicios reales. Hasta ese relevo solo preparación estática. Diff check pasó; pruebas, lint y tipos NO EJECUTADOS.

## Cierre de validación · 2026-11-25

**SHA medido:** `86357b46ab126a7ade5b7664d106dc91936122dc`, árbol limpio antes de los comandos. El commit posterior solo documenta evidencia; no cambia los ocho archivos ni las fuentes de pruebas/corredor. El cotejo estático revierte exactamente las conversiones/imports de Link y el comentario local del error para recuperar íntegros los bytes de los ocho archivos dc2bacf5: no cambiaron permisos, handlers, condiciones, formularios, destinos, textos, estilos, títulos, descarga o filtros.

**Coordinación física:** cesión efectiva de Despacho `msg_c2e036190edb`. Se ejecutó primero únicamente contraste ESLint. Tras terminar ese proceso se otorgó pausa expresa al cierre shell (`msg_9defb01e2a98`, copia `msg_6a1556819333`) para su tsc/ESLint; se retomó solo tras su cierre físico `msg_781d352a0ff9`. Vitest, tipos y lint propios se ejecutaron después en serie. No hubo cargas propias durante verify ni solapamiento con esa pausa.

**Dependencias:** junction local a `../rebrand-qa-nomina-portal/node_modules`, sin instalar ni alterar proveedor. Lockfiles idénticos SHA256 `FAA9DF387BD3C3AF6F7FDE015EDEECD5927D32927B53448B286676AF120B174D`; Next 16.4.6, TS 6.0.3, Vitest 5.1.0.

### Resultados

- PASÓ `node scripts/qa/ocho-enlaces-lint.mjs`, exit 0: ocho archivos completos de base con un error cada uno; candidato con cero errores en los ocho. Ocho controles positivos Link: cero errores. Ocho negativos anchor sin excepción: un error de la regla en cada ruta. Se conserva la regla activa sin config alternativa. Exactamente una supresión de **esta regla**, únicamente el anchor del error; otras supresiones preexistentes de reglas ajenas en Compras no se alteran ni se cuentan como nuevas.
- PASÓ `node node_modules/vitest/vitest.mjs run app/studio/_components/__tests__/ocho-enlaces-navegacion.test.tsx --maxWorkers=1 --reporter=json --outputFile=<recibo>/vitest-intento1.json`: 19/19, cero fallos, cero pendientes, exit 0. Ocho equivalencias SSR de atributos/texto entre anchor base y candidato, ocho casos Tab/Enter/clic modificado y avance de foco en fallback sin router, criterio real del ErrorBoundaryHandler de Next al mismo/distinto pathname, boundary real del producto con reset/salida nativa intactos y descarga/guard Legal preservados. Se mantuvo el aviso preexistente de Vite sobre ESM en vitest.config.ts; no es un fallo ni se suprimió.
- PASÓ tipos semánticos focales: 0 diagnósticos, exit 0, TypeScript 6.0.3 y 367 archivos resueltos. Raíces explícitas: prueba nueva, vitest.setup y declaraciones reales `next/types/global.d.ts` / `next/image-types/global.d.ts`; el error de producto se incorpora por import de la prueba. Opciones reales de tsconfig, noEmit=true, incremental=false; diagnósticos completos del programa y configuración sin filtro. No es chequeo de tipos global ni de las siete páginas completas restantes.
- PASÓ ESLint del corredor y de la prueba, exit 0 sin avisos. No se ejecutó lint global; los ocho archivos de producto completos sí fueron linteados por la API en el contraste.
- PASÓ diff --check y cotejo del alcance; config ESLint, proxy, acciones, layouts y páginas destino intactos por Git.

**Semántica conservada del error:** no se reemplazó la salida por Link al mismo dashboard fallido. La excepción de una sola línea está ligada a navegación de documento; no se añade router.push, reset previo, temporizador ni callback que pueda impedir la salida. El botón Reintentar mantiene su reset. La prueba verifica que el evento del anchor no se intercepta y que Next conserva el error en el mismo pathname; no pretende observar una recarga real en navegador.

### Recibos y reproducción

Directorio durable `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_2f41c05ec62b/`: `lint-contraste.json` conserva todos los mensajes previos/posteriores, controles y suppressedMessages, SHA y hashes de los ocho archivos; `vitest-intento1.json`; `tipos-intento1.json` y `.log`. El cierre añade asociación de cabeza documental con la medida, manifiesto SHA256 y fuentes medidas idénticas. No hay HTML temporal ni servicio requerido.

El corredor de contraste y la suite están versionados. Reproducir solo con turno y árbol limpio; `DTD_ENLACES_EVIDENCE` permite indicar el directorio de recibos para el corredor. El chequeo de tipos usa la API TypeScript real con las cuatro raíces indicadas y todos sus diagnósticos; no modifica tsconfig ni añade stubs. No se repitieron pruebas para reemplazar un rojo: el primer contraste, suite y tipos terminaron en verde.

### Límites y handoff

NO EJECUTADO: verify general, build, navegador, servicios/DB reales, login real o navegación Next autenticada, recuperación real al mismo pathname con recarga de documento y foco del shell tras transición. La prueba de ocho fragmentos usa elementos extraídos de fuentes reales y Next Link real, pero no monta consultas de las páginas servidor. La prueba del boundary de producto sí monta su componente real. Se conserva el trap del cajón sin alterar sus handlers; no se declara un recorrido de trap más navegación Next completa. CSS/zoom y aceptación visual no medidos en esta tanda.

Todos los procesos propios cerraron. Cesión física efectiva directa al sucesor `ctx_4c95b267aad2`: `msg_d06a982c3ad0`; copia a Dirección `msg_ae18bfb65ba4`, conforme `msg_c00cdfd3f9e4`. Solo documentación/Git posteriores, sin nuevas cargas. Árbol limpio y claim liberado al entregar. Commit selectivo local, sin push, PR, merge a main ni publicación. Quedan revisión e integración por Dirección y, si las requiere, las validaciones de navegador separadas; ninguna carga propia pendiente.
