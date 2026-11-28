# SDD-0688 · Restitución local del lector de Datos

Owner/sesión: d825b3a5-0be4-4b0b-b31a-03ba9114f41d. Dispatch ctx_df2c0d0100e8.
Base exacta d26a2e7879d155a87ab3fb0ba9c2d90ea256d02c; rama SoftAgentes/0688-tracking-lector-desde-main, hijo del mismo nombre bajo Orca/DTDCARGO. Claim comprobado antes de editar.

## OBJETIVO ORIGINAL
Restituir exclusivamente el lector aprobado de 570c76adf y revisado en 3e6519a0, con sus pruebas; consumidor UI asignado a otra sesión. Permisos: commits locales, sin push, PR, DB, servicios, instalación ni navegador.

## COMPLETADO
Lector restituido sin cambios respecto a 3e6519a0/570c76adf. Allowlist: datos-lectura-actions.ts y __tests__/datos-lectura-actions.test.ts bajo app/studio/(app)/tracking/[id]/, más este handoff. Spec compartida preservada. Referencia documental task_466008229af1 leída desde Git. Se agregaron seis casos de denegación y revalidación entre intentos; ningún guard se cachea entre llamadas.

## VALIDACIÓN
PASÓ: Vitest 5.1.0, entorno Node, un archivo, 20/20 pruebas, exit 0. Config y log durable en `%LOCALAPPDATA%/DTD-rebrand-evidencia/task_2bd47170d7ee/{vitest.config.mts,unitarias.log}`. Comando: node <proveedor>/vitest/vitest.mjs run --config <evidencia>/vitest.config.mts --reporter=verbose. Sin setup de navegador ni acceso real: cliente, guards y consulta de carga sustituidos; política pura de privacidad y doble PostgREST del repo reales.

Casos: vista/edición/tenant denegados; usuario y tenant exactos con membresía activa; fila eliminada/otro tenant; proyección de columnas explícita y respuesta sin campos extra; GPS omitido en región restringida; peso/volumen omitidos en contenedor; contexto alterado; errores de membresía/carga/SELECT y excepción saneada; entrada malformada; cambios de vista, edición, tenant, región y carga entre dos intentos; rol de membresía discordante. Dobles registran ausencia de escrituras y RPC.

Los cuatro helpers rbac-guard.ts, medidas-embarque-queries.ts, privacidad-cn.ts y shipment-types.ts son idénticos por Git entre referencia y base; firmas y semántica inspeccionadas. moduleViewDenial revalida matriz/overrides/grants/scope; moduleEditGate devuelve contexto del servidor con acceso efectivo; membresía vuelve a consultarse por usuario/tenant activo y rol coincidente. leerCargaDelEmbarque conserva semántica de contenedor vivo y lecturaFallida, usando cliente de sesión sujeto a RLS. canSeeClientNames conserva cn/no-admin. Los tipos Shipment permanecen iguales. El lector y tests originales también son idénticos entre ambas referencias aprobadas.

Proveedor en lectura: `../sdd-0713-embarques-recepcion-ve/node_modules`. Recibo confirmado por Dirección: `%LOCALAPPDATA%/DTD-rebrand-evidencia/continuacion-0688-tanda/decision-publicacion-3e6519a0/proveedores-rutas-d26a2e7.json`. SHA256 del pnpm-lock del hijo, proveedor y lock instalado: `9123d03cbccc1510dd78c6347b98c0c93f35a68be131d9d8dc84bd7bf44e4d9d`. package.json idéntico por SHA256 `f0a32dcf804db8a85c3ce0b65f07d29c723f8fb52597b59d93cc5a67051d9532`. Caché fuera del checkout y proveedor preservado.

PASÓ: git diff --check y guard/claim. NO EJECUTADO: verify, build, tipos globales, lint global y navegador por alcance focal autorizado y turno pesado ajeno. No se atribuye cobertura de estas comprobaciones a las unitarias. No se leyeron .env, ni instalaron dependencias, ni consultaron servicios/filas reales. Procesos node con command line de la evidencia propia: ninguno tras la corrida.

## COMMITS
`b1cb62c6379f7db02c963956b2d6396c7cef5846`: implementación y tests. SHA comunicado inmediatamente a Dirección por `msg_4d5b132775f4`.
Documento: commit separado que contiene este handoff.

## PR / BRANCH
Solo rama local indicada arriba.

## PENDIENTES DE ESTA TAREA
Composición y revisión del consumidor UI por Dirección; no forman parte de esta implementación. Sin aceptación de navegador ni cierre global SDD.

## FUERA DE ALCANCE DETECTADO
RLS productiva y concurrencia de escrituras externas sin comprobación en esta tarea.

## HANDOFF AL DIRECTOR
Implementación/tests entregados primero y documento después. Sin cambios de UI, spec, helpers ni escrituras nuevas. Integración/publicación no autorizadas. Impacto documental limitado a este handoff; ninguna regla nueva ni aprendizaje general nuevo que requiera nota en dtd-cerebro. Claim se libera tras finalizar este documento; recibo de liberación en cierre de worker_done. No se elimina el hijo ni la rama.
