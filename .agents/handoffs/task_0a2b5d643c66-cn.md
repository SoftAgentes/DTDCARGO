# OBJETIVO ORIGINAL
Depurar la selección de Almacén CN al refrescar la misma URL, conservando la limpieza por key al cambiar hub/filtros; ninguna acción posterior debe recibir filas ocultas.

## COMPLETADO
Task task_0a2b5d643c66; dispatch ctx_539c7c9d9a29; owner/sesión c305a2b3-28aa-4561-ad82-5651ff32fcce.
Hijo C:/Users/AKX generator/Desktop/Developer/Orca/DTDCARGO/cn-despacho-seleccion-visible; rama SoftAgentes/cn-despacho-seleccion-visible; base bb6db054b049e31fa0679fdc4b1456ac282789b1.
Guard/claim propios, allowlist exacta en adenda SDD-0688: AlmacenCnClient.tsx, su AlmacenCnClient.seleccion.test.tsx, spec y este handoff. SDD-0016/0522 y TBL-01 conservados.
Selección efectiva = elegidas ∩ receipts visibles; se poda el estado antes del commit de React, sin efecto tardío ni resurrección. La key de params de AlmacenCnClient permanece intacta. toggleOne rechaza IDs ausentes; tabla, cantidad y cada callback reciben el conjunto efectivo.
Confirmación de pago/estado agrega los códigos actuales junto a su cantidad; ConfirmDialog de borrado ya toma códigos/consecuencias/cajas del conjunto vigente. Las capabilities, bloqueos y pending existentes no cambian.

## VALIDACIÓN
Pruebas ejecutadas en serie tras relevo físico de QA color msg_a7cdb3335f3d, después de composición y Botones; sin bloquear F15, sin navegador ni servicios.
Baseline externo recibido instrumentaba tablas/panel: se trató solo como pista. Nueva reproducción usa AlmacenCnClient, tabla/barra reales y acción en memoria.
ANTES: se restauró temporalmente fuente base propia guardada; finally repuso corregida. Vitest -t 'A→B por refresh': exit 1, 1 fallo esperado/10 omitidas por filtro, 5.59 s. Tras A→B, sin casilla marcada visible, el doble de pago recibió ([A], pagado). cn-antes.log conserva el argumento.
DESPUÉS: 11/11 selección CN más 6/6 de AlmacenCnClient.borrado.test.tsx existente. Tanda final conjunta con Despacho: 24/24 en 3 archivos, exit 0, cero skips, 16.47 s.
Comando final: node node_modules/vitest/vitest.mjs run AlmacenCnClient.seleccion.test.tsx AlmacenCnClient.borrado.test.tsx DispatchClient.seleccion.test.tsx --pool=forks --maxWorkers=1 --no-file-parallelism.
Cobertura CN: A→B/retorno A, A+B→B con casillas/contador/estado parcial por ID, los tres pagos/dos estados/congelación reciben B, confirmación de pago ≥5→B actualiza códigos y callback, borrado abierto A+B→B recibe B y no resucita al perder todas, hub limpia aunque persista ID, sin capacidades no borrar/congelar, pending bloquea doble clic, error simulado conserva lectura.
Primera corrida CN dio 10/11: fixture omitía tarifas.disponible para congelación; se completó con dato sintético, sin relajar gate ni producto. Tipos iniciales señalaron exact no soportado por getByRole; se retiró esa opción (nombre string ya compara exactamente), conservando todas las aserciones.
PASÓ tipos focales reales (TypeScript 5.9.3, config temporal extends proyecto, aliases, next/types/global.d.ts por files, noEmit/no incremental): cero diagnósticos; lint focal de los seis archivos de ambos módulos: cero errores/advertencias.
PASÓ docs:check (697 specs), gobernanza canónica (29 políticas) y git diff --check. Acciones/page/controles servidor tienen diff vacío.
Dependencias preexistentes por junction al node_modules de Desktop/Developer/DTDCARGO; sin instalación, secretos o cambios de lock. Vitest 4.1.12 avisa config ESM/CommonJS futuro sin afectar el exit; no se suprimió.
Evidencia durable: %LOCALAPPDATA%/DTD-rebrand-evidencia/0688-acciones-lote/cn-despacho-real-bb6db054b/: cn-antes.log, cn-final.log, final.log, tipos-final.log, lint.log, tsconfig.json y recibo.json (operaciones_reales=0). El recibo resume aserciones sobre argumentos de dobles, no persistencia.
NO EJECUTADO: navegador/Next, verify/build o suite general, matriz RBAC completa, DB/impresora/servicios reales, producción. Capabilities/denegaciones son escenarios de memoria, no aceptación de permisos reales. Una acción aceptada antes de un refresh no se revierte por podar selección.

## COMMITS
Commit CN contiene exclusivamente su módulo, prueba, adenda CN y este handoff; SHA exacto en entrega y en el handoff Despacho posterior. Despacho se commitea aparte.

## PR / BRANCH
Solo commits locales, sin push/PR/merge/deploy. Base/cabeza integradora no modificada; cierre QR 327bb57f2 separado.

## PENDIENTES DE ESTA TAREA
Ninguno de selección CN; revisión e integración corresponden al Director. No se declara fase global completada.

## FUERA DE ALCANCE DETECTADO
dtd-cerebro pull --ff-only rechazado por divergencia: no se alteró historia. No se cambian patrones visuales, pagos/reglas de negocio ni el resto de barras.

## HANDOFF AL DIRECTOR
R2: integridad del conjunto de una acción. TBL-01 cumplimiento focal por ID; A11Y-01 conserva casillas/estado mixto existentes. UI-check liviano: solo códigos efectivos añadidos, sin estilos nuevos ni cambio de jerarquía; sin aceptación visual global. No se promueve componente ni regla nueva.
Impacto documental: adenda de alcance SDD-0688 y handoffs por módulo. Relevo físico a serialización decimal msg_ba724b95d6a7 tras terminar todas las cargas; posteriormente solo scripts documentales y commits. Claim se libera al cerrar el segundo módulo.